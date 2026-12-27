// Aşama 48 düzeltme turu testleri: kayıt güvenliğinde kalan 5 açığın denetimi.
// Kullanım: node tools/sim/tests/48.3-save-gaps.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 48.3
import { createRequire } from 'module';
import { createChecks, BASE_URL, STEPS_PER_HOUR } from '../lib.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { results, check, report } = createChecks();
const pageErrors = [];

function attachErrors(page) {
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e.stack ?? e)));
  return errs;
}

// ===========================================================================
// MADDE 1 — beforeunload (204 gezinme) sahipliği bırakmamalı; yetki yokluğunda "depolama dolu" çıkmamalı
// ===========================================================================
{
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p1 = await context.newPage();
  const e1 = attachErrors(p1);

  // 204 No Content dönen adres: gerçek gezinme beforeunload tetikler ama sayfa açık kalır
  await p1.route('**/noop-204', (route) => route.fulfill({ status: 204, body: '' }));

  await p1.goto(`${BASE_URL}/?seed=4811&life=4811`);
  await p1.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
  await p1.evaluate(() => {
    window.game.loop.stop();
    window.game.state.time.speed = 4;
    window.game.state.townName = 'AcikSekme';
  });

  // Gerçek 204 gezinmesi başlat (beforeunload tetiklenir, sayfa kapanmaz)
  await p1.evaluate(() => {
    window.__beforeUnloadFired = 0;
    window.addEventListener('beforeunload', () => { window.__beforeUnloadFired += 1; });
    window.location.href = `${location.origin}/noop-204`;
  });
  await p1.waitForFunction(() => window.__beforeUnloadFired >= 1, null, { timeout: 5000 });
  await p1.waitForTimeout(250);

  // Sayfa hâlâ açık: 2 oyun günü ilerlet (sabah 06:00 otomatik kayıtları çalışmalı)
  const afterNav = await p1.evaluate((S) => {
    const { game } = window;
    const ownedAfterNav = game.tabLock.owned;
    const canWriteAfterNav = game.tabLock.canWrite();
    for (let i = 0; i < S * 50; i++) game.update(1 / 60);
    const day = game.state.time.day;
    const gold = game.state.resources.gold;
    const main = JSON.parse(localStorage.getItem('lmgame.save.v2') ?? 'null');
    return {
      beforeUnloadFired: window.__beforeUnloadFired,
      ownedAfterNav,
      canWriteAfterNav,
      day,
      gold,
      mainDay: main?.time?.day ?? null,
    };
  }, STEPS_PER_HOUR);

  // Sayfayı kapat ve yeniden aç: ilerleme durmalı
  await p1.close({ runBeforeUnload: true });
  const p2 = await context.newPage();
  const e2 = attachErrors(p2);
  await p2.goto(`${BASE_URL}/?boot`);
  await p2.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
  const reopened = await p2.evaluate(() => ({
    seed: window.game.state.seed,
    townName: window.game.state.townName,
    day: window.game.state.time.day,
    gold: window.game.state.resources.gold,
    attract: window.game.scenes.current.attract,
  }));

  check(
    'Madde 1: 204 gezinmesi (beforeunload) sonrası sekme sahipliğini korur, 2 gün ilerleyip kapat-aç yapınca ilerleme durur',
    afterNav.beforeUnloadFired >= 1 &&
      afterNav.ownedAfterNav === true &&
      afterNav.canWriteAfterNav === true &&
      afterNav.day >= 3 &&
      afterNav.mainDay >= 3 &&
      reopened.seed === 4811 &&
      reopened.day >= 3 &&
      reopened.attract === false,
    JSON.stringify({ afterNav, reopened })
  );

  // Ek denetim: yetki yokken (superseded) elle/otomatik kayıt "depolama dolu" mesajı çıkarmamalı
  // ve sahiplik başka sekme yokken düşmüşse kendiliğinden geri alınabilmeli
  const extra1 = await p2.evaluate(() => {
    const { game } = window;
    game.loop.stop();
    const toasts = [];
    const off = game.events.on('toast', (t) => toasts.push(t.text));
    // 1) Devredilmiş sekmede kaydetme denemesi: "depolama dolu" çıkmamalı
    game.tabLock.yieldToOther();
    game.scenes.current.saves.saveManual();
    game.scenes.current.saves.autosave();
    const falseQuotaToast = toasts.some((t) => /depolama dolu|kaydedilemedi|başarısız/i.test(t));

    // 2) Devredilmemiş ama owned=false ve başka sahibi yok -> kaydederken sahipliği kendiliğinden geri alır
    game.tabLock.superseded = false;
    game.tabLock.owned = false;
    localStorage.removeItem('lmgame.tab.owner');
    const reclaimedWrite = game.scenes.current.saves.write('main');
    const reclaimedOwned = game.tabLock.owned;
    off();
    return { falseQuotaToast, reclaimedWrite, reclaimedOwned, toasts };
  });
  check(
    'Madde 1: yetki yokken "depolama dolu" mesajı çıkmaz; sahipsiz kalan etkin sekme kaydederken sahipliği geri alır',
    !extra1.falseQuotaToast && extra1.reclaimedWrite === true && extra1.reclaimedOwned === true,
    JSON.stringify(extra1)
  );

  pageErrors.push(...e1, ...e2);
  await browser.close();
}

const ok = report(pageErrors);
process.exit(ok ? 0 : 1);
