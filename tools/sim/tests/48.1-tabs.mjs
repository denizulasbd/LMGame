// Aşama 48 (Bölüm 2) testi: iki sekme koruması, devir sırasında ilerleme korunması, Burada sürdür, başlangıç ekranı, BroadcastChannel yokluğu, bfcache.
// Kullanım: node tools/sim/tests/48.1-tabs.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 48.1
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

// ---- f) İki sekme: (1) ilk sekmedeki kaydedilmemiş ilerleme ikinci sekme açılınca kaybolmaz, (2) ikinci sekme ilerler, ilk sekme en son kapanır ----
{
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p1 = await context.newPage();
  const e1 = attachErrors(p1);
  await p1.goto(`${BASE_URL}/?seed=487&life=487`);
  await p1.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
  await p1.evaluate((S) => {
    window.game.loop.stop();
    window.game.state.time.speed = 4;
    window.game.state.townName = 'IkiliSekme';
    window.game.state.resources.gold = 777;
    // Kaydedilmemiş ilerleme: saat 06:00'dan 11:00'a ilerle, hani ne main ne session yazıldı
    for (let i = 0; i < S * 5; i++) window.game.update(1 / 60);
  }, STEPS_PER_HOUR);
  const p1State = await p1.evaluate(() => ({
    day: window.game.state.time.day,
    hour: window.game.state.time.hour,
    gold: window.game.state.resources.gold,
    hasSessionBefore: localStorage.getItem('lmgame.session.v2') !== null,
  }));

  // İkinci sekme aynı tarayıcı bağlamında açılır
  const p2 = await context.newPage();
  const e2 = attachErrors(p2);
  await p2.goto(`${BASE_URL}/?boot`);
  await p2.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
  await p2.waitForTimeout(250);
  const p2AfterOpen = await p2.evaluate(() => ({
    seed: window.game.state.seed,
    day: window.game.state.time.day,
    hour: window.game.state.time.hour,
    gold: window.game.state.resources.gold,
    attract: window.game.scenes.current.attract,
  }));
  const p1Overlay = await p1.evaluate(() => {
    const box = document.querySelector('.tab-takeover');
    const btn = document.querySelector('.tab-takeover-btn');
    return {
      visible: Boolean(box && !box.hidden && getComputedStyle(box).display !== 'none'),
      text: box?.textContent ?? '',
      hasBtn: Boolean(btn && btn.textContent.includes('Burada sürdür')),
    };
  });

  check(
    'f1) ilk sekmede kaydedilmemiş ilerleme varken ikinci sekme açılınca ilerleme kaybolmaz',
    !p1State.hasSessionBefore &&
      p2AfterOpen.seed === 487 &&
      p2AfterOpen.attract === false &&
      p2AfterOpen.hour >= p1State.hour &&
      p2AfterOpen.gold === 777,
    JSON.stringify({ p1State, p2AfterOpen })
  );
  check(
    'f1) eski sekme durur ve "Oyun başka bir sekmede açık" ile "Burada sürdür" gösterir',
    p1Overlay.visible && p1Overlay.text.includes('Oyun başka bir sekmede açık') && p1Overlay.hasBtn,
    JSON.stringify(p1Overlay)
  );

  // İkinci sekme ilerler (Gün 3, altın 999+), sonra kapanır; ilk sekme EN SON kapanır
  const p2Final = await p2.evaluate((S) => {
    window.game.loop.stop();
    window.game.state.time.speed = 4;
    window.game.state.time.day = 3;
    window.game.state.resources.gold = 999;
    for (let i = 0; i < S * 2; i++) window.game.update(1 / 60);
    return { day: window.game.state.time.day, gold: window.game.state.resources.gold };
  }, STEPS_PER_HOUR);
  await p2.close({ runBeforeUnload: true });
  await p1.waitForTimeout(100);
  // İlk sekme en son kapanır (eski hâlini yazmamalı!)
  await p1.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('beforeunload'));
  });
  await p1.close({ runBeforeUnload: true });

  // Yeniden açılışta ilerleme ikinci sekmedekidir
  const p3 = await context.newPage();
  const e3 = attachErrors(p3);
  await p3.goto(`${BASE_URL}/?boot`);
  await p3.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
  const p3State = await p3.evaluate(() => ({
    seed: window.game.state.seed,
    day: window.game.state.time.day,
    gold: window.game.state.resources.gold,
    attract: window.game.scenes.current.attract,
  }));
  check(
    'f2) ikinci sekme ilerler, ilk sekme en son kapanır; yeniden açılışta ilerleme ikinci sekmedekidir',
    p3State.seed === 487 && p3State.day === p2Final.day && p3State.gold === p2Final.gold && p3State.attract === false,
    JSON.stringify({ p2Final, p3State })
  );

  // "Burada sürdür" düğmesi: p4 açılır ve ilerler, p3 "Burada sürdür" deyince p4'ün ilerlemesini alır
  const p4 = await context.newPage();
  const e4 = attachErrors(p4);
  await p4.goto(`${BASE_URL}/?boot`);
  await p4.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
  await p4.evaluate(() => {
    window.game.loop.stop();
    window.game.state.time.day = 5;
    window.game.state.resources.gold = 1234;
  });
  await p3.waitForFunction(() => {
    const b = document.querySelector('.tab-takeover');
    return b && !b.hidden;
  }, null, { timeout: 5000 });
  await p3.click('.tab-takeover-btn');
  await p3.waitForFunction(() => window.game.state.resources.gold === 1234 && document.querySelector('.tab-takeover')?.hidden === true, null, { timeout: 5000 });
  const afterResume = await p3.evaluate(() => ({ day: window.game.state.time.day, gold: window.game.state.resources.gold }));
  const p4Overlay = await p4.evaluate(() => Boolean(document.querySelector('.tab-takeover') && !document.querySelector('.tab-takeover').hidden));
  check(
    'Burada sürdür: en yeni kaydı açar, bu sekmeyi etkin yapar, öteki sekmeyi durdurur',
    afterResume.day === 5 && afterResume.gold === 1234 && p4Overlay,
    JSON.stringify({ afterResume, p4Overlay })
  );

  pageErrors.push(...e1, ...e2, ...e3, ...e4);
  await browser.close();
}

