// (44.0) measure44.sh çıktılarını (tools/sim/out/44/<etiket>-*.json) markdown satırlarına özetler. Yalnızca okur.
// Kullanım: node tools/sim/summary44.mjs <etiket> [<etiket2> ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXPORT } from '../../src/data/trade.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', '44');
const tags = process.argv.slice(2);
if (!tags.length) { console.log('kullanım: node tools/sim/summary44.mjs <etiket> [...]'); process.exit(2); }
const RUNS = ['s42x60', 's7x60', 's101x60', 's42x30', 's7x30', 's101x30', 'novice42', 'hint42x60', 'hint101x60'];
const pct = (a, b) => (b ? `%${(Math.round((a / b) * 1000) / 10).toString().replace('.', ',')}` : '-');
const fmtNum = (n) => (n === null || n === undefined ? '-' : String(n));

function load(tag, run) {
  const f = path.join(dir, `${tag}-${run}.json`);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}

/** Kademe başına günlük bakım payı: gün gün (gelir farkı, altın bakım farkı, Krallık Vergisi farkı) kademeye göre toplanır. */
function tierShares(flow) {
  const g = flow.gold;
  const inTot = (d) => Object.values(g.inDay?.[d] ?? {}).reduce((a, b) => a + b, 0);
  const out = {};
  const days = Object.keys(g.tierByDay ?? {}).map(Number).sort((a, b) => a - b);
  for (const d of days) {
    const t = g.tierByDay[d];
    const dIn = inTot(d) - (d > 1 && g.inDay[d - 1] ? inTot(d - 1) : 0);
    const dUp = (g.upkeepCum[d] ?? 0) - (g.upkeepCum[d - 1] ?? 0);
    const dLevy = (g.levyCum[d] ?? 0) - (g.levyCum[d - 1] ?? 0);
    const o = (out[t] ??= { days: 0, income: 0, upkeep: 0, levy: 0 });
    o.days += 1; o.income += dIn; o.upkeep += dUp; o.levy += dLevy;
  }
  return out;
}

