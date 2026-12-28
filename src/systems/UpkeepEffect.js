// (40.3 / 51) Bakımın etkisi: kademe açık mı, yapı bugün tam mı yarı mı verimli? Upkeep.js'ten ayrıdır: TownStatus bunu içe aktarır,
// bedel hesabı (Upkeep.js) ise kış payı için TownStatus'e bağlı modülleri kullanır (döngü olmasın).
import { UPKEEP } from '../data/upkeep.js';

/** Bakım gideri bu kasaba seviyesinde açık mı? (Kasaba = 3 ve üstü.) */
export function isUpkeepActive(state) {
  return (state?.town?.tier ?? 1) >= UPKEEP.minTier;
}

/**
 * Bir kamu yapısının bugün için etki çarpanı: 1 (ödendi / bakım kapalı) ya da UPKEEP.unpaidFactor (0.5).
 * Ödenmeyen yapı yıkılmaz ve çalışmaya devam eder, yalnızca asıl etkisi o gün yarıya iner.
 */
export function upkeepFactor(state, type) {
  if (!isUpkeepActive(state) || !UPKEEP.costs[type]) return 1;
  return (state?.upkeep?.unpaid ?? []).includes(type) ? UPKEEP.unpaidFactor : 1;
}
