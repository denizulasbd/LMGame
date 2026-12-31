// (56) Mahalle Hayatı SAF kural motoru: durum değiştirmez, zar çekmez.
// Her sahne kendi dizilişiyle (MAHALLE_FORMATIONS) sığdığı ve göründüğü yerde açılır; kimse kimseyi örtmez.
// Konum çeşitliliği (meydan <= %40, aynı karo günde <= 2), gerçek yürüyüş erişimi ve kayıt güvenliği (<= 0,5 KB).
import { MAHALLE_RULES as R, MAHALLE_SCENES, MAHALLE_FORMATIONS, FREE_LEISURE_ACTIVITIES, BENCH_BUILDING_TYPES } from '../data/mahalle.js';
import { MASTERPIECES } from '../data/masterpieces.js';
import { NEEDS, WORK_HOURS } from '../data/characters.js';
import { FESTIVAL } from '../data/town.js';
import { SEASON_FESTIVAL } from '../data/festivals.js';
import { FAIR } from '../data/fair.js';
import { getSeason, seasonOf } from '../data/seasons.js';
import { isRainActive } from '../data/weather.js';
import { isBedtime, isWorkHours } from '../ai/TraitProfile.js';
import { townFun } from './TownStatus.js';
import { boxOf, isOpen } from './StageLayout.js';
import { getFriendship } from './Friendship.js';

const hasTrait = (c, t) => Array.isArray(c?.traits) && c.traits.includes(t);
const isUsable = (b) => b && b.functional && !b.underConstruction && !b.damaged && !b.isBurning;

/** Oyun hızı kademesi (1 | 2 | 4). */
export function speedTier(speed) {
  return speed >= 4 ? 4 : speed >= 2 ? 2 : 1;
}

/** Bu hızda bir sahnenin toplanma + asıl olay + kapanış için gereken toplam oyun dakikası. */
export function neededGameMinutes(speed) {
  const spd = speedTier(speed);
  const minPerSec = 4 * spd; // 1x'te 1 saat = 15 sn -> 4 oyun dk/sn
  const gatherSec = R.gatherMaxSeconds[spd] ?? 9.0;
  const mainSec = R.mainSeconds[spd] ?? 10.8;
  const closeSec = R.closeSeconds[spd] ?? 2.2;
  return Math.ceil((gatherSec * 0.35 + mainSec + closeSec) * minPerSec) + R.freeBufferMinutes;
}

/** Kasabada mahalle sahnesi açılmaması gereken bir durum (şenlik, kriz, toplanma zili, kutlama) var mı? */
export function isTownMahalleSilenced(state) {
  if (!state) return true;
  if (state.festivalScene?.run || state.events?.festival?.active || state.currentFestival || state.seasonFestival?.stage === 'active' || state.seasonFestival?.stage === 'announced') return true;
  if (state.trust?.revolt) return true;
  if (state.buildings?.some((b) => b.isBurning)) return true;
  const raid = state.crisis?.raid;
  if (raid && Number.isFinite(raid.arriveAt) && state.totalMinutes >= raid.arriveAt - 30) return true;
  if (state.rally && state.totalMinutes < state.rally.until) return true;
  if (state.social?.party && state.totalMinutes < state.social.party.until) return true;
  if (state.goldenAge?.celebration && state.totalMinutes < state.goldenAge.celebration.until) return true;
  return false;
}

/**
 * Akşam şenliği, mevsim festivali, panayır ya da bilinen bir baskın/toplanma yakınsa
 * ve sahne başlamadan önce bitmeyecekse true döner (sahne hiç açılmaz, yarıda dağılmaz).
 */
export function isTownEventImminent(state, world, needMin) {
  if (!state) return true;
  const hour = state.time?.hour ?? 12;
  const day = state.time?.day ?? 1;
  // Gerçek beklenen sahne süresi (toplanma + asıl olay + kapanış; fazla şişirip 17:00'yi tamamen kapatmaz)
  const margin = Math.max(45, needMin - 8);

  // 1) Akşam şenliği (FESTIVAL.startHour = 19): koşullar uygunsa başlamadan önce yeni sahne açma
  const fest = state.events?.festival;
  if (!fest?.active && day - (fest?.lastDay ?? -99) >= FESTIVAL.minDaysBetween
    && (state.characters?.length ?? 0) >= FESTIVAL.minPopulation
    && !isRainActive(state.weather)
    && townFun(state) >= FESTIVAL.minFun - 5) {
    const hasVenue = !world?.getCompleted || FESTIVAL.venues.some((t) => (world.getCompleted(t)?.length ?? 0) > 0);
    if (hasVenue && hour < FESTIVAL.startHour && (FESTIVAL.startHour - hour) * 60 < margin) {
      return true;
    }
  }

  // 2) Mevsim kapanış festivali (SEASON_FESTIVAL.startHour = 15)
  const sInfo = getSeason(day);
  const fairToday = Boolean(state.currentFestival && state.currentFestival.day === day);
  if (!fairToday && (sInfo.dayOfSeason === sInfo.daysInSeason || state.seasonFestival?.stage === 'announced')) {
    if (hour < SEASON_FESTIVAL.startHour && (SEASON_FESTIVAL.startHour - hour) * 60 < margin) {
      return true;
    }
  }

  // 3) Mevsimlik panayır şenlik saati (FAIR.partyHour = 18)
  if (fairToday && state.currentFestival.phase === 'prep') {
    if (hour < FAIR.partyHour && (FAIR.partyHour - hour) * 60 < margin) {
      return true;
    }
  }

  // 4) Yaklaşan haydut baskını
  const raid = state.crisis?.raid;
  if (raid && Number.isFinite(raid.arriveAt) && (state.totalMinutes ?? 0) >= raid.arriveAt - margin) {
    return true;
  }

  return false;
}

/** Sakinin şu an acil ihtiyaç, uyku ya da mesai başlamadan önce sahip olduğu tahmini boş oyun dakikası. */
export function freeMinutesOf(c, hour, cold = false) {
  if (!c || !c.profile) return 0;
  if (isBedtime(c.profile, hour)) return 0;

  const wake = c.profile.schedule?.wake ?? 6.5;
  const bed = c.profile.schedule?.bedtime ?? 22;
  const hNorm = hour < wake ? hour + 24 : hour;
  const bedNorm = bed < wake ? bed + 24 : bed;
  const toBed = Math.max(0, (bedNorm - hNorm) * 60);

  let toWork = Infinity;
  if (!c.isChild && !c.retired) {
    if (isWorkHours(hour)) {
      // Bir sahne mola süresinden çok daha uzun sürer (4x'te ~2 oyun saati): mesaide yalnızca bir işyeri ya da çıraklığı
      // OLMAYAN, Brain'in boşa çıkardığı (onBreak) sakin katılabilir. İş ASLA bölünmez, mola da uzatılmaz.
      const idle = !c.workplaceId && !c.apprenticeship;
      toWork = idle && hour >= 11 && hour < 16 && c.task?.onBreak && FREE_LEISURE_ACTIVITIES.has(c.task.activity) ? Infinity : 0;
    } else if (hour < WORK_HOURS.start) {
      toWork = (WORK_HOURS.start - hour) * 60;
    } else {
      toWork = (24 - hour + WORK_HOURS.start) * 60;
    }
  }

  const hUrgent = (c.profile.thresholds?.hunger ?? 35) - 5;
  const hRate = (NEEDS.hunger.decayPerHour * (c.profile.decay?.hunger ?? 1)) / 60;
  const toHunger = Math.max(0, ((c.needs?.hunger ?? 100) - (hUrgent + R.needBufferPoints)) / Math.max(0.01, hRate));

  const eUrgent = (c.profile.thresholds?.energy ?? 22) - 5;
  const eRate = (NEEDS.energy.decayPerHour * (c.profile.decay?.energy ?? 1) * (cold ? 1.5 : 1)) / 60;
  const toEnergy = Math.max(0, ((c.needs?.energy ?? 100) - (eUrgent + R.needBufferPoints)) / Math.max(0.01, eRate));

  return Math.min(toBed, toWork, toHunger, toEnergy);
}

/** Sakin şu an bir mahalle sahnesine katılabilir mi (yalnızca dışarıda ve boş zamanda)? */
export function isEligibleForMahalle(state, c, hour, needMin, personCountToday = 0) {
  if (!c || c.role || !c.visible || c.away || c.isSleeping || c.emigrating) return false;
  if (c.insideBuildingId !== null && c.insideBuildingId !== undefined) return false;
  if (c.illness || c.isInjured || c.mood?.grief) return false;
  if (c.carrying || c.newcomer || c.relocating || c.crimePlan || c.sentence?.exile) return false;
  if (c._inMahalle || c._inTalk) return false;
  if (personCountToday >= R.maxPerPersonPerDay) return false;
  if (c.task) {
    if (!FREE_LEISURE_ACTIVITIES.has(c.task.activity)) return false;
    if (c.task.dateWithId !== undefined || c.task.meetWithId !== undefined || c.task.meetup) return false;
    if (c.task.grieve || c.task.act || c.task.mahalleId) return false;
  }
  const cold = Boolean(state?.heating?.cold || seasonOf(state).cold);
  return freeMinutesOf(c, hour, cold) >= needMin;
}

