// (35.3) İnek Ahırı (4x3, görsel 64x58), inek & buzağı ve Mandıra (3x2, görsel 48x42).
//   - İnek Ahırı koyun ağılı gibi iki katmanda çizilir: 'back' (çimenli avlu, kırmızı-kahve ahşap ahır, saman yığını,
//     su yalağı, arka ve yan çitler) ve 'front' (ön çit ve çift kanat kapı). İnekler iki katman arasında yürür.
//   - İnek (15x10; 0 siyah-beyaz alacalı, 1 kahverengi) ve buzağı (10x8); pozlar stand | walk0 | walk1 | graze0 | graze1 | sleep.
//   - Mandıra (tek katman): beyaz badanalı taş yapı, mavi pencere pervazları, kapıda süt güğümleri, rafta sarı peynir
//     tekerlekleri; çalışırken (active) bacadan hafif buhar yükselir. Kışın çatılar karlanır (winterize).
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
// İnek Ahırı (4x3 karo, 64x58 piksel; çatı 10 px üstteki karoya taşar)
// ---------------------------------------------------------------------------
export const COW_BARN_ART = {
  width: 64,
  height: 58,
  top: 10,
  pen: { left: 9, right: 55, top: 22, bottom: 40 },
  beds: [
    { x: 11, y: 23 },
    { x: 22, y: 24 },
    { x: 16, y: 30 },
    { x: 29, y: 25 },
  ],
};
const BW = COW_BARN_ART.width;
const BH = COW_BARN_ART.height;
const BOY = COW_BARN_ART.top;
const COW_BARN_WINTER_ROOF = { light: ['Z'], main: ['C'], dark: ['U'], maxRow: 12 };