// ---- Başlangıç ekranı sahiplik almaz + BroadcastChannel yokken oyun açılır + bfcache (pageshow persisted) ----
{
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const pTitle = await context.newPage();
  const eTitle = attachErrors(pTitle);
  await pTitle.goto(`${BASE_URL}/?boot`);
  await pTitle.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
  const titleInfo = await pTitle.evaluate(() => ({
    attract: window.game.scenes.current.attract,
    owner: localStorage.getItem('lmgame.tab.owner'),
  }));
  check(
    'başlangıç ekranındaki arka plan kasabası sahiplik almaz',
    titleInfo.attract === true && titleInfo.owner === null,
    JSON.stringify(titleInfo)
  );
  await pTitle.close();

  // BroadcastChannel olmadan oyun açılır ve kaydeder
  const pNoBc = await context.newPage();
  const eNoBc = attachErrors(pNoBc);
  await pNoBc.addInitScript(() => {
    try { delete window.BroadcastChannel; } catch { window.BroadcastChannel = undefined; }
  });
  await pNoBc.goto(`${BASE_URL}/?seed=488&life=488`);
  await pNoBc.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 10000 });
  const noBcOk = await pNoBc.evaluate(() => {
    window.game.loop.stop();
    const saved = window.game.scenes.current.saves.write('main');
    return { seed: window.game.state.seed, saved, hasBc: typeof window.BroadcastChannel === 'function' };
  });
  check(
    'BroadcastChannel yoksa oyun yine sorunsuz açılır ve kaydeder',
    noBcOk.seed === 488 && noBcOk.saved === true && !noBcOk.hasBc,
    JSON.stringify(noBcOk)
  );

  // bfcache dönüşü (pageshow persisted=true): başka sekme sahipse yazmaz ve uyarı gösterir
  const bfRes = await pNoBc.evaluate(() => {
    localStorage.setItem('lmgame.tab.owner', JSON.stringify({ id: 'baska-sekme', ts: Date.now() }));
    const ev = new Event('pageshow');
    Object.defineProperty(ev, 'persisted', { value: true });
    window.dispatchEvent(ev);
    const wrote = window.game.scenes.current.saves.persistSession();
    const box = document.querySelector('.tab-takeover');
    return { wrote, overlayVisible: Boolean(box && !box.hidden) };
  });
  check(
    'bfcache dönüşünde (pageshow persisted) başka sekme sahipse durur ve yazmaz',
    bfRes.wrote === false && bfRes.overlayVisible === true,
    JSON.stringify(bfRes)
  );

  pageErrors.push(...eTitle, ...eNoBc);
  await browser.close();
}

const ok = report(pageErrors);
process.exit(ok ? 0 : 1);
