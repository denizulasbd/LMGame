// Sistem başına ms / oyun saati, çizim ve arayüz maliyeti; nüfusa göre ölçek. LMGAME_URL=http://localhost:8090 node audit/perf-profile.mjs
import fs from 'fs';
import { openGame, runHours } from '../tools/sim/lib.mjs';
const TARGETS = (process.argv[2] ?? '20,60,120').split(',').map(Number);
const { browser, page, errors } = await openGame({ seed: 42, life: 42 });
await page.evaluate(() => { window.sim.unlockAllParcels(); window.sim.give({ wood: 99999, stone: 99999, food: 99999, gold: 99999, planks: 9999, bricks: 9999 }); });
const results = [];
for (const target of TARGETS) {
  const info = await page.evaluate((target) => {
    const sim = window.sim, scene = sim.scene(), game = window.game;
    let guard = 0;
    while (game.state.characters.length < target && guard++ < 400) {
      const home = scene.population.findHome();
      if (!home) { if (!sim.place('cabin', { maxRadius: 60 })) break; continue; }
      scene.population.spawnNewcomer(0);
    }
    // birkaç farklı yapı
    for (const t of ['lumberHut', 'garden', 'field', 'quarry', 'inn', 'workshop', 'mill', 'market', 'storage', 'well', 'healerHut', 'guardTower']) for (let i = 0; i < 2; i++) sim.place(t, { maxRadius: 60 });
    return { residents: game.state.characters.length, buildings: game.state.buildings.length };
  }, target);
  // ısınma 6 saat
  await runHours(page, 6);
  const prof = await page.evaluate(async () => {
    const scene = window.game.scenes.current, game = window.game;
    const acc = new Map(); const orig = [];
    for (const s of scene.systems) { const f = s.update; const name = s.constructor.name; orig.push([s, f]); acc.set(name, 0);
      s.update = function (t) { const a = performance.now(); try { return f.call(this, t); } finally { acc.set(name, acc.get(name) + performance.now() - a); } }; }
    const H = 225 * 3; const t0 = performance.now();
    for (let i = 0; i < H; i++) game.update(1 / 60);
    const total = performance.now() - t0;
    for (const [s, f] of orig) s.update = f;
    const perHour = 3; // 3 oyun saati
    const sys = [...acc.entries()].map(([k, v]) => [k, +(v / perHour).toFixed(2)]).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const systemsTotal = [...acc.values()].reduce((a, b) => a + b, 0) / perHour;
    const ms = (fn, n) => { const a = performance.now(); for (let i = 0; i < n; i++) fn(); return +((performance.now() - a) / n).toFixed(2); };
    const render = ms(() => game.render(0), 30);
    const sceneRender = ms(() => game.scenes.render(game.renderer, 0), 30);
    const uiRender = ms(() => game.ui.render(), 30);
    return { msPerGameHourTotal: +(total / perHour).toFixed(1), systemsMsPerHour: +systemsTotal.toFixed(1), perStepMs: +(total / H).toFixed(3), top: sys, renderMs: render, sceneRenderMs: sceneRender, uiRenderMs: uiRender,
      loopErr: (await import('/src/core/Safety.js')).loopErrorStats };
  });
  const row = { target, ...info, ...prof };
  console.log(JSON.stringify(row));
  results.push(row);
}
fs.writeFileSync('audit/out/perf/profile.json', JSON.stringify({ results, errors: errors.slice(0, 30) }, null, 1));
console.log('errors:', errors.length, errors.slice(0, 5));
await browser.close();
