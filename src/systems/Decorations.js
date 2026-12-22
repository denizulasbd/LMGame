// (46.0) Yeni dekoratif yapıların saf hesapları (durum değiştirmez, döngüsel içe aktarma yok).
// Arı kovanlarının tozlaşma bonusu, boş zaman ağırlıkları ve panel / özet satırları burada.
import { exhibitLeisureWeight, describeExhibit } from './CraftExhibit.js'; // (47.3)
import { BUILDINGS } from '../data/buildings.js';
import { DARKNESS } from '../data/landscape.js';
import { getSeason } from '../data/seasons.js';
import { BEE_HIVES, DECOR_LEISURE, DECOR_TEXT } from '../data/decorations.js';

const T = 16;

function buildingsOf(buildingsOrState) {
  if (!buildingsOrState) return [];
  return Array.isArray(buildingsOrState) ? buildingsOrState : buildingsOrState.buildings ?? [];
}

/** Tamamlanmış, sağlam ve yanmayan dekoratif yapı mı? */
export function isActiveDecor(b) {
  return Boolean(b && b.functional && !b.damaged && !b.isBurning);
}

/** İki yapının ayak izleri arasındaki Chebyshev uzaklığı (karo; bitişik = 1). */
export function footprintGap(ax, ay, aw, ah, bx, by, bw, bh) {
  const dx = Math.max(ax - (bx + bw - 1), 0, bx - (ax + aw - 1));
  const dy = Math.max(ay - (by + bh - 1), 0, by - (ay + ah - 1));
  return Math.max(dx, dy);
}

/** Verilen bahçe yapısının BEE_HIVES.radius (3) karo yakınında etkin bir Arı Kovanları var mı? */
export function hasNearbyBeeHives(buildingsOrState, building) {
  if (!building || !BEE_HIVES.targets.includes(building.type)) return false;
  const size = BUILDINGS[building.type]?.size;
  if (!size) return false;
  for (const b of buildingsOf(buildingsOrState)) {
    if (b.type !== 'beeHives' || !isActiveDecor(b)) continue;
    const bs = BUILDINGS.beeHives.size;
    if (footprintGap(building.tileX, building.tileY, size.w, size.h, b.tileX, b.tileY, bs.w, bs.h) <= BEE_HIVES.radius) {
      return true;
    }
  }
  return false;
}

/** Sebze Bahçesi üretim çarpanı: yakında arı kovanı varsa 1 + 0.05 (yığılmaz), yoksa 1. */
export function beeGardenMultiplier(buildingsOrState, garden) {
  if (garden?.type !== 'garden') return 1;
  return hasNearbyBeeHives(buildingsOrState, garden) ? 1 + BEE_HIVES.gardenBonus : 1;
}

/** Meyve Bahçesi hasat çarpanı: yakında arı kovanı varsa 1 + 0.05 (yığılmaz), yoksa 1. */
export function beeOrchardMultiplier(buildingsOrState, orchard) {
  if (orchard?.type !== 'orchard') return 1;
  return hasNearbyBeeHives(buildingsOrState, orchard) ? 1 + BEE_HIVES.orchardBonus : 1;
}

/** Tek bir Arı Kovanları yapısının tozlaştırdığı yakındaki sebze ve meyve bahçesi sayıları. */
export function pollinatedTargets(buildingsOrState, hive) {
  if (!hive || hive.type !== 'beeHives') return { gardens: 0, orchards: 0 };
  const hs = BUILDINGS.beeHives.size;
  let gardens = 0;
  let orchards = 0;
  for (const b of buildingsOf(buildingsOrState)) {
    if (!isActiveDecor(b)) continue;
    if (b.type !== 'garden' && b.type !== 'orchard') continue;
    const bs = BUILDINGS[b.type]?.size;
    if (!bs) continue;
    if (footprintGap(hive.tileX, hive.tileY, hs.w, hs.h, b.tileX, b.tileY, bs.w, bs.h) <= BEE_HIVES.radius) {
      if (b.type === 'garden') gardens++;
      else orchards++;
    }
  }
  return { gardens, orchards };
}

