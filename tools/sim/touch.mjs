// (50.0) Dokunmatik testlerin ortak yardımcıları: hasTouch bağlamında oyun ve CDP ile gerçek dokunma olayları.
import { createRequire } from 'module';
import { BASE_URL } from './lib.mjs';

const require = createRequire(import.meta.url);
export const SIZES = [{ width: 390, height: 664 }, { width: 750, height: 342 }, { width: 1080, height: 810 }];

export async function launch() {
  const { chromium } = require('playwright');
  return chromium.launch();
}

/** Dokunmatik sayfa açar. url: tam adres (verilmezse tohumlu yeni oyun). fine: fareli + dokunmatik ekranlı cihaz. Dönüş: { context, page, errors, touch } */
export async function openTouch(browser, { viewport = SIZES[0], seed = 5, url = `${BASE_URL}/?seed=${seed}&life=${seed}`, fine = false } = {}) {
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: !fine });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(`[${m.type()}] ${m.text()}`));
  await page.goto(url);
  await page.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 30000 });
  const cdp = await context.newCDPSession(page);
  const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ x: p.x, y: p.y, id })) });
  const wait = (ms) => page.waitForTimeout(ms);
  const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  const touch = {
    send,
    down: (...points) => send('touchStart', points),
    move: (...points) => send('touchMove', points),
    up: (...left) => send('touchEnd', left),
    cancel: () => send('touchCancel', []),
    async tap(x, y, ms = 50) {
      await send('touchStart', [{ x, y }]);
      await wait(ms);
      await send('touchEnd', []);
      await wait(120);
    },
    /** Tek parmak sürükleme; end: false ise parmak ekranda kalır. */
    async drag(from, to, { steps = 8, end = true } = {}) {
      await send('touchStart', [from]);
      await wait(110);
      for (let i = 1; i <= steps; i++) {
        await send('touchMove', [mix(from, to, i / steps)]);
        await wait(16);
      }
      if (end) await send('touchEnd', []);
      await wait(120);
    },
    /** Ortası sabit kıstırma: parmak aralığı from pikselden to piksele. */
    async pinch(center, from, to, { steps = 10 } = {}) {
      const at = (d) => [{ x: center.x - d / 2, y: center.y }, { x: center.x + d / 2, y: center.y }];
      await send('touchStart', [at(from)[0]]);
      await wait(30);
      await send('touchStart', at(from));
      for (let i = 1; i <= steps; i++) {
        await send('touchMove', at(from + ((to - from) * i) / steps));
        await wait(16);
      }
      await wait(50);
      await send('touchEnd', []);
      await wait(120);
    },
  };
  return { context, page, errors, touch };
}

/** Oyunu test için sakinleştirir: zaman durur, rehber ve hikâye kartları kapanır, bol kaynak verilir. */
export const calm = (page) => page.evaluate(() => {
  const { game } = window;
  game.state.time.paused = true;
  game.events.emit('ui:guideSetOff', { off: true });
  game.events.emit('ui:setStoryFilter', { filter: 'off' });
  Object.assign(game.state.resources, { wood: 200, stone: 200, food: 200, gold: 500 });
  const scene = game.scenes.current;
  window.T = {
    cam: () => ({ x: scene.camera.x, y: scene.camera.y, zoom: scene.camera.zoom }),
    /** Karonun ekrandaki ortası. */
    screen: (tx, ty) => ({ x: Math.round((tx * 16 + 8 - scene.camera.x) * scene.camera.zoom), y: Math.round((ty * 16 + 8 - scene.camera.y) * scene.camera.zoom) }),
    center: (tx, ty) => { scene.setFollow(null); scene.focusId = null; scene.camera.centerOn(tx * 16 + 8, ty * 16 + 8, innerWidth, innerHeight); scene.clampCamera(scene.camera); },
    /** Boş haritaya denk gelen (arayüzün örtmediği) nokta mı? */
    free: (p) => document.elementFromPoint(p.x, p.y)?.id === 'game-canvas',
    jobs: () => scene.jobs.jobs.filter((j) => j.type !== 'build').length,
    sites: () => game.state.buildings.length,
  };
});
