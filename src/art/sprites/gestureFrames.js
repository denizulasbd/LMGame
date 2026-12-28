// (53) Hareket kareleri: sevinç, alkış, el sallama, halay, dans, eğilme, uzatma, kahkaha, küsme... Parça parça kurulur: giydirilmiş
// gövde (characters.js) alınır, sarkan kollar silinir, bacak duruşu seçilir, yeni kollar ÜSTÜNE çizilir. Kolun rengi giydirilmiş
// gövdeden okunur (gömlek, yağmurluk, zırh, palto, eldiven...), bu yüzden bütün kıyafetlerde kendiliğinden doğru çıkar.
//
// Koordinatlar yetişkin şablonunundur (12x18, bkz. characters.js); kollar şablonun dışına taşabilir: kare iki yandan GESTURE_PAD
// piksel genişler. Yan görünümde yüz sağdadır (sola bakış aynalanır); arkadan görünüm önden görünümün kollarını kullanır.
//   legs : bacak duruşu (characters.js FRONT_LEGS / SIDE_LEGS); legsBack: arkadan görünümde
//   back : arkadan görünümde kollar farklıysa; free: boştaki (mendil tutan) kol
//   L, R : kol noktaları [[x, y], ...]; son `hand` tanesi eldir. Yoksa o kol sarkık kalır. Yan görünümde L arka, R ön kol.
//   over : kollar gövdenin önünden geçer (alkış, küsme): kenar çizgisi gövdenin üstüne de çizilir
//   crouch: başın çömelirken indiği satır; lean: yan görünümde başın öne kayması
//   face : 'laugh' ağız açık, 'sulk' gözler kısık
//   cane : bilge bastonunu bırakmaz (yalnızca tek elli hareketlerde)
export const GESTURE_PAD = 5;
const W = 12;

const mirror = (pts) => pts.map(([x, y]) => [W - 1 - x, y]);
// --- önden kollar (sol; sağ kol aynalanır) ---
const UP = [[1, 10], [0, 9], [-1, 8], [-1, 7], [-1, 6], [-1, 5], [-1, 4], [-1, 3]];
const HIGH = [[1, 10], [0, 10], [-1, 9], [-2, 8], [-2, 7], [-3, 6], [-3, 5], [-3, 4]];
const OUT = [[1, 11], [0, 11], [-1, 11], [-2, 11]];
const LIFTED = [[1, 11], [0, 11], [-1, 10], [-2, 9]];
const HIP = [[1, 11], [0, 12], [1, 13]];
const ELBOW = [[1, 11], [0, 12], [1, 12], [2, 12]]; // dirsek dışarıda, el göğsün önünde
const DOWN = [[1, 12], [0, 13], [0, 14], [0, 15], [0, 16]];
// --- yandan kollar ---
const S_FRONT_UP = [[8, 10], [9, 10], [10, 10], [11, 9], [11, 8], [11, 7], [11, 6], [11, 5], [11, 4]];
const S_BACK_UP = [[3, 10], [2, 10], [1, 10], [0, 9], [0, 8], [0, 7], [0, 6], [0, 5], [0, 4]];
const S_FORWARD = [[7, 11], [8, 11], [9, 11], [10, 11], [11, 11]];
const S_REACH = [[7, 11], [8, 11], [9, 11], [10, 11], [11, 10], [12, 10]];
const S_BACK_OUT = [[4, 11], [3, 11], [2, 11], [1, 11], [0, 11]];
const S_DOWN = [[7, 12], [8, 13], [9, 14], [9, 15], [10, 16]];

// Halkanın iki yanında komşu üstte ve alttadır: bir el yukarı, öteki aşağı uzanır
const S_LINK_UP = [[8, 10], [9, 10], [10, 9], [11, 8], [11, 7], [11, 6], [11, 5], [11, 4], [11, 3]];
const S_LINK_DOWN = [[7, 12], [8, 13], [9, 14], [10, 15], [10, 16]];
const S_LINK = { R: S_LINK_UP, L: S_LINK_DOWN };

const both = (pts) => ({ L: pts, R: mirror(pts) });

const LEAD = (arm) => ({ front: { L: arm, R: mirror(OUT) }, back: { L: OUT, R: mirror(arm) }, side: { L: S_BACK_OUT, R: S_FRONT_UP }, free: 'L' });

