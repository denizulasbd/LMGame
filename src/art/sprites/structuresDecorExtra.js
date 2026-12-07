// (46.0) Yeni dekoratif yapıların pixel art sprite üreticileri.
// Onaylanmış 13 yapı: Kütük Bank, Bahçe Piknik Masası, Bahçe Salıncağı, Mermer Çifte Bank,
// Kuş Evi ve Yemlik, Çiçekli El Arabası, Budanmış Süs Çalısı, Arı Kovanları, Sarmaşıklı Pergola,
// Nilüferli Koi Göleti, Meydan Saat Direği, Usturlap ve Teleskop Terası, Şemsiyeli Çay Bahçesi.
import { getSprite, CharGrid } from '../PixelSprite.js';

export const TOWN_CLOCK_POST_ART = {
  width: 16,
  height: 40,
  light: { x: 8, y: 12 },
};

export const OBSERVATORY_TERRACE_ART = {
  width: 32,
  height: 40,
  light: { x: 16, y: 11 },
  lamps: [
    { x: 4, y: 21 },
    { x: 28, y: 21 },
  ],
};

export const TEA_GARDEN_ART = {
  width: 48,
  height: 38,
  lamps: [
    { x: 3, y: 19 },
    { x: 44, y: 19 },
  ],
  canopies: [
    { x: 14, y: 13 },
    { x: 34, y: 13 },
  ],
};

// ---------------------------------------------------------------------------
// 1) Kütük Bank (1x1, 16x16) — Sırtlıksız kabuklu kütük + taş takoz + mantar
// ---------------------------------------------------------------------------
function buildLogBenchRows(season) {
  const g = new CharGrid(16, 16);
  g.ellipse(8, 14.3, 6.8, 1.3, 'k');
  for (const sx of [2, 11]) {
    g.rect(sx, 11, 3, 3, 'K');
    g.set(sx + 1, 12, 'r').set(sx + 1, 13, 'R');
  }
  g.rect(1, 7, 14, 5, 'K');
  g.hline(2, 13, 8, 'E');
  g.hline(2, 13, 9, 'X');
  g.hline(2, 13, 10, 'w');
  g.hline(2, 13, 11, 'x');
  g.rect(1, 8, 2, 3, 'K').set(1, 9, 'S').set(1, 10, 's');
  g.rect(13, 8, 2, 3, 'K').set(14, 9, 'S').set(14, 10, 's');
  g.set(6, 10, 'x').set(10, 9, 'w').set(5, 8, 'S');
  if (season === 'winter') {
    g.hline(3, 12, 7, '7').hline(4, 10, 8, '8');
  } else {
    g.set(0, 13, 'g').set(1, 13, 'h');
    g.set(14, 13, 'o').set(15, 13, 'o').set(14, 14, 'u');
  }
  return g.toRows();
}

export function getLogBenchSprite(season = 'summer') {
  const s = season === 'winter' ? 'winter' : 'summer';
  return getSprite(`building:logBench:${s}`, () => buildLogBenchRows(s));
}

// ---------------------------------------------------------------------------
// 2) Bahçe Piknik Masası (2x1, 32x20) — Karşılıklı oturaklı, örtülü & sürahili
// ---------------------------------------------------------------------------
function buildPicnicTableRows(season) {
  const g = new CharGrid(32, 20);
  g.ellipse(16, 17.8, 14.5, 1.8, 'k');
  // Arka ve ön uzun oturak sıraları
  g.rect(4, 5, 24, 3, 'K').hline(5, 26, 6, 'E');
  g.rect(2, 13, 28, 3, 'K').hline(3, 28, 14, 'E').hline(3, 28, 15, 'X');
  // Çapraz ahşap ayaklar
  for (const lx of [6, 23]) {
    g.rect(lx, 15, 3, 3, 'K').vline(lx + 1, 15, 17, 'x');
  }
  // Ana masa tablası
  g.rect(3, 8, 26, 5, 'K');
  g.hline(4, 27, 9, 'E').hline(4, 27, 10, 'X').hline(4, 27, 11, 'w');
  // Ortada kareli piknik örtüsü + sepet & sürahi
  for (let y = 9; y <= 12; y++) {
    for (let x = 11; x <= 20; x++) {
      g.set(x, y, (x + y) % 2 === 0 ? 'o' : 'u');
    }
  }
  g.hline(11, 20, 12, 'U');
  // Sürahi ve elmalar
  g.stamp(['.KK.', 'KaaK', 'KcaK', 'KKKK'], 13, 5);
  g.set(18, 8, 'o').set(19, 8, 'o').set(18, 7, 'v');
  if (season === 'winter') {
    g.hline(4, 27, 9, '7').hline(3, 28, 14, '8');
  }
  return g.toRows();
}

