// (53) Sahnenin yerleri: SAF geometri (durum değiştirmez, zar yok). Önce tek bakışta görülecek pencere seçilir (şenlik yerini içine alan,
// görünür boş karosu en çok olan R.view kadar alan); halka, dizi, çift alanı ve sıralar bu pencerenin GÖRÜNÜR karolarına kurulur.
//   Halka : yapının çevresinden dolanan kapalı karo zinciri; ağaç, bank, su çıkarsa çevresinden kıvrılır. Yapı kocamansa (han, iskele)
//           ya da çevresi kapalıysa yakındaki açık alana kurulur.
//   Dizi  : halkanın sığmadığı dolu meydanda yan yana el ele sıra; cadde ya da çeşmenin önündeki kesintisiz karolar.
import { SCENE_RULES as R } from '../data/festivalScenes.js';

const T = 16;
const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
const keyOf = (x, y) => `${x},${y}`;

/** Karo merkezi (piksel). Halkadakiler tam merkezden merkeze yürür: herkes aynı anda karo değiştirir, iki kişi aynı karoya düşmez. */
export const centerOf = (tile) => ({ x: tile.x * T + T / 2, y: tile.y * T + T / 2 });

export const boxOf = (b) => ({ x: b.tileX, y: b.tileY, w: b.definition.size.w, h: b.definition.size.h });

/** Karo merkezinin dikdörtgene uzaklığı (karo; köşelerde yuvarlak). Bitişik karo 0,5. */
export function gapOf(box, x, y) {
  const dx = Math.max(box.x - (x + 0.5), 0, x + 0.5 - (box.x + box.w));
  const dy = Math.max(box.y - (y + 0.5), 0, y + 0.5 - (box.y + box.h));
  return Math.hypot(dx, dy);
}

export const isOpen = (world, x, y) => world.map.isWalkable(x, y) && world.isReachable(x, y);

/** Yapının çevresindeki kullanılabilir karolar: [{ x, y, gap }] (yakından uzağa). */
export function zoneOf(world, box, rx = 2, ry = rx) {
  const out = [];
  for (let y = box.y - ry; y < box.y + box.h + ry; y++) {
    for (let x = box.x - rx; x < box.x + box.w + rx; x++) {
      const gap = gapOf(box, x, y);
      if (gap > 0 && isOpen(world, x, y)) out.push({ x, y, gap });
    }
  }
  return out.sort((a, b) => a.gap - b.gap);
}

/** Şenlik yerinden karolara yürüme uzaklığı (adım): Map "x,y" -> adım. Saksı ve çitle ayrılmış komşu sokak uzak çıkar. */
export function walkFrom(world, box, limit = R.walk[1]) {
  const dist = new Map();
  let edge = [];
  for (let y = box.y - 1; y <= box.y + box.h; y++) for (let x = box.x - 1; x <= box.x + box.w; x++) if (gapOf(box, x, y) === 0.5 && isOpen(world, x, y)) edge.push([x, y]);
  for (const [x, y] of edge) dist.set(keyOf(x, y), 1);
  for (let d = 2; d <= limit && edge.length; d++) {
    const next = [];
    for (const [x, y] of edge) for (let i = 0; i < 4; i++) {
      const nx = x + STEPS[i][0];
      const ny = y + STEPS[i][1];
      if (dist.has(keyOf(nx, ny)) || !isOpen(world, nx, ny)) continue;
      dist.set(keyOf(nx, ny), d);
      next.push([nx, ny]);
    }
    edge = next;
  }
  return dist;
}

/**
 * Sahnenin penceresi: şenlik yerini içine alan, view = [en, boy] karoluk alanlardan görünür boş karosu en çok olanı (yan yana dizilmeye
 * elverişli ve çeşmeye az adımla varılan karolar daha değerli). tiles: görünür boş karolar { x, y, walk }. Dönüş { x0, y0, x1, y1 }.
 */
