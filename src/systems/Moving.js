// (34.4) Yapı taşıma: saf hesaplar (durum değiştirmez). Uygulama systems/ConstructionSystem.js.
import { BUILDINGS } from '../data/buildings.js';
import { MOVE, MOVE_TEXT } from '../data/moving.js';
import { RESOURCES } from '../data/resources.js';

/** Taşıma bedeli: kuruluş maliyetinin yarısı, her kalemde yukarı yuvarlanır ({ kaynak: adet }). */
export function moveCost(type) {
  const cost = BUILDINGS[type]?.cost ?? {};
  const out = {};
  for (const [resource, amount] of Object.entries(cost)) {
    const half = Math.ceil(amount * MOVE.costRatio - 1e-9);
    if (half > 0) out[resource] = half;
  }
  return out;
}

/** Taşıma şantiyesinin iş miktarı: buildWork'ün yarısı (yukarı yuvarlanır, en az 1). */
export function moveWork(type) {
  return Math.max(1, Math.ceil((BUILDINGS[type]?.buildWork ?? 1) * MOVE.workRatio));
}

/** "20 odun + 10 taş" gibi okunur bedel. */
export function moveCostText(type) {
  const parts = Object.entries(moveCost(type)).map(([r, v]) => `${v} ${RESOURCES[r].name.toLocaleLowerCase('tr')}`);
  return parts.length ? parts.join(' + ') : 'ücretsiz';
}

/**
 * Yapı şu an taşınabilir mi? Taşınamıyorsa nedeni (kısa Türkçe metin), taşınabiliyorsa null.
 * building.starter: harita üretiminden gelen başlangıç süsü (TownScene her açılışta işaretler; kayda girmez).
 */
export function moveBlock(building) {
  const R = MOVE_TEXT.reasons;
  if (MOVE.immovableTypes.includes(building.type)) return R.wonder;
  if (building.condition === 'ruined' || building.condition === 'restored') return R.ruin;
  if (building.starter) return R.starter;
  if (building.moveFor) return R.moving;
  if (building.move) return R.moving;
  if (building.underConstruction) return R.construction;
  if (building.isBurning) return R.burning;
  if (building.damaged) return R.damaged;
  if (building.project) return building.project.kind === 'stage' ? R.stage : R.project;
  return null;
}