/** Kare adı -> { front, side, legs, ... }. Eksik alanlar: legs 'idle', eller 2 piksel. */
export const GESTURE_FRAMES = {
  // Sevinç: kollar yukarıda; ikinci karede daha açık, ayaklar yerden kesik (gövde kaydırması data/gestures.js'te)
  cheer0: { front: both(UP), side: { L: S_BACK_UP, R: S_FRONT_UP }, hand: 3 },
  cheer1: { front: both(HIGH), side: { L: S_BACK_UP.map(([x, y]) => [x - (y < 8 ? 1 : 0), y]), R: S_FRONT_UP.map(([x, y]) => [x + (y < 8 ? 1 : 0), y]) }, legs: 'apart', hand: 3, face: 'laugh' },
  // Alkış: eller iki yanda açık, sonra göğsün önünde buluşur
  clap0: { front: both([[1, 11], [0, 11], [-1, 10], [-1, 9], [-1, 8]]), side: { R: [[7, 11], [8, 11], [9, 11], [10, 10], [11, 9]], L: [[7, 12], [8, 12], [9, 12], [10, 13], [11, 13]] }, over: true },
  clap1: { front: both([[1, 11], [0, 12], [1, 12], [2, 12], [3, 11], [4, 11], [5, 11], [5, 10]]), side: { R: [[7, 11], [8, 11], [9, 11], [10, 11], [11, 11]] }, over: true, hand: 3 },
  // El sallama: bir el havada iki yana
  wave0: { front: { L: UP }, side: { R: S_FRONT_UP }, hand: 3, cane: true },
  wave1: { front: { L: HIGH }, side: { R: S_FRONT_UP.map(([x, y]) => [x + (y < 7 ? 1 : 0), y]) }, hand: 3, cane: true },
  // Dans: sol ayak + sağ kol, topla, sağ ayak + sol kol, topla
  dance0: { front: { L: OUT, R: mirror(HIGH) }, side: { L: S_BACK_OUT, R: S_FRONT_UP }, legs: 'outL', hand: 3 },
  dance1: { front: both(LIFTED), side: { L: S_BACK_OUT, R: S_FORWARD }, legs: 'close' },
  dance2: { front: { L: HIGH, R: mirror(OUT) }, side: { L: S_BACK_UP, R: S_FORWARD }, legs: 'outR', hand: 3 },
  dance3: { front: both(LIFTED), side: { L: S_BACK_OUT, R: S_FORWARD }, legs: 'close' },
  // Halay: kollar iki yana açık, eller komşuda; ayak yana, çapraz, yana, diz yukarı. Halka sağa döner: önden bakan ekranda sola,
  // arkası dönük olan sağa adım atar (legsBack)
  halay0: { front: both(OUT), side: S_LINK, legs: 'outL', legsBack: 'outR', hand: 1, over: true },
  halay1: { front: both(OUT), side: S_LINK, legs: 'cross', hand: 1, over: true },
  halay2: { front: both(OUT), side: S_LINK, legs: 'outL', legsBack: 'outR', hand: 1, over: true },
  halay3: { front: both(OUT), side: S_LINK, legs: 'kick', hand: 1, over: true },
  // Halaybaşı: bir eli komşuda, öteki elinde mendil
  lead0: { ...LEAD(HIGH), legs: 'outL', legsBack: 'outR' },
  lead1: { ...LEAD(UP), legs: 'cross' },
  lead2: { ...LEAD(HIGH), legs: 'outL', legsBack: 'outR' },
  lead3: { ...LEAD(UP), legs: 'kick' },
  // Eşli dans: iki kol öne, el ele
  duet0: { front: both(LIFTED), side: { R: S_REACH, L: [[7, 12], [8, 13], [9, 13], [10, 13], [11, 12], [12, 12]] }, legs: 'outL', over: true },
  duet1: { front: both(LIFTED), side: { R: S_REACH, L: [[7, 12], [8, 13], [9, 13], [10, 13], [11, 12], [12, 12]] }, legs: 'close', over: true },
  duet2: { front: both(LIFTED), side: { R: S_REACH, L: [[7, 12], [8, 13], [9, 13], [10, 13], [11, 12], [12, 12]] }, legs: 'outR', over: true },
  duet3: { front: both(LIFTED), side: { R: S_REACH, L: [[7, 12], [8, 13], [9, 13], [10, 13], [11, 12], [12, 12]] }, legs: 'close', over: true },
  // Eğilip yerden alma / sepete bırakma
  bend0: { front: both([[1, 12], [0, 13], [0, 14]]), side: { R: [[7, 12], [8, 13], [9, 13], [10, 14]] }, crouch: 2, lean: 1 },
  bend1: { front: both(DOWN), side: { R: S_DOWN }, crouch: 5, lean: 2, legs: 'kneel' },
  // Uzatma: elindekini karşısındakine verir / alır
  give0: { front: { R: [[8, 12], [7, 12], [6, 12], [6, 11]] }, side: { R: [[7, 12], [8, 12], [9, 11]] }, over: true, cane: false },
  give1: { front: { R: [[8, 12], [7, 13], [6, 13], [6, 14]] }, side: { R: S_REACH }, over: true, legs: 'step' },
  // Elinde çiçekle bekleme / koklama
  hold0: { front: { R: [[9, 12], [8, 12], [7, 12], [6, 11]] }, side: { R: [[7, 12], [8, 12], [9, 11]] }, over: true },
  hold1: { front: { R: [[9, 12], [8, 11], [7, 10], [6, 10]] }, side: { R: [[7, 12], [8, 11], [9, 10]] }, over: true },
  // Saçına çiçek takma
  adorn0: { front: { L: [[1, 11], [0, 10], [-1, 9], [-1, 8], [-1, 7], [0, 6], [0, 5]] }, side: { R: [[7, 11], [8, 11], [9, 10], [10, 9], [11, 8], [11, 7], [11, 6]] } },
  adorn1: { front: { L: [[1, 11], [0, 10], [-1, 9], [-1, 8], [-1, 7], [-1, 6], [0, 5], [0, 4]] }, side: { R: [[7, 11], [8, 11], [9, 10], [10, 9], [11, 8], [11, 7], [11, 6], [11, 5]] } },
  // Kucağında sepetle koşma
  carry0: { front: both([[1, 11], [1, 12], [2, 13], [3, 13]]), side: { R: S_FORWARD }, legs: 'walk0', over: true },
  carry1: { front: both([[1, 11], [1, 12], [2, 13], [3, 13]]), side: { R: S_FORWARD }, legs: 'walk1', over: true },
  // Kahkaha: eller karında, ağız açık
  laugh0: { front: both(ELBOW), side: { R: [[7, 11], [8, 12], [7, 13]] }, over: true, face: 'laugh' },
  laugh1: { front: both(ELBOW), side: { R: [[7, 11], [8, 12], [7, 13]] }, over: true, face: 'laugh', squash: true },
  // Küsme: kollar göğsünde bağlı
  sulk0: { front: { cross: true }, side: { R: [[4, 12], [5, 12], [6, 12], [7, 12], [8, 11]] }, over: true, hand: 1, face: 'sulk' },
  sulk1: { front: { cross: true }, side: { R: [[4, 12], [5, 12], [6, 12], [7, 12], [8, 11]] }, over: true, hand: 1, legs: 'tap', face: 'sulk' },
  // Bankta oturup el çırpma
  sitclap0: { sit: true, front: both([[1, 11], [0, 11], [-1, 10], [-1, 9], [-1, 8]]), over: true },
  sitclap1: { sit: true, front: both([[1, 11], [0, 12], [1, 12], [2, 12], [3, 11], [4, 11], [5, 11], [5, 10]]), over: true, hand: 3 },
};

