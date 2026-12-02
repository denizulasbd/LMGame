// 120 sakinli kasabada decide / findPath / en kötü adım ölçümü. LMGAME_URL=http://localhost:8090 node audit/perf-hotspots.mjs
import fs from 'fs';
import { openGame, runHours } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 42, life: 42 });
const res = await page.evaluate(async () => {
  const sim = window.sim, scene = sim.scene(), game = window.game;
  sim.unlockAllParcels(); sim.give({ wood: 99999, stone: 99999, food: 99999, gold: 99999, planks: 9999, bricks: 9999 });
  let g = 0; while (game.state.characters.length < 120 && g++ < 400) { if (!scene.population.findHome()) { if (!sim.place('cabin', { maxRadius: 60 })) break; continue; } scene.population.spawnNewcomer(0); }
  for (const t of ['lumberHut', 'garden', 'field', 'quarry', 'inn', 'workshop', 'mill', 'market', 'storage', 'well']) for (let i = 0; i < 2; i++) sim.place(t, { maxRadius: 60 });
  for (let i = 0; i < 225 * 6; i++) game.update(1 / 60);
  const stats = {};
  const wrap = (obj, name, label) => { const f = obj[name]; stats[label] = { calls: 0, ms: 0, max: 0 }; obj[name] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { const d = performance.now() - t; const s = stats[label]; s.calls++; s.ms += d; if (d > s.max) s.max = d; } }; };
  wrap(scene.behavior.brain, 'decide', 'brain.decide');
  wrap(scene.world, 'findPath', 'world.findPath');
  wrap(scene.world, 'isReachable', 'world.isReachable');
  wrap(JSON, 'stringify', 'JSON.stringify');
  const steps = []; const N = 225 * 4;
  for (let i = 0; i < N; i++) { const t = performance.now(); game.update(1 / 60); steps.push(performance.now() - t); }
  steps.sort((a, b) => a - b);
  for (const s of Object.values(stats)) { s.ms = +s.ms.toFixed(1); s.max = +s.max.toFixed(2); }
  return { residents: game.state.characters.length, gameHours: 4, steps: N, p50: +steps[N >> 1].toFixed(2), p95: +steps[Math.floor(N * .95)].toFixed(2), p99: +steps[Math.floor(N * .99)].toFixed(2), max: +steps[N - 1].toFixed(2), stats };
});
console.log(JSON.stringify(res, null, 1)); fs.writeFileSync('audit/out/perf/hotspots.json', JSON.stringify(res, null, 1));
await browser.close();