function cowBarnBackRows() {
  const g = new CharGrid(BW, BH);
  // Geniş çimenli otlak avlusu
  g.rect(1, BOY + 3, BW - 2, BH - BOY - 4, 'g');
  for (let y = BOY + 3; y < BH - 1; y++) {
    for (let x = 1; x < BW - 1; x++) {
      const h = hash(x, y, 31);
      if (h > 0.92) g.set(x, y, 'h');
      else if (h > 0.86) g.set(x, y, 'G');
      else if (h > 0.84) g.set(x, y, 'H');
    }
  }
  // Ön kapıdan ahır kapısına uzanan çiğnenmiş toprak yol
  for (let y = BOY + 18; y < BH - 1; y++) {
    const t = (y - (BOY + 18)) / (BH - 1 - (BOY + 18));
    const cx = Math.round(17 + t * 15);
    const half = 3 + Math.round(t * 2);
    for (let x = cx - half; x <= cx + half; x++) {
      if (x > 1 && x < BW - 2) g.set(x, y, hash(x, y, 37) > 0.7 ? 'e' : 'd');
    }
  }
  // Kır çiçekleri
  [[44, 41], [52, 37], [11, 46], [55, 46]].forEach(([x, y]) => g.set(x, y, 'u').set(x + 1, y - 1, 'P'));

  // Arka çit (ahırın sağından kenara) ve yan çitler
  g.hline(32, BW - 1, BOY + 2, 'X').hline(32, BW - 1, BOY + 4, 'X');
  for (let x = 36; x < BW; x += 6) post(g, x, BOY, BOY + 5);
  post(g, BW - 1, BOY, BOY + 5);
  for (const x of [0, BW - 1]) {
    g.vline(x, BOY + 1, BH - 7, 'X');
    for (let y = BOY + 6; y < BH - 6; y += 6) g.set(x, y, 'E').set(x, y + 1, 'x');
  }

  // Büyük kırmızı-kahve ahşap ahır (sol üst, x: 2..32, y: 0..27)
  g.rect(2, 10, 30, 18, 'K');
  g.rect(3, 11, 28, 16, 'C');
  for (let x = 4; x < 31; x += 3) g.vline(x, 11, 26, 'U');
  // Köşe pervazları (açık ahşap / beyaz)
  g.vline(3, 11, 26, 'E').vline(30, 11, 26, 'E');
  // Taş temel şeridi
  g.hline(3, 30, 26, 'r').hline(3, 30, 27, 'K');
  // Beşik çatı (kiremit) ve saçak
  for (let y = 0; y <= 10; y++) {
    const half = 5 + Math.floor(y * 1.2);
    const x0 = Math.max(0, 17 - half);
    const x1 = Math.min(33, 16 + half);
    for (let x = x0; x <= x1; x++) g.set(x, y, y % 3 === 2 ? 'U' : (x + y) % 5 === 0 ? 'Z' : 'C');
    g.set(x0, y, 'K').set(x1, y, 'K');
  }
  g.hline(12, 21, 0, 'K');
  g.hline(0, 33, 10, 'K');
  g.hline(1, 32, 9, 'U');
  // Samanlık penceresi (üst orta)
  g.rect(13, 11, 8, 5, 'K');
  g.rect(14, 12, 6, 3, 'x');
  g.hline(14, 19, 14, 'P').hline(15, 18, 13, 'y');
  g.set(16, 12, 'Y');
  // Büyük çift kanat ahır kapısı (alt orta)
  g.rect(10, 17, 14, 10, 'K');
  g.rect(11, 18, 12, 9, 'w');
  g.vline(17, 17, 26, 'K');
  // Beyaz/açık çerçeve ve çapraz kuşaklar
  g.hline(11, 22, 18, 'E');
  g.line(11, 25, 16, 19, 'X').line(11, 19, 16, 25, 'X');
  g.line(18, 25, 22, 19, 'X').line(18, 19, 22, 25, 'X');
  g.set(16, 22, 'q').set(18, 22, 'q');
  // Yan küçük pencere
  g.rect(5, 18, 4, 4, 'K').rect(6, 19, 2, 2, 'x').set(6, 20, 'Y');
  g.rect(25, 18, 4, 4, 'K').rect(26, 19, 2, 2, 'x').set(27, 20, 'Y');

  // Saman yığını (ahırın hemen sağında)
  g.ellipse(41, BOY + 12, 6, 4.5, 'K');
  g.ellipse(41, BOY + 12, 5, 3.5, 'P');
  g.ellipse(40, BOY + 11, 3.5, 2, 'y');
  for (let x = 37; x <= 45; x += 2) g.set(x, BOY + 14, 'Y');
  g.hline(36, 46, BOY + 15, 'X');

  // Su yalağı (sağ üst: geniş ahşap tekne, içinde su)
  g.rect(49, BOY + 10, 13, 6, 'K');
  g.rect(50, BOY + 11, 11, 4, 'w');
  g.hline(50, 60, BOY + 11, 'X');
  g.rect(51, BOY + 11, 9, 2, 'b');
  g.hline(52, 56, BOY + 11, 'c');
  g.set(58, BOY + 12, 'a');
  g.vline(50, BOY + 16, BOY + 17, 'x').vline(60, BOY + 16, BOY + 17, 'x');
  return g.toRows();
}

function cowBarnFrontRows() {
  const g = new CharGrid(BW, BH);
  const y0 = BH - 9;
  // Ön ahşap çit: iki kuşak ve sağlam direkler
  g.hline(0, BW - 1, y0 + 2, 'X').hline(0, BW - 1, y0 + 5, 'X');
  g.hline(0, BW - 1, y0 + 3, 'x');
  for (let x = 0; x < BW; x += 6) post(g, x, y0, y0 + 7);
  post(g, BW - 1, y0, y0 + 7);
  // Ortada geniş çift kanat kapı
  g.rect(25, y0 + 1, 14, 6, 'K');
  g.rect(26, y0 + 2, 12, 4, 'E');
  g.vline(32, y0 + 1, y0 + 6, 'K');
  g.line(26, y0 + 5, 31, y0 + 2, 'X');
  g.line(33, y0 + 2, 37, y0 + 5, 'X');
  g.set(31, y0 + 3, 'R').set(33, y0 + 3, 'R');
  post(g, 24, y0 - 1, y0 + 7);
  post(g, 39, y0 - 1, y0 + 7);
  for (let x = 1; x < BW - 1; x++) if (g.get(x, BH - 1) === '.') g.set(x, BH - 1, 'k');
  return g.toRows();
}

