// (58) Şenlik oyunu testlerinin ortak hazırlığı: şenlikli kasaba, "Katıl"a gerçek tıklama, denetimli saatle kare sürme, gerçek tuş ve
// dokunma olayları. Saat: pencerenin `clock`'u yerine test saati konur; her kare game.ui.render() ile çizilir (oyun döngüsü durmuştur).
import { festivalTown, openTownPage } from './scene53.mjs';

/** Oyun penceresi bileşeni. */
export const MODAL = "game.ui.components.find((c) => c.stage && c.bubbles)";

export async function openFestival({ view = [1000, 640], season = 'spring', golden = false, people = 18, cramped = false, fresh = false, town = null } = {}) {
  const opened = await openTownPage({ view, fresh });
  const { page } = opened;
  if (town) await town(page);
  else await festivalTown(page, { people, season, golden, cramped });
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
export async function clickJoin(page, { touch = false } = {}) {
  await page.evaluate(() => { game.update(1 / 60); game.ui.render(); });
  const button = page.locator('.story-second:visible').first();
  await (touch ? button.tap({ timeout: 5000 }) : button.click({ timeout: 5000 }));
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

/** Girdi: 'mouse' gerçek fare, 'touch' gerçek dokunma olayları (ikisi de tarayıcıda pointer olayı olur). */
export async function inputs(page, kind = 'mouse') {
  if (kind === 'touch') {
    const t = await toucher(page);
    let held = false;
    return {
      kind,
      async tap(x, y) { await t.tap(x, y); },
      async drag(x, y) { if (!held) { held = true; await t.start(x, y); } await t.move(x, y); },
      async release() { if (held) { held = false; await t.end(); } },
    };
  }
  let held = false;
  return {
    kind,
    async tap(x, y) { await page.mouse.click(x, y); },
    async drag(x, y) { await page.mouse.move(x, y); if (!held) { held = true; await page.mouse.down(); } },
    async release() { if (held) { held = false; await page.mouse.up(); } },
  };
}

const button = async (page, input) => {
  const b = await page.locator('.minigame-action:visible').first().boundingBox();
  if (b) await input.tap(b.x + b.width / 2, b.y + b.height / 2);
};

/**
 * Üç yapay oyuncu: 'good' gördüğüne hemen ve doğru karşılık verir, 'mid' gecikir ve yarısını kaçırır, 'none' hiç basmaz.
 * Yalnızca ekranda görünen bilgiyi (sim.debug) kullanır ve gerçek olaylar gönderir. `shot(page)`: oyunun ortasında bir kez.
 * Dönüş: { play, tell, reactions, steps }.
 */
export async function playBot(page, key, level, { input = null, shot = null, shotAt = 6 } = {}) {
  const io = input ?? (await inputs(page));
  const at = async (x, y) => canvasPoint(page, x, y);
  const tapAt = async (x, y) => { const p = await at(x, y); await io.tap(p.x, p.y); };
  const STEP = 50;
  let s = await simState(page);
  let shotDone = false;
  let i = 0;
  let lastBeat = -1;
  let lifted = [];
  let liftedAt = -9;
  let seen = {};
  let lastTap = -9;
  if (level === 'none') {
    // Hiç basmayan: süre akar (oyunun ortasında görüntü istenirse orada durulur)
    if (shot) { await frames(page, shotAt * 1000, 100); await shot(page); }
    // Sonuç ekranı 5 sn sonra kendiliğinden kapanır: oyun biter bitmez dur
    for (let k = 0; k < 80 && (s = await simState(page))?.phase === 'play'; k++) await frames(page, 500, 100);
  }
  while (s && s.phase === 'play' && !s.over && i++ < 900) {
    {
      if (key === 'flower') {
        const air = (s.air ?? []).filter((f) => !f.bee && f.y < 134).sort((a, b) => b.y - a.y);
        const bees = (s.air ?? []).filter((f) => f.bee && f.y > 90);
        if ((level === 'good' || i % 14 === 0) && (air.length || !s.touched)) {
          let x = air[0]?.x ?? 100;
          if (level === 'mid') x += i % 28 === 0 ? 26 : 0;
          if (level === 'good') for (const b of bees) if (Math.abs(b.x - x) < 14 && Math.abs(b.y - 125) < 25) x = b.x + (x > b.x ? 18 : -18);
          const p = await at(Math.max(8, Math.min(192, x)), 148);
          await io.drag(p.x, p.y);
        }
      } else if (key === 'tug') {
        const k = s.beats.findIndex((b) => Math.abs(s.t - b) < 0.06);
        if (k >= 0 && k !== lastBeat && s.judged[k] === null) {
          lastBeat = k;
          if (level === 'good' || k % 2 === 0) await button(page, io);
        }
      } else if (key === 'pumpkin') {
        const count = level === 'good' ? s.weights.length : Math.min(2, s.weights.length);
        if (s.chosen === null && s.t - liftedAt > (level === 'good' ? 1.6 : 4)) {
          if (lifted.length < count) {
            const k = lifted.length;
            await tapAt(s.xs[k], 126);
            lifted.push(k);
            liftedAt = s.t;
          } else {
            const best = [...lifted].sort((a, b) => s.sags[b] - s.sags[a])[0];
            if (s.lifted !== best) { await tapAt(s.xs[best], 126); liftedAt = s.t - 1; }
            else await button(page, io);
          }
        }
      } else if (key === 'snowball' && s.up) {
        const wait = level === 'good' ? 0.66 : 2.2;
        if (s.t - lastTap >= wait) {
          const target = s.up.filter((u) => u.left > 0.45).sort((a, b) => b.left - a.left)[0];
          if (target) { await tapAt(target.x + (level === 'mid' && i % 3 === 0 ? 24 : 0), target.y); lastTap = s.t; }
          else if (s.hat && level === 'good' && s.t - lastTap > 1.2) { await tapAt(s.hat.x, s.hat.y); lastTap = s.t; }
        }
      } else if (key === 'snowball' && s.spots) {
        if (s.t - lastTap >= (level === 'good' ? 0.8 : 3.5)) {
          let k = level === 'good' ? s.spots.findIndex((p) => p.peek && !p.found) : -1;
          if (k < 0 && (level === 'mid' || s.t > 9)) k = s.spots.findIndex((p, n) => !p.found && !seen[n]);
          if (k >= 0) { seen[k] = true; lastTap = s.t; await tapAt(s.spots[k].x, s.spots[k].y - 10); }
        }
      }
    }
    await frames(page, STEP);
    s = await simState(page);
    if (shot && !shotDone && s && s.t >= shotAt) { shotDone = true; await shot(page); }
  }
  await io.release();
  await frames(page, 100);
  const out = await page.evaluate((expr) => {
    const m = eval(expr);
    const run = game.state.festivalScene.run;
    return {
      phase: m.phase, play: run.play ?? null,
      tell: document.querySelector('.minigame-tell')?.textContent ?? '',
      reactions: [...document.querySelectorAll('.minigame-reaction')].map((n) => n.textContent),
    };
  }, MODAL);
  return { ...out, steps: i };
}

/**
 * Pencere ekrana sığıyor mu: kutu, tuval, "Atla" ve oyun düğmeleri görünür alanda; dokunma hedefleri en az 44 piksel; yazılar kesilmiyor;
 * baloncuklar sahnenin içinde; kutu kaydırma istemiyor.
 */
export const layout = (page) => page.evaluate(() => {
  const inside = (r, o = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }) => r.left >= o.left - 0.5 && r.top >= o.top - 0.5 && r.right <= o.right + 0.5 && r.bottom <= o.bottom + 0.5;
  const rect = (q) => document.querySelector(q)?.getBoundingClientRect();
  const box = document.querySelector('.minigame-box');
  const stage = rect('.minigame-stage');
  const canvas = rect('.minigame-canvas');
  const targets = [...document.querySelectorAll('.minigame-skip, .minigame-action')].filter((n) => n.offsetParent);
  const texts = [...box.querySelectorAll('.minigame-title, .minigame-hint, .minigame-note, .minigame-tell, .minigame-reaction, .minigame-bubble, .hud-btn')].filter((n) => n.offsetParent);
  const clipped = texts.filter((n) => n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 2).map((n) => n.textContent.slice(0, 30));
  const bubbles = [...document.querySelectorAll('.minigame-bubble')].filter((n) => !inside(n.getBoundingClientRect(), stage)).map((n) => n.textContent);
  const bad = {
    box: !inside(box.getBoundingClientRect()), canvas: !inside(canvas), scroll: box.scrollHeight > box.clientHeight + 1,
    targets: targets.filter((n) => { const r = n.getBoundingClientRect(); return !inside(r) || r.width < 44 || r.height < 44; }).map((n) => n.textContent + ' ' + JSON.stringify(n.getBoundingClientRect())),
    clipped, bubbles, small: canvas.width < 240,
  };
  const ok = !bad.box && !bad.canvas && !bad.scroll && !bad.targets.length && !bad.clipped.length && !bad.bubbles.length && !bad.small;
  const at = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round);
  return { ok, view: `${innerWidth}x${innerHeight}`, canvas: [Math.round(canvas.width), Math.round(canvas.height)], ...(ok ? {} : { ...bad, at: { box: at(box.getBoundingClientRect()), canvas: at(canvas), screen: at(rect('.minigame-screen')) } }) };
});

export const VIEWS = [[390, 664], [360, 640], [664, 390], [1280, 800]];