export function getPicnicTableSprite(season = 'summer') {
  const s = season === 'winter' ? 'winter' : 'summer';
  return getSprite(`building:picnicTable:${s}`, () => buildPicnicTableRows(s));
}

// ---------------------------------------------------------------------------
// 3) Bahçe Salıncağı (1x1, 16x28) — A-iskelet üstünde halatlı sallanan salıncak
// ---------------------------------------------------------------------------
function buildGardenSwingRows(season, frame) {
  const g = new CharGrid(16, 28);
  const swing = (frame % 2) === 0 ? 0 : 1;
  g.ellipse(2.5, 26.2, 2.2, 1, 'k');
  g.ellipse(13.5, 26.2, 2.2, 1, 'k');
  // A-iskelet ahşap yan direkler
  for (const side of [0, 1]) {
    const bx = side === 0 ? 1 : 13;
    const tx = side === 0 ? 3 : 12;
    g.line(bx, 26, tx, 5, 'K').line(bx + 1, 26, tx, 5, 'w');
    g.line(bx + (side === 0 ? 2 : -2), 26, tx, 5, 'K');
  }
  // Üst yatay taşıyıcı kiriş & küçük kiremit alınlık
  g.rect(1, 3, 14, 3, 'K');
  g.hline(2, 13, 4, 'E');
  if (season !== 'winter') {
    const lf = season === 'autumn' ? '3' : 'v';
    const fl = season === 'autumn' ? '9' : 'p';
    g.set(2, 3, lf).set(3, 2, fl).set(13, 3, lf).set(12, 2, fl);
  } else {
    g.hline(2, 13, 3, '8');
  }
  // İki halat ve sallanan tahta oturak
  const sy = 19 - swing;
  const sx = 4 + swing;
  g.vline(sx, 6, sy, 's').vline(sx + 6, 6, sy, 's');
  g.rect(sx - 1, sy, 9, 3, 'K');
  g.hline(sx, sx + 6, sy + 1, 'E');
  g.set(sx + 3, sy + 1, 'C');
  return g.toRows();
}

export function getGardenSwingSprite(season = 'summer', frame = 0) {
  const s = season === 'winter' ? 'winter' : season === 'autumn' ? 'autumn' : 'summer';
  const f = frame % 2;
  return getSprite(`building:gardenSwing:${s}:${f}`, () => buildGardenSwingRows(s, f));
}

