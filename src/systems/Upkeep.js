// (40.3) Kamu yapıları günlük bakımı için saf hesaplar (durum değiştirmez).
// Sayılar ve metinler src/data/upkeep.js'te; sabah ödemesi src/systems/UpkeepSystem.js'tedir.
import { BUILDINGS } from '../data/buildings.js';
import { RESOURCES } from '../data/resources.js';
import { UPKEEP, UPKEEP_SCALE, UPKEEP_GOODS, UPKEEP_TEXT } from '../data/upkeep.js';
import { genitive } from '../utils/turkish.js';
import { isUpkeepActive, upkeepFactor } from './UpkeepEffect.js';
import { winterReserve } from './TownDemand.js'; // (51)
import { storageLimit } from './Granary.js';
export { isUpkeepActive, upkeepFactor };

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

/** (51) Mal kısmının kasabayla büyüme çarpanı: kademe × nüfus eki (altınla aynı ek); Mezra ve Köy'de 1. */
export function upkeepGoodsFactor(state) {
  if (!isUpkeepActive(state)) return 1;
  const tiers = UPKEEP_GOODS.tier;
  const people = (state.characters ?? []).filter((c) => !c.role).length;
  const extra = Math.max(0, people - UPKEEP_SCALE.basePopulation);
  return Math.min(UPKEEP_GOODS.maxFactor, (tiers[state.town.tier] ?? 1) * (1 + extra * UPKEEP_SCALE.perResident));
}

/** (51) Her maldan en pahalı yapı, yükseltme ya da harika aşamasının istediği miktar: oyuncu bunu biriktirebilsin. */
const DEAREST = {};
for (const def of Object.values(BUILDINGS)) {
  for (const cost of [def.cost, def.upgrade?.cost, ...(def.wonder?.stages ?? []).map((x) => x.cost)]) {
    for (const [r, v] of Object.entries(cost ?? {})) DEAREST[r] = Math.max(DEAREST[r] ?? 0, v);
  }
}

/** (51) Bir malın bugün istenen miktarı: büyüyen kısım yalnızca dolu deponun fazlasından gelir, tabanın (1) altına inmez. */
function goodsAmount(state, resource, base, grown = true) {
  if (!grown) return base;
  const wish = Math.round(base * upkeepGoodsFactor(state) * (UPKEEP_GOODS.weight[resource] ?? 1));
  const surplus = (state.resources?.[resource] ?? 0) - Math.max(storageLimit(state, resource) * UPKEEP_GOODS.surplusFrom, DEAREST[resource] ?? 0);
  return surplus > 0 ? Math.max(base, Math.min(wish, Math.floor(surplus * UPKEEP_GOODS.surplusShare))) : base;
}

/** (51) Kış payı olan mal bugün nasıl istenir: 'grown' (büyüyen), 'base' (taban) ya da 'none' (bütün yapıların toplamı payı aşındırıyorsa). */
function reserveMode(state, resource, ownType) {
  const reserve = winterReserve(state)[resource] ?? 0;
  if (reserve <= 0) return 'grown'; // ayrılacak pay yok
  const types = eligible(state).map((b) => b.type);
  if (!types.includes(ownType)) types.push(ownType);
  const total = (grown) => types.reduce((sum, t) => sum + (UPKEEP.costs[t][resource] > 0 ? goodsAmount(state, resource, UPKEEP.costs[t][resource], grown) : 0), 0);
  const left = (state.resources?.[resource] ?? 0) - reserve;
  return left >= total(true) ? 'grown' : left >= total(false) ? 'base' : 'none';
}

/**
 * (44, 51) Bir yapının bugünkü bakım bedeli: altın kısmı (en az 1) ve mal kısmı kasabayla büyür. Kış payı olan mal (odun) payın
 * altına inecekse o gün hiç istenmez.
 */
export function upkeepCostOf(state, type) {
  const base = UPKEEP.costs[type];
  if (!base) return null;
  const cost = {};
  for (const [r, v] of Object.entries(base)) {
    if (r === 'gold') cost.gold = v > 0 ? Math.max(1, Math.round(v * upkeepGoldFactor(state))) : v;
    else if (!isUpkeepActive(state) || !UPKEEP_GOODS.reserved.includes(r)) cost[r] = goodsAmount(state, r, v);
    else {
      const mode = reserveMode(state, r, type);
      if (mode !== 'none') cost[r] = goodsAmount(state, r, v, mode === 'grown');
    }
  }
  return cost;
}

/** Bakım isteyen türden, tamamlanmış ve hasarsız yapılar. */
function eligible(state) {
  return (state.buildings ?? []).filter((b) => UPKEEP.costs[b.type] && b.functional && !b.damaged && !b.isBurning);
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
