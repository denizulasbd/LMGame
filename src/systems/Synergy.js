// (40.4) Zorlamasız bölge uzmanlaşması (komşuluk sinerjisi) ve maden / taş ocağı estetik düşüşü:
// saf hesaplar (durum değiştirmez, kayıt yazmaz).
import { BUILDINGS } from '../data/buildings.js';
import { SYNERGY_RULES, AESTHETIC_PENALTY, SYNERGY_TEXT } from '../data/synergy.js';

const RULE_BY_TARGET = new Map(SYNERGY_RULES.map((r) => [r.target, r]));
const RULES_BY_SOURCE = new Map();
for (const rule of SYNERGY_RULES) {
  for (const src of rule.sources) {
    if (!RULES_BY_SOURCE.has(src)) RULES_BY_SOURCE.set(src, []);
    RULES_BY_SOURCE.get(src).push(rule);
  }
}
const PENALTY_SOURCES = new Set(AESTHETIC_PENALTY.sources);
const PENALTY_TARGETS = new Set(AESTHETIC_PENALTY.targets);

const NO_SYNERGY = Object.freeze({ factor: 1, sources: Object.freeze([]), text: null });
const NO_PENALTY = Object.freeze({ factor: 1, source: null, text: null });

/** Dizi ya da world / state nesnesinden yapı listesini çıkarır. */
function listOf(buildingsOrWorld) {
  if (!buildingsOrWorld) return [];
  return Array.isArray(buildingsOrWorld) ? buildingsOrWorld : buildingsOrWorld.buildings ?? [];
}

/** Tamamlanmış, sağlam ve işleyen komşu mu? İnşaat, harabe, hasarlı ya da yanan yapı sayılmaz. */
export function isActiveNeighbor(building) {
  return Boolean(building && building.functional && !building.damaged && !building.isBurning);
}

/** İki yapının ayak izleri arasındaki Chebyshev uzaklığı (karo; bitişik = 1). */
export function footprintDistance(ax, ay, aw, ah, bx, by, bw, bh) {
  const dx = Math.max(ax - (bx + bw - 1), 0, bx - (ax + aw - 1));
  const dy = Math.max(ay - (by + bh - 1), 0, by - (ay + ah - 1));
  return Math.max(dx, dy);
}

/**
 * Bir yapının komşuluk verim sinerjisi: { factor, sources[], text }.
 * Aynı kural birden fazla komşu olsa bile tek kez uygulanır (yığılmaz).
 */
export function synergyOf(buildingsOrWorld, building) {
  if (!building || !isActiveNeighbor(building)) return NO_SYNERGY;
  const rule = RULE_BY_TARGET.get(building.type);
  if (!rule) return NO_SYNERGY;
  const def = BUILDINGS[building.type];
  if (!def) return NO_SYNERGY;
  const { w, h } = def.size;
  const list = listOf(buildingsOrWorld);
  const found = [];
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (b === building || !rule.sources.includes(b.type) || !isActiveNeighbor(b)) continue;
    const bSize = BUILDINGS[b.type]?.size;
    if (!bSize) continue;
    if (footprintDistance(building.tileX, building.tileY, w, h, b.tileX, b.tileY, bSize.w, bSize.h) <= rule.radius) {
      if (!found.includes(b.type)) found.push(b.type);
    }
  }
  if (found.length === 0) return NO_SYNERGY;
  const primary = rule.sources.find((s) => found.includes(s)) ?? found[0];
  const percent = Math.round(rule.bonus * 100);
  return {
    factor: 1 + rule.bonus,
    sources: found,
    text: SYNERGY_TEXT.factorLine(percent, rule.sourceLabels[primary] ?? BUILDINGS[primary]?.name ?? primary),
  };
}

/**
 * Taş Ocağı / Demir Madeni dibindeki ev ve hobi evleri için estetik çarpanı ve panel metni:
 * { factor, source, text }. Etkilenmiyorsa factor = 1, text = null.
 */
export function aestheticPenaltyInfo(buildingsOrWorld, building) {
  if (!building || !building.functional || !PENALTY_TARGETS.has(building.type)) return NO_PENALTY;
  const def = BUILDINGS[building.type];
  if (!def) return NO_PENALTY;
  const { w, h } = def.size;
  const list = listOf(buildingsOrWorld);
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (b === building || !PENALTY_SOURCES.has(b.type) || !isActiveNeighbor(b)) continue;
    const bSize = BUILDINGS[b.type]?.size;
    if (!bSize) continue;
    if (footprintDistance(building.tileX, building.tileY, w, h, b.tileX, b.tileY, bSize.w, bSize.h) <= AESTHETIC_PENALTY.radius) {
      const percent = Math.round((1 - AESTHETIC_PENALTY.multiplier) * 100);
      const label = AESTHETIC_PENALTY.sourceLabels[b.type] ?? BUILDINGS[b.type]?.name ?? b.type;
      return {
        factor: AESTHETIC_PENALTY.multiplier,
        source: b.type,
        text: SYNERGY_TEXT.penaltyLine(percent, label),
      };
    }
  }
  return NO_PENALTY;
}

