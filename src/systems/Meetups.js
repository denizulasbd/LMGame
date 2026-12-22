// (47.4) Buluşmalar: kalabalık rahatlığı ve dostların kendi köşeleri. SAF hesaplar: durum değiştirmez, zar çekmez. Sayılar ve
// metinler data/meetups.js'te. Buluşma planı { activity: 'meetup', meetup: { key, kind, spot2 } }; yapısı yoktur, kimlerin birlikte
// olduğunu `meetup.key` söyler (RelationshipSystem.groupKey ve BehaviorSystem.nearestPartner okur).
import { COMFORT, MEETUP, MEETUP_KINDS, MEETUP_TEXT } from '../data/meetups.js';
import { BUILDINGS } from '../data/buildings.js';
import { getSeason } from '../data/seasons.js';
import { clamp } from '../utils/math.js';
import { genitive } from '../utils/turkish.js';
import { getFriendship, isFamily } from './Friendship.js';
import { hasTag } from './Chemistry.js';
import { stillAngry } from './Grudge.js';
import { pickByShare } from './LeisureChoice.js';

const PHI = 0.6180339887498949;
const lovers = (a, b) => a.partnerId === b.id && b.partnerId === a.id;
const isWinter = (state) => getSeason(state.time.day).key === 'winter';
const times = (c, table) => [...(c.traits ?? []), c.quirk].reduce((m, k) => m * (table[k] ?? 1), 1);

// ---------------------------------------------------------------------------
// Kalabalık rahatlığı
// ---------------------------------------------------------------------------

/** Kişi kaç kişilik kalabalıkta rahat eder. */
export function comfortOf(c) {
  let n = COMFORT.base + (c.profile?.elder ? COMFORT.elder : 0);
  for (const t of c.traits ?? []) n += COMFORT.traits[t] ?? 0;
  return Math.max(COMFORT.min, n);
}

/** Orada hâlâ öfkeli olduğu (ve barışmak istemediği) biri var mı. */
export function angryAt(state, c, people) {
  return people.some((o) => !c.drive?.seekIds?.includes(o.id) && stillAngry(c, o, state.totalMinutes));
}

/** Sohbet için bir toplanma yerinin cazibesi: dostlar çeker, rahatlığın üstündeki kalabalık iter. 0 ve altı: gitmez. */
export function venueRank(state, c, type, people, mood = 0) {
  if (mood < 0 || angryAt(state, c, people)) return 0;
  const comfort = comfortOf(c);
  const bond = people.reduce((sum, o) => sum + clamp(getFriendship(state, c, o) / COMFORT.bondScore, -1.5, 1), 0);
  return 1 + Math.min(people.length, comfort) * COMFORT.join + clamp(bond, ...COMFORT.bondRange) + mood * 3 + (COMFORT.venue[type] ?? 0) - Math.max(0, people.length + 1 - comfort) * COMFORT.crowd;
}

/** Boş zamanda birilerinin bulunduğu yerin ağırlık çarpanı. */
export function busyFactor(state, c, people) {
  if (angryAt(state, c, people)) return COMFORT.angry;
  const comfort = comfortOf(c);
  if (people.length <= comfort) return COMFORT.busy;
  return Math.max(COMFORT.busyMin, COMFORT.busy * (comfort / people.length) ** 2);
}

/** Akşamları hanın cazibesi kişiden kişiye değişir. */
export const eveningInn = (c) => times(c, COMFORT.eveningInn);

// ---------------------------------------------------------------------------
// Dost buluşması
// ---------------------------------------------------------------------------

/** Sohbet arayan sakin meydana / hana gitmek yerine dostuyla kendi köşesine mi çekilir (kişilik payı, sırayla). */
export function prefersMeetup(state, c, other, step = 0) {
  const score = getFriendship(state, c, other);
  if (score < MEETUP.minScore) return false;
  const share = MEETUP.share * times(c, MEETUP.shareTraits) * (score >= MEETUP.closeScore ? MEETUP.closeMul : 1) * (isWinter(state) ? MEETUP.winterMul : 1);
  return pickByShare(clamp(share, ...MEETUP.shareRange), step, c.id);
}

