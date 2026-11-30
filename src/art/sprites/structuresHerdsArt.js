// (35.2) Tavuk Kümesi (2x2, görsel 32x40) ve Keçi Ağılı (3x3, görsel 48x54); tavuk, civciv, keçi ve oğlak.
//   - Yapılar koyun ağılı gibi iki katmanda çizilir: 'back' (zemin, barınak, arka ve yan çit / duvar) ve 'front' (ön çit / duvar);
//     hayvanlar ikisinin arasında derinlik sırasıyla çizilir (entities/Flock.js). Tam görsel (menü, panel, önizleme): iki katman +
//     duran hayvanlar. Kışın çatı karlanır (winterize), zemin mevsime boyanır.
//   - Tavuk (7x6; beyaz ve kahverengi iki tür), civciv (4x4); pozlar stand | walk0 | walk1 | graze0 | graze1 (gagalama). Gece
//     kümese girdikleri için uyku pozu yoktur (sleep -> stand).
//   - Keçi (11x9), oğlak (8x7); pozlar koyunla aynı: stand | walk0 | walk1 | graze0 | graze1 | sleep.
// Ölçüler (pen, beds, perches) yapının sol üst köşesine göre, ayak izi koordinatında piksel. Görsel ayak izinin ALT kenarına hizalanır.
import { getSprite, CharGrid, flipRowsHorizontal, recolorRows } from '../PixelSprite.js';
import { seasonalGroundRows, winterize } from '../seasons.js';

function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function seasonal(rows, season) {
  return season === 'spring' || season === 'summer' ? rows : seasonalGroundRows(rows, season);
}

function post(g, x, y0, y1) {
  g.vline(x, y0, y1, 'x');
  g.set(x, y0, 'E');
  g.set(x, y0 + 1, 'X');
}

// ---------------------------------------------------------------------------
// Tavuk Kümesi
// ---------------------------------------------------------------------------
export const COOP_ART = {
  width: 32,
  height: 40,
  top: 8, // kümesin çatısı üstteki karoya taşar
  pen: { left: 5, right: 27, top: 17, bottom: 26 },
  beds: [{ x: 12, y: 15 }], // kümes kapısı (rampanın başı): gece içeri girerler
};
const CW = COOP_ART.width;
const CH = COOP_ART.height;
const COY = COOP_ART.top;
const COOP_WINTER_ROOF = { light: ['Z'], main: ['C'], dark: ['U'], maxRow: 10 };

function coopBackRows() {
  const g = new CharGrid(CW, CH);
  // Çimen, içinde çitle çevrili toprak avlu (gagalanmış taneler, birkaç tüy)
  g.rect(0, COY + 2, CW, CH - COY - 3, 'g');
  for (let y = COY + 2; y < CH - 1; y++) {
    for (let x = 0; x < CW; x++) {
      const h = hash(x, y, 11);
      if (h > 0.9) g.set(x, y, 'h');
      else if (h > 0.84) g.set(x, y, 'G');
    }
  }
  for (let y = COY + 14; y < CH - 3; y++) {
    for (let x = 2; x < CW - 2; x++) {
      const h = hash(x, y, 13);
      g.set(x, y, h > 0.9 ? 'e' : h > 0.82 ? 'D' : 'd');
    }
  }
  [[6, COY + 20], [17, COY + 24], [25, COY + 18], [10, COY + 27], [21, COY + 21]].forEach(([x, y]) => g.set(x, y, 'P'));
  [[14, COY + 19], [26, COY + 25]].forEach(([x, y]) => g.set(x, y, 'u'));
  // Arka ve yan alçak çit
  g.hline(19, CW - 1, COY + 4, 'X').hline(19, CW - 1, COY + 6, 'X');
  for (let x = 20; x < CW; x += 5) post(g, x, COY + 2, COY + 8);
  post(g, CW - 1, COY + 2, COY + 8);
  for (const x of [0, CW - 1]) {
    g.vline(x, COY + 8, CH - 6, 'X');
    for (let y = COY + 10; y < CH - 6; y += 5) g.set(x, y, 'E').set(x, y + 1, 'x');
  }

  // Kümes evi (sol üst): kırmızı-kahve tahta duvar, beşik çatı, yuvarlak pencere, küçük kapı ve rampa
  g.rect(3, 10, 15, 12, 'C');
  for (let x = 4; x < 18; x += 3) g.vline(x, 10, 21, 'U');
  g.vline(2, 10, 21, 'K').vline(18, 10, 21, 'K');
  g.hline(2, 18, 22, 'K');
  g.rect(5, 12, 3, 3, 'K').rect(6, 13, 1, 1, 'Y'); // pencere (içeride sıcak ışık)
  g.rect(10, 15, 4, 7, 'K');
  g.rect(11, 16, 2, 6, 'x');
  g.hline(10, 13, 15, 'E');
  // Rampa: kapıdan avluya inen çıtalı tahta
  g.line(11, 22, 13, 27, 'X').line(12, 22, 14, 27, 'E');
  g.set(12, 24, 'x').set(13, 26, 'x');
  // Beşik çatı (kiremit), saçak ve mahya
  for (let y = 0; y <= 9; y++) {
    const half = 1 + y;
    for (let x = 10 - half; x <= 10 + half; x++) g.set(x, y, y % 3 === 2 ? 'U' : (x + y) % 5 === 0 ? 'Z' : 'C');
    g.set(10 - half, y, 'K').set(10 + half, y, 'K');
  }
  g.set(10, 0, 'K');
  g.hline(0, 20, 9, 'K');
  // Yan tarafta yumurta kutuları: iki göz, samanda yumurtalar
  g.rect(19, 14, 7, 7, 'K');
  g.rect(20, 15, 2, 5, 'P').rect(23, 15, 2, 5, 'P');
  g.hline(20, 24, 15, 'y');
  g.set(20, 17, 'u').set(21, 18, 'u').set(23, 18, 'E').set(24, 17, 'u');
  g.hline(19, 25, 13, 'U').hline(19, 25, 14, 'C');
  // Yem teknesi (sağ alt): ahşap, içinde tane
  g.rect(20, COY + 21, 8, 3, 'K');
  g.hline(21, 26, COY + 21, 'P').hline(21, 26, COY + 22, 'w');
  g.set(22, COY + 21, 'Y').set(25, COY + 21, 'Y');
  g.set(21, COY + 24, 'x').set(26, COY + 24, 'x');
  return g.toRows();
}

