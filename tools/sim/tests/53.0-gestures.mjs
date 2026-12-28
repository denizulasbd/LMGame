// Aşama 53.0 testi: hareket kareleri (sevinç, alkış, dans, halay, eğilme...) bütün görünüşlerde ve dört yönde; gerçek saniyeye bağlı ritim.
// Kullanım: node tools/sim/tests/53.0-gestures.mjs [--verbose]
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();
const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const { getCharacterSprite } = await import('/src/art/sprites/characters.js');
  const { GESTURE_FRAMES, GESTURE_PAD } = await import('/src/art/sprites/gestureFrames.js');
  const { OUTFIT_ART } = await import('/src/art/sprites/outfits.js');
  const { GESTURES, BEAT_SECONDS } = await import('/src/data/gestures.js');
  const G = await import('/src/rendering/Gestures.js');
  const { addMoodlet, recomputeMood } = await import('/src/systems/Moodlets.js');

  // --- a) her kare, her görünüş, dört yön
  const face = { hair: 'short', hairColor: 'brown', skin: 'light', shirt: 'red', pants: 'navy' };
  const plain = { child: false, coat: false, bag: false, outfit: null, stage: null };
  const looks = [];
  for (const hair of ['short', 'long', 'bun', 'spiky', 'hat']) {
    for (const stage of [null, 'youth', 'elder']) looks.push([{ ...face, hair }, { ...plain, stage }]);
    looks.push([{ ...face, hair }, { ...plain, child: true }], [{ ...face, hair }, { ...plain, coat: true }], [{ ...face, hair }, { ...plain, bag: true }]);
  }
  for (const [kit, levels] of Object.entries(OUTFIT_ART)) for (const level of Object.keys(levels)) looks.push([face, { ...plain, outfit: `${kit}:${level}` }], [face, { ...plain, outfit: `${kit}:${level}`, coat: true, bag: true, stage: 'elder' }]);
  const pad = document.createElement('canvas');
  pad.width = pad.height = 32;
  const pen = pad.getContext('2d', { willReadFrequently: true });
  const pixels = (cv, x = 0, y = 0, w = cv.width, h = cv.height) => {
    pen.clearRect(0, 0, 32, 32);
    pen.drawImage(cv, 0, 0);
    return pen.getImageData(x, y, w, h).data;
  };
  const box = (cv) => {
    const { width: w, height: h } = cv;
    const d = pixels(cv);
    let n = 0, x0 = w, x1 = -1, y0 = h, y1 = -1, foot = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) {
      n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      if (y === h - 1) foot++;
    }
    return { w, h, n, x0, x1, y0, y1, foot };
  };
  const bad = [];
  const unlike = [];
  let total = 0;
  for (const [a, look] of looks) for (const dir of ['down', 'up', 'left', 'right']) {
    const base = box(getCharacterSprite(a, dir, 'idle0', look));
    for (const [name, spec] of Object.entries(GESTURE_FRAMES)) {
      total++;
      const tag = `${name}/${dir}/${JSON.stringify(look)}`;
      const b = box(getCharacterSprite(a, dir, name, look));
      const drop = spec.crouch ? Math.min(spec.crouch, look.child ? 3 : spec.crouch) : spec.sit ? 2 : spec.squash ? 1 : 0;
      const headTop = b.y0 - base.y0; // baş, çömelme kadar inmiş olmalı
      if (b.w !== base.w + GESTURE_PAD * 2 || b.h !== base.h) bad.push(`${tag} boyut`);
      else if (b.n < base.n * 0.75) bad.push(`${tag} boş (${b.n}/${base.n})`);
      else if (b.x0 < 1 || b.x1 > b.w - 2) bad.push(`${tag} kenara değiyor (kırpık)`);
      else if (b.y1 !== b.h - 1 || b.foot < 3) bad.push(`${tag} ayak yerde değil`);
      else if (Math.abs(headTop - drop) > 1 && headTop > 0) bad.push(`${tag} baş kaymış ${headTop}/${drop}`);
    }
  }
  check(`53.0: ${Object.keys(GESTURE_FRAMES).length} hareket karesi, ${looks.length} görünüş, dört yön: boş, kırpık ya da kaymış kare yok`, !bad.length && total > 4000, `${total} kare; ${bad.length} bozuk: ${bad.slice(0, 4).join(' | ')}`);
  for (const [key, def] of Object.entries(GESTURES)) {
    const urls = new Set(def.frames.map((f) => getCharacterSprite(face, 'down', f, plain).toDataURL()));
    if (def.frames.length > 1 && urls.size < 2) unlike.push(key);
  }
  check('53.0: her hareket en az iki farklı kareden oluşur; dans ve halayda sağ ve sol ayak ayrıdır', !unlike.length && ['dance', 'halay', 'duet'].every((k) => GESTURES[k].frames.length >= 4) && getCharacterSprite(face, 'down', 'dance0', plain).toDataURL() !== getCharacterSprite(face, 'down', 'dance2', plain).toDataURL(), unlike.join());

  // --- kol rengi kıyafetten: koyu tenli çıplak kol yok, eldivenli elde eldiven
  const px = (cv, x, y) => [...pixels(cv, x + GESTURE_PAD, y, 1, 1)].slice(0, 3).join();
  const red = getCharacterSprite(face, 'down', 'halay0', plain);
  const long = getCharacterSprite({ ...face, hair: 'long' }, 'down', 'halay0', plain);
  const miner = getCharacterSprite(face, 'down', 'halay0', { ...plain, outfit: 'miner:3' });
  check('53.0: kol gömleğin renginde (uzun saçta da), ustanın eli eldivenli', px(red, 0, 11) === px(long, 0, 11) && px(miner, 0, 11) !== px(red, 0, 11) && px(miner, -2, 11) !== px(red, -2, 11), `${px(red, 0, 11)} / ${px(long, 0, 11)} / ${px(miner, -2, 11)}`);

  // --- ritim: hız ne olursa olsun gerçek saniye; duraklatınca donar
  const st = game.state;
  const c = st.characters.find((x) => !x.isChild && !x.role);
  const rate = (speed) => {
    st.time.speed = speed;
    let changes = 0, last = null;
    for (let i = 0; i < 180; i++) {
      game.update(1 / 60);
      const f = G.gestureFrame('dance', c.id).frame;
      if (last !== null && f !== last) changes++;
      last = f;
    }
    return changes / 3;
  };
  const rates = [1, 2, 4].map(rate);
  check('53.0: dans adımı 1x, 2x ve 4x hızda aynı ritimde (saniyede ~3,3 kare), titremez', rates.every((r) => Math.abs(r - 1 / BEAT_SECONDS) < 0.4), rates.map((r) => r.toFixed(1)).join(' / '));
  st.time.paused = true;
  const t0 = G.gestureClock.t;
  for (let i = 0; i < 60; i++) game.update(1 / 60);
  check('53.0: duraklatınca hareket donar', G.gestureClock.t === t0);
  st.time.paused = false;
  st.time.speed = 4;

  // --- var olan sevinç anları ve yas
  const keep = { moodlets: [...c.moodlets], pose: c.pose, wp: c.waypoints, task: c.task, bubble: c.bubble };
  const seen = (setup) => {
    setup();
    const set = new Set();
    for (let t = 0; t < 14; t += 0.2) { G.gestureClock.t = t; set.add(G.gestureOf(c, kindOf(c)) ?? '-'); }
    return [...set];
  };
  const { bodyKind: kindOf } = await import('/src/rendering/BodyLanguage.js');
  const mood = (keys) => { c.moodlets.length = 0; for (const k of keys) addMoodlet(c, k, st.totalMinutes, {}); recomputeMood(c); };
  c.waypoints = null; c.pose = 'stand'; c.bubble = null; c.task = null;
  const wish = seen(() => mood(['wish_come_true']));
  const birthday = seen(() => mood(['celebrated']));
  c.task = { activity: 'weddingParty', phase: 'perform', hero: true };
  const bride = seen(() => mood([]));
  c.task = { activity: 'weddingParty', phase: 'perform', hero: false };
  const guest = seen(() => mood([]));
  const mourner = seen(() => { mood(['mourning', 'celebrated']); c.gesture = 'halay'; });
  c.gesture = null; c.task = null;
  const sulky = seen(() => { mood([]); c.bubble = { icon: 'sulk', time: 0, duration: 9 }; });
  c.bubble = keep.bubble; c.moodlets.length = 0; c.moodlets.push(...keep.moodlets); recomputeMood(c);
  c.pose = keep.pose; c.waypoints = keep.wp; c.task = keep.task;
  check('53.0: dileği gerçekleşen ve doğum günü kutlanan arada bir sevinir; düğünde çift sevinir, davetli alkışlar', wish.includes('cheer') && wish.includes('-') && birthday.includes('cheer') && bride.includes('cheer') && guest.includes('clap') && !guest.includes('cheer'), JSON.stringify({ wish, birthday, bride, guest }));
  check('53.0: yaslı sakin ne sevinir ne dans eder; küsen kollarını bağlar', mourner.join() === '-' && sulky.join() === 'sulk', `${mourner} / ${sulky}`);

  // --- alet, yük ve çizim: gerçek kuyrukla
  const queue = [];
  const q = { addImage: (s, image, x, y) => queue.push({ image, x, y }) };
  const pose = { pose: c.pose, wp: c.waypoints, gesture: c.gesture, prop: c.prop, carrying: c.carrying, facing: c.facing, crown: c.flowerCrown };
  Object.assign(c, { waypoints: null, pose: 'gather', gesture: 'give', prop: 'flower0', facing: 'right', carrying: { resource: 'wood', amount: 1 }, flowerCrown: true });
  c.visible = true;
  mood([]);
  c.queueDraw(q);
  const body = queue[0];
  const inBody = (it) => it.x >= body.x - 4 && it.x + it.image.width <= body.x + body.image.width + 4 && it.y >= body.y - 12 && it.y <= body.y + body.image.height;
  check('53.0: çiçek elin ucunda, saçtaki çiçek ve taşınan yük başın üstünde kalır; gövde ortalanır', queue.length === 4 && queue.every(inBody) && body.x + body.image.width / 2 === Math.round(c.x), queue.map((it) => `${it.x - body.x},${it.y - body.y}`).join(' | '));
  Object.assign(c, { pose: pose.pose, waypoints: pose.wp, gesture: pose.gesture, prop: pose.prop, carrying: pose.carrying, facing: pose.facing, flowerCrown: pose.crown });
  return out;
});
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
