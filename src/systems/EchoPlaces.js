// (57) Kararın haritadaki yeri. SAF hesap (durum değiştirmez, zar yok): sahnenin insanlarının ve eşyalarının sığdığı, örtülmediği (CoverMap) ve
// kasabaya bağlı en yakın yer. Gerçek, dolu kasabalarda önce asıl yere, sığmazsa meydana, o da doluysa kasabanın girişine kurulur.
import { ECHO as R } from '../data/echoes.js';
import { DAMAGEABLE_TYPES } from '../data/buildings.js';
import { getSeason } from '../data/seasons.js';
import { coverMap } from '../rendering/CoverMap.js';
import { isOpen } from './StageLayout.js';

const keyOf = (x, y) => `${x},${y}`;
const usable = (b) => b.functional && !b.definition.brush;
const front = (b) => ({ x: b.tileX + Math.floor((b.definition.size.w - 1) / 2), y: b.tileY + b.definition.size.h + 1 });
const isHouse = (b) => usable(b) && b.definition.size.w >= 2 && b.definition.size.h >= 2;

/** Yapıya uzaklık (karo, dikdörtgenin kenarından). */
function gapTo(b, x, y) {
  const { w, h } = b.definition.size;
  return Math.max(b.tileX - x, x - (b.tileX + w - 1), b.tileY - y, y - (b.tileY + h - 1), 0);
}

/** Kasabaya gelen yol: açık alanın meydana en yakın ulaşılabilir kenarından meydana. { entry, path, gate }. */
export function gateOf(world) {
  const { plaza } = world.landmarks;
  const near = (list) => list.reduce((best, t) => (!best || Math.hypot(t.x - plaza.centerX, t.y - plaza.centerY) < Math.hypot(best.x - plaza.centerX, best.y - plaza.centerY) ? t : best), null);
  const entry = world.findEntryTile({ pick: near });
  if (!entry) return null;
  let goal = null;
  for (let r = 0; r <= 6 && !goal; r++) for (let dy = -r; dy <= r && !goal; dy++) for (let dx = -r; dx <= r && !goal; dx++) if (isOpen(world, plaza.centerX + dx, plaza.centerY + dy)) goal = { x: plaza.centerX + dx, y: plaza.centerY + dy };
  const path = goal ? world.findPath(entry, goal) : null;
  if (!path?.length) return { entry, path: [entry], gate: entry };
  const houses = world.buildings.filter(isHouse);
  // Kasabanın girişi: yolun, evlere ilk yaklaştığı yer (kenardan en az 4 karo içeride)
  let at = path.findIndex((t, i) => i >= 4 && houses.some((b) => gapTo(b, t.x, t.y) <= 4));
  if (at < 0) at = Math.max(0, path.length - 9);
  at = Math.min(at, Math.max(0, path.length - 6));
  return { entry, path, gate: path[at] };
}

/** Kasabanın yakınında ağaçlık bir kıyı (yoksa giriş). */
function forestSpot(world) {
  const { plaza } = world.landmarks;
  const houses = world.buildings.filter(isHouse);
  let best = null;
  for (let dy = -26; dy <= 26; dy += 1) for (let dx = -26; dx <= 26; dx += 1) {
    const x = plaza.centerX + dx;
    const y = plaza.centerY + dy;
    const far = Math.hypot(dx, dy);
    if (far < 7 || far > 26 || !isOpen(world, x, y)) continue;
    let trees = 0;
    for (let j = -4; j <= 2; j++) for (let i = -5; i <= 5; i++) if (world.map.inBounds(x + i, y + j) && /oak|pine/.test(world.map.getObject(x + i, y + j) ?? '')) trees++;
    if (trees < 3) continue;
    const rank = far - Math.min(trees, 9) * 1.2 + (houses.some((b) => gapTo(b, x, y) < 3) ? 6 : 0);
    if (!best || rank < best.rank) best = { x, y, rank };
  }
  return best;
}