// ---------------------------------------------------------------------------
// 4) Mermer Çifte Bank (2x1, 32x20) — 2 kişilik beyaz mermer & altın bank
// ---------------------------------------------------------------------------
function buildMarbleDoubleBenchRows(season) {
  const g = new CharGrid(32, 20);
  g.ellipse(16, 18.2, 15, 1.6, 'k');
  for (const x of [2, 15, 27]) {
    g.rect(x, 14, 3, 4, 'K');
    g.vline(x + 1, 15, 17, 'q');
    g.set(x + 1, 17, 'r');
  }
  g.rect(2, 4, 28, 7, 'K');
  g.rect(3, 5, 26, 5, 'u');
  g.hline(3, 28, 9, 'q');
  for (const x of [7, 11, 20, 24]) g.vline(x, 6, 8, 'r');
  g.rect(14, 5, 4, 4, 'P').set(15, 6, 'Y').set(16, 6, 'Y');
  for (const x of [0, 29]) {
    g.rect(x, 8, 3, 6, 'K');
    g.rect(x + 1, 9, 1, 4, 'q');
    g.set(x + 1, 8, 'P');
  }
  g.rect(1, 11, 30, 4, 'K');
  g.hline(2, 29, 12, 'u');
  g.hline(2, 29, 13, 'q');
  g.vline(15, 12, 13, 'r').vline(16, 12, 13, 'r');
  g.hline(3, 13, 10, 'Y').hline(18, 28, 10, 'Y');
  if (season === 'winter') {
    g.hline(3, 28, 5, '7').hline(4, 13, 12, '7').hline(18, 27, 12, '7');
  }
  return g.toRows();
}

export function getMarbleDoubleBenchSprite(season = 'summer') {
  const s = season === 'winter' ? 'winter' : 'summer';
  return getSprite(`building:marbleDoubleBench:${s}`, () => buildMarbleDoubleBenchRows(s));
}

// ---------------------------------------------------------------------------
// 5) Kuş Evi ve Yemlik (1x1, 16x28)
// ---------------------------------------------------------------------------
function buildBirdhouseRows(season, frame) {
  const g = new CharGrid(16, 28);
  const winter = season === 'winter';
  g.ellipse(8, 26.4, 4.2, 1.2, 'k');
  g.rect(6, 13, 4, 13, 'K');
  g.vline(7, 13, 25, 'X').vline(8, 13, 25, 'w');
  g.rect(3, 14, 10, 3, 'K');
  g.hline(4, 11, 15, 'E');
  g.hline(5, 10, 14, 'P');
  g.rect(4, 6, 8, 8, 'K');
  g.rect(5, 7, 6, 6, 'E');
  g.vline(10, 7, 12, 'X');
  g.rect(7, 9, 2, 2, 'K');
  g.hline(7, 8, 12, 'w');
  g.hline(6, 9, 2, 'K');
  g.hline(5, 10, 3, 'K').hline(6, 9, 3, winter ? '8' : 'Z');
  g.hline(4, 11, 4, 'K').hline(5, 10, 4, winter ? '7' : 'C');
  g.hline(3, 12, 5, 'K').hline(4, 11, 5, winter ? '7' : 'U');
  g.hline(3, 12, 6, 'K');
  const f = frame % 2;
  if (f === 0) {
    g.stamp(['.KK.', 'KEuK', 'KKO.'], 3, 11);
    g.stamp(['.KK..', 'KEuK.', '.KKO.', '..X..'], 11, 3);
  } else {
    g.stamp(['.KK.', 'KEuK', '.KO.'], 6, 0);
    g.stamp(['K..K', 'KEuK', '.KO.'], 11, 5);
  }
  if (!winter) {
    g.set(5, 25, 'g').set(10, 25, 'g').set(4, 24, 'h').set(11, 24, season === 'autumn' ? '4' : 'p');
  }
  return g.toRows();
}

export function getBirdhouseSprite(season = 'summer', frame = 0) {
  const s = season === 'winter' ? 'winter' : season === 'autumn' ? 'autumn' : 'summer';
  const f = frame % 2;
  return getSprite(`building:birdhouse:${s}:${f}`, () => buildBirdhouseRows(s, f));
}

