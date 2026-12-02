// Brain.plan* ve decide maliyet dağılımı (120 sakin). LMGAME_URL=http://localhost:8090 node audit/perf-brain.mjs
import fs from 'fs';
import { openGame } from '../tools/sim/lib.mjs';
const { browser, page } = await openGame({ seed: 42, life: 42 });
const res = await page.evaluate(() => {
  const sim = window.sim, scene = sim.scene(), game = window.game;
  sim.unlockAllParcels(); sim.give({ wood: 99999, stone: 99999, food: 99999, gold: 99999, planks: 9999, bricks: 9999 });
  let g = 0; while (game.state.characters.length < 120 && g++ < 400) { if (!scene.population.findHome()) { if (!sim.place('cabin', { maxRadius: 60 })) break; continue; } scene.population.spawnNewcomer(0); }
  for (const t of ['lumberHut', 'garden', 'field', 'quarry', 'inn', 'workshop', 'mill', 'market', 'storage', 'well']) for (let i = 0; i < 2; i++) sim.place(t, { maxRadius: 60 });
  for (let i = 0; i < 225 * 6; i++) game.update(1 / 60);
  const brain = scene.behavior.brain; const stats = {};
  let depth = 0;
  const proto = Object.getPrototypeOf(brain);
  for (const name of Object.getOwnPropertyNames(proto)) {
    if (!/^(plan|decide|shadeSpots|freeBenches|resolveLeisure|findPartner|availableGatherings|playSpots|lanternBenches)/.test(name) || typeof proto[name] !== 'function') continue;
    const f = proto[name]; stats[name] = { calls: 0, ms: 0, max: 0 };
    brain[name] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { const d = performance.now() - t; const s = stats[name]; s.calls++; s.ms += d; if (d > s.max) s.max = d; } };
  }
  for (let i = 0; i < 225 * 4; i++) game.update(1 / 60);
  return Object.entries(stats).filter(([, s]) => s.calls).map(([k, s]) => [k, s.calls, +s.ms.toFixed(0), +s.max.toFixed(1)]).sort((a, b) => b[2] - a[2]).slice(0, 12);
});
console.log('name, calls, total ms (inclusive, 4 game hours), max ms'); for (const r of res) console.log(r.join('\t'));
fs.writeFileSync('audit/out/perf/brain.json', JSON.stringify(res)); await browser.close();