/** İnek ahırının katmanı ('back' | 'front'); kışın çatı karlanır, zemin mevsime boyanır. */
export function getCowBarnLayer(layer, season = 'summer') {
  const sprite = getSprite(`building:cowBarn:${layer}:${season}`, () => seasonal(layer === 'front' ? cowBarnFrontRows() : cowBarnBackRows(), season));
  if (season !== 'winter') return sprite;
  return winterize(sprite, layer === 'back' ? COW_BARN_WINTER_ROOF : null);
}

// ---------------------------------------------------------------------------
// İnek (15x10; variant 0 siyah-beyaz alacalı, 1 kahverengi) ve Buzağı (10x8)
// Sağa bakar; sola bakınca aynalanır. Ayak noktası en alt satırın ortası.
// ---------------------------------------------------------------------------
const COW = {
  stand: [
    '..........q.q..',
    '..KKKKKKKKKKuK.',
    '.KuuQQQuuuuKuKK',
    'KKuuQQQuuuuKKTK',
    'KuuuuQQquuuKuTK',
    'KuuuuuuQuuuKKK.',
    '.K66uuuuu66K...',
    '..KKKKKKKKK....',
    '..Q.Q...Q.Q....',
    '.kQkQkkkQkQk...',
  ],
  walk1: [
    '..........q.q..',
    '..KKKKKKKKKKuK.',
    '.KuuQQQuuuuKuKK',
    'KKuuQQQuuuuKKTK',
    'KuuuuQQquuuKuTK',
    'KuuuuuuQuuuKKK.',
    '.K66uuuuu66K...',
    '..KKKKKKKKK....',
    '...QQ....QQ....',
    '..kQQkkkkQQk...',
  ],
  graze0: [
    '...............',
    '..KKKKKKKKK....',
    '.KuuQQQuuuuKK..',
    'KKuuQQQuuuuuuK.',
    'KuuuuQQquuuqKq.',
    'KuuuuuuQuuuKuKK',
    '.K66uuuuu6KKuTK',
    '..KKKKKKKK.KKTK',
    '..Q.Q...Q...KK.',
    '.kQkQkkkQk.....',
  ],
  graze1: [
    '...............',
    '..KKKKKKKKK....',
    '.KuuQQQuuuuKK..',
    'KKuuQQQuuuuuuK.',
    'KuuuuQQquuuqKq.',
    'KuuuuuuQuuuKuKK',
    '.K66uuuuu6KKuTK',
    '..KKKKKKKK.KKpK',
    '..Q.Q...Q...KK.',
    '.kQkQkkkQk.....',
  ],
  sleep: [
    '...............',
    '...............',
    '...............',
    '..........q.q..',
    '..KKKKKKKKKKuK.',
    '.KuuQQQuuuuKuKK',
    'KKuuQQQuuuuKKTK',
    'K6uuuQQquuuKKK.',
    '.K666666666KK..',
    '..KKKKKKKKKKk..',
  ],
};
COW.walk0 = COW.stand;
const BROWN_COW = { u: 'X', 6: 'w', Q: 'x', q: 'S' };

const CALF = {
  stand: [
    '......q.q.',
    '.KKKKKKuK.',
    'KuuQQuKuKK',
    'KuuuQuKKTK',
    'K66uu6KKK.',
    '.KKKKKK...',
    '.Q.Q.Q.Q..',
    'kQkQkQkQk.',
  ],
  walk1: [
    '......q.q.',
    '.KKKKKKuK.',
    'KuuQQuKuKK',
    'KuuuQuKKTK',
    'K66uu6KKK.',
    '.KKKKKK...',
    '..QQ..QQ..',
    '.kQQkkQQk.',
  ],
  graze0: [
    '..........',
    '.KKKKKK...',
    'KuuQQuKK..',
    'KuuuQuuKK.',
    'K66uu6KuKK',
    '.KKKKKKKTK',
    '.Q.Q..KKK.',
    'kQkQkk....',
  ],
  sleep: [
    '..........',
    '..........',
    '......q.q.',
    '.KKKKKKuK.',
    'KuuQQuKuKK',
    'K66uu6KKTK',
    '.KKKKKKKk.',
    '..........',
  ],
};
CALF.walk0 = CALF.stand;
CALF.graze1 = CALF.graze0;

