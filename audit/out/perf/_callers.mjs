import { openGame } from '../../../tools/sim/lib.mjs';
const { browser, page } = await openGame({ seed: 42, life: 42 });
const res = await page.evaluate(() => {
  const sim = window.sim, scene = sim.scene(), game = window.game;
  sim.unlockAllParcels(); sim.give({ wood: 99999, stone: 99999, food: 99999, gold: 99999, planks: 9999, bricks: 9999 });
  let g = 0; while (game.state.characters.length < 120 && g++ < 400) { if (!scene.population.findHome()) { if (!sim.place('cabin', { maxRadius: 60 })) break; continue; } scene.population.spawnNewcomer(0); }
  for (const t of ['lumberHut', 'garden', 'field', 'quarry', 'inn', 'workshop', 'mill', 'market', 'storage', 'well']) for (let i = 0; i < 2; i++) sim.place(t, { maxRadius: 60 });
  for (let i = 0; i < 225 * 6; i++) game.update(1 / 60);
  const counts = {}; let n = 0;
  const f = scene.world.isReachable; scene.world.isReachable = function (...a) { if (++n % 200 === 0) { const s = new Error().stack.split('\n').slice(2, 5).map((l) => l.trim().replace(/\(?http:\/\/[^/]+\/src\//, '').replace(/\)$/, '')).join(' < '); counts[s] = (counts[s] || 0) + 1; } return f.apply(this, a); };
  const d = scene.behavior.brain.decide; const dc = {}; 
  for (let i = 0; i < 225 * 3; i++) game.update(1 / 60);
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
});
console.log(JSON.stringify(res, null, 1)); await browser.close();