/** Son R.breadNewcomerDays günde kasabaya gelmiş mi? (İlk sakinler sayılmaz.) */
export function isNewArrival(c, day) {
  const arr = (c?.memories ?? []).find((m) => m.kind === 'arrival' && !/ilk sakin/.test(m.text ?? ''));
  return Boolean(arr) && day - arr.day >= 0 && day - arr.day < R.breadNewcomerDays;
}

/** Kayıttaki ekmek listesi: [[kimlik, gün]]; kimlik 0 = o günün hakkı kullanıldı ama ekmek ulaşmadı. */
function cleanBread(list, day, alive = null) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((e) => Array.isArray(e) && Number.isInteger(e[0]) && e[0] >= 0 && Number.isInteger(e[1]) && e[1] >= 1)
    .filter((e) => !Number.isFinite(day) || day - e[1] < R.breadNewcomerDays)
    .map(([id, d]) => [alive && !alive.has(id) ? 0 : id, d])
    .slice(-R.breadNewcomerDays);
}

/** Sakinin sahnedeki kişilik rolü. */
export function personalityTagOf(c) {
  if (!c) return 'default';
  if (c.isChild) return 'child';
  if (hasTrait(c, 'introvert')) return 'introvert';
  if (hasTrait(c, 'grumpy')) return 'grumpy';
  if (hasTrait(c, 'socialButterfly')) return 'socialButterfly';
  if (hasTrait(c, 'glutton')) return 'glutton';
  return 'default';
}

/** Sakinin keyfi düşük mü? */
export function isLowFun(c) {
  if (!c || c.isChild) return false;
  return (c.needs?.fun ?? 60) < 42 || c.mood?.tone === 'negative';
}

/** Hava / mevsim / saat özeti (saf hesap). */
export function sceneContext(state, lastRainAt = -Infinity) {
  const season = seasonOf(state);
  const wt = state?.weather?.type ?? 'sunny';
  const raining = isRainActive(state?.weather);
  const storm = wt === 'thunderstorm';
  const heavyRain = storm || (raining && (state?.weather?.rain ?? 0) >= 0.65);
  const snow = raining && Boolean(season.cold);
  const cold = Boolean(state?.heating?.cold || season.cold);
  const hour = state?.time?.hour ?? 12;
  const now = state?.totalMinutes ?? 0;
  const afterRain = !snow && !cold && (
    (raining && !storm)
    || (Number.isFinite(lastRainAt) && now >= lastRainAt && now - lastRainAt <= R.puddleAfterRainMinutes)
  );
  const clearNight = (hour >= 20 || hour < 5) && !raining && !storm && wt !== 'mist' && (state?.weather?.cloud ?? 0) < 0.45;
  const sunnyDay = wt === 'sunny' && !raining && !storm && hour >= 6 && hour < 19 && (state?.weather?.cloud ?? 0) < 0.4;
  return {
    season: season.key,
    winter: season.key === 'winter',
    cold,
    wt,
    raining,
    rainOnly: raining && !season.cold,
    heavyRain,
    storm,
    snow,
    noRain: !raining && !storm,
    afterRain,
    clearNight,
    sunnyDay,
    hour,
    day: state?.time?.day ?? 1,
    now,
  };
}

/** İki kişinin aynı x sütununda alt alta durarak birbirini örtüp örtmediğini denetler. */
export function hasVerticalOcclusion(spots) {
  for (let i = 0; i < spots.length; i++) {
    for (let j = i + 1; j < spots.length; j++) {
      if (spots[i].x === spots[j].x && Math.abs(spots[i].y - spots[j].y) <= 1) return true;
    }
  }
  return false;
}

/**
 * Bir söz şablonunun verilen rol, hava/mevsim/saat ve sahne konumuna uyup uymadığını (saf kural) denetler.
 * Rolü uymayan, şartı tutmayan ya da sahneye yakışmayan hiçbir söz seçilmez.
 */
export function lineMatchesContext(entry, role, ctx, scene) {
  if (!entry || typeof entry.t !== 'string') return false;
  if (Array.isArray(entry.roles) && entry.roles.length > 0 && !entry.roles.includes(role)) return false;
  if (Array.isArray(entry.allow) && entry.allow.length > 0 && !entry.allow.includes(scene?.key)) return false;
  if (Array.isArray(entry.deny) && entry.deny.includes(scene?.key)) return false;
  // Masal sözleri yalnızca anlatılan masala ait olabilir (çocuğun sorusu masala uyar)
  if (entry.tale !== undefined && entry.tale !== scene?.tale) return false;
  if (Array.isArray(entry.req)) {
    for (const r of entry.req) {
      if (r === 'sunnyDay' && !ctx?.sunnyDay) return false;
      if (r === 'noWinter' && ctx?.winter) return false;
      if (r === 'noRain' && !ctx?.noRain) return false;
      if (r === 'plaza' && !scene?.isPlaza) return false;
      if (r === 'roof' && !(scene?.placeName && /çatısı/i.test(scene.placeName))) return false;
      if (r === 'tree' && !(scene?.placeName && /tepesi/i.test(scene.placeName))) return false;
    }
  }
  return true;
}

/**
 * Yer tutucuları doldurur; 45 harfe sığmıyorsa ya da doldurulmamış yer tutucu kalırsa null döner (ASLA "…" ile kesmez).
 */
export function renderSceneLine(raw, vars, maxChars = R.maxSpeechChars) {
  if (!raw || typeof raw !== 'string') return null;
  let out = raw;
  for (const [k, v] of Object.entries(vars ?? {})) {
    if (v) out = out.replaceAll(`{${k}}`, String(v));
  }
  out = out.trim();
  if (!out || out.length > maxChars) return null;
  if (/\{[a-zA-Z]+\}/.test(out)) return null;
  if (out.includes('…')) return null;
  return out;
}

/** Verilen karo Kasaba Meydanı yarıçapı içinde mi? */
export function isPlazaTile(world, x, y) {
  const plaza = world?.landmarks?.plaza;
  if (!plaza) return false;
  return Math.hypot(x - plaza.centerX, y - plaza.centerY) <= R.plazaRadiusTiles;
}

/** Aynı karo (ve 2 karo çevresi) bugün en çok R.maxPerSpotPerDay (2) kez kullanılabilir. */
export function spotUsesToday(x, y, spotUsageToday) {
  if (!spotUsageToday || !spotUsageToday.length) return 0;
  let n = 0;
  for (const pt of spotUsageToday) {
    if (Math.hypot(pt.x - x, pt.y - y) <= 2.1) n++;
  }
  return n;
}

/** Meydanın bugünkü payı <= %40 sınırını aşar mı? */
export function plazaAllowedToday(plazaToday, startedToday, forceScene = false) {
  if (forceScene) return true;
  if (startedToday === 0) return true;
  return (plazaToday + 1) / (startedToday + 1) <= R.maxPlazaShare + 0.001;
}

/**
 * Bir sahnenin kendi dizilişinin (MAHALLE_FORMATIONS) sığdığı ve tamamen görünür olduğu yeri arar.
 * Diziliş sığmıyorsa ya da biri ötekini örtecekse null döner (asla alt alta yığmaz).
 */
