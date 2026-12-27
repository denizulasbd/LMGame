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

// ===========================================================================
// MADDE 2 — Eski dosya yüklenince aynı kasabanın daha yeni kaydı (raf / ana) önce yedeğe doğrulanarak alınır
// ===========================================================================
{
  const { openGame } = await import('../lib.mjs');
  // A kasabası (Gün 23 ve Gün 43) ile B kasabası kayıtları üret
  const gSeed = await openGame({ seed: 4821, life: 4821 });
  const fixtures = await gSeed.page.evaluate((S) => {
    const { game, sim } = window;
    game.state.townName = 'VadiA';
    game.state.time.day = 23;
    game.state.resources.gold = 230;
    sim.step(S);
    game.scenes.current.saves.write('main');
    const aDay23 = localStorage.getItem('lmgame.save.v2');

    game.state.time.day = 43;
    game.state.resources.gold = 430;
    sim.step(S);
    game.scenes.current.saves.write('main');
    const aDay43 = localStorage.getItem('lmgame.save.v2');
    return { aDay23, aDay43 };
  }, STEPS_PER_HOUR);
  await gSeed.browser.close();

  // 2a) Rafta A Gün 43, ana kayıtta B -> A Gün 23 dosyası yüklenir -> Gün 43 yedekte ("Defter") bayt bayt durur ve "Yeniden dene" ile açılır
  {
    const g = await openGame({ seed: 4822, life: 4822 });
    const r = await g.page.evaluate(({ aDay23, aDay43 }) => {
      const { game } = window;
      game.state.townName = 'KasabaB';
      game.scenes.current.saves.write('main');
      const shelfKeyA = 'lmgame.save.town.4821-4821';
      localStorage.setItem(shelfKeyA, aDay43);
      // 3 dolu yedek varken retryBroken'ın kendi kaynağını silmediğini de denetle
      localStorage.setItem('lmgame.save.broken.main.1001', 'eski1');
      localStorage.setItem('lmgame.save.broken.main.1002', 'eski2');
      game.scenes.current.saves.announce();

      game.events.emit('ui:importSave', { text: aDay23 });
      const dayAfterImport = game.state.time.day;
      const brokenKeys = Object.keys(localStorage).filter((k) => k.startsWith('lmgame.save.broken.'));
      const shelfBackupKey = brokenKeys.find((k) => k.startsWith('lmgame.save.broken.shelf.'));
      const shelfBackupExact = shelfBackupKey ? localStorage.getItem(shelfBackupKey) === aDay43 : false;

      // Ayarlar'da "Defter" etiketi ve iki durumu kapsayan açıklama görünmeli
      game.events.emit('ui:toggleSettings');
      const brokenText = document.querySelector('.settings-broken')?.textContent ?? '';
      const hasDefterLabel = brokenText.includes('Defter kaydı');
      const noteText = document.querySelector('.settings-broken .settings-note')?.textContent ?? '';
      const noteCoversBoth = /eski|yeni|korunan/i.test(noteText);
      game.events.emit('ui:toggleSettings');

      // Yedekten "Yeniden dene" ile Gün 43 açılır (3 yedek sınırı yüzünden işlem bitmeden silinmez)
      if (shelfBackupKey) game.events.emit('ui:retryBroken', { key: shelfBackupKey });
      const dayAfterRetry = game.state.time.day;
      const goldAfterRetry = game.state.resources.gold;
      const backupRemovedAfterRetry = shelfBackupKey ? localStorage.getItem(shelfBackupKey) === null : false;

      return {
        dayAfterImport,
        shelfBackupKey,
        shelfBackupExact,
        hasDefterLabel,
        noteCoversBoth,
        noteText,
        dayAfterRetry,
        goldAfterRetry,
        backupRemovedAfterRetry,
      };
    }, fixtures);
    pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
    const expectedGold43 = JSON.parse(fixtures.aDay43).resources.gold;
    check(
      'Madde 2a: rafta A Gün 43 varken A Gün 23 yüklenince Gün 43 "Defter" yedeğinde bayt bayt korunur ve Yeniden dene ile açılır',
      r.dayAfterImport === 23 &&
        r.shelfBackupExact &&
        r.hasDefterLabel &&
        r.noteCoversBoth &&
        r.dayAfterRetry === 43 &&
        r.goldAfterRetry === expectedGold43 &&
        r.backupRemovedAfterRetry,
      JSON.stringify({ ...r, expectedGold43 })
    );
    await g.browser.close();
  }

  // 2b) Ana kayıtta A Gün 43 varken A Gün 23 yüklenir: (i) depolama doluyken yükleme reddedilir ve ana kayıt değişmez, (ii) yer varken Gün 43 yedeklenir ve açılır
  {
    const g = await openGame({ seed: 4821, life: 4821 });
    const r = await g.page.evaluate(({ aDay23, aDay43 }) => {
      const { game } = window;
      localStorage.setItem('lmgame.save.v2', aDay43);
      game.events.emit('ui:load');
      const toasts = [];
      const off = game.events.on('toast', (t) => toasts.push(t.text));

      // (i) Depolama dolu (yalnız yedek yazımı bile başarısız olsa): yükleme yapılmaz, ana kayıt bayt bayt aynı kalır
      const mainBeforeQuota = localStorage.getItem('lmgame.save.v2');
      const realSet = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (String(k).startsWith('lmgame.save.broken.')) throw new DOMException('quota', 'QuotaExceededError');
        return realSet.call(this, k, v);
      };
      try {
        game.events.emit('ui:importSave', { text: aDay23 });
      } finally {
        Storage.prototype.setItem = realSet;
      }
      const quotaKeptMain = localStorage.getItem('lmgame.save.v2') === mainBeforeQuota;
      const quotaKeptDay = game.state.time.day === 43;
      const quotaExplained = toasts.some((t) => /yedeklenemedi|depolama/i.test(t));

      // (ii) Depolama müsait: Gün 43 önce yedeklenir, Gün 23 açılır, sonra Yeniden dene ile Gün 43 geri gelir
      game.events.emit('ui:importSave', { text: aDay23 });
      const dayAfterImport = game.state.time.day;
      const backupKeys = Object.keys(localStorage).filter((k) => k.startsWith('lmgame.save.broken.main.'));
      const matchingKey = backupKeys.find((k) => {
        try { return JSON.parse(localStorage.getItem(k)).time.day === 43; } catch { return false; }
      });
      if (matchingKey) game.events.emit('ui:retryBroken', { key: matchingKey });
      const dayAfterRetry = game.state.time.day;
      off();
      return { quotaKeptMain, quotaKeptDay, quotaExplained, dayAfterImport, matchingKey: Boolean(matchingKey), dayAfterRetry, toasts };
    }, fixtures);
    pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
    check(
      'Madde 2b: ana kayıtta A Gün 43 varken kota doluysa yükleme yapılmaz ve kayıt değişmez; yer varsa Gün 43 önce yedeklenir ve geri yüklenir',
      r.quotaKeptMain && r.quotaKeptDay && r.quotaExplained && r.dayAfterImport === 23 && r.matchingKey && r.dayAfterRetry === 43,
      JSON.stringify(r)
    );
    await g.browser.close();
  }
}

const ok = report(pageErrors);
process.exit(ok ? 0 : 1);
