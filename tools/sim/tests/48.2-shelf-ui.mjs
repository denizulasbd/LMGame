// Aşama 48 (Bölüm 3) testi: başlangıç ekranı ve Ayarlar arayüzü, görünür bozuk/yeni sürüm kayıt uyarısı,
// başlangıç ekranından yedek deneme ve dosyadan yükleme, Kasabalarım (2 adımlı silme), depolama dolu metinleri,
// 1366x768 ve 390x664 ekranlarda taşma denetimi.
// Kullanım: node tools/sim/tests/48.2-shelf-ui.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 48.2
import fs from 'fs';
import os from 'os';
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const { results, check, report } = createChecks();
const pageErrors = [];

const MAIN = 'lmgame.save.v2';
const SESSION = 'lmgame.session.v2';
const SHELF_PREFIX = 'lmgame.save.town.';

async function boot(storage, viewport = { width: 1366, height: 768 }) {
  const g = await openGame({ path: '?boot', storage, viewport, randomSeed: 19 });
  await g.page.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
  await g.page.waitForTimeout(250);
  pageErrors.push(...g.errors.filter((e) => !e.startsWith('[')));
  return g;
}

// Sağlam temel kayıt üret
const seedG = await openGame({ seed: 489, life: 489 });
const goodRaw = await seedG.page.evaluate((S) => {
  window.game.state.townName = 'Gunisigi';
  window.game.state.time.day = 12;
  window.sim.step(S * 2);
  window.game.scenes.current.saves.write('main');
  return localStorage.getItem('lmgame.save.v2');
}, STEPS_PER_HOUR);
await seedG.browser.close();
const goodObj = JSON.parse(goodRaw);

// ---- g1) Başlangıç ekranında bozuk kayıt uyarısı GERÇEKTEN GÖRÜNÜR ve oradan yedek denenebilir ----
{
  const g = await boot({ [MAIN]: 'bozuk{json', [SESSION]: '' });
  // Ayrıca sağlam bir yedek koy ki başlangıç ekranından "Yeniden dene" akışını da gerçekten tıklayabilelim
  const vis = await g.page.evaluate(() => {
    const warn = document.querySelector('.title-save-warning');
    const broken = document.querySelector('.title-broken');
    const importBtn = document.querySelector('.title-import');
    const isVis = (el) => {
      if (!el || el.hidden) return false;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0 && r.width > 0 && r.height > 0;
    };
    const toastVis = [...document.querySelectorAll('.toast')].some((t) => isVis(t));
    return {
      warnVisible: isVis(warn),
      warnText: warn?.textContent ?? '',
      brokenVisible: isVis(broken),
      brokenCount: document.querySelectorAll('.title-broken-item').length,
      importVisible: isVis(importBtn),
      toastVis,
    };
  });
  check(
    'g) başlangıç ekranında bozuk kayıt uyarısı, yedek listesi ve Dosyadan yükle gerçekten görünür',
    vis.warnVisible && vis.warnText.length > 10 && vis.brokenVisible && vis.brokenCount >= 1 && vis.importVisible,
    JSON.stringify(vis)
  );

  // Başlangıç ekranındaki "Yedeklenen kayıtlar" içinden "Yeniden dene" ile kurtarılabilir yedek açılır
  await g.page.evaluate((raw) => {
    localStorage.setItem('lmgame.save.broken.main.9999999999999', raw);
    window.game.scenes.current.saves.announce();
  }, goodRaw);
  await g.page.click('.title-broken-item[data-key="lmgame.save.broken.main.9999999999999"] .title-broken-retry');
  await g.page.waitForFunction(() => window.game.state.seed === 489 && !window.game.scenes.current.attract, null, { timeout: 5000 });
  const afterRetry = await g.page.evaluate(() => ({
    seed: window.game.state.seed,
    townName: window.game.state.townName,
    attract: window.game.scenes.current.attract,
    removed: localStorage.getItem('lmgame.save.broken.main.9999999999999') === null,
  }));
  check(
    'g) başlangıç ekranından Yedeklenen kayıtlar > Yeniden dene ile kayıt açılır ve yedek temizlenir',
    afterRetry.seed === 489 && afterRetry.townName === 'Gunisigi' && afterRetry.attract === false && afterRetry.removed,
    JSON.stringify(afterRetry)
  );
  await g.browser.close();
}