// ---------------------------------------------------------------------------
// 6) Çiçekli El Arabası (1x1, 16x18)
// ---------------------------------------------------------------------------
function buildFlowerCartRows(season, frame) {
  const g = new CharGrid(16, 18);
  const sway = frame % 2;
  g.ellipse(8, 16.3, 6.8, 1.3, 'k');
  g.rect(3, 13, 3, 3, 'K').vline(4, 13, 15, 'w');
  g.line(0, 9, 3, 11, 'K').line(1, 9, 3, 10, 'E');
  g.rect(2, 8, 10, 6, 'K');
  g.rect(3, 9, 8, 4, 'X');
  g.hline(3, 10, 12, 'w');
  g.vline(6, 9, 12, 'x').vline(9, 9, 12, 'x');
  g.ellipse(12.5, 13.5, 2.6, 2.6, 'K');
  g.ellipse(12.5, 13.5, 1.5, 1.5, 'E');
  g.set(12, 13, 'x');
  g.hline(3, 10, 8, 'D');
  if (season === 'winter') {
    g.hline(3, 10, 7, '7').hline(4, 9, 6, '8');
    return g.toRows();
  }
  const colors = season === 'autumn' ? ['3', '4', '9', 'o'] : ['p', 'P', 'i', 'o'];
  for (let i = 0; i < 4; i++) {
    const fx = 3 + i * 2 + (i % 2 === 0 ? sway : 0);
    const fy = 5 + (i % 2);
    g.set(fx, fy + 2, 'v').set(fx + 1, fy + 2, 'f');
    g.set(fx, fy, colors[i]).set(fx + 1, fy, colors[i]).set(fx, fy + 1, colors[i]).set(fx + 1, fy + 1, 'u');
  }
  return g.toRows();
}

export function getFlowerCartSprite(season = 'summer', frame = 0) {
  const s = season === 'winter' ? 'winter' : season === 'autumn' ? 'autumn' : 'summer';
  const f = s === 'winter' ? 0 : frame % 2;
  return getSprite(`building:flowerCart:${s}:${f}`, () => buildFlowerCartRows(s, f));
}

// ---------------------------------------------------------------------------
// 7) Budanmış Süs Çalısı (1x1, 16x26) — Taş saksıda katlı şimşir çalı
// ---------------------------------------------------------------------------
function buildTopiaryBushRows(season) {
  const g = new CharGrid(16, 26);
  const winter = season === 'winter';
  g.ellipse(8, 24.4, 5, 1.3, 'k');
  g.rect(4, 19, 8, 5, 'K');
  g.rect(5, 20, 6, 3, 'q');
  g.hline(5, 10, 22, 'r');
  g.rect(3, 17, 10, 3, 'K').hline(4, 11, 18, 'u');
  g.vline(7, 5, 17, 'x').vline(8, 5, 17, 'w');
  const main = winter ? 'L' : season === 'autumn' ? '3' : 'v';
  const light = winter ? '8' : season === 'autumn' ? '4' : 'V';
  const dark = winter ? 'J' : season === 'autumn' ? '2' : 'f';
  const spheres = [[8, 13, 4.6, 3.6], [8, 7.5, 3.4, 2.8], [8, 3, 2, 1.8]];
  for (const [cx, cy, rx, ry] of spheres) g.ellipse(cx, cy, rx + 0.8, ry + 0.8, 'K');
  for (const [cx, cy, rx, ry] of spheres) g.ellipse(cx, cy, rx, ry, main);
  for (let y = 1; y < 17; y++) {
    for (let x = 2; x < 14; x++) {
      if (g.get(x, y) !== main) continue;
      if (x < 7 && y % 2 === 0) g.set(x, y, light);
      else if (x > 9) g.set(x, y, dark);
    }
  }
  if (!winter && season !== 'autumn') {
    g.set(6, 12, 'p').set(10, 14, 'p').set(7, 7, 'u').set(8, 2, 'P');
  }
  return g.toRows();
}

export function getTopiaryBushSprite(season = 'summer') {
  const s = season === 'winter' ? 'winter' : season === 'autumn' ? 'autumn' : 'summer';
  return getSprite(`building:topiaryBush:${s}`, () => buildTopiaryBushRows(s));
}