/** Estetik düşüş çarpanı (0,8 ya da 1). */
export function aestheticPenalty(buildingsOrWorld, building) {
  return aestheticPenaltyInfo(buildingsOrWorld, building).factor;
}

/** Görevdeki adlandırmayla uyumlu takma ad. */
export const estheticPenalty = aestheticPenalty;

/**
 * İnşa / Taşı önizlemesinde imleç (tileX, tileY) karosundayken tek satırlık iki yönlü sinerji ya da
 * estetik düşüş ipucu; etki yoksa null. ignoreId: taşınmakta olan yapının eski yeri kendisi sayılmasın.
 */
export function previewHint(buildingsOrWorld, type, tileX, tileY, { ignoreId = null } = {}) {
  const def = BUILDINGS[type];
  if (!def) return null;
  const targetRule = RULE_BY_TARGET.get(type);
  const sourceRules = RULES_BY_SOURCE.get(type);
  const isPenSrc = PENALTY_SOURCES.has(type);
  const isPenTgt = PENALTY_TARGETS.has(type);
  if (!targetRule && !sourceRules && !isPenSrc && !isPenTgt) return null;

  const { w, h } = def.size;
  const list = listOf(buildingsOrWorld);
  const hints = [];

  if (targetRule) {
    let matched = null;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.id === ignoreId || !targetRule.sources.includes(b.type) || !isActiveNeighbor(b)) continue;
      const bSize = BUILDINGS[b.type]?.size;
      if (!bSize) continue;
      if (footprintDistance(tileX, tileY, w, h, b.tileX, b.tileY, bSize.w, bSize.h) <= targetRule.radius) {
        matched = b.type;
        if (b.type === targetRule.sources[0]) break;
      }
    }
    if (matched) {
      const pct = Math.round(targetRule.bonus * 100);
      hints.push(SYNERGY_TEXT.previewTarget(targetRule.sourceLabels[matched] ?? BUILDINGS[matched].name, targetRule.targetName, pct));
    }
  }

  if (sourceRules) {
    for (const rule of sourceRules) {
      let hasTarget = false;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (b.id === ignoreId || b.type !== rule.target || !isActiveNeighbor(b)) continue;
        const bSize = BUILDINGS[b.type]?.size;
        if (!bSize) continue;
        if (footprintDistance(tileX, tileY, w, h, b.tileX, b.tileY, bSize.w, bSize.h) <= rule.radius) {
          hasTarget = true;
          break;
        }
      }
      if (hasTarget) {
        const pct = Math.round(rule.bonus * 100);
        hints.push(SYNERGY_TEXT.previewSource(rule.targetName, pct));
      }
    }
  }

  if (isPenSrc) {
    let nearHome = false;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.id === ignoreId || !PENALTY_TARGETS.has(b.type) || !b.functional) continue;
      const bSize = BUILDINGS[b.type]?.size;
      if (!bSize) continue;
      if (footprintDistance(tileX, tileY, w, h, b.tileX, b.tileY, bSize.w, bSize.h) <= AESTHETIC_PENALTY.radius) {
        nearHome = true;
        break;
      }
    }
    if (nearHome) {
      hints.push(SYNERGY_TEXT.previewPenaltySource(AESTHETIC_PENALTY.sourceLabels[type] ?? def.name));
    }
  }

  if (isPenTgt) {
    let nearMine = null;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.id === ignoreId || !PENALTY_SOURCES.has(b.type) || !isActiveNeighbor(b)) continue;
      const bSize = BUILDINGS[b.type]?.size;
      if (!bSize) continue;
      if (footprintDistance(tileX, tileY, w, h, b.tileX, b.tileY, bSize.w, bSize.h) <= AESTHETIC_PENALTY.radius) {
        nearMine = b.type;
        break;
      }
    }
    if (nearMine) {
      const pct = Math.round((1 - AESTHETIC_PENALTY.multiplier) * 100);
      hints.push(SYNERGY_TEXT.previewPenaltyTarget(AESTHETIC_PENALTY.sourceLabels[nearMine] ?? BUILDINGS[nearMine].name, pct));
    }
  }

  return hints.length ? hints.join(' · ') : null;
}