/** Yerleştirme hayaleti ipucu: Arı Kovanları veya Sebze/Meyve Bahçesi kurulurken tozlaşmayı gösterir. */
export function beePreviewHint(buildings, type, tileX, tileY, { ignoreId = null } = {}) {
  const pct = Math.round(BEE_HIVES.gardenBonus * 100);
  const list = buildingsOf(buildings);
  if (type === 'beeHives') {
    const hs = BUILDINGS.beeHives.size;
    let gardens = 0;
    let orchards = 0;
    for (const b of list) {
      if (b.id === ignoreId || !isActiveDecor(b)) continue;
      if (b.type !== 'garden' && b.type !== 'orchard') continue;
      const bs = BUILDINGS[b.type]?.size;
      if (!bs) continue;
      if (footprintGap(tileX, tileY, hs.w, hs.h, b.tileX, b.tileY, bs.w, bs.h) <= BEE_HIVES.radius) {
        if (b.type === 'garden') gardens++;
        else orchards++;
      }
    }
    return gardens + orchards > 0 ? DECOR_TEXT.beePreviewHive(gardens, orchards, pct) : null;
  }
  if (type === 'garden' || type === 'orchard') {
    const size = BUILDINGS[type]?.size;
    const hs = BUILDINGS.beeHives.size;
    if (!size) return null;
    const hit = list.some(
      (b) =>
        b.id !== ignoreId &&
        b.type === 'beeHives' &&
        isActiveDecor(b) &&
        footprintGap(tileX, tileY, size.w, size.h, b.tileX, b.tileY, hs.w, hs.h) <= BEE_HIVES.radius
    );
    return hit ? DECOR_TEXT.beePreviewTarget(pct) : null;
  }
  return null;
}

/**
 * Boş zaman tercih ağırlıklarına yeni dekoratif etkinlikleri ekler.
 * Yalnızca ilgili tamamlanmış yapı haritada varsa dokunur (eski testlerin determinizmini korur).
 */
export function addExtraDecorLeisure(weights, c, hour, world, availableGatherings) {
  const hasGather = (type) => availableGatherings.some((b) => b.type === type);
  const hasDone = (type) => world.getCompleted(type).length > 0;
  const winter = getSeason(world.state.time.day).key === 'winter';
  const hasPartner = c.partnerId !== null && c.partnerId !== undefined;

  if (hasGather('picnicTable')) {
    const cfg = DECOR_LEISURE.picnicTable;
    weights.picnicTable = cfg.base * (hasPartner ? cfg.pairBoost : 1);
  }
  if (hasGather('marbleDoubleBench')) {
    const cfg = DECOR_LEISURE.marbleDoubleBench;
    weights.marbleDoubleBench = cfg.base * (hasPartner ? cfg.pairBoost : 1);
  }
  if (hasGather('teaGarden')) {
    const cfg = DECOR_LEISURE.teaGarden;
    const evening = hour >= 17 || hour < 2;
    weights.teaGarden = cfg.base * (evening ? cfg.eveningBoost : 1) * (winter ? cfg.winterMul : 1);
  }
  if (hasDone('koiPond')) {
    const cfg = DECOR_LEISURE.koiPond;
    const nature = c.quirk === 'natureEnthusiast';
    weights.koiPond = cfg.base * (nature ? cfg.natureBoost : 1) * (winter ? cfg.winterMul : 1);
  }
  if (hasDone('craftExhibit')) weights.craftExhibit = exhibitLeisureWeight(world.state, c, winter); // (47.3)
  if (hasDone('observatoryTerrace')) {
    const cfg = DECOR_LEISURE.observatoryTerrace;
    const night = hour >= cfg.nightFrom || hour < cfg.nightTo;
    const scholar = c.quirk === 'bookworm' || c.quirk === 'philosopher' || c.profile?.elder;
    weights.observatoryTerrace = cfg.base * (night ? cfg.nightBoost : 1) * (scholar ? cfg.bookwormBoost : 1);
  }
}

/** Building.describeBase için kısa tek satırlık özet (diğer türlerde null). */
export function decorDescribe(building, state) {
  if (building?.type === 'craftExhibit') return { name: building.name, detail: describeExhibit(state, building) }; // (47.3)
  const fn = DECOR_TEXT.describe[building?.type];
  if (!fn) return null;
  const ctx =
    building.type === 'beeHives'
      ? { ...pollinatedTargets(state, building), bonusPct: Math.round(BEE_HIVES.gardenBonus * 100) }
      : { lit: Boolean(building.lit) };
  return { name: building.name, detail: fn(ctx) };
}

/** BuildingPanel.describe için ayrıntı satırları (diğer türlerde []). */
export function decorEffectLines(building, state) {
  if (!building?.functional) return [];
  if (building.type === 'orchard') {
    const mul = beeOrchardMultiplier(state, building);
    return mul > 1 ? [DECOR_TEXT.orchardPollinated(Math.round((mul - 1) * 100))] : [];
  }
  const fn = DECOR_TEXT.panel[building.type];
  if (!fn) return [];
  const lightRadius = DARKNESS.lights[building.type] ?? 0;
  const ctx = {
    lit: Boolean(building.lit),
    rangeTiles: lightRadius ? Math.round(lightRadius / T) : 0,
    radius: BEE_HIVES.radius,
    bonusPct: Math.round(BEE_HIVES.gardenBonus * 100),
    ...(building.type === 'beeHives' ? pollinatedTargets(state, building) : {}),
  };
  return fn(ctx);
}
