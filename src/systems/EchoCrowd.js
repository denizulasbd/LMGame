// (57) Bütün kasabanın kararı: akşam kalabalığının, kova zincirinin ve arama kollarının yerleri. SAF hesap (durum değiştirmez, zar yok).
// Yerler Aşama 53'ün görünür yer düzeninden seçilir: açık, sahneye yürüyerek yakın, yapıların arkasında kalmayan (CoverMap) karolar; kişi başına bir karo.
import { ECHO as R } from '../data/echoes.js';
import { coverMap } from '../rendering/CoverMap.js';
import { getSeason } from '../data/seasons.js';
import { isOpen, walkFrom } from './StageLayout.js';
import { findSpot, footprint } from './EchoPlaces.js';
import { likes } from './Echoes.js';
import { clamp } from '../utils/math.js';

const C = R.crowd;
const keyOf = (x, y) => `${x},${y}`;

/** Kalabalığın düzeni: 'stage' sahnenin önünde yarım ay, 'round' ateşin / sofranın çevresi. Sıra: en iyi yerden kenara. */
const SHAPES = {};
for (const [name, y0, y1, cost] of [
  ['stage', 1, 6, (x, y) => Math.hypot(x * 0.8, (y - 1) * 1.15)],
  ['round', -4, 5, (x, y) => Math.abs(Math.hypot(x, y * 1.1) - 2.3) * 1.2 + (y < 0 ? 0.6 : 0)],
]) {
  const list = [];
  for (let y = y0; y <= y1; y++) for (let x = -7; x <= 7; x++) list.push({ s: [x, y], v: cost(x, y) + ((x + y) % 2 ? 0.8 : 0) });
  SHAPES[name] = list.sort((a, b) => a.v - b.v || a.s[1] - b.s[1] || a.s[0] - b.s[0]);
}

export const crowdWant = (people) => clamp(Math.round(people * C.share), C.min, C.max);
/** Seferberliğe çağrılan sakin sayısı: nüfusun en az dörtte biri (yoldan dönen olur diye biraz fazlası), en çok 14. */
export const crewSize = (people) => clamp(Math.ceil(people * C.crew.share), C.crew.min, C.crew.max);

/** Akşam kalabalığının yerleri: [{ s: [dx, dy], edge }]; edge: içine kapanık ve huysuzların durduğu dış sıra. used: sahnenin kendi karoları. */
export function crowdSeats(world, at, def, { want, day, blocked = null, used = new Set() }) {
  const near = walkFrom(world, { x: at.x, y: at.y, w: 1, h: 1 }, C.walk);
  const list = SHAPES[def.crowd.shape].filter(({ s: [x, y] }) => {
    const tx = at.x + x;
    const ty = at.y + y;
    return !used.has(keyOf(x, y)) && world.map.inBounds(tx, ty) && isOpen(world, tx, ty) && near.has(keyOf(tx, ty)) && !blocked?.(tx, ty);
  });
  const cover = coverMap(world, list.map(({ s }) => ({ x: at.x + s[0], y: at.y + s[1] })), getSeason(day).key);
  const seats = list.filter(({ s }) => (cover.get(keyOf(at.x + s[0], at.y + s[1])) ?? 0) < R.scene.cover).slice(0, want);
  return seats.map(({ s }, i) => ({ s, edge: i >= Math.floor(seats.length * (1 - C.edge)) }));
}

/** Sahnenin kendi tuttuğu karolar (eşya, yolcu, araba, gündüz gelenler). */
export function ownTiles(def, propWidth) {
  const { must, nice } = footprint(def, propWidth);
  const behind = (def.guests ?? []).filter((g) => g.pull).flatMap(({ park: [x, y] }) => [-1, 0, 1].map((i) => [x + i, y - 1])); // arabanın arkasında kimse kalmasın
  const onStage = (def.props ?? []).filter(([kind]) => /^(small)?stage$/i.test(kind)).flatMap(([, x, y]) => [-2, -1, 0, 1, 2].map((i) => [x + i, y + 1])); // sahnenin üstü oyuncuların
  return new Set([...must, ...nice, ...behind, ...onStage].map(([x, y]) => keyOf(x, y)));
}