// ---------------------------------------------------------------------------
// 8) Arı Kovanları (1x1, 16x22) — Tahta sehpa üstünde iki kubbeli hasır kovan
// ---------------------------------------------------------------------------
function buildBeeHivesRows(season, frame) {
  const g = new CharGrid(16, 22);
  const f = frame % 2;
  g.ellipse(8, 20.2, 7, 1.4, 'k');
  const drawSkep = (cx, base, rx, ry) => {
    g.ellipse(cx, base, rx + 0.9, ry + 0.9, 'K');
    g.ellipse(cx, base, rx, ry, 'Y');
    for (let y = Math.floor(base - ry); y <= base; y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (g.get(x, y) === 'Y' && y % 2 === 0) g.set(x, y, 'P');
      }
    }
    g.rect(cx - 1, base - 2, 2, 3, 'K');
  };
  drawSkep(5, 14, 3.2, 6.2);
  drawSkep(11.5, 14, 2.3, 4.6);
  g.rect(0, 15, 16, 6, '.');
  g.ellipse(8, 20.2, 7, 1.4, 'k');
  g.rect(1, 15, 14, 3, 'K').hline(2, 13, 16, 'E');
  for (const x of [2, 12]) g.rect(x, 18, 2, 2, 'K').set(x, 18, 'x');
  if (season === 'winter') {
    g.hline(3, 7, 8, '8').hline(10, 13, 10, '8');
    return g.toRows();
  }
  g.set(1, 19, 'v').set(1, 18, 'p').set(14, 19, 'v').set(14, 18, 'P');
  const bees = f === 0 ? [[3, 4], [9, 3], [13, 6]] : [[4, 3], [8, 5], [12, 5]];
  for (const [bx, by] of bees) {
    g.set(bx, by, 'P').set(bx + 1, by, 'K').set(bx, by - 1, 'u');
  }
  return g.toRows();
}

export function getBeeHivesSprite(season = 'summer', frame = 0) {
  const s = season === 'winter' ? 'winter' : 'summer';
  const f = s === 'winter' ? 0 : frame % 2;
  return getSprite(`building:beeHives:${s}:${f}`, () => buildBeeHivesRows(s, f));
}

// ---------------------------------------------------------------------------
// 9) Sarmaşıklı Pergola (2x1, 32x32) — Yürünebilir mor salkımlı geçit
// ---------------------------------------------------------------------------
function buildVinePergolaRows(season, frame) {
  const g = new CharGrid(32, 32);
  const winter = season === 'winter';
  const sway = frame % 2;
  g.ellipse(3.5, 30.4, 3.2, 1.1, 'k');
  g.ellipse(28.5, 30.4, 3.2, 1.1, 'k');
  for (const px of [2, 27]) {
    g.rect(px, 26, 3, 4, 'K').hline(px + 1, px + 1, 27, 'q').hline(px + 1, px + 1, 28, 'r');
    g.rect(px, 9, 3, 18, 'K');
    g.vline(px + 1, 10, 26, 'X');
  }
  g.rect(0, 7, 32, 4, 'K');
  g.hline(1, 30, 8, 'E');
  g.hline(1, 30, 9, 'X');
  for (let x = 4; x <= 28; x += 4) g.vline(x, 6, 11, 'K').set(x, 6, 'E');
  if (winter) {
    g.hline(1, 30, 6, '8').hline(2, 29, 7, '7');
    return g.toRows();
  }
  const leaf = season === 'autumn' ? '3' : 'v';
  const light = season === 'autumn' ? '4' : 'V';
  const dark = season === 'autumn' ? '2' : 'f';
  const bloom = season === 'autumn' ? '9' : 'i';
  const bloomL = season === 'autumn' ? 'P' : 'p';
  const blobs = [[6, 5, 4.5, 2.5], [16, 4.5, 6, 3], [26, 5, 4.5, 2.5]];
  for (const [cx, cy, rx, ry] of blobs) g.ellipse(cx, cy, rx + 0.8, ry + 0.8, 'K');
  for (const [cx, cy, rx, ry] of blobs) g.ellipse(cx, cy, rx, ry, leaf);
  for (let y = 1; y < 8; y++) {
    for (let x = 1; x < 31; x++) {
      if (g.get(x, y) !== leaf) continue;
      if ((x + y * 3) % 5 === 0) g.set(x, y, light);
      else if ((x * 3 + y) % 6 === 0) g.set(x, y, dark);
    }
  }
  g.hline(2, 29, 9, 'X').hline(2, 29, 10, 'K');
  for (const sx of [6, 12, 19, 25]) {
    g.vline(sx + sway, 10, 12, bloom);
    g.set(sx + 1 + sway, 11, bloomL);
    g.set(sx + sway, 13, bloomL);
  }
  return g.toRows();
}