export function pickWindow(box, tiles, view = R.view) {
  const [w, h] = view;
  const set = new Set(tiles.map((t) => keyOf(t.x, t.y)));
  const worth = tiles.map((t) => ({ x: t.x, y: t.y, v: set.has(keyOf(t.x - 1, t.y)) && set.has(keyOf(t.x + 1, t.y)) ? 1 : 0.4 })).map((w, i) => ({ ...w, v: w.v * Math.max(0.2, Math.min(1, 1 - (tiles[i].walk - R.walk[0]) / (R.walk[1] - R.walk[0]))) }));
  let best = null;
  for (let y0 = Math.min(box.y, box.y + box.h - h); y0 <= Math.max(box.y, box.y + box.h - h); y0++) {
    for (let x0 = Math.min(box.x, box.x + box.w - w); x0 <= Math.max(box.x, box.x + box.w - w); x0++) {
      let v = -Math.hypot(x0 + w / 2 - box.x - box.w / 2, (y0 + h / 2 - box.y - box.h / 2) * 1.5) * R.viewPull;
      for (const t of worth) if (t.x >= x0 && t.x < x0 + w && t.y >= y0 && t.y < y0 + h) v += t.v;
      if (!best || v > best.v) best = { v, x0, y0, x1: x0 + w - 1, y1: y0 + h - 1 };
    }
  }
  return best;
}

/**
 * Dizi halayının sıraları: yan yana kesintisiz boş karolardan, iki yanında salınma payı kalan sıralar; önce çeşmeye yakın, uzun ve önde
 * olanlar, sonra onlara komşu olanlar. free(x, y): kullanılabilir karo. Dönüş [{ x, y, n (kişi), amp (salınma, karo), max }].
 */
export function rowsFor(free, win, box, people) {
  const L = R.line;
  const used = new Set();
  const open = (x, y) => free(x, y) && !used.has(keyOf(x, y));
  const ax = box.x + box.w / 2;
  const ay = box.y + box.h + 1;
  const rows = [];
  let left = people;
  while (left > 0 && rows.length < L.maxRows) {
    let best = null;
    for (let y = win.y0; y <= win.y1; y++) {
      for (let x = win.x0; x <= win.x1; x++) {
        if (!open(x, y) || (x > win.x0 && open(x - 1, y))) continue;
        let end = x;
        while (end < win.x1 && open(end + 1, y)) end++;
        const run = end - x + 1;
        const amp = run >= L.wide ? 2 : 1;
        const max = Math.min(L.max, run - amp * 2);
        if (max < L.min) continue;
        const n = Math.min(max, left);
        const start = Math.round(Math.max(x + amp, Math.min(end - amp - n + 1, ax - n / 2)));
        const mid = start + n / 2;
        // Kalabalık sıra iyi; uzak, yapının arkasında ya da başka bir sıraya bitişik olan daha az
        let v = Math.min(n, left) * 1.2 - Math.hypot((mid - ax) * 0.5, y - ay) * 0.8 - (y < box.y ? 2 : 0);
        for (const r of rows) {
          const over = Math.min(r.x + r.n, start + n) - Math.max(r.x, start) > 0;
          if (over && Math.abs(r.y - y) === 1) v -= 2.5;
          v -= Math.max(0, Math.hypot(r.x + r.n / 2 - mid, r.y - y) - 7) * 0.4;
        }
        if (!best || v > best.v) best = { v, x: start, y, n, amp, max: Math.min(L.max, end - amp - start + 1) };
      }
    }
    if (!best) break;
    rows.push(best);
    left -= best.n;
    for (let x = best.x - best.amp; x < best.x + best.max + best.amp; x++) used.add(keyOf(x, best.y));
  }
  return rows;
}

/** Sahnedeki (core) karolara uzaklık: zone'daki her karo için en yakın sahne karosu (karo; köşegen de 1). */
export function distanceTo(core) {
  const list = [...core].map((k) => k.split(',').map(Number));
  return (x, y) => {
    let d = 99;
    for (const [cx, cy] of list) d = Math.min(d, Math.max(Math.abs(cx - x), Math.abs(cy - y)));
    return d;
  };
}

/**
 * Dikdörtgeni çevreleyen, kenarından ~distance karo uzakta kapalı karo zinciri; yoksa null. Merkezden sağa inen bir "kesik" çizgi
 * düşünülür: kesiği tek kez geçip başladığı karoya dönen en ucuz yol, yapıyı çevreleyen halkadır.
 */