/**
 * Akşam kararının yeri: meydanın merkezinden en çok C.reach karo. Geniş düzen sığmaz ya da kalabalığa yer kalmazsa küçüğü (def.small) kurulur;
 * uzağa gidilmez. Dönüş { spot, def } ya da null.
 */
export function plazaSpot(world, def, { propWidth, want, day, blocked, at = null }) {
  const { plaza } = world.landmarks;
  const near = (x, y) => Math.hypot(x - plaza.centerX, y - plaza.centerY) <= C.reach;
  let best = null;
  for (const [i, layout] of [def, ...(def.small ? [{ ...def, ...def.small }] : [])].entries()) {
    const used = ownTiles(layout, propWidth);
    const need = { must: footprint(layout, propWidth).must, nice: SHAPES[def.crowd.shape].slice(0, want).map(({ s }) => s).filter(([x, y]) => !used.has(keyOf(x, y))) };
    const spot = findSpot(world, [at ? { x: at[0], y: at[1] } : { x: plaza.centerX, y: plaza.centerY + 2 }], need, { day, blocked, radius: at ? 1 : C.reach, fits: at ? null : near, niceWeight: C.weight });
    if (!spot) continue;
    const seats = crowdSeats(world, spot, layout, { want, day, blocked, used }).length;
    const score = spot.seen * 100 + (Math.min(seats, want) / want) * C.weight - i * 6;
    if (!best || score > best.score) best = { spot, def: layout, score };
  }
  return best;
}

/** Akşam nerede durur? 'front' (öne), 'edge' (kenardan izler), null (gelmez). Kişilik ve keyif belirler: içine kapanık ile huysuz, kararı beğendiyse ya da canı sıkkınsa kenara gelir. */
export function crowdPlace(state, c, echo) {
  const quiet = (c.traits ?? []).some((t) => t === 'introvert' || t === 'grumpy');
  if (!quiet) return 'front';
  return (c.needs?.fun ?? 60) < C.quietFun || likes(state, c, echo) ? 'edge' : null;
}

/** Dolu meydanda kapalı karoya düşen ya da yapının arkasında kalan yer, en yakın açık ve boş karoya kayar (kimse yolda kalmaz, üst üste binmez). */
export function openSlots(world, at, slots, used, day, blocked = null) {
  const around = new Map();
  for (const { s: [sx, sy] } of slots) for (let y = sy - 3; y <= sy + 3; y++) for (let x = sx - 3; x <= sx + 3; x++) around.set(keyOf(x, y), { x: at.x + x, y: at.y + y });
  const seen = new Set(visibleOf(world, [...around.values()], day).map((t) => keyOf(t.x - at.x, t.y - at.y)));
  const taken = new Set();
  const ok = (x, y, own) => isOpen(world, at.x + x, at.y + y) && !blocked?.(at.x + x, at.y + y) && !taken.has(keyOf(x, y)) && (own || !used.has(keyOf(x, y)));
  for (const slot of slots) {
    const [sx, sy] = slot.s;
    if (!ok(sx, sy, true) || !seen.has(keyOf(sx, sy))) {
      let best = null;
      for (let y = sy - 3; y <= sy + 3; y++) for (let x = sx - 3; x <= sx + 3; x++) { const d = Math.hypot(x - sx, y - sy); if (ok(x, y) && seen.has(keyOf(x, y)) && (!best || d < best.d)) best = { d, s: [x, y] }; }
      if (best) slot.s = best.s;
      else slot.shut = !ok(sx, sy, true); // çevrede görünür yer yoksa kendi yerinde kalır
    }
    taken.add(keyOf(...slot.s));
  }
}

const visibleOf = (world, tiles, day) => {
  const cover = coverMap(world, tiles, getSeason(day).key);
  return tiles.filter((t) => (cover.get(keyOf(t.x, t.y)) ?? 0) < R.scene.cover);
};

/**
 * Kova zinciri: bahçeden kuyuya (meydan havuzu) giden yolun görünür karoları, sırayla n kişi. Yol kısaysa zincir bahçenin çevresinden uzar.
 * Dönüş [{ s, face }]: face kovanın gittiği yön (bahçeye doğru).
 */
