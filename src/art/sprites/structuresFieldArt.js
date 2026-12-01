// (35.4) Büyük Tarla (4x4, 64x64): sürülmüş toprak, alçak taş-ahşap sınır, köşede küçük alet sundurması
// ve aşamaya göre ekin sıraları (nadas -> ekim -> büyüme [3 boy] -> olgun -> kısmen biçilmiş hasat).
// Kışın karla örtülür (OWN_WINTER_ART). Önbellek anahtarı büyümeyi 3 basamağa yuvarlar.
import { getSprite, CharGrid } from '../PixelSprite.js';

export const FIELD_ART = { width: 64, height: 64 };
const W = FIELD_ART.width;
const H = FIELD_ART.height;

// Aşamalara göre tek öbek ekin damgaları (5x5 / 5x4; palette.js renkleri)
const SPROUT = ['.....', '..V..', '.v.v.', '.f.f.'];
const GROW_MID = ['..V..', '.vVv.', 'fvVvf', '.f.f.'];

const GROW_TALL = {
  barley: ['S.V.S', 'vSvSv', 'fvfvf', '.f.f.'],
  wheat: ['P.V.P', 'vPvPv', 'fvfvf', '.f.f.'],
  vegetables: ['.vVv.', 'vVfVv', 'fOvof', '.fff.'],
};

const RIPE = {
  // Arpa: açık altın / saman sarısı zarif başaklar
  barley: ['y.S.y', 'SySyS', 'sPsPs', '.z.z.', '.z.z.'],
  // Buğday: koyu altın / kehribar dolgun başaklar
  wheat: ['9.9.9', 'P9P9P', '4Y4Y4', '.Y.Y.', '.Y.Y.'],
  // Sebze: lahana, domates ve havuç (yeşil-kırmızı-turuncu)
  vegetables: null,
};

const VEG_PLANTS = [
  ['.vVv.', 'vVfVv', 'fvVvf', '.fff.'], // lahana
  ['..v..', '.vov.', 'vovov', '.fvf.'], // domates
  ['.v.v.', '..v..', '.OOO.', '..O..'], // havuç
];

const STUBBLE = ['.....', '.....', '.z.z.', 'z.z.z'];
const SHEAF_BARLEY = ['.ySy.', 'ySsSy', '.zXz.', 'z.X.z'];
const SHEAF_WHEAT = ['.9P9.', '9PYP9', '.4X4.', 'Y.X.Y'];
const BASKET_VEG = ['.voO.', 'vOVov', 'KXwXK', '.KKK.'];
const SNOW_ROW = ['.....', '.787.', '67776', '56665'];

function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function drawToolShed(g, frozen) {
  // Sol üst köşede küçük açık alet sundurması (korkuluk değil!)
  // Gövde ve arka duvar (x: 3..15, y: 3..13)
  g.rect(4, 7, 11, 7, 'K');
  g.rect(5, 8, 9, 5, 'x');
  g.hline(5, 13, 9, 'w');
  // İçeride dayalı çapa ve küçük tohum çuvalı
  g.line(7, 8, 9, 12, 'X');
  g.set(6, 8, 'q').set(7, 8, 'q');
  g.rect(11, 10, 3, 3, 's').set(12, 10, 'S').set(11, 12, 'z');
  // Ön direkler
  g.vline(4, 7, 13, 'K').vline(5, 8, 13, 'X');
  g.vline(14, 7, 13, 'K').vline(13, 8, 13, 'X');
  // Eğimli tahta / kiremit sundurma çatısı
  g.rect(3, 3, 13, 5, 'K');
  if (frozen) {
    g.rect(4, 4, 11, 3, '7');
    g.hline(4, 14, 4, '8');
    g.hline(4, 14, 6, '6');
  } else {
    g.rect(4, 4, 11, 3, 'C');
    g.hline(4, 14, 4, 'Z');
    g.hline(4, 14, 6, 'U');
    for (let x = 6; x <= 12; x += 3) g.set(x, 5, 'U');
  }
}

