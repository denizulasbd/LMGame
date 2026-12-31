// (57) Sözün Ağırlığı: karardan sonra haritada görülen eşyalar (kafile arabası, tiyatro sahnesi, kazan, ot askısı, kırık dal...).
// Karo kaplamaz, yolu ve inşaatı engellemez; yalnızca çizilir. ECHO_HELD: elde tutulan küçük eşyalar (festival.js ile aynı biçim).
import { getSprite, CharGrid } from '../PixelSprite.js';

export const ECHO_HELD = {
  sack: { rows: ['..KK..', '.KxxK.', 'KsSSsK', 'KSSSsK', 'KsSssK', '.KKKK.'], grip: [3, 3] },
  scroll: { rows: ['KKKKKK', 'KyuuyK', '.KuuK.', '.KxuK.', '.KuuK.', 'KyuuyK', 'KKKKKK'], grip: [3, 5] },
  letter: { rows: ['KKKKKKK', 'KuyuyuK', 'KuuouuK', 'KuuuuuK', 'KKKKKKK'], grip: [3, 4] },
  torch: { rows: ['..o..', '.oPo.', '.OPO.', '..O..', '..w..', '..w..', '..w..', '..x..'], grip: [2, 6] },
  coins: { rows: ['..KK..', '.KwwK.', 'KXPXXK', 'KXPPXK', '.KKKK.'], grip: [3, 3] },
  mask: { rows: ['.KKKKK.', 'KuuuuuK', 'KuKuKuK', 'KuuuuuK', 'KuoooiK', '.KuuuK.', '..KKK..'], grip: [3, 5] },
  picture: { rows: ['KKKKKKKK', 'KuuPuuuK', 'KuuuuouK', 'KuvuuBuK', 'KvvvvvvK', 'KKKKKKKK'], grip: [4, 5] },
  whistle: { rows: ['..KK.', 'KKXEK', 'KEEXK', '.KKK.'], grip: [2, 3] },
  pail: { rows: ['.KKK.', 'K...K', 'KccaK', 'KrqrK', 'KrqrK', '.KKK.'], grip: [2, 1] },
  bouquet: { rows: ['.p.P.', 'pPpuP', '.pvP.', '.vVv.', '..v..'], grip: [2, 4] },
  jar: { rows: ['.KKK.', 'KwwwK', 'KYPYK', 'KYYPK', '.KKK.'], grip: [2, 3] },
  cheese: { rows: ['..KKK..', '.KPyPK.', 'KPPyPPK', 'KPPPPPK', '.KKKKK.'], grip: [3, 3] },
  wrench: { rows: ['.KqK.', 'KqKqK', '.KqK.', '.KwK.', '.KwK.', '.KwK.'], grip: [2, 4] },
  collar: { rows: ['.ooo.', 'o...o', 'o...o', '.oPo.'], grip: [2, 2] },
  puppet: { rows: ['.KKK.', 'KTTTK', 'KTKTK', '.KoK.', 'KoooK', '.KoK.'], grip: [2, 5] },
};

const wheel = (g, cx, cy, r = 3) => g.ellipse(cx + 0.5, cy + 0.5, r + 0.5, r + 0.5, 'K').ellipse(cx + 0.5, cy + 0.5, r - 0.5, r - 0.5, 'X').set(cx, cy, 'K');

/** İki tekerlekli yük arabası; load: üstündeki yükü çizer. Sağa gider (oku sağda). */
function handCart(load) {
  const g = new CharGrid(30, 24);
  g.ellipse(13, 22, 13, 1.6, 'k');
  g.rect(1, 12, 22, 6, 'K').rect(2, 13, 20, 4, 'X').hline(2, 21, 13, 'E').hline(2, 21, 16, 'w');
  g.hline(23, 28, 14, 'x').hline(23, 28, 15, 'w').set(29, 14, 'K');
  load(g);
  wheel(g, 6, 19);
  wheel(g, 17, 19);
  return g.toRows();
}