/** İnek (variant 0 siyah-beyaz alacalı, 1 kahverengi) ya da buzağı görseli. */
export function getCowSprite(pose, facing = 'right', young = false, variant = 0) {
  const brown = variant % 2 === 1;
  const table = young ? CALF : COW;
  const rows = table[pose] ?? table.stand;
  return getSprite(`cow:${young ? 'calf' : 'adult'}:${brown ? 'brown' : 'spotted'}:${pose}:${facing}`, () => {
    const colored = brown ? recolorRows(rows, BROWN_COW) : rows;
    return facing === 'left' ? flipRowsHorizontal(colored) : colored;
  });
}

// Menü, panel ve önizleme için tam İnek Ahırı görseli
const STATIC_COWS = [
  { x: 18, y: 28, pose: 'graze0', facing: 'right', variant: 0 },
  { x: 40, y: 31, pose: 'stand', facing: 'left', variant: 1 },
  { x: 26, y: 39, pose: 'graze1', facing: 'right', variant: 0 },
  { x: 49, y: 38, pose: 'stand', facing: 'left', young: true, variant: 1 },
];

export function getCowBarnSprite(season = 'summer') {
  const sprite = getSprite(`building:cowBarn:full:${season}`, () => {
    const g = new CharGrid(BW, BH);
    g.stamp(cowBarnBackRows(), 0, 0);
    for (const s of STATIC_COWS) {
      const base = (s.young ? CALF : COW)[s.pose];
      const rows = (s.variant ? recolorRows(base, BROWN_COW) : base).map((r) => r.replaceAll('k', 'G'));
      const flipped = s.facing === 'left' ? flipRowsHorizontal(rows) : rows;
      g.stamp(flipped, Math.round(s.x - rows[0].length / 2), BOY + s.y - rows.length + 1);
    }
    g.stamp(cowBarnFrontRows(), 0, 0);
    return seasonal(g.toRows(), season);
  });
  return season === 'winter' ? winterize(sprite, COW_BARN_WINTER_ROOF) : sprite;
}

// ---------------------------------------------------------------------------
// Mandıra (3x2 karo, görsel 48x42; tek katman)
// Beyaz badanalı taş yapı, mavi pencere pervazları, kapıda süt güğümleri,
// rafta sarı peynir tekerlekleri; çalışırken bacadan hafif buhar çıkar.
// ---------------------------------------------------------------------------
export const DAIRY_ART = { width: 48, height: 42, chimney: { x: 36, y: 2 } };
const DW = DAIRY_ART.width;
const DH = DAIRY_ART.height;
const DAIRY_WINTER_ROOF = { light: ['Z'], main: ['C'], dark: ['U'], maxRow: 15 };

