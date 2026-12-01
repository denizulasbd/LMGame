// (35.5) Çok yıllık tarım yapıları:
//   Meyve Bahçesi (4x4, görsel 64x72): alçak taş duvar içinde 3x3 düzenli meyve ağacı sırası.
//     Aşamalar: nadas (dikim çukurları), dikim (çubuk fidanlar), genç (2 boy küçük taç),
//     olgun (ilkbaharda beyaz-pembe çiçekli, yazın gür yeşil, sonbaharda altın-kızıl),
//     meyveli (kırmızı elma ve sarı armut; hasatta sepetler), kışın yapraksız ve karlı dallar.
//   Bağ (4x3, görsel 64x54): alçak taş sınır içinde 3 sıra direk ve tel üstünde asma.
//     Aşamalar: nadas (boş direk-tel), dikim (asma çubukları), genç (kısa yeşil sürgünler, 2 boy),
//     olgun (dolgun yaprak dizisi), üzümlü (mor salkımlar; hasatta üzüm sepetleri), kışın çıplak çubuk ve karlı direk.
// Kış görsellerini kendileri çizer (OWN_WINTER_ART). Önbellek anahtarı ilerlemeyi en çok 3 basamağa yuvarlar.
import { getSprite, CharGrid } from '../PixelSprite.js';

export const ORCHARD_ART = { width: 64, height: 72 };
export const VINEYARD_ART = { width: 64, height: 54 };

function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function groundPalette(season) {
  if (season === 'winter') return { base: '6', hi: '7', lo: '5', alt: '5' };
  if (season === 'autumn') return { base: '&', hi: '*', lo: '%', alt: '+' };
  return { base: 'g', hi: 'h', lo: 'G', alt: 'h' };
}

function leafPalette(season) {
  if (season === 'autumn') return { outline: '1', shade: '2', main: '3', light: '4', accent: '9' };
  if (season === 'spring') return { outline: 'F', shade: 'f', main: 'v', light: 'V', accent: 'H' };
  return { outline: 'F', shade: 'f', main: 'v', light: 'V', accent: 'V' };
}

/** Alçak taş duvar (alt ortada geniş giriş açıklığı ve ahşap giriş direkleri). */
function drawStoneWall(g, topY, W, H, frozen) {
  const top = frozen ? '7' : 'q';
  const mid = frozen ? '6' : 'r';
  const dark = frozen ? '5' : 'R';
  // Üst taş duvar
  for (let x = 2; x < W - 2; x++) {
    const joint = x % 6 === 0;
    g.set(x, topY, joint ? 'M' : top);
    g.set(x, topY + 1, joint ? 'M' : mid);
    g.set(x, topY + 2, joint ? 'M' : dark);
  }
  // Alt taş duvar (ortada 26..37 giriş açıklığı)
  for (let x = 2; x < W - 2; x++) {
    if (x >= 26 && x <= 37) continue;
    const joint = x % 6 === 0;
    g.set(x, H - 4, joint ? 'M' : top);
    g.set(x, H - 3, joint ? 'M' : mid);
    g.set(x, H - 2, joint ? 'M' : dark);
    g.set(x, H - 1, 'Q');
  }
  // Sol ve sağ taş kenar
  for (let y = topY + 1; y < H - 3; y++) {
    const joint = y % 5 === 0;
    g.set(1, y, joint ? 'M' : mid);
    g.set(2, y, joint ? 'M' : dark);
    g.set(W - 3, y, joint ? 'M' : top);
    g.set(W - 2, y, joint ? 'M' : dark);
  }
  // Köşe ve giriş ahşap direkleri
  const posts = [[1, topY - 1], [W - 2, topY - 1], [1, H - 6], [W - 2, H - 6], [25, H - 6], [38, H - 6]];
  for (const [px, py] of posts) {
    g.vline(px, py, py + 4, 'x');
    g.set(px, py, frozen ? '8' : 'E');
    g.set(px, py + 1, 'X');
  }
}

