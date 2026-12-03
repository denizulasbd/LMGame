// (36.3, PERF-01) Aç sakin kararında aday yemek yerleri ve böğürtlen çalıları için kuş uçuşu sıralama + kademeli yol seçimi.
// Saf hesaplar: durum değiştirmez, rastgelelik yok. Sayılar src/data/characters.js -> EAT_SEARCH'te.
import { EAT_SEARCH } from '../data/characters.js';

/**
 * Adayları kuş uçuşu (ağırlıklı) uzaklığa göre sıralar; yalnız en yakın batchSize (K) adaya tam yol (A*) hesaplar.
 * İlk K içinde ulaşılabilir bir aday bulunursa en düşük yol maliyetlisi seçilir; hiçbiri ulaşılabilir değilse
 * sıradaki K'ya geçer (hiçbir ulaşılabilir aday yolsuz kalmaz).
 *
 * @template {{ spot: { x: number, y: number }, weight?: number }} T
 * @param {{ x: number, y: number }} origin
 * @param {T[]} candidates
 * @param {(candidate: T) => number | null} costOf ulaşılabiliyorsa yol maliyeti, değilse null
 * @param {{ batchSize?: number }} [options]
 * @returns {(T & { cost: number }) | null}
 */
export function selectNearestReachable(origin, candidates, costOf, { batchSize = EAT_SEARCH.batchSize } = {}) {
  if (!candidates || candidates.length === 0) return null;
  const k = Math.max(1, Math.floor(Number(batchSize) || 1));
  const ranked = candidates
    .map((item, idx) => {
      const weight = item.weight ?? 1;
      const dist = Math.hypot(item.spot.x - origin.x, item.spot.y - origin.y) * weight;
      return { item, dist, idx };
    })
    .sort((a, b) => a.dist - b.dist || a.idx - b.idx);

  for (let start = 0; start < ranked.length; start += k) {
    let best = null;
    const end = Math.min(ranked.length, start + k);
    for (let i = start; i < end; i++) {
      const candidate = ranked[i].item;
      const cost = costOf(candidate);
      if (cost === null || cost === undefined || !Number.isFinite(cost)) continue;
      if (!best || cost < best.cost) best = { ...candidate, cost };
    }
    if (best) return best;
  }
  return null;
}