const DRAW = {
  // --- Arabalar ---
  cart: () => handCart((g) => {
    g.rect(3, 5, 8, 8, 'K').rect(4, 6, 6, 6, 'z').hline(4, 9, 7, 's').vline(7, 6, 11, 'x');
    g.rect(11, 7, 9, 6, 'K').rect(12, 8, 7, 4, 'c').hline(12, 18, 9, 'a').set(15, 8, 'u');
    g.rect(6, 2, 7, 4, 'K').rect(7, 3, 5, 2, 'p');
  }),
  sackCart: () => handCart((g) => {
    for (const [x, y] of [[3, 6], [9, 6], [15, 6], [6, 1], [12, 1]]) g.rect(x, y, 6, 7, 'K').rect(x + 1, y + 1, 4, 5, 's').set(x + 2, y + 1, 'x').set(x + 3, y + 1, 'x').set(x + 2, y + 3, 'S');
  }),
  theaterCart: () => {
    const g = new CharGrid(38, 32);
    g.ellipse(18, 30, 17, 1.6, 'k');
    g.rect(2, 7, 30, 18, 'K').rect(3, 8, 28, 16, 'C');
    for (let x = 3; x < 31; x += 6) g.rect(x, 8, 3, 16, 'P');
    g.rect(0, 3, 34, 5, 'K').rect(1, 4, 32, 3, 'i');
    for (let x = 1; x < 33; x += 4) g.set(x, 7, 'P').set(x + 1, 7, 'P');
    g.rect(11, 11, 12, 9, 'K').rect(12, 12, 10, 7, 'm').rect(12, 12, 3, 7, 'o').rect(19, 12, 3, 7, 'o');
    g.vline(17, 0, 3, 'x').rect(18, 0, 4, 2, 'P');
    g.hline(32, 37, 22, 'x');
    wheel(g, 8, 26);
    wheel(g, 25, 26);
    return g.toRows();
  },
  // --- Ateş, yemek, sofra ---
  cauldron: (f) => {
    const g = new CharGrid(20, 24);
    g.ellipse(10, 22, 9, 1.6, 'k');
    g.line(3, 21, 9, 5, 'x').line(16, 21, 10, 5, 'x').vline(10, 5, 9, 'R');
    g.rect(5, 19, 10, 2, 'w').stamp(f ? ['..o...', '.oPo.o', 'oPyPoP'] : ['....o.', 'o.oPo.', 'PoPyPo'], 7, 16);
    g.ellipse(10, 13, 6, 4.4, 'K').ellipse(10, 13.2, 5, 3.4, 'R').hline(6, 13, 10, 'Y').hline(7, 12, 11, 'O').set(7, 13, 'q');
    g.set(8 + f, 7 - f, 'u').set(12 - f, 5 + f, 'u').set(11, 8, 'u');
    return g.toRows();
  },
  campfire: (f) => {
    const g = new CharGrid(16, 16);
    g.ellipse(8, 14, 7, 1.6, 'k');
    g.line(3, 13, 12, 11, 'w').line(3, 11, 12, 13, 'x').set(2, 13, 'r').set(13, 13, 'r').set(5, 14, 'q').set(10, 14, 'q');
    g.stamp(f ? ['...o....', '..oOo...', '.oOPOo..', '.OPyPOo.', '.oPyyPo.', '..OPPO..'] : ['....o...', '...oo.o.', '..oOOoo.', '.oOPPOo.', '.oPyyPo.', '..OPPO..'], 4, 6);
    return g.toRows();
  },
  table: () => {
    const g = new CharGrid(26, 16);
    g.hline(2, 23, 15, 'k');
    g.rect(1, 3, 24, 8, 'K').rect(2, 4, 22, 3, 'u').rect(2, 7, 22, 3, 'a').hline(2, 23, 9, 'c');
    for (let x = 3; x < 24; x += 4) g.set(x, 5, 'o').set(x + 1, 5, 'o');
    g.rect(4, 11, 2, 4, 'x').rect(20, 11, 2, 4, 'x');
    g.stamp(['.KKKK.', 'KYYOYK', '.KKKK.'], 4, 1).stamp(['KKK', 'KoK', 'KKK'], 12, 1).stamp(['.KKKK.', 'KXEXEK', '.KKKK.'], 17, 1);
    return g.toRows();
  },
  longTable: () => {
    const g = new CharGrid(46, 18);
    g.hline(2, 43, 17, 'k');
    g.rect(1, 5, 44, 8, 'K').rect(2, 6, 42, 3, 'y').rect(2, 9, 42, 3, 'O').hline(2, 43, 11, 'Y');
    for (const x of [4, 22, 40]) g.rect(x, 13, 2, 4, 'x');
    g.stamp(['.KKKKK.', 'KOYOYOK', 'KOOYOOK', '.KKKKK.'], 4, 2).stamp(['.KKKK.', 'KXEXEK', '.KKKK.'], 13, 3).stamp(['.KKK.', 'KoooK', 'KouoK', '.KKK.'], 21, 2);
    g.stamp(['.KKKKK.', 'KqYYYqK', '.KKKKK.'], 28, 3).stamp(['.KKK.', 'KvVvK', 'KvvvK', '.KKK.'], 37, 2);
    return g.toRows();
  },
  tableClean: () => {
    const g = new CharGrid(26, 16);
    g.hline(2, 23, 15, 'k');
    g.rect(1, 4, 24, 7, 'K').rect(2, 5, 22, 3, 'u').rect(2, 8, 22, 2, 'a');
    for (let x = 3; x < 24; x += 4) g.set(x, 6, 'o').set(x + 1, 6, 'o');
    g.rect(4, 11, 2, 4, 'x').rect(20, 11, 2, 4, 'x');
    g.stamp(['.p.P.', 'pPvuP', '.vVv.', '.KcK.', '.KKK.'], 10, 0);
    return g.toRows();
  },
  stool: () => ['.KKKKKK.', 'KEEXEEXK', '.KKKKKK.', '.xK..Kx.', '.xK..Kx.', '.KK..KK.'],
  soup: () => ['..u..u..', '.KKKKKK.', 'KqqqqqqK', 'KRYYYYRK', 'KRqqqqRK', '.KRRRRK.', '..KKKK..'],
  basket: () => ['...xxxx...', '..x....x..', '.KoKvKYKK.', 'KoooVVYYPK', 'KXEXEXEXEK', 'KEXEXEXEXK', '.KXEXEXEK.', '..KKKKKK..'],
  melons: () => {
    const g = new CharGrid(22, 14);
    g.ellipse(11, 12.5, 10, 1.4, 'k');
    for (const [x, y] of [[5, 9], [16, 9], [11, 5]]) { g.ellipse(x + 0.5, y, 4.6, 4, 'K').ellipse(x + 0.5, y, 3.6, 3, 'v'); g.vline(x - 1, y - 2, y + 2, 'f').vline(x + 2, y - 2, y + 2, 'f'); }
    return g.toRows();
  },
  sheaf: () => ['..P.P.P.P..', '.PYPYPYPYP.', '.YPYPYPYPY.', '..YPYPYPY..', '...KYPYK...', '...KoooK...', '...KYPYK...', '..KYPYPYK..', '.KYPYPYPYK.', '.KKKKKKKKK.', '..kkkkkkk..'],
  sacks: () => {
    const g = new CharGrid(24, 16);
    g.hline(1, 22, 15, 'k');
    for (const [x, y] of [[1, 6], [8, 6], [15, 6], [5, 0], [12, 0]]) g.rect(x, y, 8, 9, 'K').rect(x + 1, y + 1, 6, 7, 's').hline(x + 2, x + 5, y + 1, 'x').rect(x + 2, y + 3, 2, 3, 'S').hline(x + 1, x + 6, y + 7, 'z');
    return g.toRows();
  },
  crates: () => {
    const g = new CharGrid(22, 18);
    g.hline(1, 20, 17, 'k');
    for (const [x, y] of [[1, 8], [11, 8], [5, 0]]) { g.rect(x, y, 10, 9, 'K').rect(x + 1, y + 1, 8, 7, 'X'); g.line(x + 1, y + 1, x + 8, y + 7, 'w').hline(x + 1, x + 8, y + 1, 'E').hline(x + 1, x + 8, y + 7, 'w'); }
    return g.toRows();
  },
  // --- Tiyatro ve ozanlar ---
  stage: (f) => {
    const g = new CharGrid(64, 46);
    g.hline(2, 61, 45, 'k');
    // Arka perde ve direkler
    g.rect(2, 2, 60, 32, 'K').rect(3, 3, 58, 30, 'n');
    g.stamp(['..PP', '.PP.', 'PP..', 'PP..', '.PP.', '..PP'], 42, 8);
    for (const [x, y] of [[20, 10], [28, 7], [35, 14], [24, 18], [50, 17]]) g.set(x, y, 'y');
    g.rect(14, 27, 36, 6, 'f').ellipse(22, 27, 8, 4, 'f').ellipse(42, 27, 9, 5, 'f').hline(14, 49, 32, 'F');
    // Kırmızı perdeler iki yanda
    for (let x = 3; x < 14; x++) g.vline(x, 3, 33 - (x > 9 ? (x - 9) * 3 : 0), x % 3 === f % 3 ? 'U' : 'o');
    for (let x = 50; x < 61; x++) g.vline(x, 3, 33 - (x < 54 ? (54 - x) * 3 : 0), x % 3 === f % 3 ? 'U' : 'o');
    // Saçak
    g.rect(1, 0, 62, 6, 'K').rect(2, 1, 60, 3, 'o');
    for (let x = 2; x < 62; x += 6) g.rect(x, 4, 5, 1, 'P').rect(x + 1, 5, 3, 1, 'P');
    // Tahta zemin
    g.rect(0, 33, 64, 11, 'K').rect(1, 34, 62, 6, 'E').rect(1, 40, 62, 3, 'w');
    for (let x = 8; x < 63; x += 9) g.vline(x, 34, 39, 'X');
    g.hline(1, 62, 34, 'S');
    return g.toRows();
  },
  smallStage: () => {
    const g = new CharGrid(44, 34);
    g.hline(2, 41, 33, 'k');
    g.vline(3, 2, 26, 'x').vline(40, 2, 26, 'x').hline(3, 40, 2, 'x');
    for (let x = 4; x < 40; x++) g.vline(x, 3, 22 + (x % 6 < 3 ? 1 : 0), x % 6 < 3 ? 'i' : 'l');
    g.ellipse(22, 11, 5, 5, 'P').ellipse(22, 11, 3.4, 3.4, 'y');
    g.rect(1, 25, 42, 8, 'K').rect(2, 26, 40, 4, 'E').rect(2, 30, 40, 2, 'w');
    for (let x = 9; x < 42; x += 8) g.vline(x, 26, 29, 'X');
    return g.toRows();
  },
  stageBoards: () => {
    const g = new CharGrid(38, 20);
    g.hline(1, 36, 19, 'k');
    g.rect(0, 9, 38, 9, 'K').rect(1, 10, 36, 5, 'E').rect(1, 15, 36, 2, 'w').hline(1, 36, 10, 'S');
    for (let x = 8; x < 37; x += 8) g.vline(x, 10, 14, 'X');
    g.rect(2, 1, 2, 9, 'x').rect(34, 1, 2, 9, 'x');
    for (let x = 4; x < 12; x++) g.vline(x, 1, 8 - Math.floor((x - 4) / 2), x % 2 ? 'o' : 'U');
    g.stamp(['.KKKKK.', 'KuuuuuK', 'KuKuKuK', 'KuuuuuK', 'KuoooiK', '.KuuuK.', '..KKK..'], 21, 6);
    return g.toRows();
  },
  costumeBox: () => {
    const g = new CharGrid(20, 15);
    g.hline(1, 18, 14, 'k');
    g.rect(1, 6, 18, 8, 'K').rect(2, 7, 16, 6, 'X').hline(2, 17, 7, 'E').rect(9, 8, 2, 3, 'P');
    g.stamp(['..KKK...KK..', '.KoooK.KiiK.', 'KooPooKiiiiK', 'KooooKPPiiiK'], 4, 2);
    return g.toRows();
  },
  puppetBox: (f) => {
    const g = new CharGrid(26, 24);
    g.hline(1, 24, 23, 'k');
    g.rect(1, 2, 24, 21, 'K').rect(2, 3, 22, 19, 'X').rect(4, 5, 18, 9, 'n').hline(2, 23, 3, 'E');
    g.rect(4, 5, 3, 9, 'o').rect(19, 5, 3, 9, 'o').hline(4, 21, 5, 'P');
    g.stamp(['.KKK.', 'KTTTK', 'KTKTK', '.KoK.', 'KoooK'], 8, 9 - f).stamp(['.KKK.', 'KEEEK', 'KEKEK', '.KBK.', 'KBBBK'], 13, 8 + f);
    g.rect(2, 14, 22, 2, 'E').hline(2, 23, 18, 'w');
    return g.toRows();
  },
  bunting: () => {
    const g = new CharGrid(52, 26);
    g.rect(1, 2, 2, 23, 'x').rect(49, 2, 2, 23, 'x').set(1, 1, 'P').set(2, 1, 'P').set(49, 1, 'P').set(50, 1, 'P');
    for (let x = 3; x < 49; x++) {
      const y = 3 + Math.round(Math.sin(((x - 3) / 45) * Math.PI) * 5);
      g.set(x, y, 'K');
      const k = (x - 3) % 8;
      if (k < 5) for (let d = 1; d <= [2, 4, 5, 4, 2][k]; d++) g.set(x, y + d, ['o', 'P', 'c', 'V', 'i', 'p'][Math.floor((x - 3) / 8) % 6]);
    }
    return g.toRows();
  },
  sazRest: () => ['........KK..', '.......KXK..', '......KwK...', '.....KwK....', '....KwK.....', '.KKKwK......', 'KXEEXK......', 'KEKKEXK.....', 'KEKKEXK.....', 'KXEEXK......', '.KKKK.......', '.kkkkk......'],
  songSheet: () => ['KKKKKKKKKK', 'KuuuuuuuuK', 'KuKKuuKKuK', 'KuKuuuKuuK', 'KKKuuKKuuK', 'KuuuuuuuuK', 'KurrrurruK', 'KuuuuuuuuK', 'KurrurrruK', 'KKKKKKKKKK', '...KwwK...', '...KwwK...', '...KwwK...', '..kkkkkk..'],
  // --- Fırtına, kurt, kuraklık ---
  anvil: () => ['KKKKKKKKKK..', 'KqqqqqqqqKK.', '.KRRRRRRRRK.', '..KKRRRKK...', '...KRRK.....', '..KKRRKK....', '.KXXXXXXK...', '.KwwwwwwK...', '.KKKKKKKK...'],
  planks: () => ['.KKKKKKKKKKKKKK.', 'KEEEEEEEEEEEEEEK', 'KXXXXXXXXXXXXXXK', '.KKKKKKKKKKKKKK.', 'KKKKKKKKKKKKKKKK', 'KEEXEEEEEEXEEEEK', 'KXXXXXXXXXXXXXXK', 'KKKKKKKKKKKKKKKK', '.kkkkkkkkkkkkkk.'],
  weathercock: (f) => {
    const g = new CharGrid(16, 30);
    g.rect(7, 10, 2, 19, 'x').hline(4, 11, 29, 'k');
    g.hline(2, 13, 12, 'R').set(2, 11, 'q').set(13, 11, 'q');
    const cock = ['...oo.....', '..KKK...K.', '.PKqKK.KqK', '..KqqKKqqK', '...KqqqqK.', '....KKKK..'];
    g.stamp(f ? cock : cock.map((r) => [...r].reverse().join('')), 3, 4);
    return g.toRows();
  },
  branches: () => {
    const g = new CharGrid(26, 14);
    g.hline(2, 24, 13, 'k');
    g.line(2, 11, 22, 6, 'w').line(2, 12, 22, 7, 'x').line(10, 9, 15, 2, 'w').line(15, 8, 20, 11, 'w');
    for (const [x, y] of [[15, 2], [21, 5], [19, 11], [7, 8]]) g.ellipse(x, y, 2.8, 2.2, 'f').ellipse(x, y - 0.5, 1.8, 1.4, 'v');
    return g.toRows();
  },
  dogBed: () => ['..KKKKKKKKKK..', '.KCCCCCCCCCCK.', 'KCpppppppppCK.', 'KCpuupppppppCK', 'KCCuuuuuupCCK.', '.KCCCCuuCCCK..', '..KKKKKKKKK...', '...kkkkkkk....'],
  watchFire: (f) => DRAW.campfire(f),
  buckets: () => ['..KKK....KKK..', '.K...K..K...K.', 'KcaacaKKcacaaK', 'KrqqrrKKrqqrrK', 'KrqrrrKKrqrrrK', '.KrqrK..KrqrK.', '..KKK....KKK..', '..kkk....kkk..'],
  barrel: () => ['..KKKKKKK..', '.KcaaccaaK.', 'KKKKKKKKKKK', 'KXEXXEXXEXK', 'KRRRRRRRRRK', 'KXEXXEXXEXK', 'KXEXXEXXEXK', 'KXEXXEXXEXK', 'KRRRRRRRRRK', 'KXEXXEXXEXK', '.KKKKKKKKK.', '..kkkkkkk..'],
  scarecrow: () => {
    const g = new CharGrid(18, 26);
    g.rect(8, 8, 2, 17, 'x').hline(1, 16, 12, 'w').hline(5, 12, 25, 'k');
    g.ellipse(9, 6, 3.6, 3.4, 'K').ellipse(9, 6, 2.6, 2.4, 'S').set(8, 6, 'K').set(10, 6, 'K');
    g.hline(4, 13, 3, 'K').rect(6, 0, 6, 3, 'K').rect(7, 1, 4, 2, 'Y');
    g.rect(5, 11, 8, 8, 'K').rect(6, 12, 6, 6, 'c').set(8, 14, 'o').set(9, 16, 'P');
    return g.toRows();
  },
  // --- Levha, kapı, sayım, salgın ---
  sign: () => ['KKKKKKKKKKKKKK', 'KEEEEEEEEEEEEK', 'KXKKXKXXKKXKXK', 'KXKXXKXXKXXKXK', 'KXXXXXXXXXXXXK', 'KKKKKKKKKKKKKK', '.....KwwK.....', '.....KwwK.....', '.....KwwK.....', '.....KwwK.....', '....kkkkkk....'],
  plaque: () => ['.KKKKKKKKKKKK.', 'KPPPPPPPPPPPPK', 'KPKPPPKKPPPKPK', 'KPPKPKKKKPKPPK', 'KPPPKKKKKKPPPK', 'KPPKPKKKKPKPPK', 'KPPPPPPPPPPPPK', '.KKKKKKKKKKKK.', '.....KwwK.....', '.....KwwK.....', '.....KwwK.....', '....kkkkkk....'],
  decree: () => ['KKKKKKKKKKKK', 'KyyyyyyyyyyK', 'KyrrryrrryuK', 'KyyyyyyyyK..', 'KyrryrrryK..', 'KyyyyyyyyyK.', 'KyrrryyKyyyK', 'KyyyyyK.KyK.', '.KKKKK...K..', '....KwwK....', '....KwwK....', '....KwwK....', '...kkkkkk...'],
  receipt: () => ['KKKKKKKKKKKK', 'KyyyyyyyyyyK', 'KyrrrrrrrryK', 'KyyyyyyyyyyK', 'KyrrrrrryyyK', 'KyyyyyyyooyK', 'KyrrryyooooK', 'KyyyyyyyooyK', 'KKKKKKKKKKKK', '....KwwK....', '....KwwK....', '....KwwK....', '...kkkkkk...'],
  royalBanner: (f) => {
    const g = new CharGrid(16, 34);
    g.rect(2, 1, 2, 32, 'x').set(2, 0, 'P').set(3, 0, 'P').hline(0, 6, 33, 'k');
    for (let y = 3; y < 19; y++) { const s = Math.floor((y + f * 3) / 4) % 2; g.hline(4 + s, 14 + s, y, y === 3 || y === 18 ? 'K' : 'U'); g.set(4 + s, y, 'K').set(14 + s, y, 'K'); }
    g.stamp(['P.P.P', 'PPPPP', 'PoPoP', 'PPPPP'], 7, 8);
    return g.toRows();
  },
  desk: () => {
    const g = new CharGrid(28, 17);
    g.hline(2, 25, 16, 'k');
    g.rect(1, 5, 26, 4, 'K').rect(2, 6, 24, 2, 'E').rect(1, 9, 26, 7, 'K').rect(2, 9, 24, 6, 'w').rect(8, 9, 12, 6, 'x');
    g.rect(5, 2, 9, 5, 'K').rect(6, 3, 7, 3, 'u').hline(7, 11, 4, 'r').stamp(['.u.', '.uK', 'KnK', 'KKK'], 17, 1).stamp(['KKK', 'PoP', 'KKK'], 22, 3);
    return g.toRows();
  },
  barrier: () => {
    const g = new CharGrid(46, 20);
    g.hline(1, 44, 19, 'k');
    for (const x of [1, 41]) g.rect(x, 3, 4, 16, 'K').rect(x + 1, 4, 2, 14, 'X');
    g.rect(3, 7, 40, 5, 'K');
    for (let x = 4; x < 42; x++) g.vline(x, 8, 10, Math.floor(x / 4) % 2 ? 'o' : 'u');
    return g.toRows();
  },
  herbRack: () => {
    const g = new CharGrid(34, 24);
    g.hline(2, 31, 23, 'k');
    g.rect(2, 2, 2, 21, 'x').rect(30, 2, 2, 21, 'x').rect(1, 3, 32, 2, 'w');
    const tie = ['.K.', '.o.', 'vVv', 'VvV', 'vVv', 'VvV', '.v.', '.v.'];
    const lav = ['.K.', '.y.', 'vVv', 'ivi', 'lil', 'ili', '.i.'];
    [[5, tie], [10, lav], [15, tie], [20, lav], [25, tie]].forEach(([x, p]) => g.stamp(p, x, 5));
    return g.toRows();
  },
  washStand: () => ['...KKKKKK...', '..KcaaacaK..', '.KqqqqqqqqK.', '..KKKKKKKK..', '...xK..Kx...', '.KuuK..Kx...', '.KupK..Kx...', '..KKK..KK...', '...kkkkkk...'],
  // --- Hatıralar, küçük izler ---
  doll: () => ['..KKK..', '.KjjjK.', '.KTTTK.', '.KKTKK.', 'KppuppK', '.KpppK.', '.KpppK.', '.KK.KK.', '.kkkkk.'],
  cairn: () => ['......KKKK......', '.....KqqrK......', '....KKKKKKK.....', '...KrqqqrrrK....', '..KKooooooooK...', '..KrqrroorrrRK..', '.KKKKKKoKKKKKK..', 'KrqqrrroRrqqrrK.', 'KrrrRrrRKrrrrRK.', '.KKKKKKKKKKKKK..', '..kkkkkkkkkkk...'],
  bundle: () => ['...KK.KK...', '....KoK....', '..KKoooKK..', '.KocoocooK.', 'KoooooooooK', 'KocooocoooK', 'KoooocooooK', '.KKKKKKKKK.', '..kkkkkkk..'],
  luggage: () => ['.........K..', '.........wK.', '..KK.KK..wK.', '...KcK...wK.', '.KKcccKK.wK.', 'KcacccaccKwK', 'KccccccccKwK', 'KcaccaaccKwK', '.KKKKKKKKKwK', '..kkkkkkkkk.'],
  sapling: () => {
    const g = new CharGrid(18, 24);
    g.ellipse(9, 22, 7, 1.8, 'd').hline(4, 13, 23, 'k');
    g.rect(8, 11, 2, 11, 'w').ellipse(9, 8, 6, 6, 'F').ellipse(9, 7.6, 5, 5, 'v').ellipse(7.5, 6, 2.4, 2.2, 'V');
    g.stamp(['o.....o', '.oooooo', '...oo..', '..o..o.'], 6, 12);
    return g.toRows();
  },
  seat: () => {
    const g = new CharGrid(30, 16);
    g.hline(2, 27, 15, 'k');
    g.rect(1, 2, 28, 4, 'K').rect(2, 3, 26, 2, 'E').rect(1, 8, 28, 4, 'K').rect(2, 9, 26, 2, 'X');
    g.rect(4, 4, 2, 11, 'x').rect(24, 4, 2, 11, 'x');
    return g.toRows();
  },
  easel: () => {
    const g = new CharGrid(20, 26);
    g.hline(3, 16, 25, 'k').line(4, 24, 9, 1, 'x').line(15, 24, 10, 1, 'x').rect(2, 5, 16, 13, 'K').rect(3, 6, 14, 11, 'a').rect(3, 13, 14, 4, 'v');
    g.ellipse(14.5, 8, 1.8, 1.8, 'P').stamp(['.T.', 'ooo', '.o.'], 6, 11).stamp(['.T.', 'BBB', '.B.'], 11, 11).set(9, 12, 'P');
    return g.toRows();
  },
  torchPost: (f) => {
    const g = new CharGrid(10, 24);
    g.rect(4, 8, 2, 15, 'w').hline(2, 7, 23, 'k').rect(3, 7, 4, 2, 'K');
    g.stamp(f ? ['...o..', '..oO..', '.oOPo.', '.OPyO.', '.oPPo.', '..OO..'] : ['..o...', '..Oo..', '.oPOo.', '.OyPO.', '.oPPo.', '..OO..'], 2, 1);
    return g.toRows();
  },
  toolRack: () => {
    const g = new CharGrid(24, 20);
    g.hline(2, 21, 19, 'k');
    g.rect(2, 1, 2, 18, 'x').rect(20, 1, 2, 18, 'x').rect(1, 3, 22, 2, 'w');
    g.vline(7, 5, 14, 'X').rect(5, 5, 5, 3, 'K').rect(6, 6, 3, 1, 'q').vline(12, 5, 14, 'X').rect(11, 13, 3, 4, 'q').vline(16, 5, 14, 'E').line(14, 6, 19, 6, 'q');
    return g.toRows();
  },
  giftBox: () => ['...oo.oo...', '....ooo....', 'KKKKKoKKKKK', 'KcccPoPcccK', 'KKKKKoKKKKK', 'KaacPoPcaaK', 'KcccPoPcccK', 'KaacPoPcaaK', 'KKKKKKKKKKK', '.kkkkkkkkk.'],
  lamb: () => ['...KKKKKK..', '.KKuuuuuuK.', 'KTKu6uu6uuK', 'KKTuuuuuuuK', '.KKu6uu6uK.', '...KKKKKK..', '...K.K.K...', '...K.K.K...'],
  pup: () => ['.KK........', 'KwXKKKKK.K.', 'KXKXEEEXKXK', 'KKXEEEEXXK.', '.KKXEXXXK..', '...K.K.K...', '...K.K.K...'],
};

