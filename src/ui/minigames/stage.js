// (58.0) Şenlik oyunlarının ortak çizim ve söz yardımcıları: sakinler kendi yüzleri, saçları, giysileri ve şenlik eşyalarıyla çizilir
// (haritadaki sprite'ların aynısı), sözler kişiye ve o anki olaya göre seçilir. Zar yok.
import { getCharacterSprite, getFlowerCrownSprite } from '../../art/sprites/index.js';
import { MINIGAME } from '../../data/minigame.js';
import { scatter } from '../../systems/scenes/common.js';
import { genitive } from '../../utils/turkish.js';
import { canvasFont } from '../../rendering/CanvasFont.js';

export { scatter };
export const W = MINIGAME.view.w;
export const H = MINIGAME.view.h;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;

/** Sakinin çizim için gerekenleri (oyun açılırken bir kez alınır). */
export function personOf(c) {
  if (!c) return null;
  return {
    id: c.id, name: c.name, gen: genitive(c.name), appearance: c.appearance, look: c.look, traits: c.traits ?? [], quirk: c.quirk ?? null,
    child: Boolean(c.isChild), elder: Boolean(c.isElder), youth: Boolean(c.isYouth), crown: Boolean(c.flowerCrown), c,
  };
}

const FRAMES = { stand: 'idle0', breathe: 'idle1', walk: ['walk0', 'walk1'], cheer: ['cheer0', 'cheer1'], clap: ['clap0', 'clap1'], laugh: ['laugh0', 'laugh1'], wave: ['wave0', 'wave1'], pull: ['pull0', 'pull1'], strain: ['pull1', 'pull2'], fall: ['fall1', 'fall2'], tumble: ['fall0', 'fall0'], throw: ['throw0', 'throw1'], brush: ['brush0', 'brush1'], carry: ['carry0', 'carry1'], bend: ['bend0', 'bend1'], hold: ['hold0', 'hold1'], sulk: ['sulk0', 'sulk1'], sit: 'sit0' };

/**
 * Sakini çizer. x, y: ayaklarının bastığı nokta (mantıksal piksel); scale: büyütme; t: saniye (kare döngüsü).
 * facing: 'down' | 'up' | 'left' | 'right'.
 */
export function drawPerson(g, p, x, y, { pose = 'stand', facing = 'down', scale = 2, t = 0, rate = 4, clipBelow = null } = {}) {
  if (!p) return;
  const f = FRAMES[pose] ?? FRAMES.stand;
  const frame = Array.isArray(f) ? f[Math.floor(t * rate) % f.length] : f;
  const sprite = getCharacterSprite(p.appearance, frame.startsWith('sit') ? 'down' : facing, frame, p.look);
  const w = sprite.width * scale;
  const h = sprite.height * scale;
  const dx = Math.round(x - w / 2);
  const dy = Math.round(y - h);
  g.save();
  if (clipBelow !== null) {
    g.beginPath();
    g.rect(0, 0, W, clipBelow);
    g.clip();
  }
  g.drawImage(sprite, dx, dy, w, h);
  if (p.crown) {
    const crown = getFlowerCrownSprite(p.id % 3);
    const head = frame.startsWith('bend') ? 6 : 0;
    g.drawImage(crown, Math.round(x - (crown.width * scale) / 2 + (p.id % 2 ? 2 : -2) * scale), dy + head * scale, crown.width * scale, crown.height * scale);
  }
  g.restore();
}

export const rect = (g, x, y, w, h, color) => {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** Geçen iki yılın galipleri dışındakiler (kalan yoksa hepsi). past: sahnenin eski galipleri. */
export function freshOf(list, past, id = (x) => x.id) {
  const recent = (past ?? []).slice(-2).map((p) => p.star);
  const rest = list.filter((x) => !recent.includes(id(x)));
  return rest.length ? rest : list;
}

/** Sahne yazısı: koyu kenarlı, okunaklı. */
export function label(g, text, x, y, { size = 10, color = '#ffffff', align = 'center' } = {}) {
  g.save();
  g.font = canvasFont(size);
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = '#1b1423';
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
  g.restore();
}

/** Yumuşak yer gölgesi. */
export const shadow = (g, x, y, w) => rect(g, x - w / 2, y - 2, w, 3, 'rgba(30, 20, 30, 0.22)');

/** Mevsimin renkleri (oyun sahnesi kasabanın o anki havasını taşısın). */
export const PALETTES = {
  spring: { sky: '#bfe3f2', far: '#9ccf8a', ground: '#7fbf63', ground2: '#72b058', detail: '#a8dc86' },
  summer: { sky: '#a8dcf5', far: '#8cc46a', ground: '#d9c27a', ground2: '#cdb46a', detail: '#e8d796' },
  autumn: { sky: '#f3d9b0', far: '#c99a58', ground: '#b9894c', ground2: '#a97b42', detail: '#d7a961' },
  winter: { sky: '#c7d6ea', far: '#dfe8f2', ground: '#eef3fa', ground2: '#e0e8f4', detail: '#ffffff' },
};

/** Gökyüzü, uzak tepeler, zemin, küçük ayrıntılar ve havanın kendisi (yağmur, kar). */
export function drawBackdrop(g, ctx, t, horizon = 70) {
  const P = PALETTES[ctx.season] ?? PALETTES.spring;
  rect(g, 0, 0, W, horizon, P.sky);
  const cloudy = ctx.weather !== 'sunny';
  for (let i = 0; i < (cloudy ? 5 : 2); i++) {
    const x = ((scatter(i + ctx.year) * W + t * (3 + i)) % (W + 40)) - 20;
    const y = 10 + scatter(i * 7) * 26;
    rect(g, x - 10, y, 22, 5, 'rgba(255, 255, 255, 0.75)');
    rect(g, x - 5, y - 3, 12, 3, 'rgba(255, 255, 255, 0.75)');
  }
  for (let x = 0; x < W; x += 4) {
    const h = 10 + Math.sin(x * 0.06 + ctx.year) * 5 + Math.sin(x * 0.021) * 4;
    rect(g, x, horizon - h, 4, h, P.far);
  }
  rect(g, 0, horizon, W, H - horizon, P.ground);
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(scatter(i * 3 + 1) * W);
    const y = horizon + 3 + Math.floor(scatter(i * 5 + 2) * (H - horizon - 6));
    rect(g, x, y, 2, 1, i % 2 ? P.detail : P.ground2);
  }
}

