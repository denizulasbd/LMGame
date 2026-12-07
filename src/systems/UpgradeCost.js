// (43.1) Yükseltme maliyeti için saf hesaplar (durum değiştirmez). Sayılar data/buildings.js, metinler data/links.js'te.
import { RESOURCES } from '../data/resources.js';
import { LEGACY_UPGRADE_COST, LINK_TEXT } from '../data/links.js';
import { BUILDINGS } from '../data/buildings.js';

/** Maliyette eksik kalan mallar: [{ resource, name, missing }] (depodaki miktara göre). */
export function missingParts(cost = {}, resources = {}) {
  return Object.entries(cost)
    .filter(([r, v]) => v > 0 && (resources[r] ?? 0) < v)
    .map(([r, v]) => ({ resource: r, name: RESOURCES[r]?.name ?? r, missing: Math.ceil(v - (resources[r] ?? 0)) }));
}

/** "4 demir eksik" biçiminde sebep; hiçbir şey eksik değilse null. */
export function missingText(cost, resources) {
  const parts = missingParts(cost, resources);
  if (!parts.length) return null;
  return LINK_TEXT.missing(parts.map((p) => LINK_TEXT.missingPart(p.missing, p.name.toLocaleLowerCase('tr'))));
}

/** Yapı panelindeki satır: "10 yün eksik · Koyun Ağılı yün üretir." (kaynağı bilinen mallar için ipucu eklenir); eksik yoksa null. */
export function missingHintText(cost, resources) {
  const text = missingText(cost, resources);
  if (!text) return null;
  const sources = missingParts(cost, resources).map((p) => LINK_TEXT.sources[p.resource]).filter(Boolean);
  return sources.length ? LINK_TEXT.withSources(text, sources) : text;
}

/**
 * Yapının yükseltme bedeli olarak ÖDENMİŞ sayılan tutar: kayıtlı bedel (project.paid) varsa o; yoksa (36.1 öncesi kayıt)
 * 43.1 öncesi bedel; o da yoksa güncel bedel.
 */
export function paidUpgradeCost(building) {
  const def = BUILDINGS[building.type];
  return building.project?.paid ?? LEGACY_UPGRADE_COST[building.type] ?? def?.upgrade?.cost ?? null;
}

/**
 * (43.1 düzeltme) İlk yükseltme zincirsiz: kasabada tamamlanmış ya da sürmekte olan hiçbir yükseltme yokken
 * başlatılan yükseltme yalnızca eski odun / taş bedelini ister. Eski kayıtta zaten yükseltilmiş yapı varsa indirim yoktur.
 */
export function isFirstUpgrade(buildings = []) {
  return !buildings.some((b) => b.upgraded || b.project?.kind === 'upgrade');
}

/** Yapının şimdi başlatılacak yükseltmesinin bedeli (ilk yükseltmede eski odun / taş, sonrakilerde güncel bedel). */
export function upgradeCostFor(building, buildings = []) {
  const cost = BUILDINGS[building.type]?.upgrade?.cost ?? null;
  if (!cost) return null;
  const legacy = LEGACY_UPGRADE_COST[building.type];
  return legacy && isFirstUpgrade(buildings) ? { ...legacy } : cost;
}

/** Yükseltme tanımı, bedeli ilk-yükseltme kuralına göre değiştirilmiş (tanımın kendisi değişmez). */
export function upgradeSpecFor(building, buildings = []) {
  const spec = BUILDINGS[building.type]?.upgrade;
  if (!spec) return null;
  const cost = upgradeCostFor(building, buildings);
  return cost === spec.cost ? spec : { ...spec, cost };
}

/** İlk yükseltme indirimi şu an geçerli mi? (panelde tek satır bilgi için) */
export function hasFirstUpgradeDiscount(building, buildings = []) {
  return Boolean(LEGACY_UPGRADE_COST[building.type]) && !building.upgraded && !building.project && isFirstUpgrade(buildings);
}

/**
 * Tamamlanmış (Seviye 2) yapı yıkılırken iade edilecek yükseltme payının bedeli. Ödeme kaydı yapıda saklanmadığından
 * (yeni kayıt alanı yok) her zaman eski odun / taş bedeli esas alınır: ödenmemiş yün ve demir hiçbir zaman iade edilmez.
 */
export function completedUpgradeCost(building) {
  const def = BUILDINGS[building.type];
  return LEGACY_UPGRADE_COST[building.type] ?? def?.upgrade?.cost ?? null;
}
