// (51) Kasabanın büyüklüğüne göre ferman / dilekçe oranı ve kış payı (saf hesaplar). Sayılar data/townDemand.js'te.
import { TOWN_DEMAND } from '../data/townDemand.js';
import { RESOURCES } from '../data/resources.js';
import { winterHeatingPerDay } from './HeatingSystem.js';
import { winterShare } from './WinterPrep.js';
import { foodSupply } from './TownStatus.js';

/** Kış payı: { wood, food } — sıradaki (ya da süren) kışın yakacağı ve sofrası; bakım ve büyüyen istekler buna dokunmaz. */
export function winterReserve(state) {
  return winterShare(state, state.buildings ? winterHeatingPerDay(state) : 0);
}

/** Yalnızca nüfus ve kademeden gelen oran (Mezra ve Köy'de 1). */
export function townDemandRatio(state) {
  if ((state.town?.tier ?? 1) < TOWN_DEMAND.minTier) return 1;
  const people = state.characters.filter((c) => !c.role).length;
  return Math.max(1, Math.min(TOWN_DEMAND.max, 1 + (people - TOWN_DEMAND.basePopulation) * TOWN_DEMAND.perResident));
}

/** Bu miktarları isteyen bir ferman / dilekçe kaç katına çıkabilir: kasabanın oranı, eldeki malın ve kış payının izin verdiği kadar. */
export function demandRatio(state, need) {
  let ratio = townDemandRatio(state);
  if (ratio <= 1 || !Object.keys(need).length) return 1;
  const reserve = winterReserve(state);
  const cap = (have, asked) => { if (asked > 0) ratio = Math.min(ratio, (Math.max(0, have) * TOWN_DEMAND.stockShare) / asked); };
  let meals = 0;
  for (const [r, v] of Object.entries(need)) {
    cap((state.resources[r] ?? 0) - (r === 'wood' ? reserve.wood : 0), v);
    meals += v * (RESOURCES[r]?.foodValue ?? 0);
  }
  cap(foodSupply(state) - reserve.food, meals);
  return Math.max(1, Math.round(ratio * 100) / 100);
}

export function scaleNeed(need, ratio) {
  return Object.fromEntries(Object.entries(need).map(([r, v]) => [r, Math.round(v * ratio)]));
}