function drawBorder(g, frozen) {
  // Kenarda alçak taş sınır + köşe ahşap direkleri ve alt ortada geniş giriş aralığı
  const topStone = frozen ? '7' : 'q';
  const midStone = frozen ? '6' : 'r';
  const darkStone = frozen ? '5' : 'R';
  // Üst ve alt taş bordür (sağdan sola; üst sol sundurma arkasında kalır)
  for (let x = 16; x < W - 2; x++) {
    const joint = x % 5 === 0;
    g.set(x, 1, joint ? 'M' : topStone);
    g.set(x, 2, joint ? 'M' : darkStone);
  }
  for (let x = 2; x < W - 2; x++) {
    if (x >= 26 && x <= 37) continue; // alt orta giriş aralığı
    const joint = x % 5 === 0;
    g.set(x, H - 3, joint ? 'M' : topStone);
    g.set(x, H - 2, joint ? 'M' : midStone);
    g.set(x, H - 1, 'Q');
  }
  // Sol ve sağ alçak ahşap çit kuşağı + taşlar
  for (let y = 14; y < H - 3; y++) {
    g.set(1, y, y % 4 === 0 ? 'x' : 'X');
    g.set(2, y, y % 5 === 0 ? 'M' : midStone);
  }
  for (let y = 2; y < H - 3; y++) {
    g.set(W - 2, y, y % 4 === 0 ? 'x' : 'X');
    g.set(W - 3, y, y % 5 === 0 ? 'M' : midStone);
  }
  // Köşe ve giriş direkleri
  const posts = [[1, 14], [1, H - 5], [W - 2, 1], [W - 2, H - 5], [25, H - 5], [38, H - 5]];
  for (const [px, py] of posts) {
    g.vline(px, py, py + 4, 'x');
    g.set(px, py, frozen ? '8' : 'E');
    g.set(px, py + 1, 'X');
  }
}