function coopFrontRows() {
  const g = new CharGrid(CW, CH);
  const y0 = CH - 6;
  // Alçak ahşap çit ve ortada küçük kapı
  g.hline(0, CW - 1, y0 + 2, 'X').hline(0, CW - 1, y0 + 4, 'X');
  for (let x = 0; x < CW; x += 5) post(g, x, y0, y0 + 5);
  post(g, CW - 1, y0, y0 + 5);
  g.rect(13, y0 + 1, 6, 4, 'K');
  g.rect(14, y0 + 2, 4, 2, 'E');
  g.line(14, y0 + 3, 17, y0 + 2, 'X');
  post(g, 12, y0 - 1, y0 + 5);
  post(g, 19, y0 - 1, y0 + 5);
  for (let x = 1; x < CW - 1; x++) if (g.get(x, CH - 1) === '.') g.set(x, CH - 1, 'k');
  return g.toRows();
}

/** Kümesin katmanı ('back' | 'front'); kışın çatı ve çit tepeleri karlanır. */
export function getCoopLayer(layer, season = 'summer') {
  const sprite = getSprite(`building:chickenCoop:${layer}:${season}`, () => seasonal(layer === 'front' ? coopFrontRows() : coopBackRows(), season));
  if (season !== 'winter') return sprite;
  return winterize(sprite, layer === 'back' ? COOP_WINTER_ROOF : null);
}

// ---------------------------------------------------------------------------
// Keçi Ağılı
// ---------------------------------------------------------------------------
export const GOAT_PEN_ART = {
  width: 48,
  height: 54,
  top: 6,
  pen: { left: 7, right: 40, top: 19, bottom: 40 },
  beds: [
    { x: 6, y: 19 },
    { x: 15, y: 20 },
    { x: 10, y: 24 },
    { x: 19, y: 24 },
    { x: 6, y: 28 },
  ],
  // Kaya tepeleri: keçiler ara sıra buraya çıkıp durur
  perches: [
    { x: 35, y: 19 },
    { x: 13, y: 33 },
    { x: 30, y: 37 },
  ],
};
const GW = GOAT_PEN_ART.width;
const GH = GOAT_PEN_ART.height;
const GOY = GOAT_PEN_ART.top;
const GOAT_WINTER_ROOF = { light: ['E'], main: ['X'], dark: ['w'], maxRow: 9 };
// Avludaki büyük kayalar (görsel koordinatı): merkez ve yarıçaplar
const ROCKS = [
  { cx: 35, cy: GOY + 22, rx: 7, ry: 5 },
  { cx: 13, cy: GOY + 36, rx: 6, ry: 4 },
  { cx: 30, cy: GOY + 39, rx: 4.5, ry: 3 },
];

