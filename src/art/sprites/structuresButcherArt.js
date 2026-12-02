// (35.7) Kasap ve Tütsühane (3x2, görsel 48x42; 10 px üst taşma — Mandıra ile aynı ayak izi).
// Sol yanda taş temelli, yarı ahşap kasap dükkânı: önünde ahşap tezgâh, açık tuz çuvalları ve saçağın altında asılı
// pastırma dilimleri (kan ya da hayvan gövdesi çizilmez). Sağ yanda tuğla tütsü odası ve yüksek baca: çalışırken
// (active) ocak parlar ve bacadan gri duman yükselir (2 kare). Kışın çatı ve baca tepesi karlanır (winterize).
import { getSprite, CharGrid } from '../PixelSprite.js';
import { winterize } from '../seasons.js';

export const BUTCHER_ART = { width: 48, height: 42 };
const BW = BUTCHER_ART.width;
const BH = BUTCHER_ART.height;
// Kışın dükkânın ahşap kiremit çatısı karla örtülür; alttaki tuğla tütsü odası ve ahşap tezgâh korunur
const BUTCHER_WINTER_ROOF = { light: ['E'], main: ['X'], dark: ['w'], maxRow: 15 };

function drawSaltSack(g, x, y) {
  // Ağzı açık çuval: çuval bezi ve tepesinde ak tuz yığını
  g.stamp(['..KKK..', '.Kuu7K.', 'KKsSsKK', 'KzsSszK', 'KzssszK', '.KKKKK.'], x, y);
}

function drawSmoke(g, frame) {
  if (frame % 2 === 0) {
    g.set(38, 2, 'R').set(39, 2, 'r').set(40, 2, 'q');
    g.set(39, 1, 'r').set(40, 1, 'q').set(41, 1, 'q');
    g.set(40, 0, 'q').set(41, 0, 'r').set(42, 0, '6');
  } else {
    g.set(37, 2, 'r').set(38, 2, 'R').set(39, 2, 'q');
    g.set(38, 1, 'q').set(39, 1, 'r').set(40, 1, '6');
    g.set(39, 0, '6').set(40, 0, 'q').set(41, 0, 'r');
  }
}

