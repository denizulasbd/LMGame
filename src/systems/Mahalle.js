// (56) Mahalle Hayatı SAF kural motoru: durum değiştirmez, zar çekmez.
// Sahne şartları, boş zaman hesabı, kurala dayalı seçim, görünür yer bulma ve kayıt temizliği (≤ 0,5 KB).
import { MAHALLE_RULES as R, MAHALLE_SCENES, FREE_LEISURE_ACTIVITIES, BENCH_BUILDING_TYPES } from '../data/mahalle.js';
import { MASTERPIECES } from '../data/masterpieces.js';
import { NEEDS, WORK_HOURS } from '../data/characters.js';
import { seasonOf } from '../data/seasons.js';
import { isRainActive } from '../data/weather.js';
import { isBedtime, isWorkHours } from '../ai/TraitProfile.js';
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
  const gatherSec = R.gatherMaxSeconds[spd] ?? 6.5;
  const mainSec = R.mainSeconds[spd] ?? 10.8;
  const closeSec = R.closeSeconds[spd] ?? 2.2;
  return Math.ceil((gatherSec * 0.65 + mainSec + closeSec) * minPerSec) + R.freeBufferMinutes;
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

/** Sakinin şu an acil ihtiyaç, uyku ya da mesai başlamadan önce sahip olduğu tahmini boş oyun dakikası. */
export function freeMinutesOf(c, hour, cold = false) {
  if (!c || !c.profile) return 0;
  if (isBedtime(c.profile, hour)) return 0;

  // Uyku saatine kalan dakika
  const wake = c.profile.schedule?.wake ?? 6.5;
  const bed = c.profile.schedule?.bedtime ?? 22;
  const hNorm = hour < wake ? hour + 24 : hour;
  const bedNorm = bed < wake ? bed + 24 : bed;
  const toBed = Math.max(0, (bedNorm - hNorm) * 60);

  // Mesai saatine kalan dakika (çocuk ve emekli mesaiye tabi değil; çalışan yaştaki yetişkin mesai saatinde sahneye çekilmez)
  let toWork = Infinity;
  if (!c.isChild && !c.retired) {
    if (isWorkHours(hour)) {
      toWork = 0;
    } else if (hour < WORK_HOURS.start) {
      toWork = (WORK_HOURS.start - hour) * 60;
    } else {
      toWork = (24 - hour + WORK_HOURS.start) * 60;
    }
  }

  // Acil açlık / enerji eşiğine kadar tahmini dakika (Brain.hasUrgentNeed threshold - 5'te keser; kışın soğukta enerji 1.5x hızla iner)
  const hUrgent = (c.profile.thresholds?.hunger ?? 35) - 5;
  const hRate = (NEEDS.hunger.decayPerHour * (c.profile.decay?.hunger ?? 1)) / 60;
  const toHunger = Math.max(0, ((c.needs?.hunger ?? 100) - (hUrgent + R.needBufferPoints)) / Math.max(0.01, hRate));

  const eUrgent = (c.profile.thresholds?.energy ?? 22) - 5;
  const eRate = (NEEDS.energy.decayPerHour * (c.profile.decay?.energy ?? 1) * (cold ? 1.5 : 1)) / 60;
  const toEnergy = Math.max(0, ((c.needs?.energy ?? 100) - (eUrgent + R.needBufferPoints)) / Math.max(0.01, eRate));

  return Math.min(toBed, toWork, toHunger, toEnergy);
}

/** Sakin şu an bir mahalle sahnesine katılabilir mi (yalnızca boş zamanda; iş/uyku/yemek/tedavi/yas/sefer/kriz bölünmez)? */
export function isEligibleForMahalle(state, c, hour, needMin, personCountToday = 0) {
  if (!c || c.role || !c.visible || c.away || c.isSleeping || c.emigrating) return false;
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

/** Sakinin sahnedeki kişilik rolü (Bölüm 5). */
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
  const snow = raining && Boolean(season.cold);
  const cold = Boolean(state?.heating?.cold || season.cold);
  const hour = state?.time?.hour ?? 12;
  const now = state?.totalMinutes ?? 0;
  const afterRain = !snow && !cold && (
    (raining && !storm)
    || (Number.isFinite(lastRainAt) && now >= lastRainAt && now - lastRainAt <= R.puddleAfterRainMinutes)
  );
  const clearNight = (hour >= 20 || hour < 5) && !raining && !storm && wt !== 'mist' && (state?.weather?.cloud ?? 0) < 0.45;
  return {
    season: season.key,
    winter: season.key === 'winter',
    cold,
    wt,
    raining,
    rainOnly: raining && !season.cold,
    storm,
    snow,
    noRain: !raining && !storm,
    afterRain,
    clearNight,
    hour,
    day: state?.time?.day ?? 1,
    now,
  };
}

