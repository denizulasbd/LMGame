// (51) Ferman ve dilekçelerin istediği mal kasabanın büyüklüğüne uyar. Hesap src/systems/TownDemand.js'te (saf).
// oran = 1 + (sakin - basePopulation) × perResident, en çok max; yalnızca Kasaba (minTier) ve üstünde. İstenen mal ve ödül aynı oranla büyür;
// oran istek AÇILIRKEN bir kez hesaplanıp isteğe yazılır: açık (ve eski kayıttaki) istek eski miktarıyla biter.
export const TOWN_DEMAND = {
  minTier: 3,
  basePopulation: 20,
  perResident: 0.015,
  max: 1.6,
  stockShare: 0.5, // büyüyen miktar, kış payı ayrıldıktan sonra eldeki malın en çok bu kadarıdır (yetmiyorsa eski miktar istenir)
  petitions: ['tool', 'craftTools'], // bedeli mal olan dilekçeler
};