/** Taş sırası: q ışık, r taş, R gölge, M harç. */
function stoneRow(g, x0, x1, y, h, salt) {
  for (let x = x0; x <= x1; x++) {
    const joint = (x + (y % 2) * 2) % 5 === 0;
    for (let yy = y; yy < y + h; yy++) g.set(x, yy, joint ? 'M' : yy === y ? 'q' : yy === y + h - 1 ? 'R' : hash(x, yy, salt) > 0.75 ? 'q' : 'r');
  }
}

function bigRock(g, { cx, cy, rx, ry }) {
  g.ellipse(cx, cy, rx, ry, 'Q');
  g.ellipse(cx, cy, rx - 1, ry - 1, 'r');
  g.ellipse(cx - 1, cy - 1, rx - 2.5, ry - 2, 'q');
  for (let x = Math.floor(cx - rx + 1); x <= cx + rx - 1; x++) {
    const y = Math.floor(cy + ry - 1.5);
    if (g.get(x, y) !== 'Q' && g.get(x, y) !== '.') g.set(x, y, 'R');
  }
  g.set(Math.round(cx + rx / 3), Math.round(cy - ry / 3), 'R');
  // Dibinde bir tutam çimen
  g.set(Math.round(cx - rx), Math.round(cy + ry - 1), 'h').set(Math.round(cx + rx - 1), Math.round(cy + ry - 1), 'g');
}

function goatBackRows() {
  const g = new CharGrid(GW, GH);
  // Kayalık zemin: boz toprak, seyrek çimen tutamları, çakıl
  g.rect(1, GOY + 3, GW - 2, GH - GOY - 4, '(');
  for (let y = GOY + 3; y < GH - 1; y++) {
    for (let x = 1; x < GW - 1; x++) {
      const h = hash(x, y, 21);
      if (h > 0.93) g.set(x, y, 'g');
      else if (h > 0.9) g.set(x, y, 'h');
      else if (h > 0.84) g.set(x, y, ':');
      else if (h > 0.78) g.set(x, y, ')');
      else if (h > 0.775) g.set(x, y, 'q');
    }
  }
  // Kapıdan ortaya uzanan patika
  for (let y = GOY + 26; y < GH - 1; y++) {
    const half = 2 + Math.round((y - (GOY + 26)) / 7);
    for (let x = 24 - half; x <= 23 + half; x++) g.set(x, y, hash(x, y, 23) > 0.7 ? 'e' : 'd');
  }
  // Arka ve yan taş duvar
  stoneRow(g, 0, GW - 1, GOY - 1, 4, 3);
  for (const x0 of [0, GW - 2]) {
    for (let y = GOY + 3; y < GH - 7; y++) {
      g.set(x0, y, (y + x0) % 4 === 0 ? 'M' : 'r');
      g.set(x0 + 1, y, (y + x0) % 4 === 0 ? 'M' : 'R');
    }
  }
  // Barınak (sol üst): taş duvarlı, tek eğimli tahta çatı, içi saman
  g.rect(2, 8, 19, 13, 'K');
  g.rect(3, 10, 17, 10, 'x');
  for (let x = 4; x <= 18; x++) {
    const top = 17 + Math.round(Math.sin(x * 1.1) + Math.sin(x * 2.1) * 0.5);
    for (let y = top; y <= 19; y++) g.set(x, y, y === top ? 'y' : hash(x, y, 5) > 0.55 ? 'Y' : 'P');
  }
  for (const x0 of [2, 18]) {
    for (let y = 8; y <= 20; y++) {
      g.set(x0, y, y % 3 === 0 ? 'M' : 'r');
      g.set(x0 + 1, y, y % 3 === 0 ? 'M' : 'R');
      g.set(x0 + 2, y, y % 3 === 0 ? 'M' : 'q');
    }
  }
  // Çatı: tahta kalaslar (X ışık, w gölge), saçak
  for (let y = 0; y <= 8; y++) {
    const x0 = Math.max(0, 3 - Math.floor(y / 3));
    for (let x = x0; x <= 22 - x0; x++) g.set(x, y, x % 4 === 0 ? 'w' : y % 3 === 0 ? 'E' : 'X');
    g.set(x0, y, 'K').set(22 - x0, y, 'K');
  }
  g.hline(3, 19, 0, 'K');
  g.hline(0, 22, 9, 'K');
  g.hline(1, 21, 8, 'w');
  // Sağ üstte küçük su yalağı (oyuk taş)
  g.rect(33, GOY + 6, 10, 5, 'Q');
  g.rect(34, GOY + 7, 8, 3, 'r');
  g.rect(35, GOY + 7, 6, 2, 'b');
  g.hline(36, 38, GOY + 7, 'c');
  // Kayalar (keçilerin tırmandığı)
  ROCKS.forEach((rock) => bigRock(g, rock));
  return g.toRows();
}