/** Yağmur ya da kar: sahnenin üstüne (az hareket isteyende seyrek ve yavaş). */
export function drawWeather(g, ctx, t) {
  if (ctx.weather !== 'rainy' && ctx.season !== 'winter') return;
  const snow = ctx.season === 'winter';
  const n = ctx.calm ? 10 : snow ? 40 : 30;
  for (let i = 0; i < n; i++) {
    const speed = snow ? 16 : 90;
    const y = (scatter(i * 9) * H + t * speed * (ctx.calm ? 0.4 : 1)) % H;
    const x = (scatter(i * 13) * W + (snow ? Math.sin(t + i) * 4 : -y * 0.2) + W) % W;
    rect(g, x, y, snow ? 2 : 1, snow ? 2 : 4, snow ? 'rgba(255,255,255,0.85)' : 'rgba(150, 185, 235, 0.55)');
  }
}

const WHO = {
  grumpy: (p) => p.traits.includes('grumpy'),
  cheerful: (p) => p.traits.includes('cheerful') || p.traits.includes('socialButterfly'),
  sleepyhead: (p) => p.traits.includes('sleepyhead'),
  glutton: (p) => p.traits.includes('glutton'),
  introvert: (p) => p.traits.includes('introvert'),
  hardworking: (p) => p.traits.includes('hardworking') || p.traits.includes('ambitious'),
  nature: (p) => p.traits.includes('natureLover'),
  kid: (p) => p.child,
  elder: (p) => p.elder,
  any: (p) => !p.child,
};

/**
 * Sözler: data'daki { on, who, text } satırlarından, olaya ve o an sahnede olanlara uyan. who: huy, 'kid', 'elder', 'any' (yetişkin)
 * ya da 'helped' / 'rival' / 'judge' (rol); adult: çocuk söylemez. Aynı söz bir oyunda bir kez; {helped} ve {rival} adla değişir. Kişiliği tutan söz önce gelir.
 */
export function createTalk(lines, cast, roles, year) {
  const used = new Set();
  const bubbles = [];
  let last = -99;
  const name = (key) => cast.find((p) => p.id === roles[key])?.name ?? '';
  function speakerFor(line, now) {
    const busy = new Set(bubbles.filter((b) => b.until > now).map((b) => b.id));
    const free = cast.filter((p) => !busy.has(p.id) && !(line.adult && p.child));
    if (line.who in roles) return free.find((p) => p.id === roles[line.who]) ?? null;
    const test = WHO[line.who];
    if (!test) return null;
    const list = free.filter((p) => test(p) && (line.child ? p.child : true) && !(line.not ?? []).some((r) => p.id === roles[r]));
    return list.length ? list[(year + used.size) % list.length] : null;
  }
  return {
    bubbles,
    /** on olayına uyan bir söz söylet; force: ara beklemeden (önemli an). */
    say(on, now, { force = false, by = null } = {}) {
      if (!force && now - last < MINIGAME.reactGap) return null;
      const pool = lines.filter((l) => l.on === on && !used.has(l.text));
      if (!pool.length) return null;
      const order = pool.map((l, i) => ({ l, k: (l.who === 'any' ? 1000 : 0) + ((i + year) % pool.length) })).sort((a, b) => a.k - b.k);
      for (const { l } of order) {
        const p = by === null ? speakerFor(l, now) : cast.find((x) => x.id === by) ?? null;
        if (!p || (l.adult && p.child) || (by !== null && !(l.who in roles ? roles[l.who] === by : WHO[l.who]?.(p)))) continue;
        used.add(l.text);
        const text = l.text.replace('{helped}', name('helped')).replace('{rival}', name('rival'));
        const b = { id: p.id, name: p.name, text, until: now + MINIGAME.bubbleSeconds };
        bubbles.push(b);
        last = now;
        return b;
      }
      return null;
    },
  };
}