export function pickFormation(world, center, sceneId, count, {
  cover,
  usedTiles,
  maxCover = R.coverThreshold,
  radius = 3,
  preferFrontOf = null,
  spotUsageToday = null,
  plazaToday = 0,
  startedToday = 0,
  forceScene = false,
  activeScenes = [],
} = {}) {
  const form = MAHALLE_FORMATIONS[sceneId];
  if (!form || count > form.slots.length) return null;
  const reqEmpty = form.requireEmpty ?? [];
  const needSlots = form.slots.slice(0, count);

  const isTileClear = (x, y, covLimit = maxCover) => {
    if (!isOpen(world, x, y)) return false;
    const k = `${x},${y}`;
    if (usedTiles?.has(k) || world.isReserved(x, y)) return false;
    const cov = cover?.get(k) ?? 0;
    if (cov >= covLimit) return false;
    let openN = 0;
    if (isOpen(world, x + 1, y)) openN++;
    if (isOpen(world, x - 1, y)) openN++;
    if (isOpen(world, x, y + 1)) openN++;
    if (isOpen(world, x, y - 1)) openN++;
    return openN >= 2;
  };

  // Merkez etrafında olası ankraj noktalarını mesafeye göre sırala
  const offsets = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const dist = Math.hypot(dx, dy);
      if (dist > radius + 0.25) continue;
      offsets.push({ dx, dy, dist });
    }
  }
  offsets.sort((a, b) => a.dist - b.dist || a.dy - b.dy || a.dx - b.dx);

  const frontBox = preferFrontOf ? boxOf(preferFrontOf) : null;

  for (const { dx, dy } of offsets) {
    const ax = center.x + dx;
    const ay = center.y + dy;
    if (frontBox && ay < frontBox.y + frontBox.h) continue; // binanın arkasına asla kurma
    if (!farFromActive({ x: ax, y: ay }, activeScenes)) continue;
    if (!forceScene && spotUsesToday(ax, ay, spotUsageToday) >= R.maxPerSpotPerDay) continue;
    const inPlaza = isPlazaTile(world, ax, ay);
    if (inPlaza && !plazaAllowedToday(plazaToday, startedToday, forceScene)) continue;

    // Boş kalması gereken orta / ön karolar açık ve görünür olmalı (eşyalar ağaç arkasında kalmasın)
    let ok = true;
    for (const [rx, ry] of reqEmpty) {
      if (!isTileClear(ax + rx, ay + ry, Math.min(maxCover, 0.05))) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    // Her katılımcının diziliş karosu açık, görünür ve kapı/duvar arkasında değil
    const spots = [];
    for (const [sx, sy] of needSlots) {
      const tx = ax + sx;
      const ty = ay + sy;
      if (frontBox && ty < frontBox.y + frontBox.h) { ok = false; break; }
      if (!isTileClear(tx, ty, maxCover)) { ok = false; break; }
      spots.push({ x: tx, y: ty });
    }
    if (!ok || hasVerticalOcclusion(spots)) continue;

    return { anchor: { x: ax, y: ay }, spots, isPlaza: inPlaza };
  }
  return null;
}

/** İki sahne merkezi birbirinden yeterince uzak mı? */
export function farFromActive(anchor, activeScenes) {
  for (const s of activeScenes) {
    if (!s.anchor) continue;
    if (Math.hypot(anchor.x - s.anchor.x, anchor.y - s.anchor.y) < R.minSceneGapTiles) return false;
  }
  return true;
}

/** Merkez noktasına gerçek yürüyüş yoluyla ulaşabilen en yakın adayları sıralar (zarsız). */
export function sortReachable(world, list, anchor, scorer = null, maxCount = 6, recruitRadius = R.recruitRadiusTiles, maxPath = R.maxPathTiles) {
  const near = [...list]
    .map((c) => {
      const d = Math.hypot(c.tileX - anchor.x, c.tileY - anchor.y);
      const bonus = scorer ? scorer(c) : 0;
      return { c, d, rank: d - bonus };
    })
    .filter((x) => x.d <= recruitRadius)
    .sort((a, b) => a.rank - b.rank || a.c.id - b.c.id);

  const reachable = [];
  for (const { c } of near) {
    const path = world.findPath({ x: c.tileX, y: c.tileY }, anchor);
    if (path && path.length <= maxPath) {
      reachable.push(c);
      if (reachable.length >= maxCount + 2) break;
    }
  }
  return reachable;
}

/** Bankta yan yana iki oturma noktası (dünya pikseli). */
export function benchSeats(b) {
  if (b.definition?.seats?.length >= 2) return b.definition.seats.slice(0, 2).map((s) => ({ x: b.x + s.x, y: b.y + s.y }));
  const s = b.seatPoint;
  return [{ x: s.x - 7, y: s.y }, { x: s.x + 7, y: s.y }];
}

/** Kaçan tavuk / keçi için ağıl kapısından başlayıp yalnızca yürünebilir karolarda dönen gerçek rota üretir. */
export function buildEscapePath(world, pen, anchor) {
  const w = pen.definition?.size?.w ?? 2;
  const h = pen.definition?.size?.h ?? 2;
  // Ağılın ön/kapı kenarında ilk yürünebilir karo
  const gateCandidates = [
    { x: pen.tileX + Math.floor(w / 2), y: pen.tileY + h },
    { x: pen.tileX + Math.floor(w / 2) - 1, y: pen.tileY + h },
    { x: pen.tileX + w, y: pen.tileY + Math.floor(h / 2) },
    { x: pen.tileX - 1, y: pen.tileY + Math.floor(h / 2) },
  ];
  const gate = gateCandidates.find((t) => isOpen(world, t.x, t.y)) ?? anchor;
  const toAnchor = world.findPath(gate, anchor) ?? [gate];
  // Anchor çevresinde 3-4 yürünebilir komşu karodan kısa halka kur (her adım gerçek yürünebilir komşu)
  const loop = [...toAnchor];
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const visited = new Set(loop.map((t) => `${t.x},${t.y}`));
  let cur = loop[loop.length - 1];
  for (let step = 0; step < 5; step++) {
    const next = dirs
      .map(([dx, dy]) => ({ x: cur.x + dx, y: cur.y + dy }))
      .find((t) => isOpen(world, t.x, t.y) && !visited.has(`${t.x},${t.y}`) && Math.hypot(t.x - anchor.x, t.y - anchor.y) <= 3.2);
    if (!next) break;
    loop.push(next);
    visited.add(`${next.x},${next.y}`);
    cur = next;
  }
  const back = world.findPath(cur, gate);
  const full = back && back.length > 1 ? [...loop, ...back.slice(1)] : [...loop, ...loop.slice(0, -1).reverse()];
  return { gate, path: full };
}

/** Kasabadaki çeşitli mekan adaylarını (meydan DIŞI yerler önde, meydan sonda) toplar. */
export function collectDiverseAnchors(world, pool, { day = 1, salt = 0, riverAnchors = [] } = {}) {
  const nonPlaza = [];
  const plazaPts = [];
  const seen = new Set();
  const pushPt = (x, y, placeName, building = null) => {
    const gx = Math.round(x);
    const gy = Math.round(y);
    const key = `${Math.floor(gx / 3)},${Math.floor(gy / 3)}`;
    if (seen.has(key)) return;
    seen.add(key);
    const item = { x: gx, y: gy, placeName, building };
    if (isPlazaTile(world, gx, gy)) plazaPts.push(item);
    else nonPlaza.push(item);
  };

  // 1) Ev önleri, han önü, çardak, fırın, pazar, kuyu, ağaç altları
  const socialTypes = ['inn', 'gazebo', 'bakery', 'market', 'well', 'fountain', 'campfire', 'oakTree', 'pineTree', 'cypressTree', 'cabin'];
  const allB = [];
  for (const t of socialTypes) {
    for (const b of world.getCompleted(t)) if (isUsable(b)) allB.push(b);
  }
  // Günün ve tuzun deterministik karışımı (her gün farklı ev önleri ve ağaç altları öne çıksın)
  allB.sort((a, b) => ((a.id * 17 + day * 11 + salt * 7) % 37) - ((b.id * 17 + day * 11 + salt * 7) % 37));
  for (const b of allB) {
    const w = b.definition?.size?.w ?? 1;
    const h = b.definition?.size?.h ?? 1;
    const name = b.type.endsWith('Tree') ? `${b.name} altı` : `${b.name} önü`;
    pushPt(b.tileX + Math.floor(w / 2), b.tileY + h + 1, name, b);
  }

  // 2) Nehir kıyısı
  const rivers = [...(riverAnchors ?? [])].sort((a, b) => ((a.x * 7 + a.y * 13 + day * 5 + salt) % 29) - ((b.x * 7 + b.y * 13 + day * 5 + salt) % 29));
  for (const r of rivers.slice(0, 8)) pushPt(r.x, r.y, 'Nehir Kıyısı', null);

  // 3) Sakinlerin o an bulunduğu sokak araları
  for (const c of pool.slice(0, 10)) {
    pushPt(c.tileX, c.tileY, 'Sokak Arası', null);
  }

  // 4) Kasaba Meydanı (en sonda ve %40 kotasına tabi)
  const plaza = world.landmarks?.plaza;
  if (plaza) {
    const pOff = [[0, 2], [4, 0], [-4, 0], [0, -3], [3, 3], [-3, -2]];
    const rot = (day + salt) % pOff.length;
    for (let i = 0; i < pOff.length; i++) {
      const [ox, oy] = pOff[(i + rot) % pOff.length];
      plazaPts.push({ x: plaza.centerX + ox, y: plaza.centerY + oy, placeName: 'Kasaba Meydanı', building: null });
    }
  }

  return [...nonPlaza, ...plazaPts];
}