export function chainSlots(world, at, n, { day, used, blocked = null }) {
  const well = world.getCompleted('fountain').sort((a, b) => Math.hypot(a.tileX - at.x, a.tileY - at.y) - Math.hypot(b.tileX - at.x, b.tileY - at.y) || a.id - b.id)[0];
  const goal = well ? world.getSpots(well)[0] : null;
  const start = isOpen(world, at.x, at.y + 1) ? { x: at.x, y: at.y + 1 } : { x: at.x, y: at.y };
  const free = (t) => !used.has(keyOf(t.x - at.x, t.y - at.y)) && isOpen(world, t.x, t.y) && !blocked?.(t.x, t.y);
  let tiles = (goal ? world.findPath(start, goal) ?? [] : []).filter(free);
  tiles = visibleOf(world, tiles, day).slice(0, n);
  if (tiles.length < n) {
    const more = [];
    for (let y = -4; y <= 5; y++) for (let x = -9; x <= 9; x++) { const t = { x: at.x + x, y: at.y + y }; if (free(t) && !tiles.some((o) => o.x === t.x && o.y === t.y)) more.push(t); }
    const near = walkFrom(world, { ...start, w: 1, h: 1 }, C.walk);
    // Zincirin ucuna eklenir: her yeni kişi bir öncekine en yakın boş karoda durur
    const pool = visibleOf(world, more.filter((t) => near.has(keyOf(t.x, t.y))), day);
    while (tiles.length < n && pool.length) {
      const end = tiles.at(-1) ?? start;
      const v = (t) => Math.max(Math.abs(t.x - end.x), Math.abs(t.y - end.y)) * 3 + Math.abs(t.y - end.y) - Math.hypot(t.x - at.x, t.y - at.y) * 0.4;
      const next = pool.reduce((b, t) => (v(t) < v(b) ? t : b));
      pool.splice(pool.indexOf(next), 1);
      tiles.push(next);
    }
  }
  return tiles.map((t, i) => {
    const to = tiles[i - 1] ?? { x: at.x, y: at.y };
    return { s: [t.x - at.x, t.y - at.y], face: Math.abs(to.x - t.x) >= Math.abs(to.y - t.y) ? (to.x <= t.x ? '<' : '>') : to.y < t.y ? '^' : 'v' };
  });
}

/** Arama kollarının durduğu yerler: sahnenin çevresinde, birbirinden uzak, görünür açıklıklar [{ x, y, tiles: [[dx, dy]] }] (dx, dy sahneye göre). */
export function searchPosts(world, at, n, { day, size = 4, blocked = null }) {
  const [near, far, high] = C.crew.posts; // en az, yana ve yukarı en çok kaç karo: bütün kollar tek bakışta görülür
  const area = [];
  for (let y = -high - 1; y <= high + 1; y++) for (let x = -far - 2; x <= far + 2; x++) { const t = { x: at.x + x, y: at.y + y }; if (world.map.inBounds(t.x, t.y) && isOpen(world, t.x, t.y) && !blocked?.(t.x, t.y)) area.push(t); }
  const walk = walkFrom(world, { x: at.x, y: at.y, w: 1, h: 1 }, C.walk * 2);
  const ok = new Set(visibleOf(world, area.filter((t) => walk.has(keyOf(t.x, t.y))), day).map((t) => keyOf(t.x, t.y)));
  const room = [[0, 0], [1, 0], [-1, 1], [1, 1], [0, 1], [-1, 0], [0, -1], [2, 0]];
  const posts = [];
  while (posts.length < n) {
    let best = null;
    for (const t of area) {
      const d = Math.hypot(t.x - at.x, t.y - at.y);
      if (d < near || Math.abs(t.x - at.x) > far || Math.abs(t.y - at.y) > high) continue;
      const tiles = room.filter(([x, y]) => ok.has(keyOf(t.x + x, t.y + y)));
      if (tiles.length < size) continue;
      const apart = Math.min(99, ...posts.map((p) => Math.hypot(p.x - t.x, p.y - t.y)));
      if (apart < near) continue;
      const v = Math.min(apart, 10) * 0.5 + tiles.length * 0.4 - Math.abs(d - (near + far) / 2) * 0.6;
      if (!best || v > best.v) best = { v, x: t.x, y: t.y, tiles: tiles.map(([x, y]) => [t.x + x - at.x, t.y + y - at.y]) };
    }
    if (!best) break;
    posts.push(best);
  }
  return posts;
}