export function loopAround(free, box, distance) {
  const cx = box.x + box.w / 2;
  const cutY = box.y + Math.ceil(box.h / 2); // kesik, bu satırın üst kenarı
  const cost = new Map();
  const reach = Math.ceil(distance + R.ring.band) + 1;
  for (let y = box.y - reach; y < box.y + box.h + reach; y++) {
    for (let x = box.x - reach; x < box.x + box.w + reach; x++) {
      const off = Math.abs(gapOf(box, x, y) - distance);
      if (gapOf(box, x, y) > 0 && off <= R.ring.band && free(x, y)) cost.set(keyOf(x, y), 1 + off * 2.5);
    }
  }
  let best = null;
  for (const start of [...cost.keys()]) {
    const [sx, sy] = start.split(',').map(Number);
    if (sy !== cutY || sx + 0.5 < cx) continue; // kesiğin hemen altındaki sağ karolar
    const found = cycleFrom(cost, sx, sy, cx, cutY, best?.total ?? Infinity);
    if (found) best = found;
  }
  if (!best || best.tiles.length < R.ring.minLoop || new Set(best.tiles.map((t) => keyOf(t.x, t.y))).size !== best.tiles.length) return null;
  // Halay sağa döner: güney -> doğu -> kuzey -> batı
  let area = 0;
  best.tiles.forEach((p, i) => { const q = best.tiles[(i + 1) % best.tiles.length]; area += p.x * q.y - q.x * p.y; });
  if (area > 0) best.tiles.reverse();
  return { tiles: best.tiles, distance, cx: cx * T, cy: (box.y + box.h / 2) * T };
}

function cycleFrom(cost, sx, sy, cx, cutY, limit) {
  const dist = new Map([[`${sx},${sy},0`, 0]]);
  const from = new Map();
  const open = [{ x: sx, y: sy, side: 0, d: 0 }];
  while (open.length) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (open[i].d < open[k].d) k = i;
    const cur = open.splice(k, 1)[0];
    const id = `${cur.x},${cur.y},${cur.side}`;
    if (cur.d > dist.get(id) || cur.d >= limit) continue;
    if (cur.side === 1 && cur.x === sx && cur.y === sy) {
      const tiles = [];
      let at = id;
      while (from.has(at)) {
        at = from.get(at);
        const [x, y] = at.split(',').map(Number);
        tiles.push({ x, y });
      }
      return { tiles, total: cur.d };
    }
    for (const [dx, dy] of STEPS) {
      const x = cur.x + dx;
      const y = cur.y + dy;
      const c = cost.get(`${x},${y}`);
      if (c === undefined) continue;
      const crosses = dy !== 0 && Math.max(cur.y, y) === cutY && cur.x + 0.5 + dx / 2 > cx;
      const side = crosses ? 1 - cur.side : cur.side;
      const d = cur.d + c * (dx && dy ? 1.35 : 1);
      const next = `${x},${y},${side}`;
      if (d < (dist.get(next) ?? Infinity)) {
        dist.set(next, d);
        from.set(next, id);
        open.push({ x, y, side, d });
      }
    }
  }
  return null;
}

/**
 * `people` kişiye yetecek halkalar (içten dışa). Halkada en az bir karo boş kalır (halaybaşının boştaki eli). Tek halka yetmezse ikincisi,
 * arada boş sıra bırakarak dışına kurulur. free(x, y): kullanılabilir (görünür, boş) karo; zone: bakılacak karolar. Yetmezse bulabildiği kadarı.
 */