function buildFieldRows(season, stage, crop, step) {
  const g = new CharGrid(W, H);
  const frozen = season === 'winter';

  // Dış ince çimen şeridi + sürülmüş geniş toprak gövde
  g.rect(0, 0, W, H, frozen ? '6' : 'g');
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (x >= 3 && x < W - 3 && y >= 3 && y < H - 3) continue;
      const h = hash(x, y, 41);
      if (frozen) {
        if (h > 0.85) g.set(x, y, '7');
        else if (h > 0.72) g.set(x, y, '5');
      } else if (h > 0.86) g.set(x, y, 'h');
      else if (h > 0.78) g.set(x, y, 'G');
    }
  }

  // Sürülmüş toprak zemini
  g.rect(3, 3, W - 6, H - 6, frozen ? '6' : 'd');
  // Alt giriş patikası
  g.rect(26, H - 4, 12, 4, frozen ? '6' : 'd');

  // 7 yatay karık (toprak çizgisi + ekin sırası)
  // İlk iki sıra sağ tarafta başlar (sol üstte alet sundurması var)
  const rowYs = [6, 13, 21, 29, 37, 45, 53];
  rowYs.forEach((ry, ri) => {
    const xStart = ri < 2 ? 17 : 5;
    const xEnd = W - 6;
    // Karık çizgileri (nadas dahil her aşamada düzenli sürülmüş toprak dokusu)
    g.hline(xStart, xEnd, ry + 4, frozen ? '5' : 'D');
    g.hline(xStart, xEnd, ry + 5, frozen ? '7' : 'e');
    for (let x = xStart; x <= xEnd; x++) {
      const h = hash(x, ry, 47);
      if (frozen) {
        if (h > 0.75) g.set(x, ry + 2, '7');
        else if (h > 0.6) g.set(x, ry + 3, '5');
      } else {
        if (h > 0.82) g.set(x, ry + 2, 'D');
        else if (h > 0.74) g.set(x, ry + 1, 'e');
      }
    }

    if (frozen) {
      // Kış: karla örtülü nadas; olgun / biçilen ekin kalmışsa kar öbeklerinin arasında sarı saman uçları
      for (let x = xStart + 1; x < xEnd - 4; x += 8) {
        g.stamp(SNOW_ROW, x, ry);
        if ((stage === 'ripe' || stage === 'harvesting') && (x + ri) % 3 === 0) g.set(x + 2, ry + 1, 'Y');
      }
      return;
    }

    if (stage === 'fallow') return;

    if (stage === 'sowing') {
      // Ekim: ilerledikçe (step 0..2) sıralar koyu taze karık ve tohum noktalarıyla dolar
      const sownRows = Math.ceil(((step + 1) / 3) * rowYs.length);
      if (ri < sownRows) {
        g.hline(xStart, xEnd, ry + 3, 'D');
        for (let x = xStart + 2; x < xEnd - 1; x += 4) g.set(x, ry + 2, crop === 'vegetables' ? 'v' : 's');
      }
      return;
    }

    if (stage === 'growing') {
      const plant = step === 0 ? SPROUT : step === 1 ? GROW_MID : (GROW_TALL[crop] ?? GROW_MID);
      for (let x = xStart + 1; x < xEnd - 4; x += 6) g.stamp(plant, x, ry);
      return;
    }

    if (stage === 'ripe' || stage === 'harvesting') {
      // Hasatta kısmen biçilmiş: step 0 (%25), 1 (%50), 2 (%75) kadar alan biçilmiş anız + demet/sepet
      const cutRatio = stage === 'harvesting' ? (step + 1) * 0.25 : 0;
      const cols = Math.floor((xEnd - 4 - (xStart + 1)) / 6) + 1;
      const cutCols = Math.floor(cols * cutRatio);
      for (let ci = 0; ci < cols; ci++) {
        const x = xStart + 1 + ci * 6;
        const cut = stage === 'harvesting' && (ri + ci) % Math.max(1, cols) < cutCols;
        if (cut) {
          const isBundle = ci % 3 === 1 && ri % 2 === 1;
          const bundle = crop === 'vegetables' ? BASKET_VEG : crop === 'barley' ? SHEAF_BARLEY : SHEAF_WHEAT;
          g.stamp(isBundle ? bundle : STUBBLE, x, ry + 1);
        } else {
          const plant = crop === 'vegetables' ? VEG_PLANTS[(ri + ci) % VEG_PLANTS.length] : (RIPE[crop] ?? RIPE.wheat);
          g.stamp(plant, x, ry);
        }
      }
    }
  });

  drawBorder(g, frozen);
  drawToolShed(g, frozen);
  return g.toRows();
}

/**
 * Büyük Tarla görseli (64x64). Büyüme / ekim / hasat oranı 3 basamağa yuvarlanır (önbellek patlamaz).
 * @param {string} season
 * @param {'fallow'|'sowing'|'growing'|'ripe'|'harvesting'} stage
 * @param {'barley'|'vegetables'|'wheat'} crop
 * @param {number} growth 0..1
 */
export function getFieldSprite(season = 'summer', stage = 'ripe', crop = 'wheat', growth = 1) {
  const frozen = season === 'winter';
  const cropKey = crop === 'barley' || crop === 'vegetables' || crop === 'wheat' ? crop : 'wheat';
  const step = Math.min(2, Math.max(0, Math.floor((Number(growth) || 0) * 3)));
  const mode = frozen ? 'winter' : 'open';
  const key =
    stage === 'fallow'
      ? `building:field:${mode}:fallow`
      : stage === 'ripe'
        ? `building:field:${mode}:ripe:${cropKey}`
        : stage === 'sowing'
          ? `building:field:${mode}:sowing:${cropKey}:${step}`
          : `building:field:${mode}:${stage}:${cropKey}:${step}`;
  return getSprite(key, () => buildFieldRows(season, stage, cropKey, step));
}
