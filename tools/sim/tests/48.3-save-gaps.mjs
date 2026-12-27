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

// ===========================================================================
// MADDE 3 — Oyundayken dosya / yedek yüklenince yaşayan kasabanın son ilerlemesi kaydedilip rafa alınır; başlangıç ekranı devri
// ===========================================================================
{
  const { openGame } = await import('../lib.mjs');
  // İçe aktarılacak başka kasaba (C kasabası)
  const gC = await openGame({ seed: 4832, life: 4832 });
  const rawC = await gC.page.evaluate((S) => {
    window.game.state.townName = 'DosyaC';
    window.sim.step(S);
    window.game.scenes.current.saves.write('main');
    return localStorage.getItem('lmgame.save.v2');
  }, STEPS_PER_HOUR);
  await gC.browser.close();

  // 3a) Son kayıttan 3 oyun saati sonra başka kasaba dosyası yüklenir -> raftaki eski kasabanın saati yükleme anındaki saattir; bozuk dosya canlı oyunu bozmaz
  {
    const g = await openGame({ seed: 4831, life: 4831 });
    const r = await g.page.evaluate(({ S, rawC }) => {
      const { game, sim } = window;
      game.state.townName = 'CanliM3';
      game.scenes.current.saves.write('main'); // Saat 06:00'da kaydet
      const savedHour = game.state.time.hour;
      sim.step(S * 3); // Saat 09:00'a ilerle (son kayıttan 3 saat sonra!)
      const liveHourBefore = game.state.time.hour;

      // Önce bozuk dosya dene: yaşayan oyun kesintisiz sürmeli
      game.events.emit('ui:importSave', { text: '{bozuk-json' });
      const stillLiveAfterBad = game.state.seed === 4831 && game.state.time.hour === liveHourBefore;

      // Şimdi başka kasabanın sağlam dosyasını yükle
      game.events.emit('ui:importSave', { text: rawC });
      const importedSeed = game.state.seed;
      const shelfRaw = localStorage.getItem('lmgame.save.town.4831-4831');
      const shelfData = shelfRaw ? JSON.parse(shelfRaw) : null;
      return {
        savedHour,
        liveHourBefore,
        stillLiveAfterBad,
        importedSeed,
        shelfHour: shelfData?.time?.hour ?? null,
      };
    }, { S: STEPS_PER_HOUR, rawC });
    pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
    check(
      'Madde 3a: oyundayken başka kasaba dosyası yüklenince yaşayan kasabanın son saati rafa geçer; bozuk dosya oyunu bozmaz',
      r.stillLiveAfterBad && r.importedSeed === 4832 && r.liveHourBefore >= r.savedHour + 3 && r.shelfHour === r.liveHourBefore,
      JSON.stringify(r)
    );
    await g.browser.close();
  }

  // 3b) Başlangıç ekranından dosya yüklerken başka sekme oynuyorsa önce o sekmeden devir istenir (eski sekmenin kaydedilmemiş ilerlemesi korunur)
  {
    const browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pTitle = await context.newPage();
    const eT = attachErrors(pTitle);
    await pTitle.goto(`${BASE_URL}/?boot`);
    await pTitle.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });

    const pPlay = await context.newPage();
    const eP = attachErrors(pPlay);
    await pPlay.goto(`${BASE_URL}/?seed=4833&life=4833`);
    await pPlay.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
    const playHour = await pPlay.evaluate((S) => {
      window.game.loop.stop();
      window.game.state.time.speed = 4;
      window.game.state.townName = 'OynayanSekme';
      for (let i = 0; i < S * 4; i++) window.game.update(1 / 60);
      return window.game.state.time.hour;
    }, STEPS_PER_HOUR);

    // Başlangıç ekranındaki pTitle üzerinden başka kasaba (C) dosyasını yükle
    await pTitle.evaluate((raw) => {
      window.game.events.emit('ui:importSave', { text: raw });
    }, rawC);
    await pTitle.waitForFunction(() => window.game.state.seed === 4832 && !window.game.scenes.current.attract, null, { timeout: 5000 });
    const handoffRes = await pTitle.evaluate(() => {
      const shelfRaw = localStorage.getItem('lmgame.save.town.4833-4833');
      const shelf = shelfRaw ? JSON.parse(shelfRaw) : null;
      return { activeSeed: window.game.state.seed, shelvedHour: shelf?.time?.hour ?? null };
    });
    const playSuperseded = await pPlay.evaluate(() => window.game.tabLock.superseded);
    check(
      'Madde 3b: başlangıç ekranından dosya yüklerken başka sekme oynuyorsa önce devir istenir ve o sekmenin ilerlemesi rafa alınır',
      handoffRes.activeSeed === 4832 && handoffRes.shelvedHour === playHour && playSuperseded === true,
      JSON.stringify({ playHour, handoffRes, playSuperseded })
    );
    pageErrors.push(...eT, ...eP);
    await browser.close();
  }
}