/** Aday sahnenin öncelik puanı: en uzun süredir görülmeyen + kişilere uygunluk (zarsız). */
export function scoreCandidate(sceneId, { lastSeenDay, day, typeCountToday, fitBonus = 0, rareBonus = 0, salt = 0 }) {
  const unseenDays = lastSeenDay === undefined || lastSeenDay === null ? 99 : Math.max(0, day - lastSeenDay);
  const unseenScore = Math.min(30, unseenDays) * 12;
  // Art arda günlerde aynı türün tekrar etmesini azalt (dün görüldüyse ek eksi puan)
  const yesterdayPenalty = unseenDays === 1 ? 22 : unseenDays === 2 ? 8 : 0;
  const repeatPenalty = typeCountToday * 45;
  const tie = ((salt * 13 + sceneId.length * 7) % 11) * 0.1;
  return unseenScore - repeatPenalty - yesterdayPenalty + fitBonus + rareBonus + tie;
}

/**
 * Tek bir sahne türünün şu anki oyun durumunda açılıp açılamayacağını değerlendirir.
 * Dizilişi sığmıyorsa null; uyuyorsa { id, anchor, spots, building?, placeName, animal?, flockRef?, escapePath?, extra?, members: [{ c, role }], fitBonus } döndürür.
 */
