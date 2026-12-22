// (47.4) Şenlikte herkesin yeri: SAF hesaplar (zar yok). Sosyaller havuzun çevresinde dans eder, içine kapanıklar ve huysuzlar kenardan
// seyreder, çocuklar bir köşede koşturur, oburlar ikram sofrasına uğrar; herkes dostuna yakın, küs olduğundan uzak durur.
import { FESTIVAL_SPREAD as F, FESTIVAL_CORNERS, CORNER_TRAITS } from '../data/meetups.js';
import { BUILDINGS } from '../data/buildings.js';
import { getFriendship } from './Friendship.js';
import { angryAt } from './Meetups.js';

const TABLES = ['inn', 'market'];

/** Tören, düğün ve toplanma zili halkasının genişliği (karo): nüfusla büyür. */
export function gatherRing(type, people) {
  if (F.fixed.includes(type)) return 2;
  return F.ring.find((r) => people <= r.upTo).tiles;
}

const gapTo = (b, x, y) => {
  const { w, h } = BUILDINGS[b.type].size;
  return Math.max(b.tileX - x, x - (b.tileX + w - 1), b.tileY - y, y - (b.tileY + h - 1), 0);
};

export function cornerOf(c, hasTable) {
  if (c.isChild) return 'kids';
  if (CORNER_TRAITS.edge.some((t) => c.traits.includes(t)) || c.profile?.elder) return 'edge';
  if (hasTable && CORNER_TRAITS.table.some((t) => c.traits.includes(t))) return 'table';
  return 'dance';
}

/** Yapının çevresindeki, from..to karo uzaklıktaki boş ve ulaşılabilir karolar. */
function ringSpots(world, b, from, to, id) {
  const { w, h } = BUILDINGS[b.type].size;
  const out = [];
  for (let y = b.tileY - to; y < b.tileY + h + to; y++) {
    for (let x = b.tileX - to; x < b.tileX + w + to; x++) {
      const gap = gapTo(b, x, y);
      if (gap >= from && gap <= to && world.map.isWalkable(x, y) && world.isReachable(x, y) && !world.isReserved(x, y, id)) out.push({ x, y });
    }
  }
  return out;
}

/** Sakinin şenlikteki yeri: { spot, corner, soloLabel?, pairLabel? } ya da null (yer yok). */
export function festivalPlace(world, c, venue) {
  const state = world.state;
  const table = world.getCompleted().find((b) => TABLES.includes(b.type) && b !== venue && gapTo(venue, b.tileX, b.tileY) <= F.tableTiles) ?? null;
  const cx = venue.tileX + BUILDINGS[venue.type].size.w / 2;
  const zones = {
    dance: () => ringSpots(world, venue, 1, F.core, c.id),
    edge: () => ringSpots(world, venue, F.edge[0], F.edge[1], c.id),
    kids: () => ringSpots(world, venue, 2, F.edge[1] - 1, c.id).filter((s) => s.x > cx + 1),
    table: () => ringSpots(world, table, 1, 2, c.id),
  };
  let corner = cornerOf(c, Boolean(table));
  let pool = zones[corner]();
  if (!pool.length) [corner, pool] = ['dance', ringSpots(world, venue, 1, F.edge[1], c.id)];
  if (!pool.length) return null;

  const others = world.characters.filter((o) => o !== c && o.task?.activity === 'festival' && o.task.spot);
  const angry = others.filter((o) => angryAt(state, c, [o]));
  let friend = null;
  for (const o of others) {
    const s = getFriendship(state, c, o);
    if (s > 0 && (!friend || s > friend.s)) friend = { s, spot: o.task.spot };
  }
  const cost = (p) => {
    let v = Math.hypot(p.x - c.tileX, p.y - c.tileY) * F.walk;
    for (const o of others) if (Math.abs(o.task.spot.x - p.x) <= 1 && Math.abs(o.task.spot.y - p.y) <= 1) v += F.near;
    for (const o of angry) if (Math.hypot(o.task.spot.x - p.x, o.task.spot.y - p.y) < F.angryTiles) v += F.angry;
    if (friend) v += Math.max(0, Math.hypot(friend.spot.x - p.x, friend.spot.y - p.y) - F.friendTiles) * F.friendPull;
    return v;
  };
  let best = null;
  for (const p of pool) {
    const v = cost(p);
    if (!best || v < best.v) best = { p, v };
  }
  const text = FESTIVAL_CORNERS[corner];
  return { spot: best.p, corner, ...(text ? { soloLabel: text.solo, pairLabel: text.pair } : {}) };
}
