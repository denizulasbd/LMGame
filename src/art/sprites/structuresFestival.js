// (54.1) Şenlik tezgâhından alınan dört kalıcı süs. Her biri üç renktedir (tone 0-2; hangi yıl hangi renk: systems/Stall.js).
//   festivalArch      (32x38) ilkbahar: Çiçekli Tak; iki karo genişliğinde, altından geçilir
//   festivalPole      (16x42) yaz: Rengârenk Flama Direği (iki kare: flamalar dalgalanır)
//   festivalScarecrow (16x32) güz: Kabak Korkuluk
//   festivalTree      (16x36) kış: Işıklı Çam (gece ışıkları iki karede göz kırpar)
import { getSprite, CharGrid } from '../PixelSprite.js';

export const FESTIVAL_TREE_ART = { width: 16, height: 36, light: { x: 8, y: 18 } };

const wrap = (tone) => ((tone % 3) + 3) % 3;

// --- Çiçekli Tak: iki yaprak sarılı direk, üstte dolgun çiçekli kemer, ortada kurdele ---
const ARCH_BLOOMS = [['p', 'u', 'p', 'P'], ['P', 'O', 'u', 'P'], ['i', 'c', 'u', 'i']]; // pembe · güneş sarısı · menekşe
const ARCH_BOWS = [['o', 'U'], ['3', '2'], ['B', 'n']];

function archRows(tone) {
  const g = new CharGrid(32, 38);
  g.hline(0, 6, 37, 'k').hline(25, 31, 37, 'k');
  const curve = (x, y) => Math.hypot((x + 0.5 - 16) / 15.4, (y + 0.5 - 15) / 13.4);
  // Direkler
  for (const x of [1, 26]) {
    g.rect(x, 14, 5, 23, 'K');
    g.rect(x + 1, 14, 3, 22, 'w').vline(x + 1, 14, 35, 'X');
    for (let y = 15; y < 36; y += 5) g.line(x + 1, y + 2, x + 3, y, 'v').set(x + 2, y + 2, 'V');
  }
  // Kemer: yapraktan kalın bir yay
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    const d = curve(x, y);
    if (d <= 1.04 && d > 0.62) g.set(x, y, d > 0.95 || d < 0.68 ? 'K' : (x * 3 + y * 5) % 7 < 3 ? 'V' : (x + y) % 3 === 0 ? 'f' : 'v');
  }
  // Çiçekler: kemer boyunca iki sıra ve direklerde
  const colors = ARCH_BLOOMS[tone];
  const bloom = (x, y, i) => {
    const c = colors[i % colors.length];
    g.set(x, y - 1, c).set(x - 1, y, c).set(x + 1, y, c).set(x, y + 1, c).set(x, y, c === 'P' ? 'O' : 'P');
  };
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.05 + (0.9 * i) / (n - 1));
    bloom(Math.round(15.5 - Math.cos(a) * 12.6), Math.round(14.6 - Math.sin(a) * 11), i);
  }
  [[3, 19], [28, 21], [3, 27], [28, 29], [3, 34]].forEach(([x, y], i) => bloom(x, y, i + 1));
  // Ortada fiyonk
  const [bow, dark] = ARCH_BOWS[tone];
  g.stamp(['KK...KK', 'KbbKbbK', 'KbdbdbK', '.KbKbK.', '.KbKbK.', '.Kd.dK.'].map((r) => r.replace(/b/g, bow).replace(/d/g, dark)), 12, 3);
  return g.toRows();
}

// --- Flama Direği: çizgili direk, tepede top, iki sıra üçgen flama ---
const POLE_COLORS = [['o', 'P', 'u'], ['B', 'u', 'c'], ['v', 'O', 'P']];

function poleRows(tone, frame) {
  const g = new CharGrid(16, 42);
  const [a, b, c] = POLE_COLORS[tone];
  g.hline(3, 12, 41, 'k');
  g.rect(5, 37, 6, 4, 'K').rect(6, 38, 4, 2, 'r').hline(6, 9, 38, 'q');
  g.rect(6, 4, 4, 34, 'K');
  for (let y = 5; y < 38; y++) g.set(7, y, Math.floor((y + 1) / 3) % 2 ? a : 'u').set(8, y, Math.floor((y + 2) / 3) % 2 ? a : 'q');
  g.ellipse(8, 3, 3, 3, 'K').ellipse(8, 3, 2, 2, 'P').set(7, 2, 'y');
  // Flamalar: direkten iki yana sarkan ipte üçgenler; öteki karede uçları kıpırdar
  const flag = (x, y, color, dir) => {
    g.hline(x - 1, x + 2, y, 'K');
    g.set(x - 1, y + 1, 'K').set(x, y + 1, color).set(x + 1, y + 1, color).set(x + 2, y + 1, 'K');
    g.set(x - 1, y + 2, 'K').set(x, y + 2, color).set(x + 1, y + 2, color).set(x + 2, y + 2, 'K');
    const tip = frame ? dir : 0;
    g.set(x - 1 + tip, y + 3, 'K').set(x + tip, y + 3, color).set(x + 1 + tip, y + 3, 'K').set(x + tip, y + 4, 'K');
  };
  const colors = [a, b, c];
  let i = 0;
  for (const top of [8, 17, 26]) for (const [x, dy, dir] of [[3, 1, -1], [11, 1, 1], [0, 4, -1], [14, 4, 1]]) flag(x, top + dy, colors[i++ % 3], dir);
  return g.toRows();
}