export function evaluateMahalleScene(sceneId, env) {
  const def = MAHALLE_SCENES[sceneId];
  if (!def) return null;
  const {
    state, world, ctx, free, activeScenes, cover, usedTiles,
    spotUsageToday = [], plazaToday = 0, startedToday = 0,
    riverAnchors = [], forceScene = false, salt = 0,
  } = env;
  const adults = free.filter((c) => !c.isChild);
  const kids = free.filter((c) => c.isChild);
  const fOpts = (extra = {}) => ({
    cover, usedTiles, spotUsageToday, plazaToday, startedToday, forceScene, activeScenes, ...extra,
  });

  // Yardımcı: belirli binaların önündeki uygun dizilişi seç
  const recRad = forceScene ? 28 : R.recruitRadiusTiles;
  const recPath = forceScene ? 34 : R.maxPathTiles;
  const pickAtBuilding = (buildings, minP, maxP, pool, roleFn, scorerFn, anchorOffset = (b) => ({ x: b.tileX + Math.floor((b.definition?.size?.w ?? 1) / 2), y: b.tileY + (b.definition?.size?.h ?? 1) + 1 })) => {
    for (const b of buildings) {
      if (!isUsable(b)) continue;
      const pt = anchorOffset(b);
      if (!farFromActive(pt, activeScenes)) continue;
      const near = sortReachable(world, pool, pt, scorerFn, maxP, recRad, recPath);
      if (near.length < minP) continue;
      for (let n = Math.min(maxP, near.length); n >= minP; n--) {
        const chosen = near.slice(0, n);
        const form = pickFormation(world, pt, sceneId, chosen.length, fOpts({ preferFrontOf: b, radius: 3 }));
        if (!form) continue;
        return {
          id: sceneId,
          anchor: form.anchor,
          spots: form.spots,
          isPlaza: form.isPlaza,
          building: b,
          placeName: b.name,
          members: chosen.map((c, idx) => ({ c, role: roleFn(c, idx, b) })),
          fitBonus: chosen.reduce((s, c) => s + (scorerFn ? Math.max(0, scorerFn(c)) : 0), 0) + (form.isPlaza ? 0 : 3),
        };
      }
    }
    return null;
  };

  // Yardımcı: kasabanın çeşitli yerlerinde (meydan dışı önde) dizilişi sığan ilk yeri seç
  const pickOpenSpot = (minP, maxP, pool, roleFn, scorerFn, extraAnchors = [], maxCover = R.coverThreshold) => {
    const anchors = [
      ...extraAnchors.map((a) => (a.placeName ? a : { ...a, placeName: a.building?.name ?? 'Kasaba Köşesi' })),
      ...collectDiverseAnchors(world, pool, { day: ctx.day, salt, riverAnchors }),
    ];
    for (const pt of anchors) {
      if (!farFromActive(pt, activeScenes)) continue;
      const near = sortReachable(world, pool, pt, scorerFn, maxP, recRad, recPath);
      if (near.length < minP) continue;
      for (let n = Math.min(maxP, near.length); n >= minP; n--) {
        const chosen = near.slice(0, n);
        const form = pickFormation(world, pt, sceneId, chosen.length, fOpts({ preferFrontOf: pt.building ?? null, maxCover, radius: 3 }));
        if (!form) continue;
        return {
          id: sceneId,
          anchor: form.anchor,
          spots: form.spots,
          isPlaza: form.isPlaza,
          building: pt.building ?? null,
          placeName: form.isPlaza ? 'Kasaba Meydanı' : (pt.placeName ?? 'Sokak Arası'),
          members: chosen.map((c, idx) => ({ c, role: roleFn(c, idx) })),
          fitBonus: chosen.reduce((s, c) => s + (scorerFn ? Math.max(0, scorerFn(c)) : 0), 0) + (form.isPlaza ? 0 : 3),
        };
      }
    }
    return null;
  };

  // Yardımcı: çocuk oyununa isteğe bağlı bir izleyici yetişkin ekle (yalnızca dizilişte fazladan karo sığıyorsa)
  const withWatcher = (cand) => {
    if (!cand || cand.members.length >= def.maxPeople) return cand;
    const formDef = MAHALLE_FORMATIONS[sceneId];
    if (!formDef || cand.members.length >= formDef.slots.length) return cand;
    const usedIds = new Set(cand.members.map((m) => m.c.id));
    const watcher = sortReachable(
      world,
      adults.filter((a) => !usedIds.has(a.id)),
      cand.anchor,
      (a) => (a.lifeStage === 'elder' ? 5 : hasTrait(a, 'cheerful') ? 3 : hasTrait(a, 'grumpy') ? 2 : 0),
      2,
    )[0];
    if (!watcher) return cand;
    const [sx, sy] = formDef.slots[cand.members.length];
    const tx = cand.anchor.x + sx;
    const ty = cand.anchor.y + sy;
    const k = `${tx},${ty}`;
    if (!isOpen(world, tx, ty) || usedTiles?.has(k) || world.isReserved(tx, ty)) return cand;
    if ((cover?.get(k) ?? 0) >= R.coverThreshold) return cand;
    const nextSpots = [...cand.spots, { x: tx, y: ty }];
    if (hasVerticalOcclusion(nextSpots)) return cand;
    return {
      ...cand,
      spots: nextSpots,
      members: [...cand.members, { c: watcher, role: hasTrait(watcher, 'grumpy') ? 'grumpy' : 'watcher' }],
      fitBonus: (cand.fitBonus ?? 0) + 2,
    };
  };

  switch (sceneId) {
    // --- Çocuklar ve oyunlar ---
    case 'kids_hopscotch': {
      if (kids.length < 2 || !ctx.noRain || ctx.cold || ctx.hour < 7 || ctx.hour >= 19) return null;
      const cand = pickOpenSpot(2, Math.min(3, kids.length), kids, (_c, i) => (i === 0 ? 'hopper' : 'kid'), () => 4);
      return withWatcher(cand);
    }

    case 'kids_hide': {
      if (kids.length < 2 || ctx.storm || ctx.hour < 7 || ctx.hour >= 19) return null;
      const cand = pickOpenSpot(2, Math.min(4, kids.length), kids, (_c, i) => (i === 0 ? 'seeker' : 'hider'), () => 4, [], R.hideCoverThreshold);
      return withWatcher(cand);
    }

    case 'kids_tag': {
      if (kids.length < 2 || ctx.heavyRain || ctx.storm || ctx.hour < 7 || ctx.hour >= 19) return null;
      const cand = pickOpenSpot(2, Math.min(4, kids.length), kids, (_c, i) => (i === 0 ? 'chaser' : 'runner'), () => 4);
      return withWatcher(cand);
    }

    case 'kids_jumprope': {
      if (kids.length < 2 || !ctx.noRain || ctx.cold || ctx.hour < 7 || ctx.hour >= 19) return null;
      // İp atlamada 3 kişi (1 atlayan + 2 çeviren) idealdir; 2 çocuk varsa yakındaki 1 boş yetişkin çevirici olur
      const pool = kids.length >= 3 ? kids : [...kids, ...adults];
      const minP = pool.length >= 3 ? 3 : 2;
      const cand = pickOpenSpot(
        minP,
        Math.min(4, pool.length),
        pool,
        (_c, i) => (i === 0 ? 'jumper' : i === 1 || i === 2 ? 'turner' : 'kid'),
        (c) => (c.isChild ? 8 : hasTrait(c, 'cheerful') || hasTrait(c, 'socialButterfly') || c.lifeStage === 'elder' ? 3 : 0),
      );
      if (!cand || cand.members.filter((m) => m.c.isChild).length < 2) return null;
      // İlk kişi (slot 0, ortadaki atlayan) her zaman bir çocuk olsun
      if (!cand.members[0].c.isChild) {
        const ki = cand.members.findIndex((m) => m.c.isChild);
        if (ki > 0) {
          const tmp = cand.members[0].c;
          cand.members[0].c = cand.members[ki].c;
          cand.members[ki].c = tmp;
        }
      }
      return withWatcher(cand);
    }

    case 'kids_kite': {
      if (kids.length < 1 || !ctx.noRain || ctx.hour < 8 || ctx.hour >= 18) return null;
      const pool = kids.length >= 2 ? kids : [...kids, ...adults.filter((a) => hasTrait(a, 'natureLover') || hasTrait(a, 'cheerful') || a.lifeStage === 'elder')];
      if (pool.length < 2) return null;
      const cand = pickOpenSpot(2, Math.min(3, pool.length), pool, (c, i) => (i === 0 ? 'flyer' : c.isChild ? 'kid' : 'watcher'), (c) => (c.isChild ? 6 : 2));
      if (!cand || !cand.members.some((m) => m.c.isChild)) return null;
      if (!cand.members[0].c.isChild) {
        const ki = cand.members.findIndex((m) => m.c.isChild);
        if (ki > 0) {
          const tmp = cand.members[0].c;
          cand.members[0].c = cand.members[ki].c;
          cand.members[ki].c = tmp;
          cand.members[0].role = 'flyer';
          cand.members[ki].role = 'watcher';
        }
      }
      return withWatcher(cand);
    }

    case 'kids_puddles': {
      if (kids.length < 2 || !ctx.afterRain || ctx.cold || ctx.hour < 7 || ctx.hour >= 19) return null;
      const cand = pickOpenSpot(2, Math.min(3, kids.length), kids, (_c, i) => (i === 0 ? 'splasher' : 'kid'), () => 5);
      return withWatcher(cand);
    }

    case 'kids_snow': {
      if (kids.length < 2 || !ctx.winter || ctx.storm || ctx.hour < 8 || ctx.hour >= 18) return null;
      const cand = pickOpenSpot(2, Math.min(4, kids.length), kids, (_c, i) => (i < 2 ? 'builder' : 'kid'), () => 6);
      return withWatcher(cand);
    }

    case 'kids_story': {
      if (kids.length < 1 || ctx.storm || ctx.hour < 8 || ctx.hour >= 20) return null;
      const tellers = adults.filter((a) => a.lifeStage === 'elder' || a.quirk === 'bookworm' || hasTrait(a, 'cheerful'));
      if (tellers.length < 1) return null;
      const orderedTellers = [...tellers].sort((a, b) => (b.lifeStage === 'elder' ? 1 : 0) - (a.lifeStage === 'elder' ? 1 : 0) || a.id - b.id);
      const pathCap = forceScene ? 32 : R.maxPathTiles + 4;
      for (const teller of orderedTellers) {
        const anchors = [
          { x: teller.tileX, y: teller.tileY, placeName: 'Sokak Köşesi' },
          ...collectDiverseAnchors(world, [teller, ...kids], { day: ctx.day, salt, riverAnchors }).slice(0, 10),
        ];
        for (const pt of anchors) {
          const tPath = world.findPath({ x: teller.tileX, y: teller.tileY }, pt);
          if (!tPath || tPath.length > pathCap) continue;
          const nearKids = sortReachable(world, kids, pt, null, 4, forceScene ? 28 : R.recruitRadiusTiles + 3, pathCap);
          if (nearKids.length < 1) continue;
          for (let n = Math.min(4, nearKids.length); n >= 1; n--) {
            const chosenKids = nearKids.slice(0, n);
            const allMembers = [{ c: teller, role: 'teller' }, ...chosenKids.map((k) => ({ c: k, role: 'kid' }))];
            const form = pickFormation(world, pt, sceneId, allMembers.length, fOpts({ preferFrontOf: pt.building ?? null, radius: 3 }));
            if (!form) continue;
            return withWatcher({
              id: sceneId,
              anchor: form.anchor,
              spots: form.spots,
              isPlaza: form.isPlaza,
              building: pt.building ?? null,
              placeName: form.isPlaza ? 'Kasaba Meydanı' : (pt.placeName ?? 'Sokak Köşesi'),
              members: allMembers,
              fitBonus: 5 + chosenKids.length * 2 + (teller.lifeStage === 'elder' ? 4 : 0),
            });
          }
        }
      }
      return null;
    }

    // --- Komşuluk ---
    case 'neigh_porch_tea': {
      if (!ctx.noRain || ctx.hour < 7 || ctx.hour >= 21 || adults.length < 2) return null;
      const cabins = world.getCompleted('cabin').filter(isUsable);
      const ordered = [...cabins].sort((a, b) => {
        const ha = adults.some((c) => c.homeId === a.id) ? 0 : 1;
        const hb = adults.some((c) => c.homeId === b.id) ? 0 : 1;
        return ha - hb || ((a.id * 7 + ctx.day * 11 + salt * 3) % 23) - ((b.id * 7 + ctx.day * 11 + salt * 3) % 23);
      });
      return pickAtBuilding(
        ordered,
        def.minPeople,
        def.maxPeople,
        adults,
        (c, i) => (i === 0 ? 'host' : hasTrait(c, 'introvert') ? 'introvert' : 'guest'),
        (c) => (hasTrait(c, 'socialButterfly') ? 4 : hasTrait(c, 'glutton') ? 3 : hasTrait(c, 'cheerful') ? 2 : 0),
      );
    }

    case 'neigh_sweep': {
      if (!ctx.noRain || ctx.hour < 7 || ctx.hour >= 19 || adults.length < 2) return null;
      const targets = [...world.getCompleted('cabin'), ...world.getCompleted('inn'), ...world.getCompleted('fountain')].filter(isUsable);
      const ordered = targets.sort((a, b) => ((a.id * 5 + ctx.day * 11 + salt * 3) % 29) - ((b.id * 5 + ctx.day * 11 + salt * 3) % 29));
      return pickAtBuilding(
        ordered,
        def.minPeople,
        def.maxPeople,
        adults,
        (c, i) => (i === 0 ? 'lead' : hasTrait(c, 'grumpy') ? 'grumpy' : 'helper'),
        (c) => (hasTrait(c, 'hardworking') ? 4 : hasTrait(c, 'grumpy') ? 2 : 0),
      );
    }

    case 'neigh_musician': {
      if (!ctx.noRain || ctx.hour < 8 || ctx.hour >= 22 || free.length < 2) return null;
      const musicians = adults.filter((a) => a.quirk === 'musician');
      if (!musicians.length) return null;
      const orderedMus = [...musicians].sort((a, b) => ((a.id * 7 + ctx.day * 3 + salt) % 19) - ((b.id * 7 + ctx.day * 3 + salt) % 19));
      for (const mus of orderedMus) {
        const others = free.filter((c) => c.id !== mus.id);
        const anchors = [
          { x: mus.tileX, y: mus.tileY, placeName: 'Sokak Köşesi' },
          ...collectDiverseAnchors(world, [mus, ...others], { day: ctx.day, salt, riverAnchors }).slice(0, 10),
        ];
        for (const pt of anchors) {
          const mPath = world.findPath({ x: mus.tileX, y: mus.tileY }, pt);
          if (!mPath || mPath.length > R.maxPathTiles) continue;
          const near = sortReachable(world, others, pt, (c) => (hasTrait(c, 'cheerful') || hasTrait(c, 'socialButterfly') ? 4 : c.isChild ? 3 : 0), def.maxPeople - 1);
          if (near.length < 1) continue;
          const chosen = [mus, ...near.slice(0, def.maxPeople - 1)];
          const form = pickFormation(world, pt, sceneId, chosen.length, fOpts({ preferFrontOf: pt.building ?? null, radius: 3 }));
          if (!form) continue;
          return {
            id: sceneId,
            anchor: form.anchor,
            spots: form.spots,
            isPlaza: form.isPlaza,
            building: pt.building ?? null,
            placeName: form.isPlaza ? 'Kasaba Meydanı' : (pt.placeName ?? 'Sokak Köşesi'),
            members: chosen.map((c, i) => ({
              c,
              role: i === 0 ? 'musician' : hasTrait(c, 'introvert') ? 'introvert' : hasTrait(c, 'grumpy') ? 'grumpy' : 'listener',
            })),
            fitBonus: 6 + chosen.length * 2,
          };
        }
      }
      return null;
    }

    case 'neigh_bread_gift': {
      if ((state.resources?.bread ?? 0) <= 0 || ctx.storm || ctx.hour < 7 || ctx.hour >= 21 || adults.length < 2) return null;
      const given = state.mahalle?.bread ?? [];
      if (given.some(([, d]) => d === ctx.day)) return null; // kasabada günde en çok bir kez
      const newcomers = adults.filter((c) => isNewArrival(c, ctx.day) && !given.some(([id]) => id === c.id));
      if (!newcomers.length) return null;
      const pathCap = forceScene ? 40 : R.maxPathTiles + 4;
      for (const target of newcomers.sort((a, b) => a.id - b.id)) {
        const home = target.homeId ? world.getBuilding(target.homeId) : null;
        const pts = [];
        if (home && isUsable(home)) {
          pts.push({
            x: home.tileX + Math.floor((home.definition?.size?.w ?? 1) / 2),
            y: home.tileY + (home.definition?.size?.h ?? 1) + 1,
            building: home,
            placeName: `${home.name} önü`,
          });
        }
        pts.push({ x: target.tileX, y: target.tileY, building: null, placeName: 'Sokak Arası' });
        for (const pt of pts) {
          const tPath = world.findPath({ x: target.tileX, y: target.tileY }, pt);
          if (!tPath || tPath.length > pathCap) continue;
          const givers = sortReachable(
            world,
            adults.filter((c) => c.id !== target.id && !isNewArrival(c, ctx.day)), // ekmeği yeni gelen götürmez
            pt,
            (c) => (hasTrait(c, 'cheerful') || hasTrait(c, 'socialButterfly') || hasTrait(c, 'glutton') ? 4 : 0),
            def.maxPeople - 1,
          );
          if (givers.length < 1) continue;
          const maxChosen = [givers[0], target, ...givers.slice(1, def.maxPeople - 1)];
          for (let n = maxChosen.length; n >= def.minPeople; n--) {
            const chosen = maxChosen.slice(0, n);
            const form = pickFormation(world, pt, sceneId, chosen.length, fOpts({ preferFrontOf: pt.building, radius: 3 }));
            if (!form) continue;
            return {
              id: sceneId,
              anchor: form.anchor,
              spots: form.spots,
              isPlaza: form.isPlaza,
              building: pt.building,
              placeName: form.isPlaza ? 'Kasaba Meydanı' : pt.placeName,
              extra: target.name,
              members: chosen.map((c, i) => ({ c, role: i === 0 ? 'giver' : i === 1 ? 'newcomer' : 'helper' })),
              fitBonus: 8,
            };
          }
        }
      }
      return null;
    }

    case 'neigh_soup_sick': {
      if (ctx.storm || ctx.hour < 7 || ctx.hour >= 21 || adults.length < 2) return null;
      const sickList = world.characters.filter((c) => !c.role && !c.away && (c.illness || c.isInjured) && c.homeId !== null);
      for (const sick of sickList) {
        const home = world.getBuilding(sick.homeId);
        if (!home || !isUsable(home)) continue;
        // Tam kapının önü (h + 0 -> ilk açık karo kapının hemen önü)
        const pt = { x: home.tileX + Math.floor((home.definition?.size?.w ?? 1) / 2), y: home.tileY + (home.definition?.size?.h ?? 1) };
        const carers = sortReachable(
          world,
          adults.filter((c) => c.id !== sick.id),
          pt,
          (c) => (getFriendship(state, c, sick) >= 20 ? 5 : hasTrait(c, 'cheerful') || c.lifeStage === 'elder' ? 3 : 0),
          def.maxPeople,
        );
        if (carers.length < 2) continue;
        const chosen = carers.slice(0, def.maxPeople);
        const form = pickFormation(world, pt, sceneId, chosen.length, fOpts({ preferFrontOf: home, radius: 2 }));
        if (!form) continue;
        return {
          id: sceneId,
          anchor: form.anchor,
          spots: form.spots,
          isPlaza: form.isPlaza,
          building: home,
          placeName: `${home.name} kapısı`,
          extra: sick.name,
          targetCharId: sick.id,
          members: chosen.map((c, i) => ({ c, role: i === 0 ? 'carrier' : 'helper' })),
          fitBonus: 9,
        };
      }
      return null;
    }

    case 'neigh_masterwork': {
      if (ctx.storm || ctx.hour < 8 || ctx.hour >= 21 || free.length < 2) return null;
      const items = state.masterworks?.items ?? [];
      if (!items.length) return null;
      const freeById = new Map(adults.map((c) => [c.id, c]));
      const shownIds = new Set(env.shownMasterworkIds ?? []);
      // Yalnızca son 3 günde yapılmış ve daha önce gösterilmemiş eserlerle açılır
      const sorted = [...items]
        .filter((it) => it && ctx.day - (it.day ?? 0) >= 0 && ctx.day - (it.day ?? 0) <= 3 && !shownIds.has(it.id))
        .sort((a, b) => (b.day ?? 0) - (a.day ?? 0) || (b.id ?? 0) - (a.id ?? 0));
      for (const item of sorted) {
        const maker = freeById.get(item.makerId);
        if (!maker) continue;
        const pathCap = forceScene ? 32 : R.maxPathTiles + 2;
        const anchors = [
          { x: maker.tileX, y: maker.tileY, placeName: 'Atölye Önü' },
          ...collectDiverseAnchors(world, free, { day: ctx.day, salt, riverAnchors }).slice(0, 8),
        ];
        for (const pt of anchors) {
          const mPath = world.findPath({ x: maker.tileX, y: maker.tileY }, pt);
          if (!mPath || mPath.length > pathCap) continue;
          const near = sortReachable(world, free.filter((c) => c.id !== maker.id), pt, (c) => (hasTrait(c, 'ambitious') || hasTrait(c, 'cheerful') ? 3 : 0), def.maxPeople - 1);
          if (near.length < 1) continue;
          for (let n = Math.min(def.maxPeople - 1, near.length); n >= 1; n--) {
            const chosen = [maker, ...near.slice(0, n)];
            const form = pickFormation(world, pt, sceneId, chosen.length, fOpts({ preferFrontOf: pt.building ?? null, radius: 3 }));
            if (!form) continue;
            const pieceName = MASTERPIECES[item.type]?.name ?? 'usta işi eser';
            return {
              id: sceneId,
              anchor: form.anchor,
              spots: form.spots,
              isPlaza: form.isPlaza,
              building: pt.building ?? null,
              placeName: form.isPlaza ? 'Kasaba Meydanı' : (pt.placeName ?? 'Atölye Önü'),
              extra: pieceName,
              masterworkId: item.id,
              members: chosen.map((c, i) => ({ c, role: i === 0 ? 'maker' : hasTrait(c, 'introvert') ? 'introvert' : 'admirer' })),
              fitBonus: 7 + chosen.length,
            };
          }
        }
      }
      return null;
    }

    case 'neigh_stargaze': {
      if (!ctx.clearNight || adults.length < 2) return null;
      const extraAnchors = [...world.getCompleted('observatoryTerrace'), ...world.getCompleted('viewpoint')]
        .filter(isUsable)
        .map((b) => ({ x: b.tileX + 1, y: b.tileY + (b.definition?.size?.h ?? 1) + 1, placeName: b.name, building: b }));
      return pickOpenSpot(
        def.minPeople,
        def.maxPeople,
        adults,
        (c, i) => (i === 0 ? 'spotter' : hasTrait(c, 'introvert') ? 'introvert' : 'gazer'),
        (c) => (hasTrait(c, 'natureLover') || c.quirk === 'stargazer' ? 5 : hasTrait(c, 'introvert') ? 3 : 0),
        extraAnchors,
      );
    }

    case 'neigh_reconcile': {
      if (ctx.storm || ctx.hour < 8 || ctx.hour >= 22 || adults.length < 3 || !env.conflicts) return null;
      const pathCap = forceScene ? 42 : R.maxPathTiles + 6;
      for (let i = 0; i < adults.length; i++) {
        for (let j = i + 1; j < adults.length; j++) {
          const a = adults[i];
          const b = adults[j];
          if (!env.conflicts.canReconcile(a, b)) continue;
          const mediators = adults.filter((m) => m.id !== a.id && m.id !== b.id && (
            m.lifeStage === 'elder'
            || (getFriendship(state, m, a) >= 15 && getFriendship(state, m, b) >= 15)
          ));
          if (!mediators.length) continue;
          const mid = { x: Math.round((a.tileX + b.tileX) / 2), y: Math.round((a.tileY + b.tileY) / 2) };
          const orderedMeds = [...mediators].sort((x, y) => {
            const dx = Math.hypot(x.tileX - mid.x, x.tileY - mid.y);
            const dy = Math.hypot(y.tileX - mid.x, y.tileY - mid.y);
            const sx = (x.lifeStage === 'elder' ? 8 : 0) + (getFriendship(state, x, a) + getFriendship(state, x, b)) * 0.25 - dx;
            const sy = (y.lifeStage === 'elder' ? 8 : 0) + (getFriendship(state, y, a) + getFriendship(state, y, b)) * 0.25 - dy;
            return sy - sx || x.id - y.id;
          });
          for (const med of orderedMeds) {
            const anchors = [
              { ...mid, placeName: 'Sokak Köşesi' },
              { x: med.tileX, y: med.tileY, placeName: 'Sokak Köşesi' },
              { x: a.tileX, y: a.tileY, placeName: 'Sokak Köşesi' },
              ...collectDiverseAnchors(world, [a, b, med], { day: ctx.day, salt, riverAnchors }).slice(0, 8),
            ];
            for (const pt of anchors) {
              const pa = world.findPath({ x: a.tileX, y: a.tileY }, pt);
              const pb = world.findPath({ x: b.tileX, y: b.tileY }, pt);
              const pm = world.findPath({ x: med.tileX, y: med.tileY }, pt);
              if (!pa || !pb || !pm || pa.length > pathCap || pb.length > pathCap || pm.length > pathCap) continue;
              const form = pickFormation(world, pt, sceneId, 3, fOpts({ preferFrontOf: pt.building ?? null, radius: 4 }));
              if (!form) continue;
              return {
                id: sceneId,
                anchor: form.anchor,
                spots: form.spots,
                isPlaza: form.isPlaza,
                building: pt.building ?? null,
                placeName: form.isPlaza ? 'Kasaba Meydanı' : (pt.placeName ?? 'Sokak Köşesi'),
                extra: med.name,
                // Diziliş sırası: 0 = sideA (-1,1), 1 = sideB (1,1), 2 = mediator (0,0)
                members: [
                  { c: a, role: 'sideA' },
                  { c: b, role: 'sideB' },
                  { c: med, role: 'mediator' },
                ],
                fitBonus: 14,
              };
            }
          }
        }
      }
      return null;
    }

    // --- Küçük aksilikler ---
    case 'mishap_spill': {
      if (ctx.heavyRain || ctx.storm || ctx.hour < 7 || ctx.hour >= 21 || free.length < 2) return null;
      const extraAnchors = [...world.getCompleted('market'), ...world.getCompleted('bakery')]
        .filter(isUsable)
        .map((b) => ({ x: b.tileX + 1, y: b.tileY + (b.definition?.size?.h ?? 1) + 1, placeName: `${b.name} önü`, building: b }));
      return pickOpenSpot(
        def.minPeople,
        def.maxPeople,
        free,
        (c, i) => (i === 0 ? 'carrier' : hasTrait(c, 'grumpy') ? 'grumpy' : 'helper'),
        (c) => (hasTrait(c, 'cheerful') || hasTrait(c, 'hardworking') ? 3 : 0),
        extraAnchors,
      );
    }

    case 'mishap_cat_stuck': {
      if (ctx.storm || ctx.hour < 7 || ctx.hour >= 21 || adults.length < 2) return null;
      // Nadirlik: kedi sahnesi kasabada en çok 4 günde bir, aynı kedi en çok haftada bir (forceScene hariç)
      const lastCatDay = env.lastSeenByType?.mishap_cat_stuck ?? state.mahalle?.last?.mishap_cat_stuck ?? null;
      if (!forceScene && lastCatDay !== null && ctx.day - lastCatDay < 4) return null;
      const catCooldown = env.lastCatDayById ?? {};
      const cats = (state.animals ?? []).filter((a) => (
        a.kind === 'cat' && a.visible && !a._mahalleId
        && (forceScene || catCooldown[a.id] === undefined || ctx.day - catCooldown[a.id] >= 7)
      ));
      if (!cats.length) return null;
      const perches = [...world.getCompleted('cabin'), ...world.getCompleted('oakTree'), ...world.getCompleted('pineTree'), ...world.getCompleted('cypressTree')].filter(isUsable);
      for (const cat of cats) {
        // Kediyi ışınlama yok: yalnızca kediye zaten yakın (<= catNearRadiusTiles) yapı/ağaç seçilir
        const nearPerches = perches
          .filter((b) => Math.hypot(b.tileX - cat.tileX, b.tileY - cat.tileY) <= (forceScene ? 30 : R.catNearRadiusTiles))
          .sort((a, b) => Math.hypot(a.tileX - cat.tileX, a.tileY - cat.tileY) - Math.hypot(b.tileX - cat.tileX, b.tileY - cat.tileY));
        for (const b of nearPerches.slice(0, 6)) {
          const pt = { x: b.tileX + Math.floor((b.definition?.size?.w ?? 1) / 2), y: b.tileY + (b.definition?.size?.h ?? 1) };
          const near = sortReachable(world, adults, pt, (c) => (hasTrait(c, 'natureLover') || hasTrait(c, 'cheerful') ? 4 : 0), def.maxPeople);
          if (near.length < 2) continue;
          const chosen = near.slice(0, def.maxPeople);
          const form = pickFormation(world, pt, sceneId, chosen.length, fOpts({ preferFrontOf: b, radius: 2 }));
          if (!form) continue;
          const isTree = b.type.endsWith('Tree');
          return {
            id: sceneId,
            anchor: form.anchor,
            spots: form.spots,
            isPlaza: form.isPlaza,
            building: b,
            placeName: isTree ? `${b.name} tepesi` : `${b.name} çatısı`,
            animal: cat,
            perchHeight: isTree ? 26 : 32,
            extra: cat.name || 'Tekir',
            members: chosen.map((c, i) => ({ c, role: i === 0 ? 'rescuer' : hasTrait(c, 'grumpy') ? 'grumpy' : 'helper' })),
            fitBonus: 9,
          };
        }
      }
      return null;
    }

    case 'mishap_escape_animal': {
      if (ctx.storm || ctx.hour < 7 || ctx.hour >= 19 || free.length < 2) return null;
      const pens = [...world.getCompleted('chickenCoop'), ...world.getCompleted('goatPen')].filter((b) => isUsable(b) && b.flock?.animals?.length > 0);
      if (!pens.length) return null;
      for (const pen of pens) {
        const animal = pen.flock.animals.find((s) => s.state !== 'inside' && !s._mahalleEscaped);
        if (!animal) continue;
        const pt = { x: pen.tileX + Math.floor((pen.definition?.size?.w ?? 2) / 2), y: pen.tileY + (pen.definition?.size?.h ?? 2) + 1 };
        const near = sortReachable(world, free, pt, (c) => (c.isChild ? 4 : hasTrait(c, 'cheerful') ? 3 : 0), def.maxPeople);
        if (near.length < 2) continue;
        const chosen = near.slice(0, def.maxPeople);
        const form = pickFormation(world, pt, sceneId, chosen.length, fOpts({ preferFrontOf: pen, radius: 3 }));
        if (!form) continue;
        const esc = buildEscapePath(world, pen, form.anchor);
        if (!esc.path || esc.path.length < 3) continue;
        const label = pen.type === 'chickenCoop' ? 'tavuk' : 'keçi';
        return {
          id: sceneId,
          anchor: form.anchor,
          spots: form.spots,
          isPlaza: form.isPlaza,
          building: pen,
          placeName: `${pen.name} önü`,
          flockRef: { buildingId: pen.id, speciesKey: pen.flock.speciesKey, animal },
          escapePath: esc.path,
          escapeGate: esc.gate,
          extra: label,
          members: chosen.map((c, i) => ({ c, role: i === 0 ? 'chaser' : 'helper' })),
          fitBonus: 8,
        };
      }
      return null;
    }

    case 'mishap_laundry_rain': {
      if (!ctx.rainOnly || ctx.storm || ctx.hour < 7 || ctx.hour >= 21 || adults.length < 2) return null;
      const cabins = world.getCompleted('cabin').filter(isUsable);
      const ordered = [...cabins].sort((a, b) => ((a.id * 3 + ctx.day * 7 + salt) % 19) - ((b.id * 3 + ctx.day * 7 + salt) % 19));
      return pickAtBuilding(
        ordered,
        def.minPeople,
        def.maxPeople,
        adults,
        (c, i) => (i === 0 ? 'owner' : hasTrait(c, 'grumpy') ? 'grumpy' : 'helper'),
        (c) => (hasTrait(c, 'hardworking') ? 4 : hasTrait(c, 'cheerful') ? 2 : 0),
      );
    }

    case 'mishap_wind_hat': {
      if (ctx.heavyRain || ctx.storm || ctx.hour < 7 || ctx.hour >= 21 || free.length < 2) return null;
      return pickOpenSpot(
        def.minPeople,
        def.maxPeople,
        free,
        (_c, i) => (i === 0 ? 'owner' : i === 1 ? 'catcher' : 'watcher'),
        (c) => (c.appearance?.hairStyle === 'hat' ? 5 : hasTrait(c, 'cheerful') ? 3 : 0),
      );
    }

    case 'mishap_same_bench': {
      if (ctx.raining || ctx.storm || ctx.hour < 7 || ctx.hour >= 22 || adults.length < 2) return null;
      // Bank boş olabilir ya da boştaki bir sakin oturuyordur (o zaman yanına biri daha gelir).
      // Oturanlar rahat görünmeli: ağaç / çatı arkasında kalan bank seçilmez.
      const benches = world.buildings.filter((b) => BENCH_BUILDING_TYPES.has(b.type) && isUsable(b) && (env.benchCover?.(b) ?? 0) < 0.15);
      if (!benches.length) return null;
      const ordered = benches.sort((a, b) => ((a.id * 7 + ctx.day * 5 + salt) % 23) - ((b.id * 7 + ctx.day * 5 + salt) % 23));
      for (const b of ordered) {
        const owners = world.getSpots(b).map((s) => world.reservations.get(world.spotKey(s.x, s.y))).filter((id) => id !== undefined);
        const sitter = owners.length ? adults.find((c) => c.id === owners[0]) : null;
        if (owners.length && !sitter) continue;
        // İki yaklaşma karosu: önü, yanları ya da arkası (ikisi de oturunca bankın üstüne geçer)
        const w = b.definition?.size?.w ?? 1;
        const h = b.definition?.size?.h ?? 1;
        const open = [[0, h], [-1, 0], [w, 0], [0, -1], [1, h]]
          .map(([dx, dy]) => ({ x: b.tileX + dx, y: b.tileY + dy }))
          .filter((t) => world.map.isWalkable(t.x, t.y) && world.isReachable(t.x, t.y) && !usedTiles?.has(`${t.x},${t.y}`));
        const pt = open[0];
        const other = open.find((t) => pt && !hasVerticalOcclusion([pt, t]) && t !== pt);
        if (!pt || !other || !farFromActive(pt, activeScenes)) continue;
        const inPlaza = isPlazaTile(world, pt.x, pt.y);
        if (inPlaza && !plazaAllowedToday(plazaToday, startedToday, forceScene)) continue;
        if (!forceScene && spotUsesToday(pt.x, pt.y, spotUsageToday) >= R.maxPerSpotPerDay) continue;
        const near = sortReachable(world, adults.filter((c) => c !== sitter), pt,
          (c) => (hasTrait(c, 'cheerful') || hasTrait(c, 'socialButterfly') ? 3 : 0), 2, recRad, recPath);
        const chosen = (sitter ? [sitter, ...near] : near).slice(0, 2);
        if (chosen.length < 2) continue;
        const form = { anchor: pt, spots: [pt, other], isPlaza: inPlaza };
        return {
          id: sceneId,
          anchor: form.anchor,
          spots: form.spots,
          isPlaza: form.isPlaza,
          building: b,
          placeName: b.name,
          seats: benchSeats(b),
          members: chosen.map((c, idx) => ({ c, role: idx === 0 ? 'first' : 'second' })),
          fitBonus: chosen.reduce((s, c) => s + (hasTrait(c, 'cheerful') || hasTrait(c, 'socialButterfly') ? 3 : 0), 0) + (form.isPlaza ? 0 : 3),
        };
      }
      return null;
    }

    default:
      return null;
  }
}