function buildButcherRows(active, frame, withSmoke = true) {
  const g = new CharGrid(BW, BH);

  // Yere düşen yumuşak gölge
  g.rect(2, 39, 44, 2, 'k');

  // --- Sol taraf: Taş ve ahşap kasap dükkânı (x: 2..30, y: 14..39) ---
  // Taş temel (y: 32..39)
  g.rect(2, 32, 29, 7, 'K');
  g.rect(3, 33, 27, 5, 'r');
  g.hline(3, 29, 33, 'q');
  g.hline(3, 29, 37, 'R');
  for (let x = 7; x < 29; x += 6) g.vline(x, 34, 37, 'M');

  // Yarı ahşap üst duvar (y: 15..32)
  g.rect(2, 15, 29, 18, 'K');
  g.rect(3, 16, 27, 16, 'S');
  g.hline(3, 29, 16, 's'); // saçak gölgesi
  g.hline(3, 29, 31, 'z');
  // Ahşap dikme ve kirişler
  for (const x of [3, 15, 29]) g.vline(x, 16, 31, 'w');
  g.hline(3, 29, 16, 'x');
  g.hline(3, 29, 23, 'w');
  g.line(4, 22, 9, 17, 'x');

  // Dükkân kapısı (x: 18..26, y: 24..38)
  g.rect(18, 24, 9, 14, 'K');
  g.rect(19, 25, 7, 12, 'w');
  for (const x of [21, 24]) g.vline(x, 25, 36, 'x');
  g.hline(19, 25, 25, 'X');
  g.set(24, 31, 'Y'); // pirinç kapı kolu
  g.rect(17, 37, 11, 2, 'q'); // taş eşik

  // Küçük üst pencere (kapı üstünde)
  g.rect(19, 18, 7, 5, 'K');
  g.rect(20, 19, 5, 3, active ? 'Y' : 'n');
  if (active) g.hline(21, 23, 20, 'y');
  else g.set(21, 19, 'c');

  // Saçak altında asılı pastırma dilimleri (x: 5..14, y: 17..22; kan yok, düzenli kurutulmuş dilimler)
  g.hline(5, 13, 17, 'x'); // ahşap askı çıtası
  for (const px of [6, 9, 12]) {
    g.set(px, 18, 'Q'); // kanca
    g.rect(px - 1, 19, 2, 3, '2');
    g.set(px, 19, '3'); // çemen kenarı
    g.set(px - 1, 21, 'U');
  }

  // Dükkânın ahşap kiremit çatısı (y: 5..15, x: 0..31)
  for (let y = 5; y <= 15; y++) {
    const inset = Math.max(0, 5 - Math.floor((y - 5) * 0.5));
    const x0 = inset;
    const x1 = 31 - Math.max(0, 4 - Math.floor((y - 5) * 0.45));
    g.hline(x0, x1, y, (y - 5) % 3 === 2 ? 'w' : 'X');
    if ((y - 5) % 3 === 0) for (let x = x0 + 2; x < x1; x += 4) g.set(x, y, 'E');
    g.set(x0, y, 'K').set(x1, y, 'K');
  }
  g.hline(5, 27, 4, 'K');
  g.hline(6, 26, 5, 'E');
  g.hline(0, 31, 15, 'K');

  // Ön tezgâh (sol önde, x: 4..15, y: 27..38)
  g.rect(4, 29, 11, 8, 'K');
  g.rect(5, 30, 9, 6, 'w');
  g.hline(4, 14, 29, 'E'); // tezgâh tablası üst ışığı
  g.hline(5, 13, 30, 'X');
  for (const x of [7, 10, 12]) g.vline(x, 31, 35, 'x');
  // Tezgâhın üstünde tahta tabla, tuz çanağı ve düzenli pastırma dilimleri
  g.hline(5, 9, 28, 'S');
  g.set(6, 28, '3').set(7, 28, '2').set(8, 28, '3');
  g.rect(11, 27, 3, 2, 'K').set(12, 27, 'u').set(12, 28, '7'); // tuz kâsesi

  // Tuz çuvalları (tezgâhın yanında ve kapı sağında)
  drawSaltSack(g, 11, 33);
  drawSaltSack(g, 25, 33);

  // --- Sağ taraf: Tuğla tütsü odası ve yüksek bacası (x: 30..45, y: 3..39) ---
  // Taş taban
  g.rect(30, 34, 16, 5, 'K');
  g.rect(31, 35, 14, 3, 'r');
  g.hline(31, 44, 35, 'q');
  g.hline(31, 44, 37, 'R');

  // Tuğla duvarlar (y: 14..35)
  g.rect(30, 14, 16, 21, 'K');
  g.rect(31, 15, 14, 19, 'C');
  for (let y = 17; y < 34; y += 3) g.hline(31, 44, y, 'U');
  for (let y = 15; y < 34; y += 3) {
    const off = ((y - 15) / 3) % 2 === 0 ? 0 : 2;
    for (let x = 32 + off; x < 44; x += 4) g.set(x, y, 'Z').set(x + 1, y + 1, 'M');
  }

  // Tütsü odası eğimli taş şapka çatısı (y: 11..14)
  g.rect(29, 13, 18, 2, 'K');
  g.hline(30, 45, 13, 'R');
  g.rect(31, 11, 14, 2, 'K');
  g.hline(32, 43, 12, 'r');
  g.hline(33, 42, 11, 'q');

  // Tuğla baca (x: 36..41, y: 4..11)
  g.rect(36, 4, 6, 8, 'K');
  g.rect(37, 5, 4, 6, 'C');
  g.hline(37, 40, 7, 'U');
  g.hline(37, 40, 9, 'U');
  g.rect(35, 3, 8, 2, 'K');
  g.hline(36, 41, 4, 'q'); // baca tepesi taş bilezik

  // Tütsü odası ağır demir bantlı kapı + alt ocak menfezi
  g.rect(34, 21, 9, 14, 'K');
  g.rect(35, 22, 7, 12, 'x');
  g.hline(35, 41, 25, 'Q'); // demir kuşak
  g.hline(35, 41, 30, 'Q');
  g.set(40, 27, 'q'); // mandal
  // Ocak menfezi: çalışırken kor parlar
  g.rect(36, 32, 5, 3, 'K');
  if (active) {
    g.hline(37, 39, 33, frame % 2 === 0 ? 'O' : 'Y');
    g.set(38, 32, 'o');
  } else {
    g.hline(37, 39, 33, 'Q');
  }

  // Çalışırken bacadan gri tütsü dumanı (2 kare)
  if (active && withSmoke) drawSmoke(g, frame);

  return g.toRows();
}

const winterActiveCache = new Map();

/** Kasap ve Tütsühane görseli: çalışırken (active) bacadan gri duman çıkar (2 kare), kışın çatı karlanır. */
export function getButcherSprite(active = false, frame = 0, season = 'summer') {
  const f = active ? frame % 2 : 0;
  if (season !== 'winter') {
    return getSprite(`building:butcher:${active ? 1 : 0}:${f}`, () => buildButcherRows(active, f, true));
  }
  const base = getSprite(`building:butcher:base:${active ? 1 : 0}:${f}`, () => buildButcherRows(active, f, false));
  const snowy = winterize(base, BUTCHER_WINTER_ROOF);
  if (!active) return snowy;
  const key = `winter:${f}`;
  if (!winterActiveCache.has(key)) {
    const smoke = getSprite(`building:butcher:smoke:${f}`, () => {
      const g = new CharGrid(BW, BH);
      drawSmoke(g, f);
      return g.toRows();
    });
    const out = document.createElement('canvas');
    out.width = BW;
    out.height = BH;
    const ctx = out.getContext('2d');
    ctx.drawImage(snowy, 0, 0);
    ctx.drawImage(smoke, 0, 0);
    winterActiveCache.set(key, out);
  }
  return winterActiveCache.get(key);
}