// ===========================================================================
// MADDE 4 — Yedeği alınamamış okunamayan (ör. v44) kaydın üstüne yazılmaz; başlangıç ekranı uyarır ve ham indirir
// ===========================================================================
{
  const { openGame } = await import('../lib.mjs');
  const gSeed = await openGame({ seed: 4841, life: 4841 });
  const v44Raw = await gSeed.page.evaluate(() => {
    window.game.state.townName = 'GelecekKoy';
    window.game.scenes.current.saves.write('main');
    const obj = JSON.parse(localStorage.getItem('lmgame.save.v2'));
    obj.version = 44;
    return JSON.stringify(obj);
  });
  await gSeed.browser.close();

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errs4 = attachErrors(page);
  // Başlangıçta main yuvasına v44 koy, ardından bütün setItem çağrıları kota hatası fırlatsın
  await page.addInitScript((raw) => {
    localStorage.setItem('lmgame.save.v2', raw);
    Storage.prototype.setItem = function () {
      throw new DOMException('quota', 'QuotaExceededError');
    };
  }, v44Raw);

  await page.goto(`${BASE_URL}/?boot`);
  await page.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
  await page.waitForTimeout(250);

  const res4 = await page.evaluate(async (expectedRaw) => {
    const { game } = window;
    const isVis = (el) => {
      if (!el || el.hidden) return false;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0 && r.width > 0 && r.height > 0;
    };
    const warn = document.querySelector('.title-save-warning');
    const warnVisible = isVis(warn);
    const warnText = warn?.textContent ?? '';

    // Başlangıç ekranında ham kaydı indirecek düğme görünür ve tıklanınca tam ham metni verir
    const dlBtn = document.querySelector('.title-screen .title-broken-download, .title-screen .title-unreadable-download');
    const dlVisible = isVis(dlBtn);
    let downloadedText = null;
    if (dlBtn) {
      downloadedText = await new Promise((resolve) => {
        const off = game.events.on('save:file', (f) => { off(); resolve(f.text); });
        dlBtn.click();
        setTimeout(() => { off(); resolve(null); }, 400);
      });
    }

    // Yeni kasaba kurma denemesi reddedilmeli ve ana kayıt bayt bayt aynı kalmalı
    const toasts = [];
    const offToast = game.events.on('toast', (t) => toasts.push(t.text));
    const seedBefore = game.state.seed;
    game.events.emit('ui:startNewTown', { name: 'UstuneYazan', seed: 4842 });
    const didNotStart = game.scenes.current.attract === true && game.state.seed === seedBefore;
    const mainExactAfterNewTown = localStorage.getItem('lmgame.save.v2') === expectedRaw;

    // Ayrıca doğrudan SaveManager.write çağrısı da yedeklenemeyen okunamayan yuvanın üstüne yazmamalı
    const { SaveManager } = await import('/src/state/SaveManager.js');
    const directWriteBlocked = SaveManager.write(game.scenes.current.saves.snapshot(), 'main') === false;
    const mainExactAfterDirect = localStorage.getItem('lmgame.save.v2') === expectedRaw;
    offToast();

    return {
      warnVisible,
      warnText,
      dlVisible,
      downloadExact: downloadedText === expectedRaw,
      didNotStart,
      mainExactAfterNewTown,
      directWriteBlocked,
      mainExactAfterDirect,
      toastSuggestsFix: toasts.some((t) => /dosya olarak indir/i.test(t) && /Kasabalarım/i.test(t)),
      toasts,
    };
  }, v44Raw);

  check(
    'Madde 4: sürümü 44 ana kayıt + dolu depolama: yeni kasaba başlamaz, ana kayıt bayt bayt korunur, uyarı görünür ve ham metin indirilebilir',
    res4.warnVisible &&
      res4.warnText === 'Bu kayıt oyunun daha yeni bir sürümüyle yapılmış; sayfayı yenileyip yeniden dene' &&
      res4.dlVisible &&
      res4.downloadExact &&
      res4.didNotStart &&
      res4.mainExactAfterNewTown &&
      res4.directWriteBlocked &&
      res4.mainExactAfterDirect &&
      res4.toastSuggestsFix,
    JSON.stringify(res4)
  );
  pageErrors.push(...errs4);
  await browser.close();
}