export function getVinePergolaSprite(season = 'summer', frame = 0) {
  const s = season === 'winter' ? 'winter' : season === 'autumn' ? 'autumn' : 'summer';
  const f = s === 'winter' ? 0 : frame % 2;
  return getSprite(`building:vinePergola:${s}:${f}`, () => buildVinePergolaRows(s, f));
}

// ---------------------------------------------------------------------------
// 10) Nilüferli Koi Göleti (2x2, 32x32) — Taş kenarlı gölet, koi balıkları & köprü
// ---------------------------------------------------------------------------
function buildKoiPondRows(season, frame) {
  const g = new CharGrid(32, 32);
  const winter = season === 'winter';
  const f = frame % 3;
  g.ellipse(16, 18, 15.2, 11.2, 'K');
  g.ellipse(16, 17.5, 14.2, 10.2, 'r');
  for (const [rx, ry] of [[4, 12], [11, 8], [21, 8], [27, 13], [4, 23], [27, 23], [15, 27]]) {
    g.ellipse(rx, ry, 2.5, 1.8, 'K').ellipse(rx, ry - 0.3, 1.7, 1.1, 'q');
  }
  g.ellipse(16, 18, 12, 8, winter ? '6' : 'N');
  g.ellipse(16, 17.8, 11, 7, winter ? '7' : 'b');
  if (!winter) {
    g.set(9 + f, 14, 'c').set(21 - f, 21, 'a');
    for (const [lx, ly, fl] of [[8, 21, 'p'], [23, 14, 'u'], [11, 13, 'p']]) {
      g.ellipse(lx, ly, 2, 1.4, 'f').set(lx, ly, 'v').set(lx, ly - 1, fl);
    }
    const kx = 18 + f;
    g.set(kx, 22, 'O').set(kx + 1, 22, 'o').set(kx + 2, 22, 'u');
    const kx2 = 10 - f;
    g.set(kx2, 18, 'o').set(kx2 + 1, 18, 'O');
  } else {
    g.line(10, 15, 14, 19, '8').line(20, 14, 24, 17, '8');
  }
  for (let x = 10; x <= 22; x++) {
    const arc = Math.round(11 + Math.pow((x - 16) / 6, 2) * 3);
    g.rect(x, arc, 1, 4, 'K');
    g.set(x, arc + 1, 'C');
    g.set(x, arc + 2, 'E');
  }
  for (const bx of [10, 16, 22]) g.vline(bx, 9, 14, 'K').set(bx, 9, 'P');
  if (!winter) {
    for (const [sx, sy] of [[3, 16], [4, 17], [28, 17], [29, 18]]) {
      g.vline(sx, sy - 4, sy, 'f').set(sx, sy - 5, 'w');
    }
  }
  return g.toRows();
}

export function getKoiPondSprite(season = 'summer', frame = 0) {
  const s = season === 'winter' ? 'winter' : 'summer';
  const f = s === 'winter' ? 0 : frame % 3;
  return getSprite(`building:koiPond:${s}:${f}`, () => buildKoiPondRows(s, f));
}

