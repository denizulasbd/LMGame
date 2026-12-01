// (35.2) Yem: saf hesaplar (durum değiştirmez). Uygulayan systems/HerdSystem.js, kurallar data/herds.js -> FEED,
// yapı tarafı data/buildings.js -> production.feed: { per, keys }.
import { RESOURCES } from '../data/resources.js';
import { FEED } from '../data/herds.js';

/** Yiyecek değeri olan (sofraya da giren) yem mi: kiler kıtken bu yem verilmez. */
export function isFoodFeed(key) {
  return Boolean(RESOURCES[key]?.foodValue);
}

/** Kiler güvencesi: kasabanın besin değeri nüfus × FEED.guardPerCapita'yı karşılıyor mu. */
export function feedGuardOk(supply, population) {
  return supply >= population * FEED.guardPerCapita;
}

/** (35.3) Bu mevsimde ürün birimi başına etkin yem miktarı (feed.seasonal yoksa feed.per). */
export function effectiveFeedPer(feed, seasonKey) {
  const mult = feed.seasonal?.[seasonKey] ?? 1;
  return feed.per * mult;
}

/**
 * units ürün birimi için yem planı. k ≤ units birim için gereken k × per yem, keys sırasıyla stoktan karşılanır;
 * kesirli yem credit'te (önceden ödenmiş, henüz yenmemiş yem) birikir. guardOk === false iken yiyecek değeri olan
 * yem anahtarları atlanır.
 * Dönüş: { spend: { key: n }, fed: k, credit: yeni alacak, blocked: güvence yüzünden atlanan yem var mıydı }
 * @param {Record<string, number>} resources
 * @param {{ per: number, keys: string[] }} feed
 */
export function feedPlan(resources, feed, units, guardOk = true, credit = 0) {
  const usable = feed.keys.filter((k) => guardOk !== false || !isFoodFeed(k));
  const blocked = usable.length < feed.keys.length;
  const stock = usable.reduce((sum, k) => sum + Math.max(0, Math.floor(resources[k] ?? 0)), 0);
  let fed = 0;
  let pay = 0;
  for (let k = units; k > 0; k--) {
    const need = Math.max(0, Math.ceil(k * feed.per - credit - 1e-9));
    if (need <= stock) {
      fed = k;
      pay = need;
      break;
    }
  }
  const spend = {};
  let left = pay;
  for (const key of usable) {
    if (left <= 0) break;
    const take = Math.min(left, Math.max(0, Math.floor(resources[key] ?? 0)));
    if (take > 0) spend[key] = take;
    left -= take;
  }
  const newCredit = fed > 0 ? credit + pay - fed * feed.per : credit;
  return { spend, fed, credit: Math.max(0, newCredit), blocked };
}
