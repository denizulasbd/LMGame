// S2-npc: per-tick O(n^2) taraması: JobSystem.update (isValid -> jobs.includes + getBuilding find) ve her sistemin update süresi (kalabalık kasaba + çok toplama emri).
import { openGame, STEPS_PER_HOUR } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 21 });
const out = await page.evaluate(async ({ S }) => {
  const { sim, game } = window; const sc = game.scenes.current, w = sc.world;
  sim.give({ wood: 300, stone: 300, food: 300, gold: 300 });
  for (let i = 0; i < 40; i++) { sim.give({ wood: 300, stone: 300 }); sim.place(['cabin', 'garden', 'lumberHut', 'quarry', 'bench', 'lantern'][i % 6], { instant: true }); }
  const pl = w.landmarks.plaza; let orders = 0;
  for (let dy = -30; dy <= 30; dy++) for (let dx = -30; dx <= 30; dx++) if (sc.jobs.designate(pl.centerX + dx, pl.centerY + dy)) orders++;
  sim.step(S);
  const J = sc.jobs.jobs.length, B = w.buildings.length, C = w.characters.length;
  const time = (fn, n = 200) => { const t = performance.now(); for (let i = 0; i < n; i++) fn(); return (performance.now() - t) / n; };
  const jobsUpdate = time(() => sc.jobs.update());
  const tick = { gameMinutes: 0.1, simDt: 1 / 60, hour: 10, totalMinutes: game.state.totalMinutes };
  const per = {};
  for (const s of sc.systems ?? []) { const name = s.constructor.name; if (typeof s.update !== 'function') continue; const t = performance.now(); for (let i = 0; i < 100; i++) s.update(tick); per[name] = +(((performance.now() - t) / 100)).toFixed(3); }
  const top = Object.entries(per).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const frame = time(() => game.update(1 / 60), 300);
  return { J, B, C, jobsUpdateMs: +jobsUpdate.toFixed(3), frameMs: +frame.toFixed(3), top };
}, { S: STEPS_PER_HOUR });
console.log(JSON.stringify(out)); console.log('errors', errors.slice(0, 3));
await browser.close();
