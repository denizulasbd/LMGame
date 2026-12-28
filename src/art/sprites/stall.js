// (54.1) Şenlik tezgâhının görselleri: mevsime göre renkli tenteli tezgâh, "az sonra açılır" tabelası, sürprizlerin simgeleri, dev elma
// şekeri kazanı ve yılın hatıraları (altında yıl yazılı). Sakinlerin aldığı küçük eşyalar elde tutulanlarla birlikte festival.js'tedir.
import { getSprite, CharGrid } from '../PixelSprite.js';

export const STALL_ART = { width: 34, height: 34 };
export const CAULDRON_ART = { width: 40, height: 34 };

// Tente şeritleri, örtü ve tezgâhtaki mallar mevsime göre
const LOOK = {
  spring: { a: 'p', b: 'u', cloth: 'v', dark: 'f' },
  summer: { a: 'c', b: 'u', cloth: 'P', dark: 'Y' },
  autumn: { a: 'O', b: 'y', cloth: 'C', dark: 'U' },
  winter: { a: 'o', b: 'u', cloth: 'B', dark: 'n' },
};
const GOODS = {
  spring: [['.p.i.', 'pPpiP', '.pKi.', '.vfv.', 'KXEXK', 'KXEXK'], ['.KKK.', 'KyuyK', 'KupuK', 'KyuyK', '.KKK.'], ['oo.oo', 'ooUoo', 'oo.oo', '.o.o.']],
  summer: [['.KKK.', 'KPPPK', 'KoooK', 'KPPPK', 'YPPPY'], ['.KKK.', 'KSOSK', 'SOSOS', 'KSuSK', '.KKK.'], ['Koo..', 'KoPoo', 'Koo..', 'KKcc.', 'K.ccu', 'Kccc.']],
  autumn: [['..f..', '.KvK.', 'KOYOK', 'KOO3K', '.KKK.'], ['.KKK.', 'KuooK', 'KoooK', '.KKK.', '..x..', '..x..'], ['..x..', 'KwxwK', 'KEEXK', '.KEK.', '..K..']],
  winter: [['.KKK.', 'KcucK', 'KcoaK', 'KuuuK', '.wEw.'], ['ouou.', 'uouou', 'o...o', 'u...u'], ['..P..', '.PyP.', 'PyuyP', '.KPK.', '.KKK.']],
};

function stallRows(season, sign) {
  const L = LOOK[season] ?? LOOK.spring;
  const { width: W, height: H } = STALL_ART;
  const g = new CharGrid(W, H);
  g.hline(2, W - 3, H - 1, 'k');
  // Direkler
  for (const x of [2, W - 4]) g.rect(x, 9, 2, 23, 'K').vline(x, 10, 31, 'w');
  // Tente: şeritli, dişli saçaklı; ortası biraz kabarık
  g.hline(4, W - 5, 0, 'K');
  for (let x = 1; x < W - 1; x++) {
    const stripe = Math.floor((x - 1) / 4) % 2 ? L.b : L.a;
    const top = x < 4 || x > W - 5 ? 2 : 1;
    for (let y = top; y < 9; y++) g.set(x, y, y < 3 && stripe === 'u' ? 'q' : stripe);
    const k = (x - 1) % 4;
    g.set(x, 9, k === 0 || k === 3 ? 'K' : stripe).set(x, 10, k === 0 || k === 3 ? '.' : 'K');
  }
  g.vline(0, 3, 8, 'K').vline(W - 1, 3, 8, 'K').set(1, 1, 'K').set(2, 1, 'K').set(3, 1, 'K').set(W - 2, 1, 'K').set(W - 3, 1, 'K').set(W - 4, 1, 'K').set(1, 2, 'K').set(W - 2, 2, 'K');
  // Tezgâh: tabla ve örtü
  g.rect(1, 21, W - 2, 12, 'K');
  g.rect(2, 22, W - 4, 2, 'E').hline(2, W - 3, 23, 'X');
  g.rect(2, 24, W - 4, 8, L.cloth);
  for (let x = 2; x < W - 2; x++) g.set(x, 31, x % 4 < 2 ? L.dark : L.cloth).set(x, 24, L.dark);
  for (let x = 5; x < W - 4; x += 6) g.set(x, 27, 'y').set(x + 1, 28, 'y').set(x - 1, 28, 'y').set(x, 29, 'y');
  // Mallar
  GOODS[season].forEach((art, i) => g.stamp(art, [5, 14, 23][i], 22 - art.length));
  // Tezgâhtar gelene dek tabela
  if (sign) g.stamp(['KKKKKKKKKKKK', 'KyyyyyyyyyyK', 'KyKKyKyKKKyK', 'KyyyyyyyyyyK', 'KyKKKKyKKyyK', 'KyyyyyyyyyyK', 'KKKKKKKKKKKK', '..Kw....wK..'], 11, 12);
  return g.toRows();
}