function buildDairyRows(active, frame) {
  const g = new CharGrid(DW, DH);
  // Yere düşen gölge
  g.rect(3, 39, 42, 2, 'k');
  // Taş temel
  g.rect(2, 34, 44, 6, 'K');
  g.rect(3, 35, 42, 4, 'r');
  g.hline(3, 44, 35, 'q');
  g.hline(3, 44, 38, 'R');
  for (let x = 7; x < 44; x += 6) g.vline(x, 36, 38, 'M');

  // Beyaz badanalı taş duvarlar
  g.rect(2, 15, 44, 20, 'K');
  g.rect(3, 16, 42, 18, '7');
  g.hline(3, 44, 16, '6'); // saçak gölgesi
  g.hline(3, 44, 33, '6');
  // Köşelerde kesme taş dişleri
  for (let y = 17; y <= 32; y += 3) {
    g.rect(3, y, 2, 2, 'q');
    g.rect(43, y, 2, 2, 'q');
  }
  for (let y = 18; y <= 31; y += 5) {
    g.set(14, y, '6').set(30, y + 1, '6');
  }

  // Kiremit çatı
  for (let y = 4; y <= 15; y++) {
    const inset = Math.max(0, 6 - Math.floor((y - 4) * 0.55));
    const x0 = inset;
    const x1 = DW - 1 - inset;
    g.hline(x0, x1, y, (y - 4) % 3 === 2 ? 'U' : 'C');
    if ((y - 4) % 3 === 0) for (let x = x0 + 2; x < x1; x += 5) g.set(x, y, 'Z');
    g.set(x0, y, 'K').set(x1, y, 'K');
  }
  g.hline(6, DW - 7, 3, 'K');
  g.hline(7, DW - 8, 4, 'Z');
  g.hline(0, DW - 1, 15, 'K');

  // Taş baca (sağ üst) + çalışırken hafif beyaz buhar
  g.rect(34, 1, 6, 10, 'K');
  g.rect(35, 2, 4, 8, 'r');
  g.hline(35, 38, 2, 'q');
  g.set(36, 5, 'R').set(38, 7, 'R');
  if (active) {
    const shift = frame % 2;
    g.set(36 + shift, 0, 'u').set(37 + shift, 0, '7').set(35 + shift, 1, '7');
    g.set(38 - shift, 0, '6');
  }

  // Mavi pencere pervazları (sol pencerede kepenkler + üstte küçük havalandırma)
  g.rect(6, 19, 8, 8, 'K');
  g.rect(7, 20, 6, 6, 'B'); // mavi pervaz
  g.rect(8, 21, 4, 4, 'a'); // cam
  g.hline(8, 11, 24, 'c');
  g.vline(10, 21, 24, 'n');
  g.hline(8, 11, 22, 'n');
  g.hline(5, 14, 27, 'b'); // mavi denizlik
  // Kepenk yanları
  g.vline(5, 20, 26, 'B').vline(14, 20, 26, 'B');

  // Kemerli ahşap kapı (orta)
  g.rect(18, 21, 10, 14, 'K');
  g.rect(19, 22, 8, 13, 'w');
  g.hline(20, 25, 22, 'X');
  for (const x of [21, 24]) g.vline(x, 23, 34, 'x');
  g.set(25, 28, 'Y');
  // Kapı üstü mavi kemer çerçevesi
  g.hline(19, 26, 20, 'B');
  g.rect(17, 35, 12, 2, 'q');

  // Kapı önünde süt güğümleri (sol ve sağ)
  const churn = ['.KKK.', 'KquqK', 'KqqrK', 'KRRRK', 'KqqrK', '.KKK.'];
  g.stamp(churn, 12, 32);
  g.stamp(churn, 28, 33);
  g.set(14, 33, 'u').set(30, 34, 'u');

  // Sağ duvarda ahşap peynir rafı: sarı peynir tekerlekleri ve beyaz tulumlar
  g.rect(32, 20, 12, 13, 'K');
  g.rect(33, 21, 10, 11, 'x');
  g.hline(33, 42, 25, 'X'); // üst raf tahtası
  g.hline(33, 42, 29, 'X'); // orta raf tahtası
  g.hline(33, 42, 32, 'E'); // alt raf
  // Üst raf: iki sarı inek peyniri tekerleği
  g.rect(34, 22, 4, 3, 'P').hline(34, 37, 22, 'y').hline(34, 37, 24, 'O');
  g.rect(39, 22, 3, 3, 'P').hline(39, 41, 22, 'y').hline(39, 41, 24, 'O');
  // Orta raf: sarı tekerlek + beyaz keçi peyniri
  g.rect(34, 26, 4, 3, 'Y').hline(34, 37, 26, 'P').hline(34, 37, 28, 'O');
  g.rect(39, 26, 3, 3, 'u').hline(39, 41, 28, '6');
  // Alt raf: iki peynir tekerleği
  g.rect(34, 30, 3, 2, 'P').set(35, 30, 'y');
  g.rect(38, 30, 4, 2, 'u').hline(38, 41, 31, '6');

  return g.toRows();
}

/** Mandıra görseli: çalışırken (active) bacadan buhar çıkar, kışın çatı karlanır. */
export function getDairySprite(active = false, frame = 0, season = 'summer') {
  const f = active ? frame % 2 : 0;
  const sprite = getSprite(`building:dairy:${active ? 1 : 0}:${f}`, () => buildDairyRows(active, f));
  return season === 'winter' ? winterize(sprite, DAIRY_WINTER_ROOF) : sprite;
}
