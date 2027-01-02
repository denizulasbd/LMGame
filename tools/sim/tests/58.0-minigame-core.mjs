// Aşama 58.0 testi: şenlik oyununun ortak altyapısı. Davet ("Katıl"), atlama (Atla / Esc), kasabanın durması, hız ve kamera,
// kayıt, kare hızından bağımsızlık, klavye, sekme / ekran dönmesi, az hareket ve 4x hızda davetin yetişmesi.
// Kullanım: node tools/sim/tests/58.0-minigame-core.mjs [--verbose]
import { createChecks } from '../lib.mjs';
import { openFestival, clickJoin, runUntilOpen, runUntilStar, frames, simState, canvasPoint, toucher, layout } from '../minigame-lib.mjs';

const { results, report } = createChecks();
const all = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const done = async ({ browser, errors }) => { await browser.close(); all.push(...errors); };

/** Davet: kart, düğmeler; basılmazsa hiçbir şey açılmaz; yarışma kendi kuralıyla biter, düğme kalkar. */
async function invite() {
  const o = await openFestival();
  const { page } = o;
  const card = await page.evaluate(() => {
    const c = game.scenes.current.storyDirector.visible.find((x) => x.event === 'festival:started');
    const root = c && document.querySelector(`.story-card[data-uid="${c.uid}"]`);
    return { buttons: root ? [...root.querySelectorAll('.story-btn')].filter((b) => !b.hidden).map((b) => b.textContent) : [] };
  });
  check('58.0: şenlik kartında "İzle"nin yanında "Katıl" var', card.buttons.join() === 'İzle,Katıl', card.buttons.join());
  const passed = await page.evaluate(() => {
    let n = 0;
    let opened = false;
    while (!game.state.festivalScene?.run?.star && n++ < 30000) { game.update(1 / 60); if (n % 6 === 0) game.ui.render(); opened ||= Boolean(game.scenes.current.minigame.session); }
    game.ui.render();
    const run = game.state.festivalScene.run;
    return { opened, star: Boolean(run.star), play: run.play ?? null, waited: run.w ?? 0, button: [...document.querySelectorAll('.story-second')].some((b) => !b.hidden) };
  });
  check('58.0: basılmazsa oyun kendiliğinden açılmaz; yarışma biter ve "Katıl" kalkar', !passed.opened && passed.star && !passed.play && !passed.button, JSON.stringify(passed));
  check('58.0: davet zaten uzun görünüyorsa (1x) şenliğe dokunulmaz', passed.waited === 0, `${passed.waited.toFixed(1)} oyun dakikası`);
  await done(o);
}

/** Katıl → yer ayrılır, yarışma perdesinde açılır; kasaba, hız ve kamera durur; Atla tek dokunuşta kapatır; sonuç eski kuralla. */
async function joinAndSkip() {
  const o = await openFestival();
  const { page } = o;
  await clickJoin(page);
  const reserved = await page.evaluate(() => { game.ui.render(); const b = [...document.querySelectorAll('.story-second')].find((x) => !x.hidden); return { open: Boolean(game.scenes.current.minigame.session), text: b?.textContent, disabled: b?.disabled }; });
  check('58.0: yarışmadan önce basılınca yer ayrılır ("Yerin hazır ✓"), oyun hemen açılmaz', !reserved.open && reserved.text === 'Yerin hazır ✓' && reserved.disabled, JSON.stringify(reserved));
  await page.evaluate(() => { game.state.time.speed = 2; });
  const opened = await runUntilOpen(page);
  const frozen = await page.evaluate(() => {
    const st = game.state;
    const sc = game.scenes.current;
    const snap = () => JSON.stringify([st.totalMinutes, st.time.speed, st.time.paused, sc.camera.x, sc.camera.y, sc.camera.zoom]);
    const a = snap();
    for (let i = 0; i < 600; i++) game.update(1 / 60);
    return { same: a === snap(), a, b: snap(), act: st.festivalScene.run.k };
  });
  check('58.0: yarışma başlarken oyun açılır; açıkken kasaba saati, hız ve kamera değişmez', opened && frozen.same, JSON.stringify(frozen));
  await page.evaluate(() => window.__frame(16));
  const t0 = Date.now();
  await page.locator('.minigame-skip').click();
  const closed = await page.evaluate(() => { game.ui.render(); return { hidden: document.querySelector('.minigame-screen').hidden, session: Boolean(game.scenes.current.minigame.session), speed: game.state.time.speed, paused: game.state.time.paused, play: game.state.festivalScene.run.play ?? null }; });
  check('58.0: "Atla" tek dokunuşla (1 sn içinde) kapatır; hız eskisi gibi, sonuç yazılmaz', Date.now() - t0 < 1000 && closed.hidden && !closed.session && closed.speed === 2 && !closed.paused && !closed.play, JSON.stringify(closed));
  const star = await runUntilStar(page);
  check('58.0: atlanan yarışma kendi kuralıyla biter', star && (await page.evaluate(() => !game.state.festivalScene.run.play)), JSON.stringify(star));
  await done(o);
}

