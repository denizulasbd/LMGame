// (51) Deposu dolan iş yeri dinlensin mi? Saf hesap; StructureSystem her adımda building.resting / idle / processStatus'a yazar.
import { STORE_REST } from '../data/storeRest.js';
import { BUILDINGS } from '../data/buildings.js';
import { RESOURCES } from '../data/resources.js';
import { storageLimit } from './Granary.js';

/** Yapının bu mevsimde ürettiği mallar (ana ürün ve yan ürünler). */
export function productsOf(type, seasonKey) {
  const { resource, extra = {}, extraSeasons = {} } = BUILDINGS[type].production;
  return [resource, ...Object.keys(extra).filter((r) => !extraSeasons[r] || extraSeasons[r].includes(seasonKey))];
}

/** Dinlenme durumu: { resting, reason }. Bütün mallar tavandaysa başlar, biri resumeBelow'un altına inince biter. */
export function storeRest(state, building, seasonKey) {
  const who = STORE_REST.types[building.type];
  if (!who || !building.functional) return { resting: false, reason: null };
  const products = productsOf(building.type, seasonKey);
  const share = building.resting ? STORE_REST.resumeBelow : 1;
  const resting = products.every((r) => (state.resources[r] ?? 0) >= Math.floor(storageLimit(state, r) * share));
  if (!resting) return { resting, reason: null };
  const names = products.map((r, i) => (i ? RESOURCES[r].name.toLocaleLowerCase('tr') : RESOURCES[r].name));
  return { resting, reason: STORE_REST.text(names, who) };
}
