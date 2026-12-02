// ECO: static balance tables from data (no browser). Run: node audit/eco-tables.mjs > audit/out/eco/tables.md
import { BUILDINGS } from '../src/data/buildings.js';
import { EXPORT, TRADE_OFFERS } from '../src/data/trade.js';
import { RESOURCES } from '../src/data/resources.js';
import { CROPS } from '../src/data/crops.js';
import { IMPORTS, CONTRACTS } from '../src/data/tradePost.js';
import { TAX_RATES } from '../src/data/crown.js';
const V = EXPORT.values; const val = (m) => Object.entries(m ?? {}).reduce((a, [k, n]) => a + n * (V[k] ?? (k === 'gold' ? 1 : 0)), 0);
const fmt = (m) => Object.entries(m ?? {}).map(([k, n]) => `${n} ${k}`).join(', ');
console.log('## Producers (value unit = harbor export value; 1 wood = 1 g)\n');
console.log('| building | cost | workers | output/h (base) | extra | feed/input per h | out value/h | value/worker-h | payback (worker-h) | upgrade cost | upgrade gain |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|');
for (const [k, d] of Object.entries(BUILDINGS)) {
  if (!d.buildable || !(d.production || d.processing)) continue;
  const w = d.workers ?? 1; const cost = val(d.cost);
  let out = '', ov = 0, extra = '', inp = '';
  if (d.production) {
    const p = d.production; out = `${p.perHour} ${p.resource}`; ov = p.perHour * (V[p.resource] ?? 0);
    if (p.extra) { extra = fmt(p.extra); for (const [r, n] of Object.entries(p.extra)) ov += n * (V[r] ?? 0) * (p.extraSeasons?.[r] ? 0.25 : 1); }
    if (p.feed) { inp = `feed ${p.feed.per}/unit ${p.feed.keys.join('|')}`; ov -= p.perHour * p.feed.per * (V[p.feed.keys.at(-1)] ?? 1); }
  } else {
    const p = d.processing; const recs = p.recipes ? Object.entries(p.recipes).map(([n, r]) => [n, r.input, r.output, r.perHour ?? p.perHour]) : [['', p.input, p.output, p.perHour]];
    out = recs.map(([n, , o, ph]) => `${ph}x(${fmt(o)})`).join(' / '); inp = recs.map(([n, i]) => fmt(i)).join(' / ');
    ov = Math.max(...recs.map(([, i, o, ph]) => ph * (val(o) - val(i))));
  }
  const up = d.upgrade; const upg = up ? `${fmt(up.cost)}` : ''; const gain = up ? [up.productionBonus ? `+${up.productionBonus * 100}% prod` : '', up.workers ? `${up.workers} workers` : '', up.seasonalFloor ? `winter floor ${up.seasonalFloor}` : '', up.capacity ? `cap ${up.capacity}` : ''].filter(Boolean).join(', ') : '';
  console.log(`| ${k} | ${fmt(d.cost)} (${cost}) | ${w} | ${out} | ${extra} | ${inp} | ${ov.toFixed(1)} | ${(ov / w).toFixed(1)} | ${ov > 0 ? (cost / ov).toFixed(0) : 'n/a'} | ${upg} | ${gain} |`);
}
console.log('\n## Imports vs export values\n');
for (const [k, d] of Object.entries(IMPORTS)) { const [r, q] = Object.entries(d.get)[0]; console.log(`- ${k}: ${d.give.gold}g -> ${q} ${r} (export ${q * V[r]}g) margin +${q * V[r] - d.give.gold}g, ${d.stock}/visit`); }
console.log('\n## Contracts vs harbor export (gold per unit)\n');
for (const [k, c] of Object.entries(CONTRACTS)) console.log(`- ${k}: ${c.qty} x -> ${c.gold}g = ${(c.gold / c.qty).toFixed(2)} g/unit vs harbor ${V[k] ?? '-'} (x${((c.gold / c.qty) / (V[k] ?? NaN)).toFixed(2)})`);
console.log('\n## Merchant offers (value of give vs get using export values)\n');
for (const o of TRADE_OFFERS) { const g = val(o.give), t = val(o.get); console.log(`- ${o.id}: give ${fmt(o.give)} (${g}) -> ${o.get ? fmt(o.get) : o.buff} (${t}) ratio ${o.get ? (t / g).toFixed(2) : '-'} stock ${o.stock}${o.minTier ? ' tier' + o.minTier : ''}`); }
console.log('\n## Tax\n'); for (const [k, t] of Object.entries(TAX_RATES)) console.log(`- ${k}: ${t.percent}% trust ${t.trust} fun ${t.fun ?? 0}`);
console.log('\n## Food values\n'); for (const [k, r] of Object.entries(RESOURCES)) if (r.foodValue) console.log(`- ${k}: foodValue ${r.foodValue} export ${V[k]}g -> gold per foodValue ${(V[k] / r.foodValue).toFixed(2)}`);