// ---------------------------------------------------------------------------
// Meyve Bahçesi (4x4, 64x72: üstte 8 px taç taşması)
// ---------------------------------------------------------------------------

function drawOrchardBasket(g, x, y, apple) {
  g.stamp(['.KKK.', apple ? 'KoPoK' : 'KPoPK', 'KXwXK', '.KKK.'], x, y);
}

function drawWinterTree(g, cx, baseY, mature) {
  // Yapraksız, karla örtülü dallar
  const h = mature ? 10 : 6;
  g.ellipse(cx, baseY + 1, mature ? 4.5 : 3, 1.5, '5');
  g.vline(cx, baseY - h, baseY, 'x');
  if (mature) g.vline(cx + 1, baseY - h + 2, baseY, 'w');
  if (mature) {
    g.line(cx, baseY - 6, cx - 5, baseY - 11, 'x');
    g.line(cx, baseY - 7, cx + 5, baseY - 12, 'w');
    g.line(cx, baseY - 9, cx - 2, baseY - 14, 'x');
    g.line(cx, baseY - 9, cx + 3, baseY - 13, 'w');
    // Dalların üstünde kar örtüsü
    g.hline(cx - 5, cx - 2, baseY - 12, '8');
    g.hline(cx + 2, cx + 5, baseY - 13, '8');
    g.hline(cx - 3, cx + 2, baseY - 15, '7');
    g.set(cx - 1, baseY - 15, '8').set(cx + 1, baseY - 14, '8');
  } else {
    g.line(cx, baseY - 4, cx - 3, baseY - 7, 'x');
    g.line(cx, baseY - 5, cx + 3, baseY - 8, 'w');
    g.hline(cx - 3, cx - 1, baseY - 8, '8');
    g.hline(cx + 1, cx + 3, baseY - 9, '8');
  }
}