/** Yarışma sürerken basmak hemen açar; Esc kapatır; Boşluk duraklatmaz. */
async function duringContest() {
  const o = await openFestival();
  const { page } = o;
  await page.evaluate(() => { const run = game.state.festivalScene.run; let n = 0; while (n++ < 30000) { game.update(1 / 60); const s = game.scenes.current.festivalScene.stage; if (s?.info?.i === 1 && s.info.t > 0.32) break; } });
  await clickJoin(page);
  const now = await page.evaluate(() => { game.ui.render(); return Boolean(game.scenes.current.minigame.session); });
  check('58.0: yarışma sürerken basılınca oyun hemen açılır', now);
  await frames(page, 500);
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  const r = await page.evaluate(() => { game.update(1 / 60); game.ui.render(); return { open: Boolean(game.scenes.current.minigame.session), paused: game.state.time.paused }; });
  check('58.0: Esc kapatır; oyundaki Boşluk kasabayı duraklatmaz', !r.open && !r.paused, JSON.stringify(r));
  await done(o);
}

/** Oyun açıkken kaydet-aç: kasaba sağlam açılır, oyun yok, yarışma kendi sonucuna gider. Oynanan sonuç kayıtta kalır (≤300 bayt). */
async function save() {
  const o = await openFestival();
  const { page } = o;
  await clickJoin(page);
  await runUntilOpen(page);
  await frames(page, 2000);
  const r = await page.evaluate(async () => {
    const { CONFIG } = await import('/src/config.js');
    const snap = JSON.stringify({ ...game.scenes.current.saves.snapshot(), version: CONFIG.SAVE_VERSION, savedAt: Date.now() });
    const version = CONFIG.SAVE_VERSION;
    localStorage.setItem('lmgame.save.v2', snap);
    game.events.emit('ui:load');
    const m = game.ui.components.find((c) => c.stage && c.bubbles);
    m.clock = () => window.__clock;
    for (let i = 0; i < 10; i++) { game.update(1 / 60); game.ui.render(); }
    const st = game.state;
    let n = 0;
    while (!st.festivalScene?.run?.star && st.events.festival.active && n++ < 30000) game.update(1 / 60);
    return { version, open: Boolean(game.scenes.current.minigame.session), hidden: document.querySelector('.minigame-screen').hidden, star: Boolean(st.festivalScene?.run?.star), paused: st.time.paused };
  });
  check('58.0: oyun açıkken kayıt: kasaba açılınca oyun yok, yarışma kendi sonucuna gider (SAVE_VERSION 43)', r.version === 43 && !r.open && r.hidden && r.star && !r.paused, JSON.stringify(r));
  await done(o);

  const p = await openFestival();
  await clickJoin(p.page);
  await runUntilOpen(p.page);
  await frames(p.page, 31000, 100);
  const kept = await p.page.evaluate(async () => {
    const { sanitizeFestivalScene } = await import('/src/systems/FestivalScene.js');
    const raw = JSON.parse(JSON.stringify(game.state.festivalScene));
    const back = sanitizeFestivalScene(raw);
    return { play: back.run.play, bytes: new Blob([JSON.stringify({ play: back.run.play, w: back.run.w })]).size, bad: sanitizeFestivalScene({ run: { ...raw.run, play: { w: 'x', n: -1 } } }).run.play ?? null };
  });
  check('58.0: oyunun sonucu kayıtta kalır, yeni alanlar 300 baytı geçmez, bozuk değer atılır', kept.play && kept.bytes <= 300 && kept.bad === null, JSON.stringify(kept));
  await done(p);
}

