// World.refreshStaticData maliyeti ve çağrı sıklığı. LMGAME_URL=http://localhost:8090 node audit/perf-refresh.mjs
import fs from 'fs';
import { openGame } from '../tools/sim/lib.mjs';
const { browser, page } = await openGame({ seed: 42, life: 42 });
const res = await page.evaluate(() => {
  const sim = window.sim, scene = sim.scene(), game = window.game;
  const out = {};
  const measure = (label) => {
    const w = scene.world; const b = w.map.openBounds;
    const t = performance.now(); for (let i = 0; i < 10; i++) w.refreshStaticData(); out[label] = { openTiles: (b.x1 - b.x0) * (b.y1 - b.y0), msPerCall: +((performance.now() - t) / 10).toFixed(2) };
  };
  measure('core');
  sim.unlockAllParcels(); sim.give({ wood: 99999, stone: 99999, food: 99999, gold: 99999, planks: 9999, bricks: 9999 });
  measure('allParcels');
  let g = 0; while (game.state.characters.length < 60 && g++ < 400) { if (!scene.population.findHome()) { if (!sim.place('cabin', { maxRadius: 60 })) break; continue; } scene.population.spawnNewcomer(0); }
  for (const t of ['lumberHut', 'quarry', 'garden', 'field']) for (let i = 0; i < 2; i++) sim.place(t, { maxRadius: 60 });
  const w = scene.world; const f = w.refreshStaticData; let calls = 0, ms = 0; const callers = {};
  w.refreshStaticData = function () { const t = performance.now(); f.call(this); ms += performance.now() - t; calls++; const s = new Error().stack.split('\n')[2].trim().replace(/\(?http:\/\/[^/]+\/src\//, ''); callers[s] = (callers[s] || 0) + 1; };
  for (let i = 0; i < 225 * 24; i++) game.update(1 / 60);
  out.perGameDay = { calls, totalMs: +ms.toFixed(0), callers };
  return out;
});
console.log(JSON.stringify(res, null, 1)); fs.writeFileSync('audit/out/perf/refresh.json', JSON.stringify(res, null, 1)); await browser.close();