function drawFruitTree(g, cx, baseY, mode, season, treeIndex, showFruit) {
  const frozen = season === 'winter';
  if (mode === 'hole') {
    g.ellipse(cx, baseY, 3.2, 1.6, frozen ? '5' : 'D');
    g.ellipse(cx, baseY - 0.3, 2, 1, frozen ? '6' : 'd');
    g.vline(cx + 2, baseY - 4, baseY, 'w').set(cx + 2, baseY - 4, 'E');
    return;
  }
  if (mode === 'sapling') {
    g.ellipse(cx, baseY + 0.5, 2.5, 1.2, frozen ? '5' : 'D');
    g.vline(cx, baseY - 6, baseY, 'x');
    g.set(cx, baseY - 5, 'w');
    if (frozen) {
      g.set(cx - 1, baseY - 6, '8').set(cx, baseY - 7, '8').set(cx + 1, baseY - 6, '7');
    } else {
      g.set(cx - 1, baseY - 6, 'v').set(cx + 1, baseY - 6, 'v').set(cx, baseY - 7, 'V');
    }
    return;
  }

  if (frozen) {
    drawWinterTree(g, cx, baseY, mode === 'mature');
    if (showFruit) {
      const fCol = treeIndex % 2 === 0 ? 'o' : 'P';
      g.set(cx - 3, baseY - 10, fCol).set(cx + 3, baseY - 11, fCol);
    }
    return;
  }

  const pal = leafPalette(season);
  // Gölge ve gövde
  const shadowR = mode === 'young0' ? 3.2 : mode === 'young1' ? 4.4 : 6;
  g.ellipse(cx, baseY + 1, shadowR, 1.7, 'k');
  const trunkH = mode === 'young0' ? 5 : mode === 'young1' ? 6 : 8;
  g.vline(cx, baseY - trunkH, baseY, 'x');
  if (mode !== 'young0') g.vline(cx + 1, baseY - trunkH + 1, baseY, 'w');

  // Taç öbekleri (cherryTree / meşe tarzı bulut taç)
  const cy = mode === 'young0' ? baseY - 7 : mode === 'young1' ? baseY - 9 : baseY - 11.5;
  const blobs =
    mode === 'young0'
      ? [[cx, cy, 3.2, 2.6], [cx - 1.5, cy + 0.5, 2, 1.8], [cx + 1.5, cy + 0.5, 2, 1.8]]
      : mode === 'young1'
        ? [[cx, cy, 4.6, 3.6], [cx - 2.4, cy + 1, 2.4, 2.2], [cx + 2.4, cy + 1, 2.4, 2.2], [cx, cy - 2, 2.6, 2]]
        : [
            [cx, cy, 6.2, 4.6],
            [cx - 3.6, cy + 1.1, 3.2, 2.8],
            [cx + 3.6, cy + 1.1, 3.2, 2.8],
            [cx - 2.2, cy - 2.6, 3.2, 2.5],
            [cx + 2.2, cy - 2.6, 3.2, 2.5],
            [cx, cy + 2.2, 4, 2.2],
          ];
  for (const [bx, by, rx, ry] of blobs) g.ellipse(bx, by, rx + 0.75, ry + 0.75, pal.outline);
  for (const [bx, by, rx, ry] of blobs) g.ellipse(bx, by, rx, ry, pal.main);

  // Sol üstten ışık, alt sağa gölge
  const rSpan = mode === 'mature' ? 7 : 5;
  for (let y = Math.floor(cy - rSpan); y <= Math.ceil(cy + rSpan); y++) {
    for (let x = Math.floor(cx - rSpan); x <= Math.ceil(cx + rSpan); x++) {
      if (g.get(x, y) !== pal.main) continue;
      const d = (x - cx) / rSpan + (y - cy) / rSpan;
      if (d > 0.45) g.set(x, y, pal.shade);
      else if (d < -0.55) g.set(x, y, pal.light);
    }
  }

  // İlkbahar: olgun ağaçlarda beyaz-pembe çiçekler
  if (mode === 'mature' && season === 'spring') {
    const blossoms = [[-4, -1], [-1, -3], [2, -3], [4, 0], [-2, 1], [1, 2], [3, -1], [-3, 1]];
    blossoms.forEach(([dx, dy], i) => {
      const x = Math.round(cx + dx);
      const y = Math.round(cy + dy);
      if (g.get(x, y) !== '.' && g.get(x, y) !== pal.outline) g.set(x, y, (i + treeIndex) % 2 === 0 ? 'u' : 'p');
    });
  }

  // Meyveli (ripe / harvesting): kırmızı elma ve sarı armut noktaları
  if (mode === 'mature' && showFruit) {
    const isApple = treeIndex % 2 === 0;
    const fCol = isApple ? 'o' : 'P';
    const fHi = isApple ? 'Z' : 'Y';
    const spots = [[-4, 0], [-1, -3], [3, -2], [4, 1], [-2, 2], [1, 1], [0, -1]];
    spots.forEach(([dx, dy], i) => {
      const x = Math.round(cx + dx);
      const y = Math.round(cy + dy);
      if (g.get(x, y) !== '.' && g.get(x, y) !== pal.outline) {
        g.set(x, y, fCol);
        if (i % 2 === 0 && g.get(x, y + 1) !== '.') g.set(x, y + 1, fHi);
      }
    });
  }
}