/** Aynı hamleler 30, 60 ve 120 karede aynı sonucu verir (klavyeyle oynanır). */
async function frameRates() {
  const moves = [[1500, 'ArrowLeft', 500], [2600, 'ArrowRight', 900], [4200, 'ArrowLeft', 300], [5600, 'ArrowRight', 200], [7000, 'ArrowLeft', 700], [9500, 'ArrowRight', 1100], [12000, 'ArrowLeft', 900], [15000, 'ArrowRight', 400]];
  const out = [];
  for (const fps of [30, 60, 120]) {
    const o = await openFestival({ fresh: fps === 30 });
    const { page } = o;
    await clickJoin(page);
    await runUntilOpen(page);
    let at = 0;
    const to = async (ms) => { await frames(page, ms - at, 1000 / fps); at = ms; };
    for (const [t, key, hold] of moves) {
      await to(t);
      await page.keyboard.down(key);
      await to(t + hold);
      await page.keyboard.up(key);
    }
    await to(18000);
    const mid = await simState(page);
    await to(24000);
    const end = await page.evaluate(() => { const { w, g, n, h } = game.state.festivalScene.run.play ?? {}; return { w, g, n, h }; });
    out.push({ mid: [mid.t.toFixed(3), mid.x.toFixed(2), mid.caught], end });
    await done(o);
  }
  check('58.0: klavyeyle aynı hamle 30 / 60 / 120 karede aynı sonucu verir', out[0].end && out.every((x) => JSON.stringify(x) === JSON.stringify(out[0])), JSON.stringify(out));
  check('58.0: klavyeyle oynanır (ok tuşları sepeti yürütür, çiçek toplanır)', out[0].mid[2] > 0, JSON.stringify(out[0]));
}

/** Gerçek dokunma olayları; sekme gizlenince ve ekran dönünce oyun durur, sonra sürer; az harekette de çizilir. */
async function touchAndPause() {
  const o = await openFestival({ view: [390, 664], fresh: true });
  const { page } = o;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const touch = await toucher(page);
  await clickJoin(page);
  await runUntilOpen(page);
  await frames(page, 500);
  const start = await canvasPoint(page, 100, 150);
  const left = await canvasPoint(page, 30, 150);
  await touch.start(start.x, start.y);
  await touch.move(left.x, left.y);
  await frames(page, 1500);
  const moved = await simState(page);
  await touch.end();
  check('58.0: parmakla sürüklenince sepet parmağı izler', moved.touched && Math.abs(moved.x - 30) < 4, JSON.stringify(moved));
  const hidden = await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    const m = game.ui.components.find((c) => c.stage && c.bubbles);
    const a = m.sim.t;
    for (let i = 0; i < 120; i++) window.__frame(100);
    const b = m.sim.t;
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
    for (let i = 0; i < 10; i++) window.__frame(100);
    return { a, b, c: m.sim.t };
  });
  check('58.0: sekme gizliyken oyun durur, dönünce kaldığı yerden sürer', hidden.a === hidden.b && hidden.c > hidden.b && hidden.c - hidden.b < 1.1, JSON.stringify(hidden));
  const t1 = (await simState(page)).t;
  await page.setViewportSize({ width: 664, height: 390 });
  await page.waitForFunction(() => window.innerWidth === 664);
  await page.waitForTimeout(100);
  await frames(page, 500);
  const t2 = (await simState(page)).t;
  await frames(page, 1200);
  const t3 = (await simState(page)).t;
  check('58.0: ekran dönünce oyun kısa süre durur, sonra sürer', t2 - t1 < 0.05 && t3 > t2 + 0.3, JSON.stringify({ t1, t2, t3 }));
  const land = await layout(page);
  check('58.0: yatay telefonda pencere taşmaz; "Atla" en az 44 piksel', land.ok, JSON.stringify(land));
  await done(o);
}

