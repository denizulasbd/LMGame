// (52) measure52.sh çıktılarını özetler: dilekler, verilen mallar, hedefler ve yıllık sayfaları. Yalnızca okur.
// Kullanım: node tools/sim/summary52.mjs <etiket> [--pages]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', '52');
const tag = process.argv[2];
const load = (run) => { const f = path.join(dir, `${tag}-${run}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const r1 = (v) => Math.round(v * 10) / 10;
for (const seed of ['s101', 's7']) {
  const [on, off] = [load(`${seed}on`), load(`${seed}off`)];
  if (!on || !off) continue;
  const D = (j) => j.stock51.days;
  console.log(`\n### ${seed}\n\n| ölçü | dilek kapalı | dilek açık |\n| --- | --- | --- |`);
  const row = (name, f) => console.log(`| ${name} | ${f(off)} | ${f(on)} |`);
  row('son 15 gün refah', (j) => r1(mean(D(j).slice(-15).map((d) => d.shown))));
  row('bütün koşu refah', (j) => r1(mean(D(j).map((d) => d.shown))));
  row('son 15 gün gönül (sadakat)', (j) => r1(mean(D(j).slice(-15).map((d) => d.loyalty))));
  row('son 15 gün güven', (j) => r1(mean(D(j).slice(-15).map((d) => d.trust))));
  row('kıtlık günü', (j) => `${j.progress.famineDays} (${j.progress.famineList.join(' ')})`);
  row('üşüme günü (saat)', (j) => `${D(j).filter((d) => d.coldHours).length} (${D(j).reduce((a, d) => a + d.coldHours, 0)})`);
  row('son nüfus', (j) => D(j).at(-1).pop);
  row('hazine G30 / G60 / son', (j) => [30, 60, D(j).at(-1).day].map((k) => D(j).find((d) => d.day === k)?.gold).join(' / '));
  row('Köy / Kasaba / Şehir', (j) => ['village', 'town', 'city'].map((k) => j.progress.tiers[k] ?? '-').join(' / '));
  row('kayıt boyutu, yıllıksız, yıllık (bayt)', (j) => `${j.yearbook52.save.total}, ${j.yearbook52.save.without}, ${j.yearbook52.save.yearbook} (%${r1((100 * j.yearbook52.save.yearbook) / j.yearbook52.save.without)})`);
  console.log(`\nVerilen mallar: ${JSON.stringify(on.yearbook52.given)}`);
  for (const [name, j] of [['kapalı', off], ['açık', on]]) for (const l of j.yearbook52.log) console.log(`${name} G${l.day} ${String(l.hour).padStart(2, '0')}:00 ${l.what} ${l.year ?? ''} ${l.opts ? l.opts.map((o) => `${o.k} ${o.n}${o.easy ? '*' : ''}`).join(', ') : `${l.k ?? l.res ?? ''} ${l.n ?? l.qty ?? ''}`}`);
  if (process.argv.includes('--pages')) for (const p of on.yearbook52.pages) console.log(`\n${p.title} (${p.days}, ${p.bytes} bayt)\n${p.partial ?? ''}${p.story}\n${p.lines.map((l) => `- ${l.text}`).join('\n')}\nYılın yüzü: ${p.face?.n}: ${p.face?.text} [${p.face?.rule}]\nNüfus ${p.population} · Refah ${p.welfare}\n${p.wish ? `${p.wish.title}: ${p.wish.text}` : ''}`);
}