function goatFrontRows() {
  const g = new CharGrid(GW, GH);
  const y0 = GH - 7;
  // Alçak taş duvar, ortada ahşap kapı
  stoneRow(g, 0, GW - 1, y0 + 1, 4, 9);
  g.hline(0, GW - 1, y0, 'K');
  g.rect(19, y0, 10, 6, 'K');
  g.rect(20, y0 + 1, 8, 4, 'E');
  g.vline(24, y0, y0 + 5, 'K');
  g.line(20, y0 + 4, 23, y0 + 1, 'X');
  g.line(25, y0 + 1, 27, y0 + 4, 'X');
  g.set(23, y0 + 2, 'R').set(25, y0 + 2, 'R');
  for (const x of [18, 29]) {
    g.vline(x, y0 - 2, y0 + 5, 'Q');
    g.set(x, y0 - 2, 'q').set(x, y0 - 1, 'r');
  }
  for (let x = 1; x < GW - 1; x++) if (g.get(x, GH - 1) === '.') g.set(x, GH - 1, 'k');
  return g.toRows();
}

/** Keçi ağılının katmanı ('back' | 'front'); kışın çatı ve duvar tepeleri karlanır. */
export function getGoatPenLayer(layer, season = 'summer') {
  const sprite = getSprite(`building:goatPen:${layer}:${season}`, () => seasonal(layer === 'front' ? goatFrontRows() : goatBackRows(), season));
  if (season !== 'winter') return sprite;
  return winterize(sprite, layer === 'back' ? GOAT_WINTER_ROOF : null);
}

// ---------------------------------------------------------------------------
// Tavuk ve civciv (sağa bakar; sola bakınca aynalanır). Ayak noktası en alt satırın ortası.
// ---------------------------------------------------------------------------
const HEN = {
  stand: ['....o..', '...uKO.', 'u..uu..', 'uuuuu6.', '.6uu6..', '..Y.Y..'],
  walk1: ['....o..', '...uKO.', 'u..uu..', 'uuuuu6.', '.6uu6..', '...YY..'],
  graze0: ['.......', 'u......', 'uuuu...', 'uuuuuo.', '.6uuuKO', '..Y.Y..'],
  graze1: ['.......', 'u......', 'uuuu...', 'uuuuu..', '.6uuuo.', '..Y.YKO'],
};
HEN.walk0 = HEN.stand;
HEN.sleep = HEN.stand;
const BROWN_HEN = { u: 'X', 6: 'w' };

const CHICK = {
  stand: ['.PP.', '.PKO', 'PPPY', '.O.O'],
  walk1: ['.PP.', '.PKO', 'PPPY', '..OO'],
  graze0: ['....', 'PP..', 'PPPP', '.OKO'],
};
CHICK.walk0 = CHICK.stand;
CHICK.graze1 = CHICK.stand;
CHICK.sleep = CHICK.stand;

/** Tavuk (variant 0 beyaz, 1 kahverengi) ya da civciv görseli. */
export function getChickenSprite(pose, facing = 'right', young = false, variant = 0) {
  const brown = !young && variant % 2 === 1;
  const table = young ? CHICK : HEN;
  const rows = table[pose] ?? table.stand;
  return getSprite(`chicken:${young ? 'chick' : brown ? 'brown' : 'white'}:${pose}:${facing}`, () => {
    const colored = brown ? recolorRows(rows, BROWN_HEN) : rows;
    return facing === 'left' ? flipRowsHorizontal(colored) : colored;
  });
}

// ---------------------------------------------------------------------------
// Keçi ve oğlak (kahverengi-beyaz, kısa boynuz ve sakal)
// ---------------------------------------------------------------------------
const GOAT = {
  stand: ['.......Kq..', '.......KXXK', 'K.KKKKKKXKX', 'KuuuuXXuXXK', 'KuuuXXuuKuK', 'KuuuuuuuKu.', '.KKuuuKKK..', '.Q.Q..Q.Q..', 'kQkQkkQkQk.'],
  walk1: ['.......Kq..', '.......KXXK', 'K.KKKKKKXKX', 'KuuuuXXuXXK', 'KuuuXXuuKuK', 'KuuuuuuuKu.', '.KKuuuKKK..', '..QQ...QQ..', '.kQQkkkQQk.'],
  graze0: ['...........', '...........', 'K.KKKKKKK..', 'KuuuuXXuuK.', 'KuuuXXuuKq.', 'KuuuuuuKXXK', '.KKuuuKKXKX', '.Q.Q..QKXXK', 'kQkQkkQkKk.'],
  graze1: ['...........', '...........', 'K.KKKKKKK..', 'KuuuuXXuuK.', 'KuuuXXuuKq.', 'KuuuuuuKXXK', '.KKuuuKKXKX', '.Q.Q..QKXuK', 'kQkQkkQkKk.'],
  sleep: ['...........', '...........', '...........', '.......KqK.', '.......KXXK', 'K.KKKKKKXKX', 'KuuuuXXuXXK', 'KuuXXuuuKK.', '.KKKKKKKKk.'],
};
GOAT.walk0 = GOAT.stand;