// ---------------------------------------------------------------------------
// 11) Meydan Saat Direği (1x1, 16x40) — Işıklı saat kadranlı direk + rüzgârgülü
// ---------------------------------------------------------------------------
function buildTownClockPostRows(lit, season) {
  const g = new CharGrid(16, 40);
  g.ellipse(8, 38.2, 5.5, 1.5, 'k');
  g.rect(3, 34, 10, 5, 'K').rect(4, 35, 8, 3, 'r').hline(4, 11, 35, 'q');
  g.rect(5, 30, 6, 4, 'K').rect(6, 31, 4, 2, 'R');
  g.rect(6, 18, 4, 13, 'K');
  g.vline(7, 19, 30, 'r').vline(8, 19, 30, 'R');
  g.hline(6, 9, 23, 'P').hline(6, 9, 28, 'P');
  g.rect(2, 7, 12, 11, 'K');
  g.rect(3, 8, 10, 9, 'P');
  g.rect(4, 9, 8, 7, lit ? 'y' : 'u');
  g.set(7, 9, 'r').set(8, 9, 'r').set(11, 12, 'r').set(4, 12, 'r');
  g.vline(7, 10, 12, 'K').hline(7, 10, 12, 'K');
  g.hline(3, 12, 6, 'K').hline(4, 11, 5, 'Q').hline(5, 10, 4, 'K');
  g.vline(8, 1, 4, 'P');
  g.set(6, 1, 'P').set(7, 1, 'Y').set(9, 1, 'o').set(7, 2, 'P');
  if (season === 'winter') {
    g.hline(4, 11, 5, '8').hline(4, 11, 34, '7');
  }
  return g.toRows();
}

export function getTownClockPostSprite(lit = false, season = 'summer') {
  const s = season === 'winter' ? 'winter' : 'summer';
  return getSprite(`building:townClockPost:${lit ? 'lit' : 'day'}:${s}`, () => buildTownClockPostRows(Boolean(lit), s));
}

// ---------------------------------------------------------------------------
// 12) Usturlap ve Teleskop Terası (2x2, 32x40) — Açık gökyüzü terası
// ---------------------------------------------------------------------------
function buildObservatoryTerraceRows(lit, season, frame) {
  const g = new CharGrid(32, 40);
  const winter = season === 'winter';
  const f = frame % 2;
  g.ellipse(16, 37.5, 15.2, 2.3, 'k');
  g.rect(2, 30, 28, 8, 'K');
  g.rect(3, 31, 26, 6, 'q');
  g.hline(3, 28, 31, 'u').hline(3, 28, 36, 'r');
  g.rect(10, 35, 12, 4, 'K').hline(11, 20, 36, 'u').hline(11, 20, 37, 'q');
  g.rect(3, 23, 26, 8, 'K').rect(4, 24, 24, 6, 'u');
  for (let x = 6; x <= 25; x += 3) g.vline(x, 25, 29, 'q');
  g.ellipse(16, 26, 9, 3.5, 'n');
  g.set(13, 25, 'P').set(19, 26, 'P').set(16, 27, 'y');
  g.rect(13, 17, 6, 9, 'K').rect(14, 18, 4, 7, 'q').vline(17, 18, 24, 'r');
  g.hline(14, 17, 17, 'P');
  g.ellipse(16, 11, 6.2, 6.2, 'K');
  g.ellipse(16, 11, 5.2, 5.2, 'P');
  g.ellipse(16, 11, 3.8, 3.8, lit ? 'y' : 'n');
  g.hline(11, 21, 11, 'Y');
  g.ellipse(16, 11, f === 0 ? 2 : 3.5, 4.8, 'P');
  g.ellipse(16, 11, f === 0 ? 1 : 2.3, 3.8, lit ? 'y' : 'n');
  g.set(16, 11, 'P').set(15, 11, 'u');
  g.line(25, 28, 27, 22, 'K').line(29, 28, 27, 22, 'K');
  g.line(23, 21, 29, 17, 'K').line(24, 21, 29, 18, 'P').line(24, 22, 30, 18, 'Y');
  g.set(30, 17, 'a');
  g.rect(5, 22, 5, 6, 'K').rect(6, 23, 3, 4, 'w');
  g.hline(6, 8, 22, 'S');
  if (lit) {
    g.set(4, 21, 'y').set(4, 22, 'P').set(28, 21, 'y');
  }
  if (winter) {
    g.hline(4, 27, 24, '7');
  }
  return g.toRows();
}