function buildOrchardRows(season, stage, mature, step) {
  const { width: W, height: H } = ORCHARD_ART;
  const g = new CharGrid(W, H);
  const frozen = season === 'winter';
  const gp = groundPalette(season);
  const topY = 8; // 64x64 ayak izi y = 8..71, üstteki 8 px ağaç tepeleri için

  // Çimen / kar zemini
  g.rect(0, topY, W, H - topY, gp.base);
  for (let y = topY; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const h = hash(x, y, 53);
      if (h > 0.87) g.set(x, y, gp.hi);
      else if (h > 0.77) g.set(x, y, gp.lo);
      else if (!frozen && h < 0.025 && x > 4 && x < W - 4 && y > topY + 3 && y < H - 4) g.set(x, y, season === 'spring' ? 'u' : gp.alt);
    }
  }
  // Giriş patikası
  g.rect(27, H - 6, 10, 6, frozen ? '5' : 'd');
  for (let x = 28; x < 36; x += 3) g.set(x, H - 4, frozen ? '7' : 'e');

  drawStoneWall(g, topY, W, H, frozen);

  // 3x3 düzenli ağaç sırası (yukarıdan aşağıya çizilir ki alt sıranın tacı üst sıranın önünde dursun)
  const cols = [14, 32, 50];
  const rows = [23, 42, 61];
  let idx = 0;
  for (let ri = 0; ri < rows.length; ri++) {
    for (let ci = 0; ci < cols.length; ci++) {
      const cx = cols[ci];
      const by = rows[ri];
      let mode = 'mature';
      let showFruit = false;
      if (stage === 'fallow') {
        mode = 'hole';
      } else if (stage === 'sowing') {
        const plantedCount = (step + 1) * 3; // 3 -> 6 -> 9
        mode = idx < plantedCount ? 'sapling' : 'hole';
      } else if (stage === 'growing' && !mature) {
        mode = step === 0 ? 'young0' : 'young1';
      } else if (stage === 'ripe') {
        mode = 'mature';
        showFruit = true;
      } else if (stage === 'harvesting') {
        mode = 'mature';
        // Hasat ilerledikçe (step 0..2) ağaçlardaki meyve azalır, dipte sepetler görünür
        const picked = (step + 1) * 2;
        showFruit = idx >= picked;
      }
      drawFruitTree(g, cx, by, mode, season, idx, showFruit);
      idx++;
    }
  }

  // Hasatta girişin iki yanında dolu meyve sepetleri
  if (!frozen && stage === 'harvesting') {
    drawOrchardBasket(g, 20, H - 9, true);
    if (step >= 1) drawOrchardBasket(g, 39, H - 9, false);
  }

  return g.toRows();
}

/**
 * Meyve Bahçesi görseli (64x72). Önbellek anahtarı en çok 3 ilerleme basamağına yuvarlanır.
 */
export function getOrchardSprite(season = 'summer', stage = 'ripe', mature = true, growth = 1) {
  const s = season === 'spring' || season === 'summer' || season === 'autumn' || season === 'winter' ? season : 'summer';
  const st = stage ?? 'ripe';
  const isMat = st === 'ripe' || st === 'harvesting' ? true : Boolean(mature);
  const gVal = Number(growth) || 0;
  let stateKey = 'mature';
  let step = 0;
  if (st === 'fallow') stateKey = 'fallow';
  else if (st === 'sowing') {
    step = Math.min(2, Math.max(0, Math.floor(gVal * 3)));
    stateKey = `sowing:${step}`;
  } else if (st === 'growing' && !isMat) {
    step = gVal < 0.5 ? 0 : 1;
    stateKey = `young:${step}`;
  } else if (st === 'ripe') stateKey = 'ripe';
  else if (st === 'harvesting') {
    step = Math.min(2, Math.max(0, Math.floor(gVal * 3)));
    stateKey = `harvesting:${step}`;
  }
  return getSprite(`building:orchard:${s}:${stateKey}`, () => buildOrchardRows(s, st, isMat, step));
}

// ---------------------------------------------------------------------------
// Bağ (4x3, 64x54: üstte 6 px direk / yaprak taşması)
// ---------------------------------------------------------------------------

function drawGrapeBasket(g, x, y) {
  g.stamp(['.KKK.', 'KimlK', 'KXwXK', '.KKK.'], x, y);
}