export function kindWeight(state, kind, a, b) {
  const k = MEETUP_KINDS[kind];
  if (getFriendship(state, a, b) < (k.minScore ?? MEETUP.minScore)) return 0;
  let w = k.base * (times(a, k.likes) + times(b, k.likes)) * 0.5;
  if (lovers(a, b)) w *= k.lovers ?? 1;
  else if (isFamily(a, b)) w *= k.family ?? 1;
  if (isWinter(state)) w *= k.winter ?? 0.6;
  if (state.time.hour >= 21 || state.time.hour < 5) w *= k.night ?? 0.8;
  return w;
}

const free = (world, x, y) => world.map.isWalkable(x, y) && world.isReachable(x, y) && !world.isReserved(x, y, null);

/** Yapının önündeki iki sıra karo. */
function frontOf(world, b) {
  const { w, h } = BUILDINGS[b.type].size;
  const out = [];
  for (let y = b.tileY + h; y <= b.tileY + h + 1; y++) for (let x = b.tileX - 1; x <= b.tileX + w; x++) if (free(world, x, y)) out.push({ x, y });
  return out;
}

function poolFor(world, kind, a, b, step, shade) {
  const { pool } = MEETUP_KINDS[kind];
  if (pool === 'river') return { spots: world.riverbankSpots };
  if (pool === 'flowers') return { spots: world.flowerSpots };
  if (pool === 'shade') return { spots: shade() };
  if (pool === 'home') {
    const hosts = step % 2 ? [b, a] : [a, b];
    for (const host of hosts) {
      const home = world.getBuilding(host.homeId);
      if (home?.functional) return { spots: frontOf(world, home), host };
    }
    return { spots: [] };
  }
  if (pool === 'work') {
    const place = a.workplaceId && a.workplaceId === b.workplaceId ? world.getBuilding(a.workplaceId) : null;
    return { spots: place?.functional ? frontOf(world, place) : [], place };
  }
  return { spots: world.getCompleted().filter((x) => pool.includes(x.type)).flatMap((x) => frontOf(world, x).map((s) => ({ ...s, placeId: x.id }))) };
}

const cheb = (p, q) => Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y));
const AROUND = [[1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1], [0, -1], [1, -1], [-1, -1]];

/** Noktanın yanındaki boş karo (yoksa null). */
export function besideSpot(world, spot, taken = []) {
  for (const [dx, dy] of AROUND) {
    const p = { x: spot.x + dx, y: spot.y + dy };
    if (free(world, p.x, p.y) && !taken.some((t) => t.x === p.x && t.y === p.y)) return p;
  }
  return null;
}

/** Tenha bir köşe: ikisine de yakın, başkasının tuttuğu yerlerden uzak. { spot, spot2 } ya da null. */
function quietCorner(world, spots, a, b, busy) {
  const pa = { x: a.tileX, y: a.tileY };
  const pb = { x: b.tileX, y: b.tileY };
  const near = spots
    .filter((s) => free(world, s.x, s.y) && cheb(s, pa) <= MEETUP.maxTiles && cheb(s, pb) <= MEETUP.maxTiles && !busy.some((t) => cheb(s, t) <= MEETUP.quiet))
    .map((s) => ({ s, d: Math.hypot(s.x - pa.x, s.y - pa.y) + Math.hypot(s.x - pb.x, s.y - pb.y) }))
    .sort((p, q) => p.d - q.d);
  for (const { s } of near.slice(0, 12)) {
    const spot2 = besideSpot(world, s);
    if (spot2) return { spot: { x: s.x, y: s.y }, spot2, placeId: s.placeId };
  }
  return null;
}

/** Şu an tutulmuş durma noktaları (planı olan herkesin hedefi). */
const heldSpots = (world) => world.characters.map((o) => o.task?.spot).filter(Boolean);

