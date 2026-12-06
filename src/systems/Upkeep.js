// (40.3) Kamu yapıları günlük bakımı için saf hesaplar (durum değiştirmez).
// Sayılar ve metinler src/data/upkeep.js'te; sabah ödemesi src/systems/UpkeepSystem.js'tedir.
import { BUILDINGS } from '../data/buildings.js';
import { RESOURCES } from '../data/resources.js';
import { UPKEEP, UPKEEP_SCALE, UPKEEP_TEXT } from '../data/upkeep.js';
import { genitive } from '../utils/turkish.js';

/** Bakım gideri bu kasaba seviyesinde açık mı? (Kasaba = 3 ve üstü.) */
export function isUpkeepActive(state) {
  return (state?.town?.tier ?? 1) >= UPKEEP.minTier;
}

/**
 * (44) Altın bakımının kasabayla büyüme çarpanı: kademe çarpanı × (1 + taban nüfusun üstündeki sakin × perResident), en çok maxFactor.
 * Saf hesap (durum değiştirmez); bakım kapalıyken (Mezra / Köy) 1.
 */
export function upkeepGoldFactor(state) {
  const tier = state?.town?.tier ?? 1;
  const tierFactor = UPKEEP_SCALE.tier[tier] ?? UPKEEP_SCALE.tier[Math.max(...Object.keys(UPKEEP_SCALE.tier).map(Number))] ?? 1;
  const pop = (state?.characters ?? []).filter((c) => !c.role).length; // Krallık Vergisi ile aynı sayım
  const extra = Math.max(0, pop - UPKEEP_SCALE.basePopulation);
  return Math.min(UPKEEP_SCALE.maxFactor, tierFactor * (1 + extra * UPKEEP_SCALE.perResident));
}

/** (44) Bir yapının bugünkü bakım bedeli: altın kısmı ölçeklenir (en az 1), mal kısmı data/upkeep.js'teki gibi. */
export function upkeepCostOf(state, type) {
  const base = UPKEEP.costs[type];
  if (!base) return null;
  if (!(base.gold > 0)) return { ...base };
  return { ...base, gold: Math.max(1, Math.round(base.gold * upkeepGoldFactor(state))) };
}

/** Bakım listesine giren tamamlanmış, işleyen ve hasarsız yapılar (sabit ödeme sırasıyla). */
export function upkeepBuildings(state) {
  if (!isUpkeepActive(state)) return [];
  const out = [];
  for (const type of UPKEEP.order) {
    const cost = upkeepCostOf(state, type);
    if (!cost) continue;
    for (const b of state.buildings ?? []) {
      if (b.type === type && b.functional && !b.damaged && !b.isBurning) {
        out.push({ type, building: b, cost });
      }
    }
  }
  return out;
}

/** Günlük toplam bakım özeti: { active, count, gold, materials, cost, items }. */
export function dailyUpkeep(state) {
  const items = upkeepBuildings(state);
  const cost = {};
  for (const { cost: c } of items) {
    for (const [r, v] of Object.entries(c)) {
      if (v > 0) cost[r] = (cost[r] ?? 0) + v;
    }
  }
  const { gold = 0, ...materials } = cost;
  return { active: isUpkeepActive(state), count: items.length, gold, materials, cost, items };
}

/**
 * Bir kamu yapısının bugün için etki çarpanı: 1 (ödendi / bakım kapalı) ya da UPKEEP.unpaidFactor (0.5).
 * Ödenmeyen yapı yıkılmaz ve çalışmaya devam eder, yalnızca asıl etkisi o gün yarıya iner.
 */
export function upkeepFactor(state, type) {
  if (!isUpkeepActive(state) || !UPKEEP.costs[type]) return 1;
  return (state?.upkeep?.unpaid ?? []).includes(type) ? UPKEEP.unpaidFactor : 1;
}

/** Kayıttan gelen state.upkeep nesnesini temizler; geçersiz veya boşsa null döner. */
export function sanitizeUpkeep(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const day = typeof raw.day === 'number' && Number.isInteger(raw.day) && raw.day >= 1 ? raw.day : null;
  const unpaid = Array.isArray(raw.unpaid)
    ? [...new Set(raw.unpaid.filter((t) => typeof t === 'string' && UPKEEP.costs[t]))]
    : [];
  const missedStreak = {};
  if (raw.missedStreak && typeof raw.missedStreak === 'object') {
    for (const [t, v] of Object.entries(raw.missedStreak)) {
      if (UPKEEP.costs[t] && typeof v === 'number' && Number.isInteger(v) && v >= 1) {
        missedStreak[t] = v;
      }
    }
  }
  if (day === null && unpaid.length === 0 && Object.keys(missedStreak).length === 0) return null;
  return {
    day,
    unpaid,
    ...(Object.keys(missedStreak).length ? { missedStreak } : {}),
  };
}

/** Maliyeti kısa Türkçe metne çevirir: "4 altın + 1 odun". */
export function formatUpkeepCost(cost) {
  return Object.entries(cost ?? {})
    .filter(([, v]) => v > 0)
    .map(([r, v]) => `${v} ${(RESOURCES[r]?.name ?? r).toLocaleLowerCase('tr')}`)
    .join(' + ');
}

/** Para ipucu (Money.goldTooltip) için tek satırlık bakım özeti; bakım alınan yapı yoksa null. */
export function upkeepTooltipLine(state) {
  const sum = dailyUpkeep(state);
  if (sum.count === 0) return null;
  const parts = Object.entries(sum.cost)
    .filter(([, v]) => v > 0)
    .map(([r, v]) => `−${v} ${(RESOURCES[r]?.name ?? r).toLocaleLowerCase('tr')}`)
    .join(', ');
  const unpaidCount = (state?.upkeep?.unpaid ?? []).filter((t) => sum.items.some((it) => it.type === t)).length;
  return unpaidCount > 0 ? UPKEEP_TEXT.tooltipMissed(parts, unpaidCount) : UPKEEP_TEXT.tooltipPaid(parts);
}

/** BuildingPanel için tek satırlık bakım durumu; kapsam dışıysa veya bakım kapalıysa null. */
export function upkeepBuildingLine(state, building) {
  if (!building || !building.functional || building.damaged || building.isBurning) return null;
  if (!isUpkeepActive(state)) return null;
  const cost = upkeepCostOf(state, building.type); // (44) kademe ve nüfusla büyür
  if (!cost) return null;
  const unpaid = upkeepFactor(state, building.type) < 1;
  const costText = formatUpkeepCost(cost);
  return {
    unpaid,
    text: unpaid ? UPKEEP_TEXT.buildingMissed(costText) : UPKEEP_TEXT.buildingPaid(costText),
    tip: UPKEEP.effects[building.type] ?? '',
  };
}

/** Bildirim / günlük için yapı adı iyelikli bakım metni. */
export function formatUpkeepNotice(type, kind) {
  const name = BUILDINGS[type]?.name ?? type;
  const ownerGen = genitive(name);
  return kind === 'restored' ? UPKEEP_TEXT.restored(ownerGen) : UPKEEP_TEXT.missed(ownerGen);
}