export const getStallSprite = (season = 'spring', sign = false) => getSprite(`festival:stall:${season}:${sign ? 1 : 0}`, () => stallRows(season, sign));

// ---------------------------------------------------------------------------- dev elma şekeri kazanı
function cauldronRows(frame) {
  const g = new CharGrid(40, 34);
  g.hline(5, 34, 33, 'k');
  // Odunlar ve ateş
  g.line(6, 32, 33, 28, 'x').line(6, 31, 33, 27, 'w').line(6, 28, 33, 32, 'x').line(6, 27, 33, 31, 'w');
  for (let i = 0; i < 9; i++) {
    const x = 8 + i * 3;
    const h = 3 + ((i * 5 + frame * 3) % 4);
    g.vline(x, 31 - h, 31, 'o').vline(x + 1, 32 - h, 31, 'O').set(x, 31, 'P').set(x + 1, 31, 'P');
  }
  // Kazan
  g.ellipse(20, 17, 17, 12, 'K').ellipse(20, 17, 15.8, 10.8, 'R');
  for (let y = 8; y < 28; y++) for (let x = 5; x < 36; x++) if (g.get(x, y) === 'R') { if (x < 11) g.set(x, y, 'r'); else if (x > 28) g.set(x, y, 'Q'); }
  g.rect(0, 0, 40, 9, '.');
  g.ellipse(20, 9.5, 17.5, 4.2, 'K').ellipse(20, 9.5, 16, 3, '2').ellipse(20, 9.3, 14.6, 2.3, 'o');
  g.rect(1, 12, 3, 4, 'K').rect(36, 12, 3, 4, 'K');
  // Fokurdayan kızıl şeker ve içindeki elmalar
  [[10, 9], [17, 8], [24, 10], [30, 9]].forEach(([x, y], i) => { const up = (i + frame) % 2; g.set(x, y - up, 'p').set(x + 1, y - up, 'u'); });
  for (const [x, y] of [[13, 5], [21, 4], [27, 5]]) {
    const d = (x + frame) % 2;
    g.vline(x + 2, y - 5 + d, y + d, 'x').vline(x + 3, y - 5 + d, y + d, 'E');
    g.stamp(['.KKK.', 'KopoK', 'KoooK', '.KKK.'], x, y + d);
  }
  return g.toRows();
}
export const getCauldronSprite = (frame = 0) => getSprite(`festival:cauldron:${frame % 2}`, () => cauldronRows(frame % 2));

// ---------------------------------------------------------------------------- sürprizlerin pencere simgeleri (24x24)
const night = (g) => { g.rect(1, 1, 22, 22, 'K').rect(2, 2, 20, 20, 'n'); };
const SURPRISE = {
  spring(g) {
    g.rect(1, 1, 22, 22, 'K').rect(2, 2, 20, 20, 'c').rect(2, 17, 20, 5, 'g');
    [[4, 4], [10, 3], [17, 5], [7, 8], [14, 9], [19, 11], [4, 13], [11, 14], [16, 16], [8, 18], [19, 19]].forEach(([x, y], i) => { const c = i % 3 ? 'p' : 'u'; g.set(x, y, c).set(x + 1, y, c).set(x, y + 1, i % 3 ? 'u' : 'p').set(x + 1, y + 1, c); });
  },
  summer(g) {
    night(g);
    g.rect(2, 12, 20, 10, 'N');
    for (let y = 14; y < 22; y += 3) g.hline(3 + (y % 4), 8 + (y % 4), y, 'b').hline(14, 19, y + 1, 'b');
    for (const [x, y] of [[4, 11], [11, 14], [17, 10]]) g.stamp(['.KK.', 'KPPK', 'KyyK', 'KOOK', 'xxxx'], x, y - 3).set(x + 1, y + 3, 'Y').set(x + 2, y + 3, 'Y');
    g.set(6, 4, 'u').set(14, 5, 'u').set(20, 3, 'u');
  },
  autumn(g) {
    g.rect(11, 14, 2, 9, 'x').vline(12, 14, 22, 'E');
    g.ellipse(12, 8.5, 8.5, 7.8, 'K').ellipse(12, 8.5, 7.4, 6.7, 'o');
    for (let y = 2; y < 16; y++) for (let x = 14; x < 20; x++) if (g.get(x, y) === 'o' && x + y > 24) g.set(x, y, 'C');
    g.rect(7, 4, 3, 2, 'u').set(6, 6, 'p').set(7, 6, 'p').set(6, 7, 'p');
    g.set(12, 15, 'o').set(10, 15, 'o').set(14, 15, 'C');
  },
  winter(g) {
    night(g);
    for (const [x, y] of [[4, 11], [10, 4], [16, 12], [16, 3]]) g.stamp(['.KKK.', 'KPPPK', 'KyuyK', 'KYPYK', '.KOK.'], x, y);
    g.set(5, 5, 'u').set(20, 10, 'u').set(12, 14, 'u').set(4, 19, 'u').hline(2, 21, 21, '7').hline(2, 21, 20, '6');
  },
};
export const getSurpriseSprite = (season) => getSprite(`festival:surprise:${season}`, () => { const g = new CharGrid(24, 24); SURPRISE[season](g); return g.toRows(); });