// Yere yatık izler (kimsenin önüne geçmez): zemine yakın çizilir
const FLAT = {
  tracks: () => {
    const g = new CharGrid(44, 12);
    for (const y of [2, 9]) for (let x = 0; x < 44; x++) { g.set(x, y + (x % 11 > 6 ? 1 : 0), x % 7 === 5 ? 'e' : 'D'); if (x % 5 < 3) g.set(x, y + 1, 'd'); }
    return g.toRows();
  },
  paws: () => {
    const g = new CharGrid(40, 18);
    for (const [x, y] of [[2, 11], [9, 6], [16, 12], [23, 5], [30, 11]]) g.rect(x + 1, y + 2, 3, 3, 'x').set(x, y + 1, 'x').set(x + 2, y, 'x').set(x + 4, y + 1, 'x');
    return g.toRows();
  },
  cracked: () => {
    const g = new CharGrid(40, 24);
    g.ellipse(20, 12, 19, 11, 'z').ellipse(20, 12, 17.5, 9.6, 'e').ellipse(17, 9, 9, 4, 's');
    for (const [a, b, c, d] of [[5, 10, 14, 13], [14, 13, 21, 7], [21, 7, 31, 9], [14, 13, 17, 20], [17, 20, 27, 18], [27, 18, 31, 9], [31, 9, 36, 13], [21, 7, 18, 2], [27, 18, 33, 19]]) g.line(a, b, c, d, 'D').line(a, b + 1, c, d + 1, 'd');
    return g.toRows();
  },
  wet: () => {
    const g = new CharGrid(40, 20);
    g.ellipse(20, 10, 19, 9, '^').ellipse(20, 10, 17, 7.6, 'D');
    for (const [x, y] of [[8, 9], [18, 6], [27, 11], [15, 14]]) g.ellipse(x, y, 4, 1.4, 'c').hline(x - 2, x, y - 1, 'a');
    for (const [x, y] of [[12, 11], [23, 8], [31, 8], [22, 14]]) g.vline(x, y - 3, y, 'V').set(x - 1, y - 2, 'v').set(x + 1, y - 3, 'v');
    return g.toRows();
  },
  petals: () => {
    const g = new CharGrid(42, 16);
    [[3, 4, 'p'], [10, 10, 'P'], [15, 3, 'u'], [21, 8, 'p'], [27, 12, 'i'], [30, 4, 'P'], [36, 9, 'p'], [39, 3, 'u'], [6, 13, 'i'], [18, 13, 'p']].forEach(([x, y, c]) => g.set(x, y, c).set(x + 1, y, c).set(x, y + 1, c).set(x + 1, y + 1, 'K'));
    g.stamp(['.KK', '.KK', '.K.', 'KK.', 'KK.'], 23, 1).stamp(['KKKK', 'K..K', 'K..K', 'KK.K', 'KKKK'], 8, 4);
    return g.toRows();
  },
  tiles: () => {
    const g = new CharGrid(34, 14);
    for (const [x, y, c] of [[2, 4, 'C'], [9, 9, 'Z'], [16, 3, 'C'], [22, 9, 'U'], [28, 5, 'Z']]) g.rect(x, y, 5, 3, 'K').hline(x + 1, x + 3, y + 1, c);
    return g.toRows();
  },
  fold: () => {
    const g = new CharGrid(40, 6);
    for (let x = 1; x < 39; x++) g.set(x, 2 + Math.round(Math.sin(x / 3)), x % 9 === 4 ? 'o' : 'S').set(x, 3 + Math.round(Math.sin(x / 3)), 'x');
    return g.toRows();
  },
};