export function getObservatoryTerraceSprite(lit = false, season = 'summer', frame = 0) {
  const s = season === 'winter' ? 'winter' : 'summer';
  const f = frame % 2;
  return getSprite(`building:observatoryTerrace:${lit ? 'lit' : 'day'}:${s}:${f}`, () => buildObservatoryTerraceRows(Boolean(lit), s, f));
}

// ---------------------------------------------------------------------------
// 13) Şemsiyeli Çay Bahçesi (3x2, 48x38) — İki büyük şemsiye altında çay masaları
// ---------------------------------------------------------------------------
function buildTeaGardenRows(lit, season) {
  const g = new CharGrid(48, 38);
  const winter = season === 'winter';
  g.ellipse(24, 35.8, 23, 2.2, 'k');
  g.rect(1, 24, 46, 12, 'K');
  g.rect(2, 25, 44, 10, winter ? '7' : 'S');
  for (let y = 28; y < 35; y += 3) g.hline(2, 45, y, winter ? '6' : 's');
  for (let x = 8; x < 44; x += 8) g.vline(x, 25, 34, winter ? '6' : 's');
  for (const fx of [2, 43]) {
    if (!winter) {
      g.rect(fx, 30, 3, 4, 'C').set(fx + 1, 29, 'v').set(fx, 28, 'p').set(fx + 2, 28, 'P');
    }
    g.vline(fx + 1, 20, 29, 'K');
    g.set(fx + 1, 19, lit ? 'y' : 'a').set(fx + 1, 18, 'K');
  }
  for (const mx of [14, 34]) {
    g.rect(mx - 6, 26, 3, 5, 'K').hline(mx - 5, mx - 4, 28, 'E');
    g.rect(mx + 4, 26, 3, 5, 'K').hline(mx + 5, mx + 6, 28, 'E');
    g.rect(mx - 3, 24, 7, 4, 'K').rect(mx - 2, 25, 5, 2, 'u');
    g.vline(mx, 28, 31, 'Q');
    g.set(mx, 24, 'c').set(mx - 2, 25, 'u').set(mx + 2, 25, 'u');
    g.vline(mx, 11, 23, 'K').vline(mx + 1, 11, 23, 'x');
    const cMain = winter ? '6' : (mx < 24 ? 'J' : 'C');
    const cAlt = winter ? '8' : 'u';
    for (let y = 3; y <= 11; y++) {
      const half = Math.min(9, Math.round(2 + (y - 3) * 1.1));
      for (let x = mx - half; x <= mx + half; x++) {
        const wedge = Math.floor((x - (mx - half)) / 3) % 2 === 0;
        g.set(x, y, wedge ? cMain : cAlt);
      }
      g.set(mx - half, y, 'K').set(mx + half, y, 'K');
    }
    g.hline(mx - 2, mx + 2, 2, 'K').set(mx, 1, 'P');
    g.hline(mx - 9, mx + 9, 12, 'K');
    if (lit) {
      g.set(mx - 4, 13, 'y').set(mx + 4, 13, 'P');
    }
  }
  if (winter) {
    g.hline(11, 17, 4, '8').hline(31, 37, 4, '8');
  }
  return g.toRows();
}

export function getTeaGardenSprite(lit = false, season = 'summer') {
  const s = season === 'winter' ? 'winter' : 'summer';
  return getSprite(`building:teaGarden:${lit ? 'lit' : 'day'}:${s}`, () => buildTeaGardenRows(Boolean(lit), s));
}
