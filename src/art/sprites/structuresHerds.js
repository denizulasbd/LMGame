// (35.2) Ağıl hayvanlarının çizim kayıt defteri: türden ve yapıdan bağımsız tek kapı.
//   HERD_ART[type]           : { width, height, top, pen, beds, perches? } (yapının sol üst köşesine göre piksel; pen hayvanların
//                              ayak noktalarının dolaşabileceği alan, beds gece yatakları / kümes kapısı, perches keçilerin çıktığı kaya tepeleri)
//   getHerdLayer(type, layer, season)  : 'back' (zemin, barınak, arka ve yan çit) | 'front' (ön çit / duvar)
//   getHerdFullSprite(type, season)    : inşa menüsü, panel ve önizleme için tam görsel (iki katman + duran hayvanlar)
//   getHerdAnimalSprite(species, pose, facing, young, variant) : pose stand | walk0 | walk1 | graze0 | graze1 | sleep
// Koyun girdileri structuresFarm.js'i çağırır (koyun çizimi değişmedi); tavuk ve keçi structuresHerdsArt.js'te.
import { SHEEP_FARM_ART, getSheepFarmLayer, getSheepFarmSprite, getSheepSprite } from './structuresFarm.js';
import { COOP_ART, GOAT_PEN_ART, getCoopLayer, getCoopSprite, getGoatPenLayer, getGoatPenSprite, getChickenSprite, getGoatSprite } from './structuresHerdsArt.js';

export const HERD_ART = { sheepFarm: SHEEP_FARM_ART, chickenCoop: COOP_ART, goatPen: GOAT_PEN_ART };

const LAYERS = { sheepFarm: getSheepFarmLayer, chickenCoop: getCoopLayer, goatPen: getGoatPenLayer };
const FULL = { sheepFarm: getSheepFarmSprite, chickenCoop: getCoopSprite, goatPen: getGoatPenSprite };
const ANIMALS = {
  sheep: (pose, facing, young) => getSheepSprite(pose, facing, young),
  goat: (pose, facing, young) => getGoatSprite(pose, facing, young),
  chicken: (pose, facing, young, variant) => getChickenSprite(pose, facing, young, variant),
};

/** Sürü yapısının katmanı ('back' | 'front'). */
export function getHerdLayer(type, layer, season = 'summer') {
  return LAYERS[type](layer, season);
}

/** Sürü yapısının tam görseli (inşa menüsü, panel, önizleme). */
export function getHerdFullSprite(type, season = 'summer') {
  return FULL[type](season);
}

/** Bir sürü hayvanının görseli. */
export function getHerdAnimalSprite(species, pose, facing = 'right', young = false, variant = 0) {
  return ANIMALS[species](pose, facing, young, variant);
}
