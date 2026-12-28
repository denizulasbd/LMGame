// (49.1) Yıpranan eşyaların günlük özeti (saf hesap): tek tek bildirim yerine günde tek satır.
// Metinler ve özet saati data/equipment.js'te (WEAR_TEXT.digest, EQUIPMENT_WEAR.digestHour).
import { EQUIPMENT, EQUIPMENT_KEYS, WEAR_TEXT } from '../data/equipment.js';

/** Zanaat Atölyesi'nin durumu: 'working' (üretebilir), 'halted' (inşaatta, hasarlı ya da yanıyor), 'none' (yok). */
export function workshopState(buildings) {
  const shops = buildings.filter((b) => b.definition?.crafting);
  if (!shops.length) return 'none';
  return shops.some((b) => b.functional && !b.damaged && !b.isBurning) ? 'working' : 'halted';
}

/** broken: [{ id, item }] (sakin kimliği, ekipman anahtarı). Dönüş: "Bugün 4 sakinin eşyası yıprandı: 2 alet, 2 çanta. ..." */
export function wearDigestText(broken, workshop) {
  const T = WEAR_TEXT.digest;
  const people = new Set(broken.map((x) => x.id)).size;
  const parts = EQUIPMENT_KEYS.map((item) => [broken.filter((x) => x.item === item).length, item])
    .filter(([n]) => n > 0)
    .map(([n, item]) => T.part(n, EQUIPMENT[item].shortName.toLocaleLowerCase('tr')));
  return `${T.summary(people, parts.join(', '))} ${T.workshop[workshop]}`;
}