function armsOf(spec, view) {
  return (view === 'side' ? spec.side : view === 'back' ? spec.back ?? spec.front : spec.front) ?? spec.front;
}

/** Eldeki şeyin (çiçek, mendil, sepet) tutulduğu nokta: { x, y, height } (kare koordinatı) ya da null. */
export function gestureGrip(frame, view, child) {
  const spec = GESTURE_FRAMES[frame];
  if (!spec) return null;
  const arms = armsOf(spec, view);
  const free = spec.free && view === 'back' ? 'R' : spec.free && view === 'front' ? 'L' : 'R';
  const pts = arms[free] ?? arms.L;
  if (!pts?.length) return null;
  const [x, y] = pts[pts.length - 1];
  return { x, y: child ? childRow(y) : y, height: child ? 14 : 18 };
}

/** Çocuk karesinde (gövdenin iki satırı ve üst iki boş satır yok) bir satırın yeri. */
const childRow = (y) => (y <= 10 ? y - 2 : y <= 12 ? 8 + (y - 11) : y - 4);

/**
 * Giydirilmiş kareden (18 satır x 12 sütun, dizi dizisi; saç ve evre uygulanmış, arkadan görünümde yüz örtülmüş) hareket karesi
 * üretir. Dönüş: metin satırları (12 + 2 x GESTURE_PAD sütun). seat: oturma karesini kuran işlev (characters.js).
 */