// ---- g2) Daha yeni sürümden kayıt uyarısı özel metni gösterir ----
{
  const futureRaw = JSON.stringify({ ...goodObj, version: 999 });
  const g = await boot({ [MAIN]: futureRaw });
  const vis = await g.page.evaluate(() => {
    const warn = document.querySelector('.title-save-warning');
    const cs = warn ? getComputedStyle(warn) : null;
    const r = warn ? warn.getBoundingClientRect() : { width: 0, height: 0 };
    return {
      visible: Boolean(warn && !warn.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0),
      text: warn?.textContent ?? '',
    };
  });
  check(
    'g) daha yeni sürüm kaydı başlangıç ekranında tam beklenen görünür uyarıyı gösterir',
    vis.visible && vis.text === 'Bu kayıt oyunun daha yeni bir sürümüyle yapılmış; sayfayı yenileyip yeniden dene',
    JSON.stringify(vis)
  );

  // Başlangıç ekranından "Dosyadan yükle" ile dosya yüklenebilir
  const file = `${os.tmpdir()}/lmgame-48.2-title-import.json`;
  fs.writeFileSync(file, goodRaw);
  await g.page.setInputFiles('.title-import-input', file);
  await g.page.waitForFunction(() => window.game.state.seed === 489 && !window.game.scenes.current.attract, null, { timeout: 5000 });
  const imported = await g.page.evaluate(() => ({ seed: window.game.state.seed, attract: window.game.scenes.current.attract }));
  check(
    'başlangıç ekranında Dosyadan yükle çalışır ve kasabayı açar',
    imported.seed === 489 && imported.attract === false,
    JSON.stringify(imported)
  );
  await g.browser.close();
}

