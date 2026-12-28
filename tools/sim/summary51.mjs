// (51) measure51.sh çıktılarını (tools/sim/out/51/<etiket>-<ad>.json) markdown tablolarına özetler. Yalnızca okur.
// Kullanım: node tools/sim/summary51.mjs <etiket> [<etiket2>] [--daily] (iki etiket verilirse yan yana: önce → sonra)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', '51');
const tags = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const daily = process.argv.includes('--daily');
const RUNS = ['s7ben', 's7car', 's7tyr', 's42ben', 's42tyr', 's101'];
const GOODS = { wood: 'Odun', stone: 'Taş', wool: 'Yün', iron: 'Demir', bread: 'Ekmek', food: 'Yiyecek' };
const load = (tag, run) => { const f = path.join(dir, `${tag}-${run}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const n1 = (v) => (Number.isFinite(v) ? (Math.round(v * 10) / 10).toString().replace('.', ',') : '-');
const row = (...c) => console.log(`| ${c.join(' | ')} |`);
const rule = (n) => row(...Array(n).fill('---'));
const show = (list, f) => list.map((x) => (x ? f(x) : '-')).join(' → ');

for (const run of RUNS) {
  const js = tags.map((t) => load(t, run));
  if (!js.some(Boolean)) continue;
  console.log(`\n### ${run} (${js.find(Boolean).days} gün)\n`);
  row('ölçü', tags.join(' → '));
  rule(2);
  const D = (j) => j.stock51.days;
  const last = (j, n) => D(j).slice(-n);
  const val = (label, f) => row(label, show(js, f));
  val('son 15 gün refah (ekrandaki)', (j) => `%${n1(mean(last(j, 15).map((d) => d.shown)))}`);
  val('bütün koşu refah', (j) => `%${n1(mean(D(j).map((d) => d.shown)))}`);
  val('refahın %100 göründüğü saat (son 15 gün)', (j) => `%${n1((100 * last(j, 15).reduce((a, d) => a + d.fullHours, 0)) / (15 * 24))}`);
  val('son 15 gün sadakat ort. / Kırgın', (j) => `${n1(mean(last(j, 15).map((d) => d.loyalty)))} / %${n1(100 * mean(last(j, 15).map((d) => d.bitter)))}`);
  val('son 15 gün güven', (j) => `%${n1(mean(last(j, 15).map((d) => d.trust)))}`);
  val('son nüfus (en çok)', (j) => `${D(j).at(-1).pop} (${Math.max(...D(j).map((d) => d.pop))})`);
  val('Köy / Kasaba / Şehir', (j) => `G${j.progress.tiers.village ?? '-'} / G${j.progress.tiers.town ?? '-'} / G${j.progress.tiers.city ?? '-'}`);
  val('kıtlık günü', (j) => `${j.progress.famineDays}${j.progress.famineList.length ? ` (${j.progress.famineList.join(' ')})` : ''}`);
  val('üşüme günü (saat)', (j) => `${D(j).filter((d) => d.coldHours).length} (${D(j).reduce((a, d) => a + d.coldHours, 0)})`);
  val('isyan / terk eden', (j) => `${j.rites?.profile?.revolts?.length ?? j.endState?.revolts ?? '-'} / ${j.rites?.profile?.left?.length ?? j.progress.emigrants}`);
  val('hazine (G15 G30 G45 G60 G75)', (j) => [15, 30, 45, 60, 75].map((k) => D(j).find((d) => d.day === k)?.gold).filter((x) => x !== undefined).join(' '));
  val('bakımı ödenmeyen gün', (j) => String(j.stats40?.upkeep?.missedDays ?? 0));

  const win = run === 's101' ? [53, 75] : [js.find(Boolean).days - 14, js.find(Boolean).days];
  console.log(`\nMallar, G${win[0]}-${win[1]}:\n`);
  row('mal', 'gün sonu en az %98 dolu', 'gün sonu tam dolu', 'tavanda saat', 'en düşük stok', 'günlük üretim', 'günlük tüketim', 'günlük boşa giden');
  rule(8);
  for (const [k, name] of Object.entries(GOODS)) {
    const w = (j) => D(j).filter((d) => d.day >= win[0] && d.day <= win[1]);
    row(
      name,
      show(js, (j) => `%${Math.round(100 * mean(w(j).map((d) => (d.stock[k] >= 0.98 * d.limit[k] ? 1 : 0))))}`),
      show(js, (j) => `%${Math.round(100 * mean(w(j).map((d) => (d.stock[k] >= d.limit[k] ? 1 : 0))))}`),
      show(js, (j) => `%${Math.round(100 * mean(w(j).map((d) => (d.capHours[k] ?? 0) / Math.max(1, 24))))}`),
      show(js, (j) => String(Math.min(...w(j).map((d) => d.stock[k])))),
      show(js, (j) => n1(mean(w(j).map((d) => d.made[k] ?? 0)))),
      show(js, (j) => n1(mean(w(j).map((d) => d.used[k] ?? 0)))),
      show(js, (j) => n1(mean(w(j).map((d) => d.lost[k] ?? 0)))),
    );
  }
  if (daily) for (const [i, j] of js.entries()) if (j) {
    console.log(`\nGün gün (${tags[i]}): gün refah sadakat Kırgın% güven nüfus altın odun taş yün demir ekmek yiyecek`);
    for (const d of D(j)) console.log([d.day, Math.round(d.shown), Math.round(d.loyalty), Math.round(d.bitter * 100), Math.round(d.trust), d.pop, d.gold, ...Object.keys(GOODS).map((k) => `${d.stock[k]}/${d.limit[k]}`)].join(' '));
  }
}
