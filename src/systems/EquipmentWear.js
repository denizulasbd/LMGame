// (40.1) Ekipman eskimesi için saf hesaplar (durum değiştirmez).
// Sayılar ve metinler src/data/equipment.js'te; sayacı ilerletip yıprananı kaldıran sistem
// src/systems/EquipmentWearSystem.js'tedir.
import { EQUIPMENT, SLOT_KEYS, CRAFTING, EQUIPMENT_WEAR, WEAR_TEXT } from '../data/equipment.js';
import { genitive } from '../utils/turkish.js';

const EPS = 1e-9;

/** Bu ekipmanın toplam ömrü (giyilen oyun günü). Bilinmeyen anahtarda 0. */
export function lifespanOf(item) {
  return EQUIPMENT_WEAR.lifespan[item] ?? 0;
}

/** Kayıt için aşınma değerini en çok EQUIPMENT_WEAR.decimals ondalığa yuvarlar. */
export function roundWear(days) {
  if (typeof days !== 'number' || !Number.isFinite(days) || days < 0) return 0;
  const factor = 10 ** EQUIPMENT_WEAR.decimals;
  return Math.round(days * factor) / factor;
}

/** Kalan ömür (giyilen oyun günü). */
export function remainingDays(days, item) {
  const max = lifespanOf(item);
  if (max <= 0) return 0;
  const used = typeof days === 'number' && Number.isFinite(days) && days > 0 ? days : 0;
  return Math.max(0, max - used);
}

/** Aşınma evresi: 'fresh' (Sağlam) | 'worn' (Yıpranıyor) | 'failing' (Eskimek üzere). */
export function wearStage(days, item) {
  const max = lifespanOf(item);
  if (max <= 0) return 'fresh';
  const ratio = remainingDays(days, item) / max;
  if (ratio <= EQUIPMENT_WEAR.thresholds.failingBelow + EPS) return 'failing';
  if (ratio <= EQUIPMENT_WEAR.thresholds.wornBelow + EPS) return 'worn';
  return 'fresh';
}

/** Ömrü doldu mu? (Kural tabanlı, rastgelelik yok.) */
export function isBroken(days, item) {
  const max = lifespanOf(item);
  if (max <= 0) return false;
  const used = typeof days === 'number' && Number.isFinite(days) && days > 0 ? days : 0;
  return used + EPS >= max;
}

/** Kasaba kademesinde eskime açık mı? (Mezra = 1 kapalı; Köy = 2 ve üstü açık.) */
export function isWearActive(tier) {
  return (tier ?? 1) >= EQUIPMENT_WEAR.minTier;
}

/** Bu ekipman verilen mevsimde giyiliyor mu? (Palto yalnızca sonbahar/kışın eskir.) */
export function isItemWornInSeason(item, seasonKey) {
  if (!item || !EQUIPMENT[item]) return false;
  if (item === 'winterCoat') return CRAFTING.coatSeasons.includes(seasonKey);
  return true;
}

/**
 * Bir zaman diliminde (dtDays: oyun günü) aşınma sayacını ilerletir (saf).
 * Mezra'da veya paltonun giyilmediği mevsimde mevcut sayaç değişmeden döner.
 */
export function advance(wear, dtDays, { item, tier = 1, seasonKey } = {}) {
  const current = typeof wear === 'number' && Number.isFinite(wear) && wear > 0 ? wear : 0;
  if (!isWearActive(tier) || !(dtDays > 0) || !isItemWornInSeason(item, seasonKey)) return current;
  return current + dtDays;
}

/**
 * Kayıttan gelen equipmentWear nesnesini temizler: sayı olmayan, negatif, sonsuz veya
 * karşılığında kuşanılmış ekipman bulunmayan yuvalar sessizce atılır; değerler 2 ondalığa yuvarlanır.
 */
export function sanitizeEquipmentWear(raw, equipment) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const slot of SLOT_KEYS) {
    const item = equipment?.[slot];
    if (!item || !EQUIPMENT[item]) continue;
    const val = raw[slot];
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) continue;
    out[slot] = roundWear(val);
  }
  return out;
}

/**
 * (43.1) Yükleme sırasında: ömrünü (yeni, kısaltılmış ömür) doldurmuş ya da aşmış ekipmanın sayacı, ömrün 1-3 gün altına
 * indirilir; böylece eski kayıt yüklenince hepsi aynı saatte kırılmaz. Gün sakin kimliğinden sabit türetilir. Ömrü dolmamış sayaçlara dokunulmaz.
 * Yalnızca yüklemede çağrılır (yeni alan yok; yalnız yüklenen değer sınırlanır).
 */
export function settleWearOnLoad(wear, equipment, id) {
  const out = { ...wear };
  const text = String(id ?? '');
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  const { min, spread } = EQUIPMENT_WEAR.loadGap;
  for (const slot of SLOT_KEYS) {
    const item = equipment?.[slot];
    if (!item || out[slot] === undefined) continue;
    const max = lifespanOf(item);
    if (max > 0 && out[slot] + EPS >= max) out[slot] = roundWear(Math.max(0, max - (min + ((hash + SLOT_KEYS.indexOf(slot)) % spread))));
  }
  return out;
}

/** Kasabadaki yetişkinlerin kuşanılmış ekipmanlarından 'failing' evresinde olanların sayısı. */
export function countFailingEquipment(characters) {
  let n = 0;
  for (const c of characters) {
    if (c.isChild || !c.equipment) continue;
    for (const slot of SLOT_KEYS) {
      const item = c.equipment[slot];
      if (item && wearStage(c.equipmentWear?.[slot] ?? 0, item) === 'failing') n++;
    }
  }
  return n;
}

/** Kalan ömür ipucu metni. */
export function wearTooltip(days, item) {
  return WEAR_TEXT.remainingTip(remainingDays(days, item));
}

/** Ekipman yıprandığında gösterilen sakin bildirim / günlük metni. */
export function formatWearBroken(characterName, item) {
  const fn = WEAR_TEXT.wornOut[item];
  const ownerGen = genitive(characterName);
  return fn ? fn(ownerGen) : `${ownerGen} ${EQUIPMENT[item]?.shortName?.toLocaleLowerCase('tr') ?? 'ekipmanı'} yıprandı; atölyeden yenisini bekliyor.`;
}