function drawTrellisRow(g, ry, season, mode, rowIndex, showGrapes, cutClusters) {
  const frozen = season === 'winter';
  const pal = leafPalette(season);
  const x0 = 6;
  const x1 = 57;
  const posts = [7, 23, 39, 55];

  // Toprak sıra şeridi (sıcak yamaç toprağı)
  g.hline(x0, x1, ry, frozen ? '5' : 'D');
  g.hline(x0, x1, ry + 1, frozen ? '7' : 'e');

  // Direkler ve iki yatay tel
  g.hline(x0 + 1, x1 - 1, ry - 6, frozen ? '7' : 'r');
  g.hline(x0 + 1, x1 - 1, ry - 3, frozen ? '6' : 'R');
  for (const px of posts) {
    g.vline(px, ry - 9, ry, 'x');
    g.vline(px + 1, ry - 9, ry, 'w');
    g.set(px, ry - 9, frozen ? '8' : 'E');
    if (frozen) g.set(px + 1, ry - 9, '8');
  }

  if (mode === 'empty') return;

  if (mode === 'sowing') {
    for (let x = x0 + 3; x < x1 - 2; x += 8) {
      g.vline(x, ry - 4, ry, 'x');
      if (!frozen) g.set(x, ry - 5, 'V').set(x + 1, ry - 4, 'v');
    }
    return;
  }

  if (frozen) {
    // Kış: tel boyunca çıplak kahverengi asma çubukları ve kar öbekleri
    for (let x = x0 + 2; x < x1 - 2; x += 2) {
      g.set(x, ry - 5 + ((x + rowIndex) % 2), 'x');
      if (mode === 'mature') g.set(x, ry - 7 + ((x + rowIndex) % 2), 'w');
      if (x % 6 === 0) g.set(x, ry - 8, '8');
    }
    if (showGrapes) {
      for (let x = x0 + 6; x < x1 - 4; x += 12) g.set(x, ry - 4, 'm');
    }
    return;
  }

  if (mode === 'young0' || mode === 'young1') {
    const span = mode === 'young0' ? 4 : 7;
    for (let x = x0 + 3; x < x1 - 2; x += 8) {
      g.vline(x, ry - span, ry, 'x');
      g.ellipse(x, ry - span, mode === 'young0' ? 1.8 : 3.2, mode === 'young0' ? 1.5 : 2.2, pal.outline);
      g.ellipse(x, ry - span, mode === 'young0' ? 1.2 : 2.5, mode === 'young0' ? 1 : 1.6, pal.main);
      g.set(x - 1, ry - span - 1, pal.light);
    }
    return;
  }

  // Olgun asma dizisi: tel boyunca gür yaprak şeridi
  for (let x = x0 + 2; x <= x1 - 2; x++) {
    const wave = ((x * 3 + rowIndex * 5) % 4 === 0) ? 1 : 0;
    const topLeaf = ry - 9 - wave;
    const botLeaf = ry - 2 + ((x + rowIndex) % 3 === 0 ? 1 : 0);
    g.set(x, topLeaf - 1, pal.outline);
    g.set(x, botLeaf + 1, pal.outline);
    for (let y = topLeaf; y <= botLeaf; y++) {
      const h = hash(x, y, 71 + rowIndex);
      const col = y <= topLeaf + 1 && h > 0.35 ? pal.light : y >= botLeaf - 1 || h < 0.25 ? pal.shade : pal.main;
      g.set(x, y, col);
    }
  }
  // Direk tepeleri yaprakların arasından seçilir
  for (const px of posts) g.set(px, ry - 10, 'E').set(px + 1, ry - 10, 'X');

  // İlkbaharda taze açık filizler
  if (season === 'spring') {
    for (let x = x0 + 5; x < x1 - 4; x += 9) g.set(x, ry - 8, 'H');
  }

  // Üzüm salkımları (mor salkım: dolgun ters üçgen + koyu kontur, sonbahar yapraklarından seçilir)
  if (showGrapes) {
    let ci = 0;
    for (let x = x0 + 5; x < x1 - 4; x += 7) {
      if (ci >= cutClusters) {
        const gy = ry - 5 + (ci % 2);
        g.set(x - 1, gy, 'i').set(x, gy, 'l').set(x + 1, gy, 'm');
        g.set(x - 1, gy + 1, 'l').set(x, gy + 1, 'i').set(x + 1, gy + 1, 'm');
        g.set(x - 1, gy + 2, 'm').set(x, gy + 2, 'l').set(x + 1, gy + 2, 'm');
        g.set(x, gy + 3, 'K');
      }
      ci++;
    }
  }
}