/** Olası tüm sahneler arasından kuralla en iyi adayı seçer (zar çekmez). */
export function selectBestMahalleScene(sceneIds, env) {
  const { state, ctx, typeCountToday, lastSeenByType, salt = 0 } = env;
  let best = null;
  let bestScore = -Infinity;
  for (const id of sceneIds) {
    const def = MAHALLE_SCENES[id];
    if (!def) continue;
    const todayCount = typeCountToday.get(id) ?? 0;
    if (todayCount >= R.maxPerTypePerDay) continue;
    const cand = evaluateMahalleScene(id, env);
    if (!cand) continue;
    const lastSeenDay = lastSeenByType[id] ?? state.mahalle?.last?.[id] ?? null;
    const sc = scoreCandidate(id, {
      lastSeenDay,
      day: ctx.day,
      typeCountToday: todayCount,
      fitBonus: cand.fitBonus ?? 0,
      rareBonus: def.rare ? 14 : 0,
      salt,
    });
    if (sc > bestScore) {
      bestScore = sc;
      best = cand;
    }
  }
  return best;
}

/** İki kişinin arkadaşlık puanını güvenli okur. */
export function bondBetween(state, a, b) {
  return getFriendship(state, a, b);
}

/** Kayıttan gelen state.mahalle verisini temizler (eski kayıtlarda null). */
export function sanitizeMahalle(data, aliveIds = null, currentDay = null) {
  if (!data || typeof data !== 'object') return null;
  const hasAlive = aliveIds instanceof Set;
  const last = {};
  if (data.last && typeof data.last === 'object') {
    for (const [k, d] of Object.entries(data.last)) {
      if (!MAHALLE_SCENES[k]) continue;
      const dn = Math.floor(Number(d));
      if (dn >= 1) last[k] = dn;
    }
  }
  const recent = [];
  if (Array.isArray(data.recent)) {
    for (const r of data.recent) {
      if (!r || typeof r !== 'object' || !MAHALLE_SCENES[r.k]) continue;
      const d = Math.floor(Number(r.d));
      const h = Math.max(0, Math.min(23, Math.floor(Number(r.h) || 0)));
      if (!(d >= 1)) continue;
      if (Number.isFinite(currentDay) && currentDay - d > R.recentExpireDays) continue;
      const who = Array.isArray(r.who)
        ? [...new Set(r.who.map(Number).filter((id) => Number.isInteger(id) && id > 0 && (!hasAlive || aliveIds.has(id))))].slice(0, 6)
        : [];
      const seen = Array.isArray(r.seen)
        ? [...new Set(r.seen.map(Number).filter((id) => Number.isInteger(id) && id > 0 && (!hasAlive || aliveIds.has(id))))].slice(0, 12)
        : [];
      const names = Array.isArray(r.names)
        ? r.names.filter((n) => typeof n === 'string' && n).map((n) => n.slice(0, 18)).slice(0, 3)
        : [];
      const entry = { k: r.k, d, h, who, seen, names };
      if (typeof r.extra === 'string' && r.extra) entry.extra = r.extra.slice(0, 22);
      recent.push(entry);
    }
  }
  const bread = cleanBread(data.bread, currentDay, hasAlive ? aliveIds : null);
  return fitMahalleBytes({ last, recent: recent.slice(-R.recentKeep), bread });
}

