// Dinleyici sızıntısı ve büyüyen dizi ölçümü. Çalıştır: LMGAME_URL=http://localhost:8090 node audit/perf-leaks.mjs
import fs from 'fs';
import { openGame, runHours } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 42, life: 42 });
const out = {};
const count = () => page.evaluate(() => {
  let total = 0; const per = {};
  for (const [k, s] of window.game.events.listeners) { total += s.size; per[k] = s.size; }
  return { total, events: window.game.events.listeners.size, per };
});
const base = await count();
out.initial = { total: base.total, events: base.events };
// 1) sahne yeniden kurma (Yükle / Yeni Harita yolu)
const afterScene = [];
for (let i = 0; i < 10; i++) {
  await page.evaluate(() => window.game.scenes.switchTo('town'));
  afterScene.push((await count()).total);
}
out.afterSceneSwitch = afterScene;
// 2) state.reset + sahne
const afterReset = [];
for (let i = 0; i < 10; i++) {
  await page.evaluate((i) => { window.game.state.reset(100 + i, null, 100 + i); window.game.scenes.switchTo('town'); }, i);
  afterReset.push((await count()).total);
}
out.afterResetPlusScene = afterReset;
const last = await count();
const growth = {};
for (const [k, v] of Object.entries(last.per)) if (v !== (base.per[k] ?? 0)) growth[k] = `${base.per[k] ?? 0}->${v}`;
out.perEventGrowth = growth;
// sim.log tüm sahne yeniden kurulumlarda eklenir (araç dinleyicisi); onu say
out.note = 'sim.watch dinleyicileri araçtan gelir (lib.mjs) ve sahne yeniden kurulumunda silinmez; üretim kodundan değil';
// 3) dizi büyümesi: 30 gün
await page.evaluate(() => window.game.state.reset(42, null, 42)); await page.evaluate(() => window.game.scenes.switchTo('town'));
await page.evaluate(() => { window.sim.give({ wood: 999, stone: 999, food: 999, gold: 999 }); });
const sizes = () => page.evaluate(() => {
  const st = window.game.state; const r = {};
  const walk = (o, p, d) => { if (!o || typeof o !== 'object' || d > 2) return; for (const [k, v] of Object.entries(o)) { if (Array.isArray(v)) r[p + k] = v.length; else if (v && typeof v === 'object' && !(v instanceof Map) && !(v instanceof Set)) walk(v, p + k + '.', d + 1); else if (v instanceof Map || v instanceof Set) r[p + k] = v.size; } };
  walk(st, '', 0);
  r.__json = JSON.stringify(st.serialize ? st.serialize() : st).length;
  return r;
});
const s0 = await sizes();
const series = [s0];
for (let d = 0; d < 30; d++) { await runHours(page, 24); if (d % 10 === 9) series.push(await sizes()); }
const s1 = series.at(-1);
out.arrays = Object.fromEntries(Object.keys(s1).filter((k) => (s1[k] ?? 0) > 50 || (s1[k] - (s0[k] ?? 0)) > 20).map((k) => [k, series.map((s) => s[k] ?? 0)]));
out.errors = errors.slice(0, 20);
out.loopErrors = await page.evaluate(async () => { const m = await import('/src/core/Safety.js'); return { ...m.loopErrorStats }; });
fs.writeFileSync('audit/out/perf/leaks.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
await browser.close();