const KID = {
  stand: ['.....KK.', '.....KXK', 'K.KKKXKX', 'KuuXuKXK', '.KuuuKK.', '.Q.Q.Q.Q', 'kQkQkQkQ'],
  walk1: ['.....KK.', '.....KXK', 'K.KKKXKX', 'KuuXuKXK', '.KuuuKK.', '..QQ..QQ', '.kQQkkQQ'],
  graze0: ['........', '........', 'K.KKKK..', 'KuuXuuK.', 'KuuuuKXK', '.Q.Q.KKX', 'kQkQkKXK'],
  sleep: ['........', '........', '........', '.....KK.', '.....KXK', 'KuuXuKKX', '.KKKKKKk'],
};
KID.walk0 = KID.stand;
KID.graze1 = KID.graze0;

/** Keçi ya da oğlak görseli. */
export function getGoatSprite(pose, facing = 'right', young = false) {
  const table = young ? KID : GOAT;
  const rows = table[pose] ?? table.stand;
  return getSprite(`goat:${young ? 'kid' : 'adult'}:${pose}:${facing}`, () => (facing === 'left' ? flipRowsHorizontal(rows) : rows));
}

// ---------------------------------------------------------------------------
// Tam görseller (menü, panel, önizleme)
// ---------------------------------------------------------------------------
function stampAnimals(g, list, tableOf, oy) {
  for (const s of list) {
    const base = tableOf(s)[s.pose];
    const rows = (s.recolor ? recolorRows(base, s.recolor) : base).map((r) => r.replaceAll('k', 'G'));
    const flipped = s.facing === 'left' ? flipRowsHorizontal(rows) : rows;
    g.stamp(flipped, Math.round(s.x - rows[0].length / 2), oy + s.y - rows.length + 1);
  }
}

const STATIC_HENS = [
  { x: 8, y: 20, pose: 'graze0', facing: 'right' },
  { x: 18, y: 19, pose: 'stand', facing: 'left', recolor: BROWN_HEN },
  { x: 24, y: 25, pose: 'graze1', facing: 'left' },
  { x: 13, y: 24, pose: 'stand', facing: 'right', recolor: BROWN_HEN },
  { x: 17, y: 25, pose: 'stand', facing: 'right', young: true },
];

/** Tam kümes görseli. */
export function getCoopSprite(season = 'summer') {
  const sprite = getSprite(`building:chickenCoop:full:${season}`, () => {
    const g = new CharGrid(CW, CH);
    g.stamp(coopBackRows(), 0, 0);
    stampAnimals(g, STATIC_HENS, (s) => (s.young ? CHICK : HEN), COY);
    g.stamp(coopFrontRows(), 0, 0);
    return seasonal(g.toRows(), season);
  });
  return season === 'winter' ? winterize(sprite, COOP_WINTER_ROOF) : sprite;
}

const STATIC_GOATS = [
  { x: 35, y: 19, pose: 'stand', facing: 'left' },
  { x: 17, y: 26, pose: 'graze0', facing: 'right' },
  { x: 25, y: 33, pose: 'stand', facing: 'right' },
  { x: 38, y: 38, pose: 'graze1', facing: 'left' },
  { x: 30, y: 37, pose: 'stand', facing: 'left', young: true },
];

/** Tam keçi ağılı görseli. */
export function getGoatPenSprite(season = 'summer') {
  const sprite = getSprite(`building:goatPen:full:${season}`, () => {
    const g = new CharGrid(GW, GH);
    g.stamp(goatBackRows(), 0, 0);
    stampAnimals(g, STATIC_GOATS, (s) => (s.young ? KID : GOAT), GOY);
    g.stamp(goatFrontRows(), 0, 0);
    return seasonal(g.toRows(), season);
  });
  return season === 'winter' ? winterize(sprite, GOAT_WINTER_ROOF) : sprite;
}