// --- Kabak Korkuluk: gülen kabak baş, hasır şapka, ekose gömlek, kollarında saman ---
const SHIRTS = [['o', 'U', 'P'], ['c', 'B', 'u'], ['v', 'f', 'O']];

function scarecrowRows(tone) {
  const g = new CharGrid(16, 32);
  const [a, b, patch] = SHIRTS[tone];
  g.hline(3, 12, 31, 'k');
  g.rect(7, 24, 2, 7, 'x').vline(7, 24, 30, 'w');
  // Kollar ve gömlek
  g.rect(0, 15, 16, 4, 'K');
  for (let x = 1; x < 15; x++) for (let y = 16; y < 18; y++) g.set(x, y, (x + y) % 3 === 0 ? b : a);
  g.rect(3, 15, 10, 10, 'K');
  for (let x = 4; x < 12; x++) for (let y = 16; y < 24; y++) g.set(x, y, x % 3 === 1 || y % 3 === 0 ? b : a);
  g.rect(9, 20, 2, 2, patch);
  g.set(8, 17, 'u').set(8, 19, 'u');
  // Saman eller ve etek saçağı
  for (const [x, y] of [[0, 14], [0, 16], [0, 18], [1, 19], [15, 14], [15, 16], [15, 18], [14, 19]]) g.set(x, y, 'P');
  for (let x = 4; x < 12; x++) g.set(x, 24 + (x % 2), 'P').set(x, 24 + ((x + 1) % 2) * 2, x % 2 ? 'Y' : 'P');
  // Kabak baş
  g.ellipse(8, 10.5, 5.6, 4.8, 'K').ellipse(8, 10.5, 4.6, 3.8, 'O');
  g.vline(5, 8, 13, '3').vline(10, 8, 13, '3').set(6, 7, 'Y').set(7, 7, 'Y');
  g.set(6, 9, 'K').set(6, 10, 'K').set(9, 9, 'K').set(9, 10, 'K');
  g.set(5, 11, 'K').hline(6, 9, 12, 'K').set(10, 11, 'K').set(7, 12, 'P');
  // Hasır şapka
  g.rect(1, 5, 14, 3, 'K').hline(2, 13, 6, 'P').set(3, 6, 'Y').set(11, 6, 'Y');
  g.rect(4, 1, 8, 5, 'K').rect(5, 2, 6, 3, 'P').hline(5, 10, 4, a).set(6, 2, 'y').set(9, 3, 'Y');
  g.set(11, 1, '3').set(12, 0, '4').set(12, 1, '3'); // şapkaya takılı yaprak
  return g.toRows();
}

// --- Işıklı Çam: karlı kat kat çam, ampuller, tepede yıldız ---
const BULBS = [['P', 'Y', 'P'], ['o', 'u', 'p'], ['c', 'i', 'a']];

function treeRows(tone, lit, frame) {
  const g = new CharGrid(16, 36);
  g.hline(3, 12, 35, 'k');
  g.rect(5, 30, 6, 5, 'K').rect(6, 31, 4, 3, 'C').hline(6, 9, 31, 'Z');
  g.rect(7, 27, 2, 4, 'x');
  const tiers = [[4, 11, 3, 5.4], [9, 19, 4, 7], [16, 28, 5, 8]];
  for (const [top, bottom, w0, w1] of tiers) {
    for (let y = top; y <= bottom; y++) {
      const w = 1 + ((y - top) / (bottom - top)) * (w1 - 1);
      const edge = y === bottom;
      for (let x = 0; x < 16; x++) {
        const d = Math.abs(x + 0.5 - 8);
        if (d <= w) g.set(x, y, d > w - 1 || edge ? 'F' : x < 7 ? 'v' : x > 9 ? 'f' : 'g');
      }
    }
    // Kar: katın kenarında
    for (let x = Math.ceil(8 - w1); x < 8 + w1; x++) if ((x + w0) % 3 !== 0) g.set(x, bottom - 1, x % 2 ? '8' : '6');
  }
  // Işık dizisi: çaprazlama inen ampuller
  const colors = BULBS[tone];
  const spots = [[6, 9], [9, 8], [5, 15], [8, 13], [11, 16], [3, 24], [6, 21], [9, 22], [12, 25], [7, 25], [10, 19]];
  spots.forEach(([x, y], i) => {
    const on = lit && (i + frame) % 4 !== 0;
    const c = colors[i % 3];
    if (on) g.set(x - 1, y, c).set(x + 1, y, c).set(x, y - 1, c).set(x, y + 1, c).set(x, y, 'u'); // yanan ampul: beyaz göbek, renkli ışık
    else g.set(x, y, c).set(x, y - 1, 'F');
  });
  // Yıldız
  g.stamp(['..K..', '.KPK.', 'KPyPK', '.KPK.', '.K.K.'], 5, 0);
  return g.toRows();
}

export const getFestivalArchSprite = (tone = 0) => getSprite(`building:festivalArch:${wrap(tone)}`, () => archRows(wrap(tone)));
export const getFestivalPoleSprite = (tone = 0, frame = 0) => getSprite(`building:festivalPole:${wrap(tone)}:${frame % 2}`, () => poleRows(wrap(tone), frame % 2));
export const getFestivalScarecrowSprite = (tone = 0) => getSprite(`building:festivalScarecrow:${wrap(tone)}`, () => scarecrowRows(wrap(tone)));
export const getFestivalTreeSprite = (tone = 0, lit = false, frame = 0) => getSprite(`building:festivalTree:${wrap(tone)}:${lit ? 1 : 0}:${lit ? frame % 3 : 0}`, () => treeRows(wrap(tone), lit, lit ? frame % 3 : 0));
