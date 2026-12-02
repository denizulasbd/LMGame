// S4-save: duraklatılmışken verilen komutlar (yapı kurma, yıkma, ferman) uygulanıyor mu?
import { openGame } from '../tools/sim/lib.mjs';
const { browser, page } = await openGame({ seed: 32 });
const r = await page.evaluate(() => {
  const { sim, game } = window; const st = game.state; const sc = game.scenes.current;
  sim.give({ wood: 900, stone: 900, food: 900, gold: 900 });
  const before = sim.place('cabin', { instant: true }); // canlı
  sim.step(225 * 3);
  game.events.emit('time:setPaused', true);
  const spot = sim.findSpot('storage');
  const res = spot ? sc.construction.placeSite('storage', spot.x, spot.y) : null;
  const n0 = st.buildings.length; const jobs0 = st.jobs.length;
  sim.step(225 * 6);
  const b = res?.building;
  return { paused: st.time.paused, spot: !!spot, placeOk: res?.ok, reason: res?.reason ?? null, jobsAfterPlace: jobs0, jobsNow: st.jobs.length, progress: b ? (b.buildProgress ?? b.progress ?? null) : null, uc: b?.underConstruction, clock: `${st.time.hour}:${st.time.minute}`,
    charsMoved: st.characters.some((c) => c.task?.activity === 'build') };
});
console.log(JSON.stringify(r));
await browser.close();