for (const tag of tags) {
  console.log(`\n### ${tag}`);
  for (const run of RUNS) {
    const j = load(tag, run);
    if (!j?.flow) { console.log(`- ${run}: (yok)`); continue; }
    const f = j.flow; const g = f.gold; const p = j.progress ?? {};
    const inT = g.inTotal || 1;
    const outT = g.outTotal || 1;
    const i = g.in; const o = g.out;
    const harborCrate = i.harbor + i.crate;
    console.log(`\n**${run}** (${j.days} gün, son kademe ${f.tier}, son nüfus ${p.endMetrics?.population ?? '-'})`);
    console.log(`- gelir ${g.inTotal}: iç vergi ${i.tax} (${pct(i.tax, inT)}) · Liman otomatik ${i.harbor} (${pct(i.harbor, inT)}) · sandık ${i.crate} (${pct(i.crate, inT)}) · iskele sözleşmesi ${i.contract} (${pct(i.contract, inT)}) · ferman ${i.decree} (${pct(i.decree, inT)}) · tüccar ${i.trader} (${pct(i.trader, inT)}) · olay ${i.event} (${pct(i.event, inT)}) · diğer ${i.other} · Liman+sandık ${pct(harborCrate, inT)}`);
    console.log(`- gider ${g.outTotal}: Krallık Vergisi ${o.levy} (${pct(o.levy, outT)}, gelirin ${pct(o.levy, inT)}) · bakım ${o.upkeep} (${pct(o.upkeep, outT)}) · ithalat ${o.import} (${pct(o.import, outT)}) · inşaat/usta ${o.buildHire} (${pct(o.buildHire, outT)}) · parsel ${o.parcel} · ferman cezası ${o.decree} · Altın Fermanı ${o.goldDecree} · lüks ${o.luxury} · yadigâr ${o.relic} · Büyük Sefer ${o.voyage} · olay ${o.event} (${pct(o.event, outT)}) · diğer ${o.other}`);
    console.log(`- hazine ${Object.entries(g.treasury).map(([k, v]) => `${k} ${fmtNum(v)}`).join(' · ')} · hazine 0'da ${f.zero?.days ?? 0} gün (en uzun ${f.zero?.maxStreak ?? 0})`);
    const t = p.tiers ?? {};
    console.log(`- Köy G${t.village ?? '-'} · Kasaba G${t.town ?? '-'} · Şehir G${t.city ?? '-'} · kıtlık günü ${p.famineDays ?? '-'} (${(p.famineList ?? []).join(' ') || '-'}) · ort. refah %${p.avgWelfare ?? '-'} · bakım ödenmeyen gün ${j.stats40?.upkeep?.missedDays ?? 0}`);
    console.log(`- ilk yöresel ihracat 150'ye ulaşma günü: ${p.regional150Day ?? '-'} (son değer ${p.regionalExport ?? '-'})`);
    const v = (f.harbor?.voyages ?? []);
    const gold = v.map((x) => x.gold);
    const goods = {};
    for (const x of v) for (const [r, n] of Object.entries(x.cargo)) goods[r] = (goods[r] ?? 0) + n;
    const sorted = [...gold].sort((a, b) => a - b);
    const med = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
    console.log(`- Liman: ${v.length} sefer, sefer başı en düşük ${gold.length ? Math.min(...gold) : 0} / ort ${gold.length ? Math.round(gold.reduce((a, b) => a + b, 0) / gold.length) : 0} / ortanca ${med} / en yüksek ${gold.length ? Math.max(...gold) : 0} · büyük sefer ${v.filter((x) => x.grand).length} · satılan mallar (birim) ${Object.entries(goods).sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r} ${n}`).join(', ') || '-'}`);
    const gv = v.filter((x) => x.grand).map((x) => x.gold);
    if (gv.length) console.log(`- Büyük Sefer getirisi (bedel ${EXPORT.grandVoyage.price}): ${gv.length} sefer, ortalama ${Math.round(gv.reduce((a, b) => a + b, 0) / gv.length)} → getiri / bedel ${(gv.reduce((a, b) => a + b, 0) / gv.length / EXPORT.grandVoyage.price).toFixed(2)} (en düşük ${Math.min(...gv)}, en yüksek ${Math.max(...gv)})`);
    if (f.upkeepMisses?.length) console.log(`- bakım ödenemeyen yapılar: ${f.upkeepMisses.map((m) => `G${m.day} ${m.type} (${m.short.join(', ') || '?'})`).join(' · ')}`);
    const c = f.counts ?? {};
    console.log(`- isteğe bağlı harcama: Altın Fermanı ${c.goldDecree ?? 0} · lüks mal ${c.luxury ?? 0} · yadigâr ${c.relic ?? 0} · Büyük Sefer ${c.grandVoyage ?? 0} · ithalat paketi ${c.imports ?? 0} · iskele sözleşmesi ${c.contracts ?? 0}`);
    if (f.afford) console.log(`- Kasaba sonrası büyük harcama (Altın Fermanı / lüks mal) yapılabilen gün: ${f.afford.ok}/${f.afford.kasabaDays} (ilk G${f.afford.first ?? '-'})`);
    const ts = tierShares(f);
    const parts = Object.entries(ts).filter(([k]) => Number(k) >= 3).map(([k, x]) => `kademe ${k}: ${x.days} gün, gelir ${x.income}, altın bakım ${pct(x.upkeep, x.income)}, bakım+Krallık Vergisi ${pct(x.upkeep + x.levy, x.income)}, günlük gelir ${Math.round(x.income / Math.max(1, x.days))}, zorunlu gider ${Math.round((x.upkeep + x.levy) / Math.max(1, x.days))}, günlük net ${Math.round((x.income - x.upkeep - x.levy) / Math.max(1, x.days))}`);
    if (parts.length) console.log(`- kademeye göre bakım payı: ${parts.join(' | ')}`);
  }
}