/**
 * Bir yapının önündeki görünür ve yolu tıkamayan sahne karolarını seçer.
 * cover: Map "x,y" -> 0..1 (CoverMap), usedTiles: Set "x,y", doorTiles: Set "x,y".
 */
export function pickVisibleCluster(world, center, count, { cover, usedTiles, doorTiles, maxCover = R.coverThreshold, radius = 4, preferFrontOf = null } = {}) {
  const candidates = [];
  const cx = center.x;
  const cy = center.y;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (!isOpen(world, x, y)) continue;
      const k = `${x},${y}`;
      if (usedTiles?.has(k) || world.isReserved(x, y)) continue;
      const cov = cover?.get(k) ?? 0;
      if (cov >= maxCover) continue;
      // Dar geçitleri tıkama: en az 2 açık komşusu olsun
      let openN = 0;
      if (isOpen(world, x + 1, y)) openN++;
      if (isOpen(world, x - 1, y)) openN++;
      if (isOpen(world, x, y + 1)) openN++;
      if (isOpen(world, x, y - 1)) openN++;
      if (openN < 2) continue;

      const isDoor = doorTiles?.has(k) ? 1 : 0;
      const dist = Math.hypot(x - cx, y - cy);
      let score = dist * 1.1 + cov * 12 + isDoor * 3.5;
      if (preferFrontOf) {
        const box = boxOf(preferFrontOf);
        if (y < box.y + box.h) score += 5; // yapının arkasına değil önüne
      }
      candidates.push({ x, y, k, cov, dist, score });
    }
  }
  if (candidates.length < count) return null;
  candidates.sort((a, b) => a.score - b.score || a.y - b.y || a.x - b.x);

  // İlk karodan itibaren birbirine 1..3 karo yakın (dağılmamış ama üst üste binmeyen) küme seç
  const anchor = candidates[0];
  const picked = [anchor];
  const pickedSet = new Set([anchor.k]);
  for (let i = 1; i < candidates.length && picked.length < count; i++) {
    const t = candidates[i];
    if (pickedSet.has(t.k)) continue;
    const dAnchor = Math.hypot(t.x - anchor.x, t.y - anchor.y);
    if (dAnchor > 3.6) continue;
    picked.push(t);
    pickedSet.add(t.k);
  }
  if (picked.length < count) return null;
  return { anchor: { x: anchor.x, y: anchor.y }, spots: picked.map((t) => ({ x: t.x, y: t.y })) };
}

/** İki sahne merkezi birbirinden yeterince uzak mı? */
export function farFromActive(anchor, activeScenes) {
  for (const s of activeScenes) {
    if (!s.anchor) continue;
    if (Math.hypot(anchor.x - s.anchor.x, anchor.y - s.anchor.y) < R.minSceneGapTiles) return false;
  }
  return true;
}

/** Merkez noktasına en yakın, mesafe içindeki adayları sıralar (kuralla, zarsız). */
export function sortNearby(list, anchor, scorer = null) {
  return [...list]
    .map((c) => {
      const d = Math.hypot(c.tileX - anchor.x, c.tileY - anchor.y);
      const bonus = scorer ? scorer(c) : 0;
      return { c, d, rank: d - bonus };
    })
    .filter((x) => x.d <= R.recruitRadiusTiles)
    .sort((a, b) => a.rank - b.rank || a.c.id - b.c.id)
    .map((x) => x.c);
}

/** Aday sahnenin öncelik puanı: en uzun süredir görülmeyen + kişilere uygunluk (zarsız). */
export function scoreCandidate(sceneId, { lastSeenDay, day, typeCountToday, fitBonus = 0, rareBonus = 0, salt = 0 }) {
  const unseenDays = lastSeenDay === undefined || lastSeenDay === null ? 99 : Math.max(0, day - lastSeenDay);
  const unseenScore = Math.min(30, unseenDays) * 10;
  const repeatPenalty = typeCountToday * 35;
  // Eşitlikleri kararlı, zar olmadan kır
  const tie = ((salt * 13 + sceneId.length * 7) % 11) * 0.1;
  return unseenScore - repeatPenalty + fitBonus + rareBonus + tie;
}