/** Kayıt boyutunu R.saveMaxBytes (<= 0,5 KB) altında tutar; boşsa null. */
export function fitMahalleBytes(store) {
  if (!store) return null;
  const copy = {
    last: { ...(store.last ?? {}) },
    recent: (store.recent ?? []).slice(-R.recentKeep).map((r) => ({ ...r, who: [...(r.who ?? [])], seen: [...(r.seen ?? [])], names: [...(r.names ?? [])] })),
  };
  if (store.bread?.length) copy.bread = store.bread.slice(-R.breadNewcomerDays).map((e) => [...e]);
  const hasAny = () => Object.keys(copy.last).length > 0 || copy.recent.length > 0 || Boolean(copy.bread);
  if (!hasAny()) return null;
  const sizeOf = () => JSON.stringify(copy).length;
  while (sizeOf() > R.saveMaxBytes && copy.recent.length > 0) {
    const oldest = copy.recent[0];
    if (oldest.seen.length > 4) oldest.seen = oldest.seen.slice(0, 4);
    else copy.recent.shift();
  }
  if (sizeOf() > R.saveMaxBytes) {
    const entries = Object.entries(copy.last).sort((a, b) => b[1] - a[1]);
    while (entries.length > 0 && sizeOf() > R.saveMaxBytes) {
      const [k] = entries.pop();
      delete copy.last[k];
    }
  }
  return hasAny() ? copy : null;
}

/** Kayda yazmadan önce temiz ve <= 0,5 KB kopya döndürür. */
export function pruneMahalleForSave(mahalle, characters, currentDay) {
  if (!mahalle) return null;
  const alive = new Set((characters ?? []).map((c) => c.id));
  return sanitizeMahalle(mahalle, alive, currentDay);
}

export { BENCH_BUILDING_TYPES };