const ANIMATED = new Set(['cauldron', 'campfire', 'watchFire', 'stage', 'puppetBox', 'weathercock', 'royalBanner', 'torchPost']);
const LIT = { cauldron: 46, campfire: 54, watchFire: 60, torchPost: 44, stage: 70, smallStage: 46 };

export const isFlatEcho = (kind) => Boolean(FLAT[kind]);
export const echoLight = (kind) => LIT[kind] ?? 0;
export const ECHO_KINDS = [...Object.keys(DRAW), ...Object.keys(FLAT)];

/** Eşyanın görseli (time: gerçek saniye; oynayan eşyalarda kare seçer). flip: sola bakan (araba). Bilinmeyen ad: null. */
export function getEchoSprite(kind, time = 0, flip = false) {
  const make = DRAW[kind] ?? FLAT[kind];
  if (!make) return null;
  const f = ANIMATED.has(kind) ? Math.floor(time * 2.6) % 2 : 0;
  return getSprite(`echo:${kind}:${f}${flip ? ':f' : ''}`, () => {
    const raw = make(f);
    const w = Math.max(...raw.map((r) => r.length));
    const rows = raw.map((r) => r.padEnd(w, '.'));
    return flip ? rows.map((r) => [...r].reverse().join('')) : rows;
  });
}