/** Yer kuralından aday merkezler (tercih sırasıyla). ctx: { gate, who, who2, sick, venue, busyPlaza } */
export function targetsFor(world, at, ctx) {
  const { plaza } = world.landmarks;
  const center = { x: plaza.centerX, y: plaza.centerY + 2 };
  const near = (list) => [...list].sort((a, b) => Math.hypot(a.tileX - plaza.centerX, a.tileY - plaza.centerY) - Math.hypot(b.tileX - plaza.centerX, b.tileY - plaza.centerY) || a.id - b.id);
  const done = (types) => near(world.buildings.filter((b) => types.includes(b.type) && b.functional && !b.isBurning));
  const home = (c) => (c?.homeId ? world.getBuilding(c.homeId) : null);
  const gate = ctx.gate?.gate ?? center;
  const [kind, arg] = at.split(':');
  const out = [];
  if (kind === 'gate') out.push(gate);
  else if (kind === 'forest') out.push(forestSpot(world));
  else if (kind === 'bld') out.push(...done([arg]).slice(0, 2).map(front));
  else if (kind === 'garden') out.push(...done(['garden']).concat(done(['field'])).slice(0, 3).map(front));
  else if (kind === 'brace') out.push(...near(world.buildings.filter((b) => DAMAGEABLE_TYPES.includes(b.type) && b.functional)).slice(0, 3).map(front));
  else if (kind === 'home') { const b = home(arg === 'who2' ? ctx.who2 : arg === 'sick' ? ctx.sick : ctx.who); if (b) out.push(front(b)); }
  else if (kind === 'pair') { const b = home(ctx.who) ?? home(ctx.who2); if (b) out.push(front(b)); }
  else if (kind === 'work') { const c = arg === 'who2' ? ctx.who2 : ctx.who; const b = world.getBuilding(c?.workplaceId ?? ctx.work ?? -1) ?? home(c); if (b) out.push(front(b)); }
  else if (kind === 'show' && ctx.venue) out.push({ x: ctx.venue.tileX, y: ctx.venue.tileY + ctx.venue.definition.size.h + 4 }, { x: ctx.venue.tileX + 7, y: ctx.venue.tileY + 2 }, { x: ctx.venue.tileX - 7, y: ctx.venue.tileY + 2 });
  if (!ctx.busyPlaza || !out.length) out.push(center);
  out.push(gate);
  return out.filter(Boolean);
}

/** Sahnenin istediği karolar: must (dışarıdan gelenler, adı belli sakinler, eşyalar), nice (boştaki sakinlerin yerleri). */
export function footprint(def, propWidth) {
  const must = [];
  const nice = [];
  for (const g of def.guests ?? []) { must.push(g.s); if (g.pull) must.push(g.park, [g.park[0] - 1, g.park[1]]); }
  for (const f of def.folk ?? []) (f.r ? must : nice).push(f.s);
  if (def.dog) must.push(def.dog);
  for (const [kind, x, y] of def.props ?? []) {
    const half = Math.max(0, Math.round((propWidth(kind) / 16 - 1) / 2));
    for (let i = -half; i <= half; i++) must.push([x + i, y]);
  }
  const seen = new Set();
  return { must: must.filter(([x, y]) => !seen.has(keyOf(x, y)) && seen.add(keyOf(x, y))), nice };
}

/**
 * Sahnenin yeri: { x, y, seen (0..1 görünür zorunlu karo payı) }. Bütün zorunlu karoları açık ve görünür olan en yakın yer; yoksa en iyisi.
 * blocked(x, y): başka bir sahnenin tuttuğu karo · fits(x, y): merkezin durabileceği yer · niceWeight: kalabalığın yerinin önemi.
 */
export function findSpot(world, targets, { must, nice }, { day = 1, blocked = null, radius = R.scene.radius, fits = null, niceWeight = 9 } = {}) {
  const season = getSeason(day).key;
  let best = null;
  const xs = [...must, ...nice].map((t) => t[0]);
  const ys = [...must, ...nice].map((t) => t[1]);
  const pad = Math.max(1, ...xs.map(Math.abs), ...ys.map(Math.abs));
  const tried = new Set();
  for (const target of targets) {
    const k = keyOf(target.x, target.y);
    if (tried.has(k)) continue;
    tried.add(k);
    const reach = radius + pad;
    const open = [];
    for (let y = target.y - reach; y <= target.y + reach; y++) for (let x = target.x - reach; x <= target.x + reach; x++) if (world.map.inBounds(x, y) && isOpen(world, x, y) && !blocked?.(x, y)) open.push({ x, y });
    if (!open.length) continue;
    const cover = coverMap(world, open, season);
    const ok = new Set(open.filter((t) => (cover.get(keyOf(t.x, t.y)) ?? 0) < R.scene.cover).map((t) => keyOf(t.x, t.y)));
    const spots = open.filter((t) => Math.abs(t.x - target.x) <= radius && Math.abs(t.y - target.y) <= radius && (!fits || fits(t.x, t.y)))
      .map((t) => ({ ...t, d: Math.hypot(t.x - target.x, (t.y - target.y) * 1.15) })).sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
    for (const t of spots) {
      let n = 0;
      for (const [dx, dy] of must) if (ok.has(keyOf(t.x + dx, t.y + dy))) n++;
      const share = must.length ? n / must.length : ok.has(keyOf(t.x, t.y)) ? 1 : 0;
      let extra = 0;
      for (const [dx, dy] of nice) if (ok.has(keyOf(t.x + dx, t.y + dy))) extra++;
      const rank = share * 100 + (nice.length ? (extra / nice.length) * niceWeight : 0) - t.d * 1.1;
      if (!best || rank > best.rank) best = { x: t.x, y: t.y, seen: share, rank };
      if (share === 1 && best.rank >= 100 + niceWeight - t.d * 1.1) break; // bundan yakını yok
    }
    if (best && best.seen === 1) break;
    if (best) best.rank -= 14; // sıradaki hedef daha uzak sayılır, ama açıkça iyiyse kazanır
  }
  return best;
}
