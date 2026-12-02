// S2-npc: nüfus 0 olursa? (soft-lock / NaN / sayfa hatası / göçmen gelir mi?)
import { openGame, STEPS_PER_HOUR } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 7 });
const out = await page.evaluate(async ({ S }) => {
  const { sim, game } = window; const sc = game.scenes.current, w = sc.world;
  sim.give({ food: 90, wood: 90, stone: 90 }); sim.step(S * 3);
  const before = w.characters.length;
  for (const c of [...game.state.characters]) sc.lifecycle.die(c, { cause: 'fire' });
  const after = w.characters.length;
  const errs = []; 
  const rows = [];
  try { for (let d = 0; d < 6; d++) { sim.step(S * 24); rows.push({ day: game.state.time.day, pop: w.characters.length, trust: game.state.trust?.value, food: game.state.resources.food, nan: JSON.stringify(game.state.resources).includes('null') }); } } catch (e) { errs.push(String(e.stack).slice(0, 400)); }
  return { before, after, rows, errs };
}, { S: STEPS_PER_HOUR });
console.log(JSON.stringify(out)); console.log('page errors', errors.slice(0, 4));
await browser.close();