/** Yapıya çakılan kalas ya da demir kuşak (yapının görünen ön yüzü w x h piksel). */
export function getBraceSprite(kind, w) {
  const h = 14;
  return getSprite(`echo:brace:${kind}:${w}`, () => {
    const g = new CharGrid(w, h);
    if (kind === 'iron') {
      for (const y of [2, 9]) {
        g.rect(1, y, w - 2, 4, 'K').rect(2, y + 1, w - 4, 2, 'R').hline(2, w - 3, y + 1, 'q');
        for (let x = 4; x < w - 3; x += 7) g.set(x, y + 1, 'u').set(x, y + 2, 'Q');
      }
    } else {
      const n = Math.max(1, Math.round(w / 22));
      const step = w / n;
      for (let i = 0; i < n; i++) {
        const x0 = Math.round(i * step) + 2;
        const x1 = Math.round((i + 1) * step) - 3;
        for (const [a, b] of [[x0, x1], [x1, x0]]) {
          for (let d = 0; d < 5; d++) g.line(a, 1 + d, b, h - 6 + d, d === 0 || d === 4 ? 'K' : d === 1 ? 'S' : 'E');
        }
        for (const x of [x0 + 1, x1 - 1]) g.set(x, 3, 'Q').set(x, h - 4, 'Q');
      }
    }
    return g.toRows();
  });
}

/** Yükseltilmiş ağıl çitinin yatay parçası. */
export function getStakeSprite(w) {
  return getSprite(`echo:stakes:${w}`, () => {
    const g = new CharGrid(w, 20);
    g.rect(0, 8, w, 3, 'K').hline(0, w - 1, 9, 'E').rect(0, 14, w, 3, 'K').hline(0, w - 1, 15, 'E');
    for (let x = 0; x < w - 3; x += 6) g.rect(x, 2, 4, 18, 'K').rect(x + 1, 3, 2, 16, 'X').vline(x + 1, 3, 17, 'E').set(x + 1, 1, 'K').set(x + 2, 1, 'K');
    return g.toRows();
  });
}
