// S4-save: restore() başarılı ama TownScene.enter() fırlatırsa (örn. harita karosu sınır dışı) ne olur? Uygulama içi "Yükle" yolu.
import fs from 'fs';
import { openGame } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 61 });
const r = await page.evaluate(() => {
  const { game } = window; const sc = game.scenes.current;
  window.sim.step(225 * 6);
  sc.saves.write('main');
  const good = JSON.parse(localStorage.getItem('lmgame.save.v2'));
  const bad = { ...good, terrain: [[999999, 999999, 1, 0, 0]] };
  localStorage.setItem('lmgame.save.v2', JSON.stringify(bad));
  const day0 = game.state.time.day;
  let thrown = null;
  try { game.scenes.current.saves.loadManual(); } catch (e) { thrown = String(e.message ?? e); }
  const after = game.scenes.current;
  let loopErr = null;
  try { game.update(1 / 60); game.update(1 / 60); } catch (e) { loopErr = String(e); }
  return { thrown, systemsNull: after.systems === null || after.systems === undefined, worldPresent: !!after.world, stillBadInMain: JSON.parse(localStorage.getItem('lmgame.save.v2')).terrain.length === 1, brokenKeys: Object.keys(localStorage).filter((k) => k.includes('broken')), stateDay: game.state.time.day, seed: game.state.seed, seedWas: good.seed, loopErr };
});
console.log(JSON.stringify(r, null, 1));
await browser.close();
