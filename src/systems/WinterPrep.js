// (42.1) Kışa hazırlık: kışın ne kadar odun ve yiyecek isteyeceğinin ve deponun bunu alıp almayacağının SAF hesabı (durum değiştirmez,
// zar çekmez). Sayılar data/winterPrep.js'te, uyarıyı yayınlayan HeatingSystem'dedir.
//   daysToWinter(state)              : kışın ilk gününe kaç gün var (kışta 0)
//   winterNeeds(state, woodPerDay)   : { toWinter, days, people, homes, wood, food, woodLimit, foodLimit, woodStock, foodStock, short }
//   winterShare(state, woodPerDay)   : { wood, food } bugün ayrılması gereken kış payı (kış dışında tüm kış, kışta kalan günler)
//   winterStage(toWinter)            : bu gün hangi uyarı aşaması (1: kışa 3-4 gün, 2: kışa 1 gün; yoksa 0)
//   winterPrepLine(needs)            : tek satır metin
import { getSeason, calendarOffsetOf, CALENDAR } from '../data/seasons.js';
import { WINTER_PREP, WINTER_PREP_TEXT } from '../data/winterPrep.js';
import { storageLimit } from './Granary.js';

/** Kışın ilk gününe kaç gün var (bugün kışsa 0). Kayıttaki takvim kaymasını da hesaba katar. */
export function daysToWinter(state) {
  const offset = calendarOffsetOf(state);
  const day = state?.time?.day ?? 1;
  for (let k = 0; k <= CALENDAR.daysPerYear; k++) if (getSeason(day + k, offset).cold) return k;
  return 0;
}

/** Bugün hangi uyarı aşamasında (kış başına bir kez sorulur); aşama yoksa 0. */
export function winterStage(toWinter) {
  const hit = WINTER_PREP.stages.find((s) => toWinter >= s.minDays && toWinter <= s.maxDays);
  return hit ? hit.id : 0;
}

/** (51) Kış payı: bugünkü ev ve nüfusla sıradaki kışın (kıştaysak kalan günlerin) odunu ve yiyeceği. */
export function winterShare(state, woodPerDay) {
  const offset = calendarOffsetOf(state);
  const today = state?.time?.day ?? 1;
  let days = 0;
  if (getSeason(today, offset).cold) while (days < CALENDAR.daysPerSeason && getSeason(today + days, offset).cold) days++;
  else days = CALENDAR.daysPerSeason;
  const people = (state.characters ?? []).filter((c) => !c.role).length;
  return { wood: Math.ceil(woodPerDay * days), food: Math.ceil(people * WINTER_PREP.foodPerPersonPerDay * days) };
}

const roundTo = (value, step) => Math.round(value / step) * step;

/**
 * Kışın yaklaşık ihtiyacı. woodPerDay: kışın günde yakılacak odun (HeatingSystem.winterHeatingPerDay; çarpanlar dahil).
 * Nüfus ve ev bugünkü kasabadan alınır (kış gelene dek büyürse ihtiyaç da büyür; kış ortasında yeniden hesaplanmaz).
 */
export function winterNeeds(state, woodPerDay) {
  const days = CALENDAR.daysPerSeason;
  const people = state.characters.filter((c) => !c.role).length;
  const homes = new Set(state.characters.map((c) => c.homeId).filter((id) => id !== null && id !== undefined)).size;
  const wood = roundTo(woodPerDay * days, WINTER_PREP.round);
  const food = roundTo(people * WINTER_PREP.foodPerPersonPerDay * days, WINTER_PREP.round);
  const woodLimit = Math.round(storageLimit(state, 'wood')); // odun yığınları dahil (Granary.storageLimit)
  const foodLimit = Math.round(storageLimit(state, 'food'));
  return {
    toWinter: daysToWinter(state),
    days,
    people,
    homes,
    wood,
    food,
    woodLimit,
    foodLimit,
    woodStock: Math.floor(state.resources.wood ?? 0),
    foodStock: Math.floor(state.resources.food ?? 0),
    short: wood > woodLimit || food > foodLimit,
    ...winterAdvice({ wood, food, woodLimit, foodLimit }, state.town?.tier ?? 1), // (43.1) advice, suggest
  };
}

/**
 * (43.1) Depo yetmiyorsa öneri: SAF hesap. wood > woodLimit ise Kiler ya da Odun Yığını; food > foodLimit ise Kiler
 * (kasaba Köy ya da üstündeyse Ürün Silosu da). Dönüş: { advice: [cümle], suggest: ['storage' | 'woodpile' | 'silo'] }.
 */
export function winterAdvice({ wood, food, woodLimit, foodLimit }, tier = 1) {
  const advice = [];
  const suggest = [];
  if (wood > woodLimit) {
    advice.push(WINTER_PREP_TEXT.woodShort);
    suggest.push('storage', 'woodpile');
  }
  if (food > foodLimit) {
    const silo = tier >= WINTER_PREP.siloMinTier;
    advice.push(silo ? WINTER_PREP_TEXT.foodShortSilo : WINTER_PREP_TEXT.foodShort);
    if (!suggest.includes('storage')) suggest.push('storage');
    if (silo) suggest.push('silo');
  }
  return { advice, suggest };
}

/** Uyarının tek satırı. */
export function winterPrepLine(needs) {
  return WINTER_PREP_TEXT.line(needs);
}