function buildVineyardRows(season, stage, mature, step, vintage = false) {
  const { width: W, height: H } = VINEYARD_ART;
  const g = new CharGrid(W, H);
  const frozen = season === 'winter';
  const gp = groundPalette(season);
  const topY = 6; // 64x48 ayak izi y = 6..53, üstteki 6 px asma direği / yaprağı için

  // Çimen / yamaç toprağı zemini
  g.rect(0, topY, W, H - topY, gp.base);
  for (let y = topY; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const h = hash(x, y, 61);
      if (h > 0.86) g.set(x, y, gp.hi);
      else if (h > 0.74) g.set(x, y, gp.lo);
      else if (!frozen && h < 0.04 && x > 4 && x < W - 4 && y > topY + 2 && y < H - 4) g.set(x, y, 'd');
    }
  }
  g.rect(27, H - 5, 10, 5, frozen ? '5' : 'd');

  drawStoneWall(g, topY, W, H, frozen);

  // 3 sıra asma (yukarıdan aşağıya)
  const rowYs = [17, 31, 45];
  rowYs.forEach((ry, ri) => {
    let mode = 'mature';
    let showGrapes = false;
    let cutClusters = 0;
    if (stage === 'fallow') {
      mode = 'empty';
    } else if (stage === 'sowing') {
      mode = ri <= step ? 'sowing' : 'empty';
    } else if (stage === 'growing' && !mature) {
      mode = step === 0 ? 'young0' : 'young1';
    } else if (stage === 'ripe') {
      mode = 'mature';
      showGrapes = true;
    } else if (stage === 'harvesting') {
      mode = 'mature';
      showGrapes = true;
      cutClusters = (step + 1) * 2;
    }
    drawTrellisRow(g, ry, season, mode, ri, showGrapes, cutClusters);
  });

  if (!frozen && vintage) {
    // (35.6) Bağbozumu: sıraların yanında 3 dolu üzüm sepeti
    drawGrapeBasket(g, 8, 20);
    drawGrapeBasket(g, 50, 34);
    drawGrapeBasket(g, 20, H - 9);
    if (stage === 'harvesting' && step >= 1) drawGrapeBasket(g, 39, H - 9);
  } else if (!frozen && stage === 'harvesting') {
    drawGrapeBasket(g, 20, H - 9);
    if (step >= 1) drawGrapeBasket(g, 39, H - 9);
  }

  return g.toRows();
}

/**
 * Bağ görseli (64x54). Önbellek anahtarı en çok 3 ilerleme basamağına yuvarlanır;
 * vintage yalnızca olgun / hasat (kış dışı) iken anahtara eklenir.
 */
export function getVineyardSprite(season = 'autumn', stage = 'ripe', mature = true, growth = 1, vintage = false) {
  const s = season === 'spring' || season === 'summer' || season === 'autumn' || season === 'winter' ? season : 'autumn';
  const st = stage ?? 'ripe';
  const isMat = st === 'ripe' || st === 'harvesting' ? true : Boolean(mature);
  const gVal = Number(growth) || 0;
  let stateKey = 'mature';
  let step = 0;
  if (st === 'fallow') stateKey = 'fallow';
  else if (st === 'sowing') {
    step = Math.min(2, Math.max(0, Math.floor(gVal * 3)));
    stateKey = `sowing:${step}`;
  } else if (st === 'growing' && !isMat) {
    step = gVal < 0.5 ? 0 : 1;
    stateKey = `young:${step}`;
  } else if (st === 'ripe') stateKey = 'ripe';
  else if (st === 'harvesting') {
    step = Math.min(2, Math.max(0, Math.floor(gVal * 3)));
    stateKey = `harvesting:${step}`;
  }
  const v = Boolean(vintage) && s !== 'winter' && (st === 'ripe' || st === 'harvesting');
  return getSprite(`building:vineyard:${s}:${stateKey}${v ? ':v' : ''}`, () => buildVineyardRows(s, st, isMat, step, v));
}