export function composeGesture(rows, view, spec, { child = false, dropRows = [], seat = null } = {}) {
  const side = view === 'side';
  let body = rows.map((row) => [...row]);
  const arms = armsOf(spec, view);
  // Kolun ve elin rengi: giydirilmiş gövdenin sarkan kolundan (uzun saç 11. satıra iner, bu yüzden 12. satır)
  const tone = side
    ? { L: [body[12][5], body[13][5]], R: [body[12][5], body[13][6]] }
    : { L: [body[12][2], body[13][2]], R: [body[12][9], body[13][9]] };
  const free = side ? (arms.R || arms.L ? ['side'] : []) : arms.cross ? ['L', 'R'] : ['L', 'R'].filter((k) => arms[k]);
  for (const k of free) dropArm(body, k);
  if (view !== 'back') setFace(body, spec.face, side);
  if (child) body = body.filter((_, y) => !dropRows.includes(y));
  if (seat) body = seat(body);
  const at = (y) => (child ? childRow(y) : y) + (seat ? seat.offset : 0);
  const grid = body.map((row) => [...'.'.repeat(GESTURE_PAD), ...row, ...'.'.repeat(GESTURE_PAD)]);
  if (spec.crouch) crouch(grid, child ? Math.min(spec.crouch, 3) : spec.crouch, side ? spec.lean ?? 0 : 0, child ? 7 : 9);
  const set = (x, y, c, onlyEmpty = false) => {
    const row = grid[y];
    const px = x + GESTURE_PAD;
    if (row && px >= 0 && px < row.length && (!onlyEmpty || row[px] === '.')) row[px] = c;
  };
  if (!side && arms.cross) {
    crossArms(set, at, tone, view);
    return grid.map((row) => row.join(''));
  }
  const hand = spec.hand ?? 2;
  // Önce arka kol (yan görünümde gövdenin arkasında), sonra ön kol; her kolun çevresine kontur
  const order = ['L', 'R'];
  const drawn = [];
  for (const k of order) {
    const pts = arms[k];
    if (!pts || (child && side && spec.over && k === 'L')) continue; // çocuğun kısa gövdesinde öndeki iki kol tek kol olarak okunur
    const list = pts.map(([x, y]) => [x, at(y)]);
    const behind = (side && k === 'L' && !spec.over) || (view === 'back' && spec.over);
    list.forEach(([x, y], i) => {
      const c = i >= list.length - hand ? tone[k][1] : tone[k][0];
      set(x, y, c, behind);
      drawn.push([x, y]);
    });
  }
  const isArm = (x, y) => drawn.some(([ax, ay]) => ax === x && ay === y);
  for (const [x, y] of drawn) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (isArm(x + dx, y + dy)) continue;
      const inside = x + dx >= 3 && x + dx <= 8;
      // Gövdenin önünden geçen kolun altına ince gölge; dışarıda her yana kontur
      set(x + dx, y + dy, 'K', !(spec.over && inside && dy === 1 && view !== 'back'));
    }
  }
  return grid.map((row) => row.join(''));
}

function dropArm(body, which) {
  if (which === 'side') {
    for (const y of [11, 12, 13]) for (const x of [5, 6]) body[y][x] = body[y][4] === 'K' ? body[y][x] : body[y][4];
    return;
  }
  const [outer, inner] = which === 'L' ? [1, 2] : [10, 9];
  for (const y of [11, 12, 13]) {
    if (body[y][outer] === 'K') body[y][outer] = '.';
    body[y][inner] = 'K';
  }
}

/** Baş aşağı iner (gövdenin üstüne biner): çömelme. headBottom: başın son satırı. */
function crouch(grid, drop, lean, headBottom) {
  const head = grid.slice(0, headBottom + 1).map((row) => [...row]);
  for (let y = 0; y <= headBottom; y++) grid[y].fill('.');
  // omuzlar da başla birlikte iner: gövdenin üst satırları silinir
  for (let y = headBottom + 1; y < Math.min(headBottom + drop, grid.length - 3); y++) grid[y].fill('.');
  head.forEach((row, y) => row.forEach((c, x) => {
    const ty = y + drop;
    if (c !== '.' && grid[ty] && x + lean < grid[ty].length) grid[ty][x + lean] = c;
  }));
}

/** Yüz: kahkahada açık ağız, küserken kısılmış gözler (önden ve yandan). */
function setFace(body, face, side) {
  if (face === 'laugh') for (const x of side ? [8, 9] : [5, 6]) body[8][x] = 'U';
  if (face === 'sulk') for (const x of side ? [7, 8] : [3, 4, 7, 8]) if (body[6][x] !== '.') body[6][x] = 'K';
}

/** Önden bağlı kollar: iki kol göğüste çapraz, eller dirseklerin üstünde. Arkadan yalnızca dirsekler görünür. */
function crossArms(set, at, tone, view) {
  const [sleeve, hand] = tone.L;
  for (const x of [1, 10]) for (const y of [11, 12, 13]) set(x, at(y), 'K');
  for (const x of [2, 9]) {
    set(x, at(11), sleeve);
    set(x, at(12), sleeve);
    set(x, at(13), 'K');
  }
  if (view === 'back') return;
  for (let x = 3; x <= 8; x++) {
    set(x, at(13), 'K');
    set(x, at(11), 'K');
    set(x, at(12), x === 3 || x === 8 ? hand : sleeve);
  }
}