/** Ağırlığa göre, zar atmadan, her seferinde sıradaki tür (altın oran dizisi). */
export function pickKind(weights, step, id) {
  const total = weights.reduce((s, [, w]) => s + w, 0);
  if (total <= 0) return null;
  let u = (((step + 1) * PHI + id * MEETUP.phase) % 1) * total;
  for (const [k, w] of weights) if ((u -= w) < 0) return k;
  return weights[weights.length - 1][0];
}

function labels(kind, host, place, isPrivate) {
  const k = MEETUP_KINDS[kind];
  const fill = (t) => t.replace('{host}', host ? genitive(host.name) : '').replace('{place}', place ? genitive(place.name) : '');
  return { placeTo: fill(k.to), soloLabel: MEETUP_TEXT.solo.replace('{place}', fill(k.at)), pairLabel: (isPrivate ? MEETUP_TEXT.private : MEETUP_TEXT.pair).replace('{place}', fill(k.pairAt ?? k.at)) };
}

/**
 * c'nin `other` ile buluşma planı (uygun köşe yoksa null). shade(): ağaç gölgesi karoları (Brain verir).
 * Davetli (BehaviorSystem.invite) meetupGuestPlan ile yandaki karoya gelir.
 */
export function meetupPlan(world, c, other, { step = 0, shade = () => [], duration = 45 } = {}) {
  const state = world.state;
  const busy = heldSpots(world);
  let weights = Object.keys(MEETUP_KINDS).map((k) => [k, kindWeight(state, k, c, other)]).filter(([, w]) => w > 0);
  while (weights.length) {
    const kind = pickKind(weights, step, c.id);
    const { spots, host = null, place = null } = poolFor(world, kind, c, other, step, shade);
    const corner = quietCorner(world, spots, c, other, busy);
    if (corner) {
      const key = `${c.id}:${Math.floor(state.totalMinutes)}`;
      return { activity: 'meetup', spot: corner.spot, reserve: true, duration, inviteId: other.id, meetup: { key, kind, spot2: corner.spot2, ...(corner.placeId ? { placeId: corner.placeId } : {}) }, ...labels(kind, host, place, lovers(c, other)) };
    }
    weights = weights.filter(([k]) => k !== kind);
  }
  return null;
}

/** Davetlinin planı: çağıranın yanındaki karo (at verilirse orası). */
export function meetupGuestPlan(world, hostTask, at = null) {
  const own = hostTask.meetup.spot2;
  const spot = at ?? (free(world, own.x, own.y) ? own : besideSpot(world, hostTask.spot));
  if (!spot) return null;
  const { activity, duration, meetup, placeTo, soloLabel, pairLabel } = hostTask;
  return { activity, spot, reserve: true, duration, meetup: { ...meetup }, placeTo, soloLabel, pairLabel };
}

/** Süren buluşmalar: Map(anahtar -> katılanlar). */
export function openMeetups(world, except = null) {
  const out = new Map();
  for (const o of world.characters) {
    const key = o === except ? null : o.task?.meetup?.key;
    if (!key) continue;
    if (!out.has(key)) out.set(key, []);
    out.get(key).push(o);
  }
  return out;
}

/** Dostlarının süren buluşmasına katılma planı (baş başa oturan sevgililer rahatsız edilmez); yoksa null. */
export function joinMeetupPlan(world, c, duration = 40) {
  const state = world.state;
  let best = null;
  for (const members of openMeetups(world, c).values()) {
    if (members.length < 2 || members.length >= Math.min(MEETUP.maxSize, comfortOf(c)) || (members.length === 2 && lovers(...members))) continue;
    if (members.some((o) => hasTag(c, o.id, 'resentful') || cheb({ x: c.tileX, y: c.tileY }, o.task.spot) > MEETUP.maxTiles) || angryAt(state, c, members)) continue;
    const score = members.reduce((s, o) => s + getFriendship(state, c, o), 0) / members.length;
    if (score >= MEETUP.joinScore && (!best || score > best.score)) best = { members, score };
  }
  if (!best) return null;
  const spot = besideSpot(world, best.members[0].task.spot) ?? besideSpot(world, best.members[1].task.spot);
  return spot ? { ...meetupGuestPlan(world, best.members[0].task, spot), duration } : null;
}
