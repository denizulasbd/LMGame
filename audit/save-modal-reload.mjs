// S4-save: karar penceresi açıkken kaydet-yükle: pencere (DOM) yeniden görünüyor mu, süre / duraklatma tutarlı mı?
import { openGame } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 11 });
const r = await page.evaluate(() => {
  const { game, sim } = window; const st = game.state;
  sim.give({ food: 900, wood: 900, gold: 500 });
  for (const t of ['cabin', 'cabin', 'cabin', 'storage']) sim.place(t, { instant: true });
  for (let i = 0; i < 225 * 24 * 14 && !st.dilemma.active; i += 45) sim.step(45);
  game.ui.render(); game.ui.render();
  const vis = () => [...document.querySelectorAll('.modal, .dilemma-modal, [class*="dilemma"]')].filter((e) => e.offsetParent !== null).map((e) => e.className).slice(0, 3);
  const before = { active: st.dilemma.active?.id, remaining: st.dilemma.active?.remaining, paused: st.time.paused, modal: vis() };
  game.scenes.current.saves.write('main');
  game.scenes.current.saves.loadManual();
  game.ui.render(); game.ui.render();
  const s2 = game.state;
  const after = { active: s2.dilemma.active?.id, remaining: s2.dilemma.active?.remaining, paused: s2.time.paused, modal: vis() };
  return { before, after };
});
console.log(JSON.stringify(r, null, 1), 'hata:', errors.length);
await browser.close();