// ===========================================================================
// MADDE 5 — Listede görünmeyen kasabalar: (a) Yeni Harita sonrası ana kayıttaki kasaba, (b) raftaki daha yeni sürüm kasaba
// ===========================================================================
{
  const { openGame } = await import('../lib.mjs');

  // 5a) Yeni Harita'dan hemen sonra eski kasaba Ayarlar > Kasabalarım'da görünür, iki kez çıkmaz, açılınca yeni haritanın o anki hâli de rafa korunur
  {
    const g = await openGame({ seed: 4851, life: 4851 });
    const r = await g.page.evaluate((S) => {
      const { game, sim } = window;
      const isVis = (el) => {
        if (!el || el.hidden) return false;
        const cs = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0 && rect.width > 0 && rect.height > 0;
      };
      game.state.townName = 'OncekiKoy';
      sim.step(S * 2);
      game.events.emit('ui:newGame');
      // Yeni haritada birkaç saat ilerle (henüz 06:00 kaydı yazılmadı, eski kasaba ana kayıtta!)
      game.state.time.speed = 4;
      game.state.townName = 'YeniHaritaKoyu';
      const newMapSeed = game.state.seed;
      const newMapLife = game.state.lifeSeed;
      sim.step(S * 3);
      const newMapHour = game.state.time.hour;

      // Ayarlar'ı aç ve Kasabalarım listesini gerçek görünürlükle denetle
      game.events.emit('ui:toggleSettings');
      const shelfBox = document.querySelector('.settings-panel .town-shelf');
      const items = [...document.querySelectorAll('.settings-panel .town-shelf-item')];
      const matchingItems = items.filter((n) => n.textContent.includes('OncekiKoy'));
      const visibleInSettings = isVis(shelfBox) && matchingItems.length === 1 && isVis(matchingItems[0]);

      // Listeden "Aç" düğmesine tıkla: OncekiKoy açılmalı ve YeniHaritaKoyu'nun o anki saati rafta korunmalı
      const openBtn = matchingItems[0]?.querySelector('.town-shelf-open');
      if (openBtn) openBtn.click();
      const afterSwitch = {
        activeSeed: game.state.seed,
        activeName: game.state.townName,
        newMapShelfRaw: localStorage.getItem(`lmgame.save.town.${newMapSeed}-${newMapLife}`),
      };
      const newMapShelved = afterSwitch.newMapShelfRaw ? JSON.parse(afterSwitch.newMapShelfRaw) : null;
      return {
        visibleInSettings,
        matchCount: matchingItems.length,
        activeSeed: afterSwitch.activeSeed,
        activeName: afterSwitch.activeName,
        newMapHour,
        shelvedNewMapHour: newMapShelved?.time?.hour ?? null,
        shelvedNewMapName: newMapShelved?.townName ?? null,
      };
    }, STEPS_PER_HOUR);
    pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
    check(
      'Madde 5a: Yeni Harita sonrası ana kayıttaki eski kasaba Kasabalarım’da tek kez görünür ve açılınca yeni haritanın o anki hâli korunur',
      r.visibleInSettings &&
        r.matchCount === 1 &&
        r.activeSeed === 4851 &&
        r.activeName === 'OncekiKoy' &&
        r.shelvedNewMapName === 'YeniHaritaKoyu' &&
        r.shelvedNewMapHour === r.newMapHour,
      JSON.stringify(r)
    );
    await g.browser.close();
  }

  // 5b) Raftaki daha yeni sürüm (v44) kasaba sessizce düşmez: ad + "Bu kayıt daha yeni bir sürümle yapılmış", Aç kapalı, Dosya olarak indir açık, 4 kasaba sınırına sayılır
  {
    const g = await openGame({ seed: 4855, life: 4855 });
    const r = await g.page.evaluate(async () => {
      const { game } = window;
      const isVis = (el) => {
        if (!el || el.hidden) return false;
        const cs = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0 && rect.width > 0 && rect.height > 0;
      };
      game.state.townName = 'SimdikiVadi';
      game.scenes.current.saves.write('main');
      const base = JSON.parse(localStorage.getItem('lmgame.save.v2'));
      // Rafta 2 normal kasaba + 1 v44 (daha yeni sürüm) kasaba = etkin kasabayla birlikte toplam 4 kasaba!
      const mk = (seed, name, version = base.version) => JSON.stringify({ ...base, seed, lifeSeed: seed, townName: name, version });
      const futureRaw = mk(4856, 'GelecekVadi', 44);
      localStorage.setItem('lmgame.save.town.4856-4856', futureRaw);
      localStorage.setItem('lmgame.save.town.4857-4857', mk(4857, 'NormalBir'));
      localStorage.setItem('lmgame.save.town.4858-4858', mk(4858, 'NormalIki'));
      game.scenes.current.saves.announce();

      game.events.emit('ui:toggleSettings');
      const row = document.querySelector('.settings-panel .town-shelf-item[data-key="lmgame.save.town.4856-4856"]');
      const rowVisible = isVis(row);
      const rowText = row?.textContent ?? '';
      const openBtn = row?.querySelector('.town-shelf-open');
      const dlBtn = row?.querySelector('.town-shelf-download');
      const openDisabled = Boolean(openBtn && openBtn.disabled);
      const dlEnabled = Boolean(dlBtn && !dlBtn.disabled && isVis(dlBtn));

      let downloadedText = null;
      if (dlBtn) {
        downloadedText = await new Promise((resolve) => {
          const off = game.events.on('save:file', (f) => { off(); resolve(f.text); });
          dlBtn.click();
          setTimeout(() => { off(); resolve(null); }, 400);
        });
      }
      game.events.emit('ui:toggleSettings');

      // 4 kasaba sınırına sayıldığı için Yeni Harita engellenmeli!
      const seedBefore = game.state.seed;
      game.events.emit('ui:newGame');
      const blockedByLimit = game.state.seed === seedBefore;

      return {
        rowVisible,
        hasName: rowText.includes('GelecekVadi'),
        hasNote: rowText.includes('Bu kayıt daha yeni bir sürümle yapılmış'),
        openDisabled,
        dlEnabled,
        downloadExact: downloadedText === futureRaw,
        blockedByLimit,
        rowText,
      };
    });
    pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
    check(
      'Madde 5b: raftaki daha yeni sürüm (v44) kasaba görünür, notu doğrudur, Aç kapalı / İndir açıktır ve 4 kasaba sınırına sayılır',
      r.rowVisible && r.hasName && r.hasNote && r.openDisabled && r.dlEnabled && r.downloadExact && r.blockedByLimit,
      JSON.stringify(r)
    );
    await g.browser.close();
  }
}

const ok = report(pageErrors);
process.exit(ok ? 0 : 1);
