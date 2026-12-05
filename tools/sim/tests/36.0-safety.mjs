// Aşama 36.0 testi: kayıt güvenliği (SAV-01, SAV-02, SAV-03), olay hata yalıtımı (PERF-02/03), mantık düzeltmeleri (ECO-02, NPC-01).
// Kullanım: node tools/sim/tests/36.0-safety.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 36.0
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { openGame, createChecks, STEPS_PER_HOUR, BASE_URL } from '../lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(here, '../fixtures');
const { results, report } = createChecks();
const pageErrors = [];
const SESSION = 'lmgame.session.v2';
const MAIN = 'lmgame.save.v2';
const PREV = 'lmgame.save.prev';

const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

/** Verilen localStorage içeriğiyle başsız açılış yapar (tohumsuz). */
async function boot(storage, { routeBadSeed = null } = {}) {
  const { createRequire } = await import('module');
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`);
  });
  await page.addInitScript((items) => {
    try {
      if (sessionStorage.getItem('__seeded')) return;
      sessionStorage.setItem('__seeded', '1');
      for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v);
    } catch { /* depolama erişilemez */ }
  }, storage);
  if (routeBadSeed !== null) {
    // Belirli bir tohumda TownScene.enter() içinde sahne kurulumunun hata fırlatmasını simüle eder (restore sonrası hata)
    await page.route('**/src/scenes/TownScene.js', async (route) => {
      const resp = await route.fetch();
      const body = await resp.text();
      const patched = body.replace(
        'const { width, height, generator } = state.map;',
        `if (state.seed === ${routeBadSeed}) throw new Error('deneme-sahne-kurulum-hatası'); const { width, height, generator } = state.map;`
      );
      await route.fulfill({ response: resp, body: patched });
    });
  }
  await page.goto(`${BASE_URL}/?boot`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
  await page.waitForTimeout(250);
  const info = await page.evaluate(() => ({
    keys: Object.keys(localStorage).filter((k) => k.startsWith('lmgame.save.broken.')),
    seed: window.game.state.seed,
    day: window.game.state.time.day,
    attract: window.game.scenes.current.attract,
    systemsOk: Array.isArray(window.game.scenes.current.systems) && window.game.scenes.current.systems.length > 0,
    toasts: [...document.querySelectorAll('.toast')].map((t) => t.textContent),
  }));
  pageErrors.push(...errors.filter((e) => !e.startsWith('[')));
  return { browser, page, errors, ...info };
}

// ===========================================================================
// BÖLÜM 1 — Kayıt güvenliği (SAV-01, SAV-02, SAV-03)
// ===========================================================================

// Sağlam temel kayıt üret (tohum 61)
const baseGame = await openGame({ seed: 61 });
const baseRaw = await baseGame.page.evaluate((S) => {
  window.sim.give({ wood: 500, stone: 500, food: 500 });
  window.sim.place('cabin');
  window.sim.step(S * 6);
  window.game.scenes.current.saves.write('main');
  return localStorage.getItem('lmgame.save.v2');
}, STEPS_PER_HOUR);
const baseData = JSON.parse(baseRaw);
await baseGame.browser.close();
check('SAV kurulum: temel kayıt üretildi', baseData.seed === 61 && baseData.buildings.length > 0, `v${baseData.version}`);

// 1. SAV-01a: harita dışı ve biçimsiz arazi hücresi -> kaydı bozuk saymaz, atlayıp açılır (hem açılış hem Yükle)
{
  const badTerrain = {
    ...baseData,
    terrain: [[999999, 999999, 1, 0, 0], ['bozuk', null, 1], ...(baseData.terrain ?? [])],
  };
  const g = await boot({ [SESSION]: JSON.stringify(badTerrain) });
  check(
    'SAV-01a açılış: harita dışı ve biçimsiz arazi karosu oyunu kilitlemez, geçersiz hücre uyarıyla atlanır',
    g.seed === 61 && g.systemsOk && g.keys.length === 0,
    `seed=${g.seed} systems=${g.systemsOk} broken=${g.keys.length}`
  );
  await g.browser.close();

  const live = await openGame({ seed: 61 });
  const r = await live.page.evaluate((badJson) => {
    localStorage.setItem('lmgame.save.v2', badJson);
    let thrown = null;
    try { window.game.scenes.current.saves.loadManual(); } catch (e) { thrown = String(e); }
    let updateErr = null;
    try { window.game.update(1 / 60); } catch (e) { updateErr = String(e); }
    return {
      thrown,
      updateErr,
      systemsOk: Array.isArray(window.game.scenes.current?.systems) && window.game.scenes.current.systems.length > 0,
      worldOk: Boolean(window.game.scenes.current?.world),
      seed: window.game.state.seed,
    };
  }, JSON.stringify(badTerrain));
  pageErrors.push(...live.errors.filter((e) => !e.startsWith('[')));
  check(
    'SAV-01a Yükle: harita dışı arazi karolu kayıt canlı oyunda hata fırlatmadan yüklenir',
    r.thrown === null && r.updateErr === null && r.systemsOk && r.worldOk && r.seed === 61,
    JSON.stringify(r)
  );
  await live.browser.close();
}

// 2. SAV-01b: sahne kurulumu (reloadScene) hata verirse -> önceki canlı durum geri gelir, sorunlu kayıt yedeklenir, bildirim çıkar
{
  const live = await openGame({ seed: 61 });
  const r = await live.page.evaluate(({ S, otherSave }) => {
    const { game, sim } = window;
    const toasts = [];
    game.events.on('toast', (t) => toasts.push(t.text));
    sim.step(S * 24);
    game.state.townName = 'CanliKasaba';
    const liveSeed = game.state.seed;
    const liveDay = game.state.time.day;
    const liveBldCount = game.state.buildings.length;

    // main yuvasına başka bir kayıt koy, sonraki TownScene.enter() çağrısını bir kez hata fırlatacak biçimde sar
    localStorage.setItem('lmgame.save.v2', otherSave);
    const townScene = game.scenes.scenes.get('town');
    const origEnter = townScene.enter.bind(townScene);
    let failOnce = true;
    townScene.enter = function (params) {
      if (failOnce) {
        failOnce = false;
        throw new Error('deneme-reload-hatası');
      }
      return origEnter(params);
    };

    let thrown = null;
    try { game.scenes.current.saves.loadManual(); } catch (e) { thrown = String(e); }
    let loopErr = null;
    try { game.update(1 / 60); game.update(1 / 60); } catch (e) { loopErr = String(e); }

    const brokenKeys = Object.keys(localStorage).filter((k) => k.startsWith('lmgame.save.broken.main.'));
    const backedRaw = brokenKeys.length ? localStorage.getItem(brokenKeys[0]) : null;
    const mainNow = localStorage.getItem('lmgame.save.v2');

    // İçe aktarma (importSave) yolunda da aynı sahne hatası geri almayı tetikler
    const toastsImport = [];
    const off = game.events.on('toast', (t) => toastsImport.push(t.text));
    failOnce = true;
    let impThrown = null;
    try { game.scenes.current.saves.importSave(otherSave); } catch (e) { impThrown = String(e); }
    off();
    townScene.enter = origEnter;
    const impBroken = Object.keys(localStorage).filter((k) => k.startsWith('lmgame.save.broken.import.'));

    return {
      thrown,
      loopErr,
      restoredSame: game.state.seed === liveSeed && game.state.time.day === liveDay && game.state.townName === 'CanliKasaba' && game.state.buildings.length === liveBldCount,
      systemsOk: Array.isArray(game.scenes.current?.systems) && game.scenes.current.systems.length > 0,
      backedExact: backedRaw === otherSave,
      mainCleared: mainNow === null,
      toastOk: toasts.some((t) => t === 'Kayıt açılamadı; yedeklendi, oyun önceki hâliyle sürüyor'),
      impThrown,
      impRestored: game.state.seed === liveSeed && game.state.townName === 'CanliKasaba',
      impBacked: impBroken.length >= 1,
      impToastOk: toastsImport.some((t) => t === 'Kayıt açılamadı; yedeklendi, oyun önceki hâliyle sürüyor'),
    };
  }, { S: STEPS_PER_HOUR, otherSave: JSON.stringify({ ...baseData, seed: 99, townName: 'BozukKasaba' }) });
  pageErrors.push(...live.errors.filter((e) => !e.startsWith('[')));
  check(
    'SAV-01b Yükle geri alma: sahne hatasında önceki canlı durum geri gelir, sorunlu kayıt yedeklenir, bildirim çıkar',
    r.thrown === null && r.loopErr === null && r.restoredSame && r.systemsOk && r.backedExact && r.mainCleared && r.toastOk,
    JSON.stringify(r)
  );
  check(
    'SAV-01b İçe aktarma geri alma: sahne hatasında canlı oyun bozulmaz ve dosya yedeklenir',
    r.impThrown === null && r.impRestored && r.impBacked && r.impToastOk,
    JSON.stringify(r)
  );
  await live.browser.close();
}

// 3. SAV-01c + SAV-03: açılışta sahne kurulamazsa (a) prev yoksa yeni oyun/başlangıç ekranı açılır (döngü yok), (b) prev varsa prev açılır
{
  const badSceneSave = JSON.stringify({ ...baseData, seed: 99999 });
  const g1 = await boot({ [SESSION]: badSceneSave }, { routeBadSeed: 99999 });
  check(
    'SAV-01c açılış (yedeksiz): sahne hatasında kayıt yedeklenir, yeni oyun / başlangıç ekranı açılır, döngü yok',
    g1.systemsOk && g1.attract === true && g1.seed !== 99999 && g1.keys.some((k) => k.startsWith('lmgame.save.broken.session.')),
    `seed=${g1.seed} attract=${g1.attract} broken=${g1.keys.join(',')}`
  );
  await g1.browser.close();

  const g2 = await boot({ [MAIN]: badSceneSave, [PREV]: baseRaw }, { routeBadSeed: 99999 });
  check(
    'SAV-01c + SAV-03 açılış (prev var): ana kayıt sahnede hata verince yedeklenir, önceki gün yedeği (prev) açılır ve bildirilir',
    g2.systemsOk && g2.seed === 61 && g2.attract === false && g2.keys.some((k) => k.startsWith('lmgame.save.broken.main.')) &&
      g2.toasts.some((t) => t === 'Son kayıt açılamadı; bir önceki günün kaydı açıldı. Bozuk kayıt yedeklendi'),
    `seed=${g2.seed} attract=${g2.attract} broken=${g2.keys.join(',')} toasts=${JSON.stringify(g2.toasts)}`
  );
  await g2.browser.close();
}

// 4. SAV-02: otomatik kayıt ve oturum kaydı yazma hatası -> istisna sızmaz, eski kayıt korunur, oturum başına bir kez bildirim
{
  const g = await openGame({ seed: 22 });
  const r = await g.page.evaluate((S) => {
    const { game, sim } = window;
    const sc = game.scenes.current;
    const toasts = [];
    game.events.on('toast', (t) => toasts.push(t.text));
    sim.step(S * 4);
    sc.saves.write('main');
    const before = localStorage.getItem('lmgame.save.v2');

    const realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); };
    let threw = null;
    try {
      sc.saves.autosave();
      sc.saves.autosave();
      sc.saves.persistSession();
      window.dispatchEvent(new Event('pagehide'));
    } catch (e) {
      threw = String(e);
    }
    Storage.prototype.setItem = realSet;

    const after = localStorage.getItem('lmgame.save.v2');
    const quotaToasts = toasts.filter((t) => t === 'Oyun kaydedilemedi: tarayıcı depolaması dolu olabilir');
    const autoOkToasts = toasts.filter((t) => t === 'Otomatik kaydedildi');
    return { threw, preserved: before === after, quotaCount: quotaToasts.length, autoOkCount: autoOkToasts.length, toasts };
  }, STEPS_PER_HOUR);
  pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
  check(
    'SAV-02 yazma hatası: istisna sızmaz, eski kayıt korunur, bildirim oturum başına tam bir kez çıkar',
    r.threw === null && r.preserved && r.quotaCount === 1 && r.autoOkCount === 0,
    JSON.stringify(r)
  );
  await g.browser.close();
}

// 5. SAV-03: prev kopyası günde bir kez yazılır, bozuk main'i kopyalamaz, bozuk main ile açılışta kurtarır
{
  const g = await openGame({ seed: 63 });
  const r = await g.page.evaluate((S) => {
    const { game, sim } = window;
    const sc = game.scenes.current;
    // Gün 1: ana kaydı elle yaz
    sc.saves.write('main');
    const d1Main = JSON.parse(localStorage.getItem('lmgame.save.v2'));

    // Gün 2 06:00'a ilerle -> otomatik kayıt çalışır: Gün 1 main -> prev, Gün 2 -> main
    sim.step(S * 24);
    const prevAfterD2 = JSON.parse(localStorage.getItem('lmgame.save.prev') ?? 'null');
    const mainAfterD2 = JSON.parse(localStorage.getItem('lmgame.save.v2') ?? 'null');

    // Aynı gün (Gün 2) içinde ikinci autosave: prev Gün 1 olarak kalmalı (günde bir kez!)
    sc.saves.autosave();
    const prevAfterD2Again = JSON.parse(localStorage.getItem('lmgame.save.prev') ?? 'null');

    // Gün 3 06:00 -> Gün 2 main -> prev, Gün 3 -> main
    sim.step(S * 24);
    const prevAfterD3 = JSON.parse(localStorage.getItem('lmgame.save.prev') ?? 'null');
    const mainAfterD3 = JSON.parse(localStorage.getItem('lmgame.save.v2') ?? 'null');

    // Gün 4 öncesi main bozulursa -> autosave bozuk main'i prev'e kopyalamaz (prev Gün 2 olarak kalır)
    localStorage.setItem('lmgame.save.v2', '{"bozuk":');
    sim.step(S * 24);
    const prevAfterBadMain = JSON.parse(localStorage.getItem('lmgame.save.prev') ?? 'null');

    return {
      d1: d1Main?.time?.day,
      prevD2: prevAfterD2?.time?.day,
      mainD2: mainAfterD2?.time?.day,
      prevD2Again: prevAfterD2Again?.time?.day,
      prevD3: prevAfterD3?.time?.day,
      mainD3: mainAfterD3?.time?.day,
      prevAfterBadMain: prevAfterBadMain?.time?.day,
      prevRaw: localStorage.getItem('lmgame.save.prev'),
    };
  }, STEPS_PER_HOUR);
  pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
  check(
    'SAV-03 prev döngüsü: günde bir kez otomatik kayıttan önce kopyalanır, aynı gün ezilmez, bozuk kaydı kopyalamaz',
    r.d1 === 1 && r.prevD2 === 1 && r.mainD2 === 2 && r.prevD2Again === 1 && r.prevD3 === 2 && r.mainD3 === 3 && r.prevAfterBadMain === 2,
    JSON.stringify({ ...r, prevRaw: Boolean(r.prevRaw) })
  );
  await g.browser.close();

  // Bozuk JSON ana kayıt + sağlam prev -> açılışta prev açılır, ana kayıt yedeklenir, bildirim çıkar
  const gPrev = await boot({ [MAIN]: '{"bozuk_json', [PREV]: r.prevRaw });
  check(
    'SAV-03 kurtarma: ana kayıt bozuk JSON iken önceki gün yedeği açılır, bozuk kayıt yedeklenir ve bildirilir',
    gPrev.systemsOk && gPrev.seed === 63 && gPrev.day === 2 && gPrev.attract === false &&
      gPrev.keys.some((k) => k.startsWith('lmgame.save.broken.main.')) &&
      gPrev.toasts.some((t) => t === 'Son kayıt açılamadı; bir önceki günün kaydı açıldı. Bozuk kayıt yedeklendi'),
    `seed=${gPrev.seed} day=${gPrev.day} broken=${gPrev.keys.join(',')} toasts=${JSON.stringify(gPrev.toasts)}`
  );
  await gPrev.browser.close();
}

// 6. Eski fikstür uyumluluğu: gerçek compat fikstürleri (v41, v42) aynen açılır
for (const fname of ['save-v41.json', 'save-v42.json']) {
  const full = path.join(fixturesDir, fname);
  if (!fs.existsSync(full)) continue;
  const raw = fs.readFileSync(full, 'utf8');
  const parsed = JSON.parse(raw);
  const g = await boot({ [SESSION]: raw });
  check(
    `eski fikstür (${fname}): sorunsuz açılır, yedek tetiklenmez`,
    g.systemsOk && g.seed === parsed.seed && g.day === parsed.time.day && g.keys.length === 0,
    `seed=${g.seed}/${parsed.seed} day=${g.day}/${parsed.time.day} broken=${g.keys.length}`
  );
  await g.browser.close();
}

// ===========================================================================
// BÖLÜM 2 — Olay hata yalıtımı ve hata bildirimi (PERF-02, PERF-03)
// ===========================================================================
{
  const g = await openGame({ seed: 42 });
  const r = await g.page.evaluate(async (S) => {
    const { game } = window;
    const { loopErrorStats, resetLoopErrors } = await import('/src/core/Safety.js');
    resetLoopErrors();

    const origErr = console.error;
    const logged = [];
    console.error = (...a) => logged.push(a.join(' '));
    const toasts = [];
    const offToast = game.events.on('toast', (t) => toasts.push(t.text));

    // 2a. Hatasız akışta dinleyici sırası birebir korunur (ve sıfır hata)
    const order = [];
    const u1 = game.events.on('test:order', (v) => order.push(`A:${v}`));
    const u2 = game.events.on('test:order', (v) => order.push(`B:${v}`));
    const u3 = game.events.on('test:order', (v) => order.push(`C:${v}`));
    game.events.emit('test:order', 1);
    u1(); u2(); u3();
    const orderOk = order.join(',') === 'A:1,B:1,C:1' && loopErrorStats.total === 0;

    // 2b. Bir dinleyici hata fırlattığında sonraki dinleyici yine çalışır; aynı hata konsola bir kez, oyuncuya oturumda bir kez bildirilir
    const seen = { before: 0, after: 0 };
    const o1 = game.events.on('test:iso', () => { seen.before++; });
    const o2 = game.events.on('test:iso', () => { throw new Error('deneme-olay-patladi'); });
    const o3 = game.events.on('test:iso', () => { seen.after++; });
    game.events.emit('test:iso');
    game.events.emit('test:iso');
    game.events.emit('test:iso');
    o1(); o2(); o3();

    // Gerçek time:hour olayında da sonraki dinleyiciler ve sistem adımları kesilmez
    const hourSeen = { before: 0, after: 0 };
    const h1 = game.events.on('time:hour', () => { hourSeen.before++; });
    const h2 = game.events.on('time:hour', () => { throw new Error('deneme-saat-hatasi'); });
    const h3 = game.events.on('time:hour', () => { hourSeen.after++; });
    let sysSteps = 0;
    const sys0 = game.scenes.current.systems[0];
    const origUpdate = sys0.update.bind(sys0);
    sys0.update = (tick) => { sysSteps++; return origUpdate(tick); };
    for (let i = 0; i < S * 3; i++) game.update(1 / 60);
    sys0.update = origUpdate;
    h1(); h2(); h3();

    // Ayarlar panelinde son hatalar görünür (yalnız okuma)
    game.events.emit('ui:toggleSettings');
    game.ui.render();
    const errSectionHidden = document.querySelector('.settings-errors')?.hidden;
    const errItems = [...document.querySelectorAll('.settings-error-item')].map((n) => n.textContent);
    game.events.emit('ui:toggleSettings');

    offToast();
    console.error = origErr;

    const errToasts = toasts.filter((t) => t === "Küçük bir hata oluştu, oyun sürüyor. Ayarlar'dan hata kaydını görebilirsin");
    const out = {
      orderOk,
      seen,
      hourSeen,
      sysSteps,
      expectedSteps: S * 3,
      loggedIso: logged.filter((l) => l.includes('deneme-olay-patladi')).length,
      loggedHour: logged.filter((l) => l.includes('deneme-saat-hatasi')).length,
      errToastCount: errToasts.length,
      statsTotal: loopErrorStats.total,
      statsDistinct: loopErrorStats.distinct,
      errSectionHidden,
      errItems,
    };
    resetLoopErrors();
    return out;
  }, STEPS_PER_HOUR);
  const realErrs = g.errors.filter((e) => !e.startsWith('['));
  pageErrors.push(...realErrs);
  check('PERF-02 hatasız akış: olay dinleyicileri eklenme sırasıyla çalışır, sıfır hata', r.orderOk, JSON.stringify(r));
  check(
    'PERF-02 yalıtım: fırlatan dinleyiciden sonraki dinleyici çalışır, time:hour sistem adımını kesmez',
    r.seen.before === 3 && r.seen.after === 3 && r.hourSeen.before === 3 && r.hourSeen.after === 3 && r.sysSteps === r.expectedSteps,
    JSON.stringify({ seen: r.seen, hourSeen: r.hourSeen, sysSteps: r.sysSteps, expectedSteps: r.expectedSteps })
  );
  check(
    'PERF-03 bildirim: her farklı hata konsola bir kez, oyuncuya oturumda bir kez sakin bildirim çıkar',
    r.loggedIso === 1 && r.loggedHour === 1 && r.errToastCount === 1 && r.statsTotal === 6 && r.statsDistinct === 2,
    JSON.stringify({ loggedIso: r.loggedIso, loggedHour: r.loggedHour, errToastCount: r.errToastCount, total: r.statsTotal, distinct: r.statsDistinct })
  );
  check(
    'PERF-03 Ayarlar hata kaydı: son hatalar yalnız okuma listesinde görünür',
    r.errSectionHidden === false && r.errItems.some((t) => t.includes('olay: test:iso') && t.includes('×3')) && r.errItems.some((t) => t.includes('olay: time:hour')),
    JSON.stringify({ errSectionHidden: r.errSectionHidden, errItems: r.errItems })
  );
  await g.browser.close();
}

// ===========================================================================
// BÖLÜM 3 — Küçük mantık hataları (ECO-02, NPC-01)
// ===========================================================================
{
  const g = await openGame({ seed: 42 });
  const r = await g.page.evaluate((S) => {
    const { game, sim } = window;
    const sc = game.scenes.current;
    const econ = sc.economy;
    const cons = sc.construction;

    // 3a. ECO-02: preferRaw kısa yolu (handaki aşçı) da economy.eaten sayacını artırır
    game.state.resources.food = 100;
    econ.eaten = 0;
    const direct = econ.consumeFood(1, { preferRaw: true, history: [] });
    const eatenAfterDirect = econ.eaten;

    // Hanı olan kasabada bir gün: aşçının pişirdiği (kitchen:cooked) dahil tüm tüketim economy.eaten'a yansır
    sim.give({ wood: 400, stone: 300, food: 300 });
    sim.place('inn', { instant: true });
    sim.place('cabin', { instant: true });
    let cooked = 0;
    const offCook = game.events.on('kitchen:cooked', () => { cooked++; });
    // Ev öğünleri 3 birim, aşçı porsiyonu 1 birim besin harcar; gerçek tüketimi doğrudan consumeFood sarmalayıcıyla da ölçelim
    const origConsume = econ.consumeFood.bind(econ);
    let consumedUnits = 0;
    econ.consumeFood = (units, opts) => {
      const res = origConsume(units, opts);
      if (res.ok) consumedUnits += units;
      return res;
    };
    econ.eaten = 0;
    for (let h = 0; h < 24; h++) {
      if (game.state.resources.food < 150) game.state.resources.food = 250;
      sim.step(S);
    }
    econ.consumeFood = origConsume;
    offCook();
    const eatenDay = econ.eaten;

    // 3b. NPC-01: hasar görmüş oduncu kulübesinde onarım projesi (mend) varken yıkım iadesi = inşa bedelinin yarısı (yükseltme iadesi YOK)
    const hut1 = sim.place('lumberHut', { instant: true });
    game.state.resources.wood = 40;
    game.state.resources.stone = 40;
    hut1.isDamaged = true;
    hut1.damageKind = 'storm';
    const startMend = cons.startProject(hut1);
    const mendKind = hut1.project?.kind;
    const previewMend = cons.demolishRefund(hut1);
    const wBeforeMend = game.state.resources.wood;
    const sBeforeMend = game.state.resources.stone;
    const demMend = cons.demolish(hut1, { quiet: true });
    const gotMend = { wood: game.state.resources.wood - wBeforeMend, stone: game.state.resources.stone - sBeforeMend };

    // Gerçekten yükseltilmiş (Seviye 2) oduncu kulübesinde yükseltme iadesi eskisi gibi: inşa/2 (10w, 5s) + yükseltme/2 (10w, 10s) = (20w, 15s)
    const hut2 = sim.place('lumberHut', { instant: true });
    game.state.resources.wood = 40;
    game.state.resources.stone = 40;
    game.state.resources.iron = 40; // (43.1) yükseltme demir ister
    cons.startProject(hut2);
    cons.completeProject(hut2);
    game.state.resources.wood = 40;
    game.state.resources.stone = 40;
    game.state.resources.iron = 40;
    const previewUpg = cons.demolishRefund(hut2);
    const wBeforeUpg = game.state.resources.wood;
    const sBeforeUpg = game.state.resources.stone;
    const demUpg = cons.demolish(hut2, { quiet: true });
    const gotUpg = { wood: game.state.resources.wood - wBeforeUpg, stone: game.state.resources.stone - sBeforeUpg };

    // Yükseltme projesi sürerken (project.kind === 'upgrade') yükseltme iadesi yine verilir
    const hut3 = sim.place('lumberHut', { instant: true });
    game.state.resources.wood = 40;
    game.state.resources.stone = 40;
    game.state.resources.iron = 40;
    const startUpg = cons.startProject(hut3);
    const upgKind = hut3.project?.kind;
    const previewUpgProj = cons.demolishRefund(hut3);
    const wBeforeUpgProj = game.state.resources.wood;
    const sBeforeUpgProj = game.state.resources.stone;
    cons.demolish(hut3, { quiet: true });
    const gotUpgProj = { wood: game.state.resources.wood - wBeforeUpgProj, stone: game.state.resources.stone - sBeforeUpgProj };

    return {
      directOk: direct.ok && eatenAfterDirect === 1,
      cooked,
      consumedUnits,
      eatenDay,
      startMendOk: startMend.ok && mendKind === 'mend',
      previewMend,
      demMendOk: demMend.ok,
      gotMend,
      previewUpg,
      demUpgOk: demUpg.ok,
      gotUpg,
      startUpgOk: startUpg.ok && upgKind === 'upgrade',
      previewUpgProj,
      gotUpgProj,
    };
  }, STEPS_PER_HOUR);
  pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
  check(
    'ECO-02 aşçı kısa yolu: preferRaw ham yiyecek tüketimi economy.eaten sayacını artırır',
    r.directOk && r.cooked > 0 && r.eatenDay === r.consumedUnits && r.eatenDay >= r.cooked,
    JSON.stringify({ directOk: r.directOk, cooked: r.cooked, consumedUnits: r.consumedUnits, eatenDay: r.eatenDay })
  );
  check(
    'NPC-01 onarımda yıkım iadesi: hasarlı oduncu kulübesinde onarım projesi varken önizleme ve iade = inşa bedelinin yarısı (10 odun, 5 taş; yükseltme iadesi yok)',
    r.startMendOk && r.demMendOk &&
      r.previewMend.wood === 10 && r.previewMend.stone === 5 &&
      r.gotMend.wood === 10 && r.gotMend.stone === 5,
    JSON.stringify({ previewMend: r.previewMend, gotMend: r.gotMend })
  );
  check(
    'NPC-01 yükseltilmiş yapı ve yükseltme projesi: yıkım önizlemesi ve iadesi yükseltmenin yarısını (toplam 20 odun, 15 taş) korur',
    r.demUpgOk && r.startUpgOk &&
      r.previewUpg.wood === 20 && r.previewUpg.stone === 15 &&
      r.gotUpg.wood === 20 && r.gotUpg.stone === 15 &&
      r.previewUpgProj.wood === 20 && r.previewUpgProj.stone === 15 &&
      r.gotUpgProj.wood === 20 && r.gotUpgProj.stone === 15,
    JSON.stringify({ previewUpg: r.previewUpg, gotUpg: r.gotUpg, previewUpgProj: r.previewUpgProj, gotUpgProj: r.gotUpgProj })
  );
  await g.browser.close();
}

const ok = report(pageErrors);
process.exit(ok ? 0 : 1);