// ---- Kasabalarım (başlangıç ekranı + Ayarlar), 2 adımlı Sil, yeni kasaba güvencesi, Yeni Harita metni, save.js metinleri ----
{
  const shelf1 = JSON.stringify({ ...goodObj, seed: 501, lifeSeed: 501, townName: 'Camlik', time: { ...goodObj.time, day: 18 }, savedAt: Date.now() - 60000 });
  const shelf2 = JSON.stringify({ ...goodObj, seed: 502, lifeSeed: 502, townName: 'Dereboyu', time: { ...goodObj.time, day: 9 }, savedAt: Date.now() - 120000 });
  const shelf3 = JSON.stringify({ ...goodObj, seed: 503, lifeSeed: 503, townName: 'Zeytinlik', time: { ...goodObj.time, day: 25 }, savedAt: Date.now() - 180000 });
  const storage = {
    [MAIN]: goodRaw,
    [`${SHELF_PREFIX}501-501`]: shelf1,
    [`${SHELF_PREFIX}502-502`]: shelf2,
    [`${SHELF_PREFIX}503-503`]: shelf3,
  };
  const g = await boot(storage, { width: 1366, height: 768 });

  // 1) Başlangıç ekranı: Kasabalarım listesi, güvence satırı ve 1366x768 taşma kontrolü
  const titleInfo = await g.page.evaluate(() => {
    const items = [...document.querySelectorAll('.title-screen .town-shelf-item')];
    const panel = document.querySelector('.title-panel');
    const r = panel.getBoundingClientRect();
    return {
      count: items.length,
      firstText: items[0]?.textContent ?? '',
      hasButtons: Boolean(
        items[0]?.querySelector('.town-shelf-open') &&
        items[0]?.querySelector('.town-shelf-download') &&
        items[0]?.querySelector('.town-shelf-delete')
      ),
      noHorizOverflow: panel.scrollWidth <= panel.clientWidth + 1,
      fitsViewport: r.height <= window.innerHeight && r.width <= window.innerWidth,
    };
  });
  check(
    'başlangıç ekranında Kasabalarım listesi 3 raf kasabasını ad/gün/nüfus/düğmelerle gösterir ve 1366x768’de taşmaz',
    titleInfo.count === 3 && titleInfo.firstText.includes('Camlik') && titleInfo.firstText.includes('Gün 18') && titleInfo.hasButtons && titleInfo.noHorizOverflow && titleInfo.fitsViewport,
    JSON.stringify(titleInfo)
  );

  // Yeni kasaba formunda "<ad> defterinde saklanacak." güvencesi
  await g.page.click('.title-buttons .title-btn:nth-child(2)');
  const formNote = await g.page.evaluate(() => {
    const el = document.querySelector('.title-keep-note');
    return { visible: Boolean(el && !el.hidden), text: el?.textContent ?? '' };
  });
  check(
    'Yeni Kasaba Kur formunda mevcut kasabanın saklanacağı güvencesi görünür',
    formNote.visible && formNote.text === 'Gunisigi defterinde saklanacak.',
    JSON.stringify(formNote)
  );
  await g.page.click('.title-actions .title-small'); // Geri

  // 2 adımlı Sil onayı (ilk tık silmez, ikinci tık siler)
  await g.page.click('.title-screen .town-shelf-item[data-key="lmgame.save.town.502-502"] .town-shelf-delete');
  const afterStep1 = await g.page.evaluate(() => ({
    stillStored: localStorage.getItem('lmgame.save.town.502-502') !== null,
    hasConfirm: Boolean(document.querySelector('.title-screen .town-shelf-item[data-key="lmgame.save.town.502-502"] .town-shelf-delete-confirm')),
  }));
  await g.page.click('.title-screen .town-shelf-item[data-key="lmgame.save.town.502-502"] .town-shelf-delete-confirm');
  const afterStep2 = await g.page.evaluate(() => ({
    deleted: localStorage.getItem('lmgame.save.town.502-502') === null,
    count: document.querySelectorAll('.title-screen .town-shelf-item').length,
  }));
  check(
    'Sil iki adımlı onay ister: ilk tıkta silmez, onayda siler',
    afterStep1.stillStored && afterStep1.hasConfirm && afterStep2.deleted && afterStep2.count === 2,
    JSON.stringify({ afterStep1, afterStep2 })
  );

  // 390x664 dar ekranda başlangıç ekranı taşma kontrolü (bozuk kayıt uyarısı + raf kasabalarıyla birlikte)
  await g.page.setViewportSize({ width: 390, height: 664 });
  await g.page.waitForTimeout(100);
  const mobileTitle = await g.page.evaluate(() => {
    const panel = document.querySelector('.title-panel');
    const r = panel.getBoundingClientRect();
    return {
      noHorizOverflow: panel.scrollWidth <= panel.clientWidth + 1,
      fitsViewport: r.height <= window.innerHeight && r.width <= window.innerWidth,
      scrollH: panel.scrollHeight,
      clientH: panel.clientHeight,
    };
  });
  check(
    '390x664 mobil ekranda başlangıç ekranı yatay taşmaz ve dikeyde pencere içinde kalır/kayar',
    mobileTitle.noHorizOverflow && mobileTitle.fitsViewport,
    JSON.stringify(mobileTitle)
  );

  // Oyuna gir (Kaldığın Yerden Devam Et) -> Ayarlar'da Kasabalarım, Yeni Harita metni, save.js metinleri ve taşma kontrolü
  await g.page.setViewportSize({ width: 1366, height: 768 });
  await g.page.click('.title-buttons .title-btn:first-child');
  await g.page.waitForFunction(() => !window.game.scenes.current.attract, null, { timeout: 5000 });
  await g.page.evaluate(() => window.game.events.emit('ui:toggleSettings'));
  await g.page.waitForTimeout(100);
  await g.page.click('.settings-new');
  const settingsDesktop = await g.page.evaluate(async () => {
    const { SAVE_TEXT } = await import('/src/data/save.js');
    const panel = document.querySelector('.settings-panel');
    const r = panel.getBoundingClientRect();
    const items = [...panel.querySelectorAll('.town-shelf-item')];
    const confirmText = panel.querySelector('.settings-confirm .settings-note')?.textContent ?? '';
    const activeListed = items.some((n) => n.dataset.key === 'lmgame.save.town.489-489');
    return {
      shelfCount: items.length,
      activeListed,
      confirmText,
      noHorizOverflow: panel.scrollWidth <= panel.clientWidth + 1,
      fitsViewport: r.height <= window.innerHeight && r.width <= window.innerWidth,
      writeFailed: SAVE_TEXT.writeFailed,
      manualWriteFailed: SAVE_TEXT.manualWriteFailed,
    };
  });
  const textsClean =
    !/tarayıcı verilerini|el kayıt/i.test(settingsDesktop.writeFailed) &&
    !/tarayıcı verilerini|el kayıt/i.test(settingsDesktop.manualWriteFailed) &&
    /dosya olarak indir/i.test(settingsDesktop.writeFailed) &&
    /Kasabalarım/i.test(settingsDesktop.writeFailed) &&
    /dosya olarak indir/i.test(settingsDesktop.manualWriteFailed) &&
    /Kasabalarım/i.test(settingsDesktop.manualWriteFailed);
  check(
    'Ayarlar’da ortak Kasabalarım listesi görünür (etkin kasaba listede yok), Yeni Harita onayı gerçeği söyler, 1366x768’de taşmaz',
    settingsDesktop.shelfCount === 2 && !settingsDesktop.activeListed && settingsDesktop.confirmText.includes('saklanacak') && settingsDesktop.noHorizOverflow && settingsDesktop.fitsViewport,
    JSON.stringify(settingsDesktop)
  );
  check(
    'depolama dolu metinleri tarayıcı verilerini temizlemeyi asla önermez; dosya indirmeyi ve Kasabalarım’ı önerir',
    textsClean,
    JSON.stringify({ w: settingsDesktop.writeFailed, m: settingsDesktop.manualWriteFailed })
  );

  // 390x664 dar ekranda Ayarlar penceresi taşma kontrolü
  await g.page.setViewportSize({ width: 390, height: 664 });
  await g.page.waitForTimeout(100);
  const settingsMobile = await g.page.evaluate(() => {
    const panel = document.querySelector('.settings-panel');
    const r = panel.getBoundingClientRect();
    return {
      noHorizOverflow: panel.scrollWidth <= panel.clientWidth + 1,
      fitsViewport: r.height <= window.innerHeight && r.width <= window.innerWidth,
    };
  });
  check(
    '390x664 mobil ekranda Ayarlar penceresi yatay taşmaz ve dikeyde pencere içinde sığar/kayar',
    settingsMobile.noHorizOverflow && settingsMobile.fitsViewport,
    JSON.stringify(settingsMobile)
  );

  await g.browser.close();
}

const ok = report(pageErrors);
process.exit(ok ? 0 : 1);