export function ringsFor(free, zone, venue, people) {
  const box = boxOf(venue);
  const seats = (l) => l.tiles.length - 1;
  const total = (rings) => rings.reduce((n, l) => n + seats(l), 0);
  const around = (b, list) => list.map((d) => loopAround(free, b, d)).filter(Boolean);
  const choose = (loops) => {
    const one = loops.find((l) => seats(l) >= people);
    if (one && one.distance <= R.ring.single) return [one];
    let top = [];
    for (const first of loops.filter((l) => l.distance <= R.ring.single).sort((a, b) => Math.abs(a.distance - R.ring.inner) - Math.abs(b.distance - R.ring.inner))) {
      const set = [first];
      while (total(set) < people) {
        const left = people - total(set);
        const fit = loops.filter((l) => l.distance >= set.at(-1).distance + R.ring.gap && !set.some((o) => overlap(o, l)));
        const next = fit.find((l) => seats(l) >= left) ?? fit.at(-1);
        if (!next) break;
        set.push(next);
      }
      if (total(set) >= people) return set;
      if (total(set) > total(top)) top = set;
    }
    return one ? [one] : top.length ? top : loops.slice(-1);
  };
  let best = [];
  if (!R.ring.openVenues.includes(venue.type)) {
    best = choose(around(box, R.ring.distances));
    if (total(best) >= people) return best;
  }
  // Açık alan: yapının önünden başlayarak yakındaki meydanlıklar (ortası da boş)
  const front = { x: box.x + box.w / 2, y: box.y + box.h + 2 };
  const spots = zone.filter((t) => t.gap <= R.ring.openTiles).sort((a, b) => Math.hypot(a.x + 0.5 - front.x, a.y + 0.5 - front.y) - Math.hypot(b.x + 0.5 - front.x, b.y + 0.5 - front.y));
  let tries = 0;
  for (const want of people > 12 ? [3, 2, 1] : [2, 1]) {
    for (const s of spots) {
      if (!roomAround(free, s, want)) continue;
      if (++tries > 24) break;
      const rings = choose(around({ x: s.x, y: s.y, w: 1, h: 1 }, R.ring.distances));
      if (total(rings) > total(best)) best = rings;
      if (total(best) >= people) return best;
    }
  }
  return best;
}

function roomAround(free, s, r) {
  for (let y = s.y - r; y <= s.y + r; y++) for (let x = s.x - r; x <= s.x + r; x++) if (!free(x, y)) return false;
  return true;
}

function overlap(a, b) {
  const set = new Set(a.tiles.map((t) => keyOf(t.x, t.y)));
  return b.tiles.some((t) => set.has(keyOf(t.x, t.y)));
}

/** Tutulan karolar: her kişiye bir karo; seçim en düşük maliyetli olandır. */
export class SpotBook {
  constructor() {
    this.used = new Set();
  }

  has(x, y) {
    return this.used.has(keyOf(x, y));
  }

  take(x, y) {
    this.used.add(keyOf(x, y));
  }

  drop(x, y) {
    this.used.delete(keyOf(x, y));
  }

  /** zone içinden test(tile) uyan boş karoların en ucuzu; tutar ve döndürür (yoksa null). */
  pick(zone, test, cost) {
    let best = null;
    let low = Infinity;
    for (const t of zone) {
      if (this.has(t.x, t.y) || !test(t)) continue;
      const v = cost(t);
      if (v < low) {
        low = v;
        best = t;
      }
    }
    if (best) this.take(best.x, best.y);
    return best;
  }

  /** w x h karoluk boş blok (sol üst karosu); crowd: bitişiğinde biri / bir süs varsa eklenen maliyet. */
  pickBlock(zone, w, h, cost, crowd = 0) {
    const inZone = new Map(zone.map((t) => [keyOf(t.x, t.y), t]));
    let best = null;
    let low = Infinity;
    for (const t of zone) {
      let ok = true;
      for (let y = 0; ok && y < h; y++) for (let x = 0; ok && x < w; x++) ok = inZone.has(keyOf(t.x + x, t.y + y)) && !this.has(t.x + x, t.y + y);
      if (!ok) continue;
      let v = cost(t);
      if (v >= low) continue;
      let tight = false;
      if (crowd) for (let y = -1; !tight && y <= h; y++) for (let x = -1; !tight && x <= w; x++) tight = this.has(t.x + x, t.y + y);
      if (tight) v += crowd;
      if (v >= low) continue;
      low = v;
      best = t;
    }
    if (best) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) this.take(best.x + x, best.y + y);
    return best;
  }
}
