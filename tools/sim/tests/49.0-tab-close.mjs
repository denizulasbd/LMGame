// Aşama 49 (Bölüm 0) testi: kapanan sekme kilidi (lmgame.tab.owner) geride bırakmaz; yenilemede devir beklemesi olmaz; bfcache dönüşünde yazma sürer.
// Kullanım: node tools/sim/tests/49.0-tab-close.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 49.0
import { createRequire } from 'module';
import { createChecks, BASE_URL } from '../lib.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { check, report } = createChecks();
const errors = [];
const OWNER = 'lmgame.tab.owner';

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
// Her belge açılırken (oyun kodundan önce) kilidin durumunu not eder
await context.addInitScript((key) => { window.__ownerAtStart = localStorage.getItem(key); }, OWNER);
const open = async (url) => {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
  await page.goto(url);
  return page;
};
const ready = (page) => page.waitForFunction(() => window.game?.scenes?.current?.world && !window.game.scenes.current.attract, null, { timeout: 15000 });

const p1 = await open(`${BASE_URL}/?seed=491&life=491`);
await ready(p1);
check('oyundaki sekme sahipliği alır', (await p1.evaluate((k) => localStorage.getItem(k), OWNER)) !== null);

// Yenileme: yeni belge açılırken kilit yok, açılış başka sekme beklemez
await p1.goto(`${BASE_URL}/?boot`);
await ready(p1);
const reload = await p1.evaluate(() => ({ owner: window.__ownerAtStart, owned: window.game.tabLock.owned, seed: window.game.state.seed }));
check('yenilemede kilit geride kalmaz (bekleme olmaz) ve aynı kasaba sürer', reload.owner === null && reload.owned && reload.seed === 491, JSON.stringify(reload));

// Tarayıcının olay sırası: pagehide, ardından visibilitychange (hidden)
const seq = await p1.evaluate((k) => {
  const { game } = window;
  game.loop.stop();
  const fire = (state, target, ev) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
    target.dispatchEvent(ev);
  };
  fire('visible', window, new Event('pagehide'));
  fire('hidden', document, new Event('visibilitychange'));
  const afterHide = { owner: localStorage.getItem(k), canWrite: game.tabLock.canWrite(), owned: game.tabLock.owned };
  const show = new Event('pageshow');
  Object.defineProperty(show, 'persisted', { value: true });
  fire('visible', window, show);
  const afterShow = { owned: game.tabLock.owned, canWrite: game.tabLock.canWrite(), wrote: game.scenes.current.saves.write('session') };
  game.loop.stop();
  delete document.visibilityState;
  return { afterHide, afterShow };
}, OWNER);
check("pagehide'dan sonra gelen hidden olayı sahipliği geri almaz", seq.afterHide.owner === null && !seq.afterHide.owned && !seq.afterHide.canWrite, JSON.stringify(seq.afterHide));
check('bfcache dönüşünde sekme yeniden sahip olur ve kaydeder', seq.afterShow.owned && seq.afterShow.canWrite && seq.afterShow.wrote === true, JSON.stringify(seq.afterShow));

// Tek sekme kapanır: kilit kalmaz (oyunu açmayan bir sayfadan bakılır)
await p1.close({ runBeforeUnload: true });
const probe = await open(`${BASE_URL}/styles/main.css`);
await probe.waitForTimeout(200);
check('tek sekme kapanınca lmgame.tab.owner kalmaz', (await probe.evaluate((k) => localStorage.getItem(k), OWNER)) === null);

const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