// ---------------------------------------------------------------------------- yılın hatırası: 22x26; altındaki plakette yıl
const DIGITS = ['KKKK.KK.KK.KKKK', '.K.KK..K..K.KKK', 'KKK..KKKKK..KKK', 'KKK..K.KK..KKKK', 'K.KK.KKKK..K..K', 'KKKK..KKK..KKKK', 'KKKK..KKKK.KKKK', 'KKK..K.K..K..K.', 'KKKK.KKKKK.KKKK', 'KKKK.KKKK..KKKK'];
const KEEPSAKE = {
  // Kuru çiçek çerçevesi
  spring(g) {
    g.rect(2, 0, 18, 18, 'K').rect(3, 1, 16, 16, 'X').hline(3, 18, 1, 'E').vline(3, 1, 16, 'E').rect(5, 3, 12, 12, 'K').rect(6, 4, 10, 10, 'y');
    g.line(11, 13, 10, 8, 'f').line(11, 12, 14, 9, 'v').line(10, 12, 8, 10, 'v');
    g.stamp(['.p.', 'pPp', '.p.'], 9, 5).stamp(['.i.', 'iPi', '.i.'], 13, 7).stamp(['.u.', 'uOu', '.u.'], 6, 8);
  },
  // Nehir kabuğu, içinde inci
  summer(g) {
    g.ellipse(11, 9.5, 9.6, 8.6, 'K').ellipse(11, 9.5, 8.5, 7.5, 'S');
    for (const x of [4, 7, 11, 14, 17]) g.line(11, 17, x, 3 + Math.floor(Math.abs(x - 11) / 2), 'O');
    g.ellipse(11, 12, 3.4, 3.2, 'K').ellipse(11, 12, 2.4, 2.2, 'W').set(10, 11, 'u').set(12, 13, 'a');
    g.rect(8, 16, 6, 2, 'K');
  },
  // Oyma meşe palamudu
  autumn(g) {
    g.vline(11, 0, 2, 'x').vline(10, 0, 2, 'K').vline(12, 0, 1, 'K');
    g.ellipse(11, 10.5, 7, 7.6, 'K').ellipse(11, 10.5, 6, 6.6, 'E');
    for (let y = 6; y < 17; y++) for (let x = 13; x < 18; x++) if (g.get(x, y) === 'E') g.set(x, y, 'X');
    g.vline(8, 9, 12, 'S');
    g.rect(3, 3, 16, 5, 'K');
    for (let x = 4; x < 18; x++) for (let y = 4; y < 7; y++) g.set(x, y, (x + y) % 2 ? 'w' : 'x');
    g.stamp(['P.P', '.P.', 'P.P'], 10, 10);
  },
  // Kar küresi, içinde ev
  winter(g) {
    g.ellipse(11, 8.5, 8.6, 8.4, 'K').ellipse(11, 8.5, 7.5, 7.3, 'c');
    g.hline(5, 16, 13, '8').hline(6, 15, 14, '8').hline(5, 16, 12, '7');
    g.stamp(['..K..', '.KoK.', 'KoooK', 'KyKyK', 'KyKyK'], 8, 7);
    for (const [x, y] of [[6, 5], [9, 3], [14, 4], [15, 8], [6, 9], [12, 5]]) g.set(x, y, 'u');
    g.set(6, 4, 'W').set(7, 3, 'W');
    g.rect(4, 15, 14, 3, 'K').rect(5, 16, 12, 1, 'E');
  },
};
function keepsakeRows(season, year) {
  const g = new CharGrid(22, 26);
  KEEPSAKE[season](g);
  // Plaket: yılın sayısı
  g.rect(3, 18, 16, 8, 'K').rect(4, 19, 14, 6, 'P').hline(4, 17, 19, 'y');
  const text = String(Math.max(1, Math.min(999, year)));
  let x = Math.round(11 - (text.length * 4 - 1) / 2);
  for (const d of text) {
    const art = DIGITS[Number(d)];
    for (let i = 0; i < 15; i++) if (art[i] === 'K') g.set(x + (i % 3), 20 + Math.floor(i / 3), 'K');
    x += 4;
  }
  return g.toRows();
}
export const getKeepsakeSprite = (season, year) => getSprite(`festival:keepsake:${season}:${year}`, () => keepsakeRows(season, year));
