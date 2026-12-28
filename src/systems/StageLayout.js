// (53) Sahnenin yerleri: SAF geometri (durum değiştirmez, zar yok). Şenlik yerinin çevresindeki boş ve ulaşılabilir karolardan halka, çift
// alanı, karşılıklı sıra ve seyirci yeri bulur. Halka, yapının çevresinden dolanan kapalı bir karo zinciridir: ağaç, bank, su çıkarsa
// çevresinden kıvrılır; yapı kocamansa (han, iskele) ya da çevresi kapalıysa yakındaki açık alana kurulur.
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
export function zoneOf(world, box, radius = R.zone) {
  const out = [];
  for (let y = box.y - radius; y < box.y + box.h + radius; y++) {
    for (let x = box.x - radius; x < box.x + box.w + radius; x++) {
      const gap = gapOf(box, x, y);
      if (gap > 0 && gap <= radius && isOpen(world, x, y)) out.push({ x, y, gap });
    }
  }
  return out.sort((a, b) => a.gap - b.gap);
}

/**
 * Dikdörtgeni çevreleyen, kenarından ~distance karo uzakta kapalı karo zinciri; yoksa null. Merkezden sağa inen bir "kesik" çizgi
 * düşünülür: kesiği tek kez geçip başladığı karoya dönen en ucuz yol, yapıyı çevreleyen halkadır.
 */
export function loopAround(world, box, distance, blocked = null) {
  const cx = box.x + box.w / 2;
  const cutY = box.y + Math.ceil(box.h / 2); // kesik, bu satırın üst kenarı
  const cost = new Map();
  const reach = Math.ceil(distance + R.ring.band) + 1;
  for (let y = box.y - reach; y < box.y + box.h + reach; y++) {
    for (let x = box.x - reach; x < box.x + box.w + reach; x++) {
      const off = Math.abs(gapOf(box, x, y) - distance);
      if (gapOf(box, x, y) > 0 && off <= R.ring.band && isOpen(world, x, y) && !blocked?.has(keyOf(x, y))) cost.set(keyOf(x, y), 1 + off * 2.5);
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
 * arada boş sıra bırakarak dışına kurulur.
 */
export function ringsFor(world, venue, people) {
  const box = boxOf(venue);
  const seats = (l) => l.tiles.length - 1;
  const total = (rings) => rings.reduce((n, l) => n + seats(l), 0);
  const around = (b, list) => list.map((d) => loopAround(world, b, d)).filter(Boolean);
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
  const spots = zoneOf(world, box, R.ring.openTiles).sort((a, b) => Math.hypot(a.x + 0.5 - front.x, a.y + 0.5 - front.y) - Math.hypot(b.x + 0.5 - front.x, b.y + 0.5 - front.y));
  let tries = 0;
  for (const want of people > 12 ? [3, 2, 1] : [2, 1]) {
    for (const s of spots) {
      if (!roomAround(world, s, want)) continue;
      if (++tries > 24) break;
      const rings = choose(around({ x: s.x, y: s.y, w: 1, h: 1 }, R.ring.distances));
      if (total(rings) > total(best)) best = rings;
      if (total(best) >= people) return best;
    }
  }
  return best.length ? best : around(box, R.ring.distances).slice(0, 1);
}

function roomAround(world, s, r) {
  for (let y = s.y - r; y <= s.y + r; y++) for (let x = s.x - r; x <= s.x + r; x++) if (!isOpen(world, x, y)) return false;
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