/**
 * Tek bir sahne türünün şu anki oyun durumunda açılıp açılamayacağını değerlendirir.
 * Şartı uymuyorsa null; uyuyorsa { id, anchor, building?, animal?, extra?, members: [{ c, role }], fitBonus } döndürür.
 */
export function evaluateMahalleScene(sceneId, env) {
  const def = MAHALLE_SCENES[sceneId];
  if (!def) return null;
  const { state, world, ctx, free, activeScenes, cover, usedTiles, doorTiles } = env;
  const adults = free.filter((c) => !c.isChild);
  const kids = free.filter((c) => c.isChild);

  // Yardımcı: bir bina listesinden aktif sahnelere uzak, önünde görünür küme bulunan ilk uygun yeri seç
  const pickAtBuilding = (buildings, minP, maxP, pool, roleFn, scorerFn, anchorOffset = (b) => ({ x: b.tileX + Math.floor((b.definition?.size?.w ?? 1) / 2), y: b.tileY + (b.definition?.size?.h ?? 1) })) => {
    for (const b of buildings) {
      if (!isUsable(b)) continue;
      const pt = anchorOffset(b);
      if (!farFromActive(pt, activeScenes)) continue;
      const near = sortNearby(pool, pt, scorerFn);
      if (near.length < minP) continue;
      const chosen = near.slice(0, maxP);
      const cluster = pickVisibleCluster(world, pt, chosen.length, { cover, usedTiles, doorTiles, preferFrontOf: b });
      if (!cluster || !farFromActive(cluster.anchor, activeScenes)) continue;
      return {
        id: sceneId,
        anchor: cluster.anchor,
        spots: cluster.spots,
        building: b,
        members: chosen.map((c, idx) => ({ c, role: roleFn(c, idx, b) })),
        fitBonus: chosen.reduce((s, c) => s + (scorerFn ? Math.max(0, scorerFn(c)) : 0), 0),
      };
    }
    return null;
  };

  // Yardımcı: açık meydan / kasaba köşesinde sahne kur
  const pickOpenSpot = (minP, maxP, pool, roleFn, scorerFn, extraAnchors = []) => {
    const plaza = world.landmarks?.plaza;
    const anchors = [...extraAnchors];
    if (plaza) {
      anchors.push(
        { x: plaza.centerX, y: plaza.centerY + 2 },
        { x: plaza.centerX + 4, y: plaza.centerY },
        { x: plaza.centerX - 4, y: plaza.centerY },
        { x: plaza.centerX, y: plaza.centerY - 3 },
      );
    }
    // Katılımcıların yoğun olduğu bölgeleri de aday yap
    for (const c of pool.slice(0, 6)) anchors.push({ x: c.tileX, y: c.tileY });

    for (const pt of anchors) {
      if (!farFromActive(pt, activeScenes)) continue;
      const near = sortNearby(pool, pt, scorerFn);
      if (near.length < minP) continue;
      const chosen = near.slice(0, maxP);
      const cluster = pickVisibleCluster(world, pt, chosen.length, { cover, usedTiles, doorTiles, radius: 5 });
      if (!cluster || !farFromActive(cluster.anchor, activeScenes)) continue;
      return {
        id: sceneId,
        anchor: cluster.anchor,
        spots: cluster.spots,
        members: chosen.map((c, idx) => ({ c, role: roleFn(c, idx) })),
        fitBonus: chosen.reduce((s, c) => s + (scorerFn ? Math.max(0, scorerFn(c)) : 0), 0),
      };
    }
    return null;
  };

  // Yardımcı: çocuk oyununa isteğe bağlı bir izleyici yetişkin ekle (gülebilir ya da huysuzsa söylenebilir)
  const withWatcher = (cand) => {
    if (!cand || cand.members.length >= def.maxPeople) return cand;
    const usedIds = new Set(cand.members.map((m) => m.c.id));
    const watcher = sortNearby(
      adults.filter((a) => !usedIds.has(a.id)),
      cand.anchor,
      (a) => (a.lifeStage === 'elder' ? 5 : hasTrait(a, 'cheerful') ? 3 : hasTrait(a, 'grumpy') ? 2 : 0),
    )[0];
    if (!watcher) return cand;
    const extraCluster = pickVisibleCluster(world, cand.anchor, cand.members.length + 1, { cover, usedTiles, doorTiles, radius: 5 });
    if (!extraCluster) return cand;
    return {
      ...cand,
      spots: extraCluster.spots,
      members: [...cand.members, { c: watcher, role: hasTrait(watcher, 'grumpy') ? 'grumpy' : 'watcher' }],
      fitBonus: (cand.fitBonus ?? 0) + 2,
    };
  };

  switch (sceneId) {
    // --- Bölüm 2: Çocuklar ve oyunlar (kasabada çocuk yoksa hiçbiri açılmaz) ---
    case 'kids_hopscotch': {
      if (kids.length < 2 || !ctx.noRain || ctx.cold || ctx.hour < 7 || ctx.hour >= 19) return null;
      const cand = pickOpenSpot(2, Math.min(3, kids.length), kids, (c, i) => (i === 0 ? 'hopper' : 'kid'), () => 4);
      return withWatcher(cand);
    }

    case 'kids_hide': {
      if (kids.length < 2 || ctx.storm || ctx.hour < 7 || ctx.hour >= 19) return null;
      const cand = pickOpenSpot(2, Math.min(4, kids.length), kids, (c, i) => (i === 0 ? 'seeker' : 'hider'), () => 4);
      if (!cand) return null;
      // Saklanma karoları: merkezden 2-4 karo uzakta, hâlâ görünür (CoverMap < 0.28)
      const hideCluster = pickVisibleCluster(world, cand.anchor, cand.members.length, { cover, usedTiles, doorTiles, maxCover: R.hideCoverThreshold, radius: 5 });
      if (hideCluster) cand.spots = hideCluster.spots;
      return withWatcher(cand);
    }

    case 'kids_tag': {
      if (kids.length < 2 || ctx.storm || ctx.hour < 7 || ctx.hour >= 19) return null;
      const cand = pickOpenSpot(2, Math.min(4, kids.length), kids, (c, i) => (i === 0 ? 'chaser' : 'runner'), () => 4);
      return withWatcher(cand);
    }

    case 'kids_jumprope': {
      if (kids.length < 2 || !ctx.noRain || ctx.cold || ctx.hour < 7 || ctx.hour >= 19) return null;
      // 3+ çocuk, ya da 2 çocuk + yakındaki boş yetişkin (yoksa 2 çocuk sırayla atlar)
      const pool = kids.length >= 3 ? kids : [...kids, ...adults];
      const cand = pickOpenSpot(2, Math.min(4, pool.length), pool, (c, i) => (i === 0 ? 'jumper' : i === 1 ? 'turner' : i === 2 ? 'turner' : 'kid'), (c) => (c.isChild ? 8 : hasTrait(c, 'cheerful') || hasTrait(c, 'socialButterfly') || c.lifeStage === 'elder' ? 3 : 0));
      if (!cand || cand.members.filter((m) => m.c.isChild).length < 2) return null;
      return withWatcher(cand);
    }

    case 'kids_kite': {
      if (kids.length < 1 || !ctx.noRain || ctx.hour < 8 || ctx.hour >= 18) return null;
      const pool = kids.length >= 2 ? kids : [...kids, ...adults.filter((a) => hasTrait(a, 'natureLover') || hasTrait(a, 'cheerful') || a.lifeStage === 'elder')];
      if (pool.length < 2) return null;
      const cand = pickOpenSpot(2, Math.min(3, pool.length), pool, (c, i) => (i === 0 ? 'flyer' : c.isChild ? 'kid' : 'watcher'), (c) => (c.isChild ? 6 : 2));
      if (!cand || !cand.members.some((m) => m.c.isChild)) return null;
      // İlk rol her zaman bir çocuk olsun
      if (!cand.members[0].c.isChild) {
        const ki = cand.members.findIndex((m) => m.c.isChild);
        if (ki > 0) {
          cand.members[0].role = 'watcher';
          cand.members[ki].role = 'flyer';
        }
      }
      return withWatcher(cand);
    }

    case 'kids_puddles': {
      if (kids.length < 2 || !ctx.afterRain || ctx.cold || ctx.hour < 7 || ctx.hour >= 19) return null;
      const cand = pickOpenSpot(2, Math.min(3, kids.length), kids, (c, i) => (i === 0 ? 'splasher' : 'kid'), () => 5);
      return withWatcher(cand);
    }

    case 'kids_snow': {
      if (kids.length < 2 || !ctx.winter || ctx.storm || ctx.hour < 8 || ctx.hour >= 18) return null;
      const cand = pickOpenSpot(2, Math.min(4, kids.length), kids, (c, i) => (i < 2 ? 'builder' : 'kid'), () => 6);
      return withWatcher(cand);
    }

    case 'kids_story': {
      if (kids.length < 1 || ctx.storm || ctx.hour < 8 || ctx.hour >= 20) return null;
      const tellers = adults.filter((a) => a.lifeStage === 'elder' || a.quirk === 'bookworm' || hasTrait(a, 'cheerful'));
      if (tellers.length < 1) return null;
      const teller = [...tellers].sort((a, b) => (b.lifeStage === 'elder' ? 1 : 0) - (a.lifeStage === 'elder' ? 1 : 0) || a.id - b.id)[0];
      const nearKids = sortNearby(kids, { x: teller.tileX, y: teller.tileY });
      if (nearKids.length < 1) return null;
      const chosenKids = nearKids.slice(0, 4);
      const allMembers = [{ c: teller, role: 'teller' }, ...chosenKids.map((k) => ({ c: k, role: 'kid' }))];
      const cluster = pickVisibleCluster(world, { x: teller.tileX, y: teller.tileY }, allMembers.length, { cover, usedTiles, doorTiles, radius: 5 })
        ?? (world.landmarks?.plaza ? pickVisibleCluster(world, { x: world.landmarks.plaza.centerX, y: world.landmarks.plaza.centerY + 2 }, allMembers.length, { cover, usedTiles, doorTiles, radius: 5 }) : null);
      if (!cluster || !farFromActive(cluster.anchor, activeScenes)) return null;
      return withWatcher({
        id: sceneId,
        anchor: cluster.anchor,
        spots: cluster.spots,
        members: allMembers,
        fitBonus: 5 + chosenKids.length * 2 + (teller.lifeStage === 'elder' ? 4 : 0),
      });
    }

    case 'neigh_porch_tea': {
      if (!ctx.noRain || ctx.hour < 7 || ctx.hour >= 21 || adults.length < 2) return null;
      const cabins = world.getCompleted('cabin').filter((b) => isUsable(b));
      // Ev sahibi boşta olan evler öne geçsin
      const ordered = [...cabins].sort((a, b) => {
        const ha = adults.some((c) => c.homeId === a.id) ? 0 : 1;
        const hb = adults.some((c) => c.homeId === b.id) ? 0 : 1;
        return ha - hb || ((a.id + ctx.day * 7) % 19) - ((b.id + ctx.day * 7) % 19);
      });
      return pickAtBuilding(
        ordered,
        def.minPeople,
        def.maxPeople,
        adults,
        (c, i, b) => (i === 0 || c.homeId === b.id ? 'host' : hasTrait(c, 'introvert') ? 'introvert' : 'guest'),
        (c) => (hasTrait(c, 'socialButterfly') ? 4 : hasTrait(c, 'glutton') ? 3 : hasTrait(c, 'cheerful') ? 2 : 0),
      );
    }

    case 'neigh_sweep': {
      if (!ctx.noRain || ctx.hour < 7 || ctx.hour >= 19 || adults.length < 2) return null;
      const targets = [...world.getCompleted('cabin'), ...world.getCompleted('inn'), ...world.getCompleted('fountain')].filter(isUsable);
      const ordered = targets.sort((a, b) => ((a.id * 5 + ctx.day * 11) % 23) - ((b.id * 5 + ctx.day * 11) % 23));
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
      const mus = [...musicians].sort((a, b) => ((a.id * 7 + ctx.day * 3) % 17) - ((b.id * 7 + ctx.day * 3) % 17))[0];
      const others = free.filter((c) => c.id !== mus.id);
      const near = sortNearby(others, { x: mus.tileX, y: mus.tileY }, (c) => (hasTrait(c, 'cheerful') || hasTrait(c, 'socialButterfly') ? 4 : c.isChild ? 3 : 0));
      if (near.length < 1) return null;
      const chosen = [mus, ...near.slice(0, def.maxPeople - 1)];
      const anchors = [{ x: mus.tileX, y: mus.tileY }];
      const plaza = world.landmarks?.plaza;
      if (plaza) anchors.push({ x: plaza.centerX, y: plaza.centerY + 2 });
      for (const b of [...world.getCompleted('fountain'), ...world.getCompleted('gazebo'), ...world.getCompleted('inn')].filter(isUsable)) {
        anchors.push({ x: b.tileX + 1, y: b.tileY + (b.definition?.size?.h ?? 1) });
      }
      for (const pt of anchors) {
        if (!farFromActive(pt, activeScenes)) continue;
        const cluster = pickVisibleCluster(world, pt, chosen.length, { cover, usedTiles, doorTiles, radius: 5 });
        if (!cluster || !farFromActive(cluster.anchor, activeScenes)) continue;
        return {
          id: sceneId,
          anchor: cluster.anchor,
          spots: cluster.spots,
          members: chosen.map((c, i) => ({
            c,
            role: i === 0 ? 'musician' : hasTrait(c, 'introvert') ? 'introvert' : hasTrait(c, 'grumpy') ? 'grumpy' : 'listener',
          })),
          fitBonus: 6 + chosen.length * 2,
        };
      }
      return null;
    }

    case 'neigh_bread_gift': {
      if ((state.resources?.bread ?? 0) <= 0 || ctx.storm || ctx.hour < 7 || ctx.hour >= 21 || adults.length < 2) return null;
      // Gerçek yeni gelen: son 14 gün içinde kasabaya göçmen olarak katılmış boş yetişkin
      const newcomers = adults.filter((c) => {
        const arr = (c.memories ?? []).find((m) => m.kind === 'arrival' && !/ilk sakin/.test(m.text ?? ''));
        return arr && ctx.day - arr.day >= 0 && ctx.day - arr.day <= 14;
      });
      if (!newcomers.length) return null;
      const target = newcomers.sort((a, b) => a.id - b.id)[0];
      const home = target.homeId ? world.getBuilding(target.homeId) : null;
      const pt = home && isUsable(home)
        ? { x: home.tileX + Math.floor((home.definition?.size?.w ?? 1) / 2), y: home.tileY + (home.definition?.size?.h ?? 1) }
        : { x: target.tileX, y: target.tileY };
      if (!farFromActive(pt, activeScenes)) return null;
      const givers = sortNearby(
        adults.filter((c) => c.id !== target.id),
        pt,
        (c) => (hasTrait(c, 'cheerful') || hasTrait(c, 'socialButterfly') || hasTrait(c, 'glutton') ? 4 : 0),
      );
      if (givers.length < 1) return null;
      const chosen = [givers[0], target, ...givers.slice(1, def.maxPeople - 1)];
      const cluster = pickVisibleCluster(world, pt, chosen.length, { cover, usedTiles, doorTiles, preferFrontOf: home && isUsable(home) ? home : null, radius: 5 });
      if (!cluster || !farFromActive(cluster.anchor, activeScenes)) return null;
      return {
        id: sceneId,
        anchor: cluster.anchor,
        spots: cluster.spots,
        building: home && isUsable(home) ? home : null,
        extra: target.name,
        members: chosen.map((c, i) => ({ c, role: i === 0 ? 'giver' : i === 1 ? 'newcomer' : 'helper' })),
        fitBonus: 8,
      };
    }

    case 'neigh_soup_sick': {
      if (ctx.storm || ctx.hour < 7 || ctx.hour >= 21 || adults.length < 2) return null;
      // Gerçek hasta ya da hafif yaralı sakin (evinde/tedavide; sahneye çekilmez, kapısına gidilir)
      const sickList = world.characters.filter((c) => !c.role && !c.away && (c.illness || c.isInjured) && c.homeId !== null);
      for (const sick of sickList) {
        const home = world.getBuilding(sick.homeId);
        if (!home || !isUsable(home)) continue;
        const pt = { x: home.tileX + Math.floor((home.definition?.size?.w ?? 1) / 2), y: home.tileY + (home.definition?.size?.h ?? 1) };
        if (!farFromActive(pt, activeScenes)) continue;
        const carers = sortNearby(
          adults.filter((c) => c.id !== sick.id),
          pt,
          (c) => (getFriendship(state, c, sick) >= 20 ? 5 : hasTrait(c, 'cheerful') || c.lifeStage === 'elder' ? 3 : 0),
        );
        if (carers.length < 2) continue;
        const chosen = carers.slice(0, def.maxPeople);
        const cluster = pickVisibleCluster(world, pt, chosen.length, { cover, usedTiles, doorTiles, preferFrontOf: home, radius: 4 });
        if (!cluster || !farFromActive(cluster.anchor, activeScenes)) continue;
        return {
          id: sceneId,
          anchor: cluster.anchor,
          spots: cluster.spots,
          building: home,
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
      const sorted = [...items].sort((a, b) => (b.day ?? 0) - (a.day ?? 0) || (b.id ?? 0) - (a.id ?? 0));
      for (const item of sorted) {
        const maker = freeById.get(item.makerId);
        if (!maker) continue;
        const pt = { x: maker.tileX, y: maker.tileY };
        const near = sortNearby(free.filter((c) => c.id !== maker.id), pt, (c) => (hasTrait(c, 'ambitious') || hasTrait(c, 'cheerful') ? 3 : 0));
        if (near.length < 1) continue;
        const chosen = [maker, ...near.slice(0, def.maxPeople - 1)];
        const cluster = pickVisibleCluster(world, pt, chosen.length, { cover, usedTiles, doorTiles, radius: 5 })
          ?? (world.landmarks?.plaza ? pickVisibleCluster(world, { x: world.landmarks.plaza.centerX, y: world.landmarks.plaza.centerY + 2 }, chosen.length, { cover, usedTiles, doorTiles, radius: 5 }) : null);
        if (!cluster || !farFromActive(cluster.anchor, activeScenes)) continue;
        const pieceName = MASTERPIECES[item.type]?.name ?? 'usta işi eser';
        return {
          id: sceneId,
          anchor: cluster.anchor,
          spots: cluster.spots,
          extra: pieceName,
          members: chosen.map((c, i) => ({ c, role: i === 0 ? 'maker' : hasTrait(c, 'introvert') ? 'introvert' : 'admirer' })),
          fitBonus: 7 + chosen.length,
        };
      }
      return null;
    }

    case 'neigh_stargaze': {
      if (!ctx.clearNight || adults.length < 2) return null;
      const extraAnchors = [...world.getCompleted('observatoryTerrace'), ...world.getCompleted('viewpoint')]
        .filter(isUsable)
        .map((b) => ({ x: b.tileX + 1, y: b.tileY + (b.definition?.size?.h ?? 1) }));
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
      // Gerçekten küs/kırgın iki yetişkin + ortak dost ya da yaşlı arabulucu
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
          const med = [...mediators].sort((x, y) => {
            const sx = (x.lifeStage === 'elder' ? 10 : 0) + getFriendship(state, x, a) + getFriendship(state, x, b);
            const sy = (y.lifeStage === 'elder' ? 10 : 0) + getFriendship(state, y, a) + getFriendship(state, y, b);
            return sy - sx || x.id - y.id;
          })[0];
          const mid = { x: Math.round((a.tileX + b.tileX) / 2), y: Math.round((a.tileY + b.tileY) / 2) };
          const anchors = [mid, { x: med.tileX, y: med.tileY }];
          const plaza = world.landmarks?.plaza;
          if (plaza) anchors.push({ x: plaza.centerX, y: plaza.centerY + 2 });
          for (const pt of anchors) {
            if (!farFromActive(pt, activeScenes)) continue;
            const cluster = pickVisibleCluster(world, pt, 3, { cover, usedTiles, doorTiles, radius: 5 });
            if (!cluster || !farFromActive(cluster.anchor, activeScenes)) continue;
            return {
              id: sceneId,
              anchor: cluster.anchor,
              spots: cluster.spots,
              extra: med.name,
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
      return null;
    }

    // --- Bölüm 4: Küçük aksilikler (6 sahne) ---
    case 'mishap_spill': {
      if (ctx.storm || ctx.hour < 7 || ctx.hour >= 21 || free.length < 2) return null;
      const extraAnchors = [...world.getCompleted('market'), ...world.getCompleted('bakery')]
        .filter(isUsable)
        .map((b) => ({ x: b.tileX + 1, y: b.tileY + (b.definition?.size?.h ?? 1) }));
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
      const cats = (state.animals ?? []).filter((a) => a.kind === 'cat' && a.visible && !a._mahalleId);
      if (!cats.length) return null;
      const cat = cats[(ctx.day + Math.floor(ctx.hour)) % cats.length];
      const perches = [...world.getCompleted('cabin'), ...world.getCompleted('oakTree'), ...world.getCompleted('pineTree'), ...world.getCompleted('cypressTree')]
        .filter(isUsable)
        .sort((a, b) => Math.hypot(a.tileX - cat.tileX, a.tileY - cat.tileY) - Math.hypot(b.tileX - cat.tileX, b.tileY - cat.tileY));
      for (const b of perches.slice(0, 6)) {
        const pt = { x: b.tileX + Math.floor((b.definition?.size?.w ?? 1) / 2), y: b.tileY + (b.definition?.size?.h ?? 1) };
        if (!farFromActive(pt, activeScenes)) continue;
        const near = sortNearby(adults, pt, (c) => (hasTrait(c, 'natureLover') || hasTrait(c, 'cheerful') ? 4 : 0));
        if (near.length < 2) continue;
        const chosen = near.slice(0, def.maxPeople);
        const cluster = pickVisibleCluster(world, pt, chosen.length, { cover, usedTiles, doorTiles, preferFrontOf: b, radius: 4 });
        if (!cluster || !farFromActive(cluster.anchor, activeScenes)) continue;
        return {
          id: sceneId,
          anchor: cluster.anchor,
          spots: cluster.spots,
          building: b,
          animal: cat,
          extra: cat.name || 'Tekir',
          members: chosen.map((c, i) => ({ c, role: i === 0 ? 'rescuer' : hasTrait(c, 'grumpy') ? 'grumpy' : 'helper' })),
          fitBonus: 9,
        };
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
        const pt = { x: pen.tileX + Math.floor((pen.definition?.size?.w ?? 2) / 2), y: pen.tileY + (pen.definition?.size?.h ?? 2) };
        if (!farFromActive(pt, activeScenes)) continue;
        const near = sortNearby(free, pt, (c) => (c.isChild ? 4 : hasTrait(c, 'cheerful') ? 3 : 0));
        if (near.length < 2) continue;
        const chosen = near.slice(0, def.maxPeople);
        const cluster = pickVisibleCluster(world, pt, Math.max(3, chosen.length), { cover, usedTiles, doorTiles, preferFrontOf: pen, radius: 5 });
        if (!cluster || !farFromActive(cluster.anchor, activeScenes)) continue;
        const label = pen.type === 'chickenCoop' ? 'tavuk' : 'keçi';
        return {
          id: sceneId,
          anchor: cluster.anchor,
          spots: cluster.spots,
          building: pen,
          flockRef: { buildingId: pen.id, speciesKey: pen.flock.speciesKey, animal },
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
      const ordered = [...cabins].sort((a, b) => ((a.id * 3 + ctx.day * 7) % 19) - ((b.id * 3 + ctx.day * 7) % 19));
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
      if (ctx.storm || ctx.hour < 7 || ctx.hour >= 21 || free.length < 2) return null;
      return pickOpenSpot(
        def.minPeople,
        def.maxPeople,
        free,
        (c, i) => (i === 0 ? 'owner' : i === 1 ? 'catcher' : 'watcher'),
        (c) => (hasTrait(c, 'cheerful') ? 3 : 0),
      );
    }

    case 'mishap_same_bench': {
      if (ctx.raining || ctx.storm || ctx.hour < 7 || ctx.hour >= 22 || adults.length < 2) return null;
      const benches = world.buildings.filter((b) => BENCH_BUILDING_TYPES.has(b.type) && isUsable(b) && (b.occupants?.size ?? 0) === 0);
      if (!benches.length) return null;
      const ordered = benches.sort((a, b) => ((a.id * 7 + ctx.day * 5) % 23) - ((b.id * 7 + ctx.day * 5) % 23));
      return pickAtBuilding(
        ordered,
        2,
        2,
        adults,
        (_c, i) => (i === 0 ? 'first' : 'second'),
        (c) => (hasTrait(c, 'cheerful') || hasTrait(c, 'socialButterfly') ? 3 : 0),
      );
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
      rareBonus: def.rare ? 18 : 0,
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
  return fitMahalleBytes({ last, recent: recent.slice(-R.recentKeep) });
}

/** Kayıt boyutunu R.saveMaxBytes (≤ 0,5 KB) altında tutar; boşsa null. */
export function fitMahalleBytes(store) {
  if (!store) return null;
  const copy = {
    last: { ...(store.last ?? {}) },
    recent: (store.recent ?? []).slice(-R.recentKeep).map((r) => ({ ...r, who: [...(r.who ?? [])], seen: [...(r.seen ?? [])], names: [...(r.names ?? [])] })),
  };
  const hasAny = () => Object.keys(copy.last).length > 0 || copy.recent.length > 0;
  if (!hasAny()) return null;
  const sizeOf = () => JSON.stringify(copy).length;
  while (sizeOf() > R.saveMaxBytes && copy.recent.length > 0) {
    // Önce tanık listesini kırp, sonra en eski kaydı at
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

/** Kayda yazmadan önce temiz ve ≤ 0,5 KB kopya döndürür. */
export function pruneMahalleForSave(mahalle, characters, currentDay) {
  if (!mahalle) return null;
  const alive = new Set((characters ?? []).map((c) => c.id));
  return sanitizeMahalle(mahalle, alive, currentDay);
}

/** Oturma yapıları listesi (dışa aktarım). */
export { BENCH_BUILDING_TYPES };