/** Yavaş telefon: tek çizime dört adım düşse de (15 kare/sn) davet aynı süre basılabilir. */
async function slowFrames() {
  const seconds = async (perFrame) => {
    const o = await openFestival({ golden: true });
    const s = await o.page.evaluate(async (per) => {
      const { actAt } = await import('/src/systems/FestivalScene.js');
      game.state.time.speed = 4;
      const visible = () => [...document.querySelectorAll('.story-second')].some((b) => !b.hidden && !b.disabled && b.offsetParent);
      let n = 0;
      game.ui.render();
      while (visible() && n < 60 * 20) { for (let i = 0; i < per; i++, n++) game.update(1 / 60); game.ui.render(); }
      const button = n / 60;
      const waited = game.state.festivalScene.run?.w ?? 0;
      // davet hiç basılmadan geçti: kalan perdeler yine de oynanır
      const acts = {};
      while (game.state.events.festival.active && n++ < 60 * 90) {
        game.update(1 / 60);
        const run = game.state.festivalScene?.run;
        const info = run && actAt(run, game.state.totalMinutes);
        if (info) acts[info.act.key] = (info.end - info.start) / (run.e - run.s) / info.act.share;
        if (n % per === 0) game.ui.render();
      }
      return { button, acts, waited };
    }, perFrame);
    await done(o);
    return s;
  };
  const [fluent, slow] = [await seconds(1), await seconds(4)];
  check('58.0: davet süresi kare hızına bağlı değil (60 ve 15 kare/sn, 4x panayır)', fluent.button >= 5 && slow.button >= 5 && Math.abs(fluent.button - slow.button) < 0.4, `${fluent.button.toFixed(2)} sn ve ${slow.button.toFixed(2)} sn`);
  check('58.0: davet kısa kalacaksa (4x panayır) toplanma uzar, en çok 3 gerçek saniye', fluent.waited > 0 && fluent.waited <= 3 * 16 + 1, `${fluent.waited.toFixed(1)} oyun dakikası`);
  check('58.0: "Katıl"a basılmasa da bütün perdeler oynanır, her biri süresinin en az yarısı kadar', ['race', 'halay', 'finale'].every((k) => fluent.acts[k] >= 0.5), JSON.stringify(fluent.acts));
}

/** Yarışma kurulamazsa (oynayacak kimse yok) tek bir kısa not çıkar, davet kalkar; kasaba sürer. */
async function missed() {
  const o = await openFestival();
  const { page } = o;
  await page.evaluate(() => { game.scenes.current.festivalScene.lineup = () => null; window.__toasts = 0; window.__off = game.events.on('toast', ({ text }) => { if (text.startsWith('Yarışma bu kez')) window.__toasts++; }); });
  await clickJoin(page);
  const r = await page.evaluate(() => {
    let n = 0;
    while (window.__toasts === 0 && n++ < 30000) { game.update(1 / 60); if (n % 6 === 0) game.ui.render(); }
    for (let i = 0; i < 600; i++) { game.update(1 / 60); if (i % 6 === 0) game.ui.render(); }
    game.ui.render();
    const out = { toasts: window.__toasts, open: Boolean(game.scenes.current.minigame.session), button: [...document.querySelectorAll('.story-second')].some((b) => !b.hidden) };
    window.__off();
    delete game.scenes.current.festivalScene.lineup;
    return out;
  });
  check('58.0: yarışma kurulamazsa davet kalkar, not bir kez çıkar, oyun açılmaz', r.toasts === 1 && !r.open && !r.button, JSON.stringify(r));
  await done(o);
}

/** 4x hızda panayırda: "Katıl" gerçek zamanda yeterince ekranda kalır. */
async function fast() {
  const o = await openFestival({ golden: true, fresh: true });
  const { page } = o;
  await page.evaluate(() => { game.state.time.speed = 4; game.loop.start(); });
  const ms = await page.evaluate(async () => {
    const t0 = performance.now();
    const visible = () => [...document.querySelectorAll('.story-second')].some((b) => !b.hidden && !b.disabled && b.offsetParent);
    await new Promise((res) => { const tick = () => (visible() && performance.now() - t0 < 20000 ? requestAnimationFrame(tick) : res()); tick(); });
    return performance.now() - t0;
  });
  await page.evaluate(() => game.loop.stop());
  check('58.0: 4x hızda panayırda "Katıl" en az 5 gerçek saniye basılabilir', ms >= 5000, `${Math.round(ms)} ms`);
  await done(o);
}

await invite();
await joinAndSkip();
await duringContest();
await save();
await frameRates();
await touchAndPause();
await fast();
await slowFrames();
await missed();
check('58.0: sayfa hatası ve uyarı yok', all.length === 0, all.slice(0, 3).join(' | '));
process.exit(report(all) ? 0 : 1);
