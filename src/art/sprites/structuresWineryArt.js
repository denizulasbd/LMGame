// (35.6) Şaraphane (3x3, görsel 48x54; 6 px üst taşma).
// Taş temelli, ahşap üst katlı kiremit çatılı yapı; kemerli mahzen kapısı, önde büyük üzüm teknesi ve pres
// (çalışırken pres kolu iner kalkar: 2 kare), yanda yığılı fıçılar. Kış karını winterize ile alır (WINTER_ROOFS).
import { getSprite, CharGrid } from '../PixelSprite.js';

export const WINERY_ART = { width: 48, height: 54 };

function drawCask(g, x, y) {
  g.stamp(['.KKKK.', 'KXEXwK', 'QQQQQQ', 'KXEXwK', '.KKKK.'], x, y);
}

function buildWineryRows(active, frame) {
  const { width: W, height: H } = WINERY_ART;
  const g = new CharGrid(W, H);
  // Yumuşak zemin gölgesi
  g.ellipse(24, H - 2, 22, 2.5, 'k');

  // --- Taş alt kat (mahzen gövdesi: y = 27..49) ---
  g.rect(3, 27, 42, 23, 'K');
  g.rect(4, 28, 40, 21, 'r');
  for (let y = 30; y < 49; y += 3) g.hline(4, 43, y, 'R');
  for (let y = 28; y < 49; y += 3) {
    for (let x = 6 + ((y / 3) % 2) * 3; x < 43; x += 6) g.vline(x, y, y + 1, 'M');
  }
  g.hline(4, 43, 28, 'q'); // taş üst silme
  g.hline(4, 43, 48, 'Q');

  // --- Ahşap üst kat (y = 16..27) ---
  g.rect(4, 16, 40, 12, 'K');
  g.rect(5, 17, 38, 10, 'E');
  // Ahşap dikme ve kirişler (yarı ahşap)
  for (const x of [5, 13, 23, 24, 34, 42]) g.vline(x, 17, 26, 'w');
  g.hline(5, 42, 17, 'x');
  g.hline(5, 42, 26, 'x');
  // İki küçük üst pencere (sıcak iç ışık / koyu cam)
  for (const wx of [7, 36]) {
    g.rect(wx, 19, 5, 5, 'K');
    g.rect(wx + 1, 20, 3, 3, active ? 'Y' : 'n');
    if (active) g.set(wx + 2, 21, 'y');
    else g.set(wx + 1, 20, 'c');
  }
  // Ortada küçük üzüm salkımı tabelası
  g.rect(19, 19, 10, 6, 'K');
  g.rect(20, 20, 8, 4, 'w');
  g.set(22, 21, 'v').set(23, 21, 'V').set(24, 21, 'v');
  g.set(23, 22, 'i').set(24, 22, 'l').set(25, 22, 'm');
  g.set(24, 23, 'l');

  // --- Kiremit çatı (y = 4..16, tepe 2..4) ---
  for (let y = 4; y <= 16; y++) {
    const inset = Math.max(0, 10 - Math.floor((y - 4) * 0.85));
    for (let x = inset; x <= W - 1 - inset; x++) {
      g.set(x, y, (y - 4) % 3 === 2 ? 'U' : (x + y) % 5 === 0 ? 'Z' : 'C');
    }
    g.set(inset, y, 'K').set(W - 1 - inset, y, 'K');
  }
  g.hline(10, W - 11, 3, 'K');
  g.hline(11, W - 12, 4, 'Z');
  g.hline(1, W - 2, 16, 'K');
  // Küçük taş baca (sağ üst)
  g.rect(34, 1, 5, 8, 'K');
  g.rect(35, 2, 3, 6, 'R');
  g.hline(35, 37, 2, 'q');

  // --- Kemerli mahzen kapısı (ortada, x = 18..29, y = 32..49) ---
  g.rect(18, 34, 12, 16, 'K');
  g.hline(19, 28, 33, 'K');
  g.hline(20, 27, 32, 'K');
  // Taş kemer çerçevesi
  g.hline(20, 27, 31, 'q');
  g.set(18, 33, 'q').set(29, 33, 'q');
  g.set(17, 34, 'q').set(30, 34, 'q');
  // Kapı içi (koyu ahşap, demir menteşe ve halka)
  g.rect(19, 35, 10, 14, 'w');
  g.hline(20, 27, 34, 'w');
  g.hline(21, 26, 33, 'x');
  for (const x of [21, 24, 27]) g.vline(x, 35, 48, 'x');
  g.hline(19, 28, 39, 'Q');
  g.hline(19, 28, 45, 'Q');
  g.set(26, 42, 'Y'); // kapı halkası

  // --- Yığılı fıçılar (sağ yanda: altta 2, üstte 1) ---
  drawCask(g, 33, 45);
  drawCask(g, 39, 45);
  drawCask(g, 36, 40);

  // --- Büyük üzüm teknesi ve pres (sol önde, x = 3..16, y = 37..51) ---
  const pressDown = active && frame % 2 === 1;
  // Pres dikmeleri ve üst kirişi
  g.vline(5, 34, 49, 'K').vline(6, 34, 48, 'X');
  g.vline(14, 34, 49, 'K').vline(15, 34, 48, 'X');
  g.rect(4, 33, 13, 3, 'K');
  g.hline(5, 15, 34, 'E');
  // Vida mili ve baskı tablası (active iken 2 kare aşağı/yukarı iner kalkar)
  const beamY = pressDown ? 41 : 38;
  g.vline(10, 32, beamY, 'Q');
  g.set(10, 32, 'q');
  // Pres kolu (sağa uzanan ahşap kol, aşağı inerken eğilir)
  if (pressDown) {
    g.hline(7, 13, beamY - 1, 'K');
    g.hline(8, 12, beamY - 1, 'E');
    g.line(12, beamY - 1, 16, beamY + 1, 'K');
    g.set(14, beamY, 'E').set(15, beamY, 'X');
  } else {
    g.hline(7, 13, beamY - 1, 'K');
    g.hline(8, 12, beamY - 1, 'E');
    g.line(12, beamY - 1, 16, beamY - 3, 'K');
    g.set(14, beamY - 2, 'E').set(15, beamY - 2, 'X');
  }
  // Ahşap üzüm teknesi (altında demir çemberler)
  g.rect(4, 43, 12, 8, 'K');
  g.rect(5, 44, 10, 6, 'w');
  for (const x of [7, 10, 13]) g.vline(x, 44, 49, 'x');
  g.hline(5, 14, 46, 'Q');
  g.hline(5, 14, 49, 'Q');
  // Teknede ezilen mor üzümler ve şıra
  g.hline(5, 14, 43, 'K');
  for (let x = 6; x <= 13; x++) {
    g.set(x, 43, x % 3 === 0 ? 'i' : x % 2 === 0 ? 'l' : 'm');
  }
  if (active) {
    // Akan şıra damlası (ön oluktan küçük kovaya)
    g.set(10, 48, 'l').set(10, 50, pressDown ? 'o' : 'l');
    g.rect(8, 50, 5, 3, 'K');
    g.hline(9, 11, 51, 'm');
  }

  return g.toRows();
}

export function getWinerySprite(active = false, frame = 0) {
  const f = active ? frame % 2 : 0;
  return getSprite(`building:winery:${active ? 1 : 0}:${f}`, () => buildWineryRows(active, f));
}
