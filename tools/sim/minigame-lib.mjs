// (58) Şenlik oyunu testlerinin ortak hazırlığı: şenlikli kasaba, "Katıl"a gerçek tıklama, denetimli saatle kare sürme, gerçek tuş ve
// dokunma olayları. Saat: pencerenin `clock`'u yerine test saati konur; her kare game.ui.render() ile çizilir (oyun döngüsü durmuştur).
import { festivalTown, openTownPage } from './scene53.mjs';

/** Oyun penceresi bileşeni. */
export const MODAL = "game.ui.components.find((c) => c.stage && c.bubbles)";

export async function openFestival({ view = [1000, 640], season = 'spring', golden = false, people = 18, fresh = false, town = null } = {}) {
  const opened = await openTownPage({ view, fresh });
  const { page } = opened;
  if (town) await town(page);
  else await festivalTown(page, { people, season, golden });
  await page.evaluate(() => {
    window.__clock = 100000;
    const m = game.ui.components.find((c) => c.stage && c.bubbles);
    m.clock = () => window.__clock;
    window.__frame = (ms) => { window.__clock += ms; game.ui.render(); };
    for (let i = 0; i < 3; i++) { game.update(1 / 60); game.ui.render(); }
  });
  return opened;
}

/** Karttaki "Katıl" düğmesine gerçek tıklama (önce kartın görünür olması beklenir). */
export async function clickJoin(page) {
  await page.evaluate(() => { game.update(1 / 60); game.ui.render(); });
  await page.locator('.story-second:visible').first().click({ timeout: 5000 });
}

/** Oyun açılana dek kasabayı ilerletir (kart her adımda çizilir: davet beklemesi işler). Dönüş: açıldı mı. */
export const runUntilOpen = (page) => page.evaluate(() => {
  let n = 0;
  while (!game.scenes.current.minigame.session && n++ < 30000) { game.update(1 / 60); if (n % 6 === 0) game.ui.render(); }
  game.ui.render();
  return Boolean(game.scenes.current.minigame.session);
});

/** Yarışma ilan edilene dek ilerletir. */
export const runUntilStar = (page) => page.evaluate(() => {
  let n = 0;
  while (!game.state.festivalScene?.run?.star && game.state.events.festival.active && n++ < 30000) game.update(1 / 60);
  return game.state.festivalScene?.run?.star ?? null;
});

/** Oyunu `ms` kadar, verilen kare süresiyle yürütür. */
export const frames = (page, ms, frame = 1000 / 60) => page.evaluate(({ ms, frame }) => {
  const end = window.__clock + ms;
  while (window.__clock < end - 1e-6) { const step = Math.min(frame, end - window.__clock); window.__frame(step); }
}, { ms, frame });

/** Test saatini en çok `limit` ms sürerek koşul sağlanana dek oyna. */
export const simState = (page) => page.evaluate((expr) => {
  const m = eval(expr);
  return m.sim ? { t: m.sim.t, over: m.sim.over, phase: m.phase, ...(m.sim.debug ?? {}) } : null;
}, MODAL);

/** Tuval üstünde mantıksal (200x168) noktanın ekran koordinatı. */
export async function canvasPoint(page, x, y) {
  const box = await page.locator('.minigame-canvas').boundingBox();
  return { x: box.x + (x / 200) * box.width, y: box.y + (y / 168) * box.height };
}

/** Gerçek dokunma olayları (CDP): tarayıcı bunlardan pointer olayı üretir. */
export async function toucher(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  return {
    start: (x, y) => send('touchStart', [{ x, y }]),
    move: (x, y) => send('touchMove', [{ x, y }]),
    end: () => send('touchEnd', []),
    async tap(x, y) { await send('touchStart', [{ x, y }]); await send('touchEnd', []); },
  };
}
