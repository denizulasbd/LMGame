// (42.1) Kışa hazırlık: kışın ne kadar odun ve yiyecek isteyeceğinin ve deponun bunu alıp almayacağının SAF hesabı (durum değiştirmez,
// zar çekmez). Sayılar data/winterPrep.js'te, uyarıyı yayınlayan HeatingSystem'dedir.
//   daysToWinter(state)              : kışın ilk gününe kaç gün var (kışta 0)
//   winterNeeds(state, woodPerDay)   : { toWinter, days, people, homes, wood, food, woodLimit, foodLimit, woodStock, foodStock, short }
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
  };
}

/** Uyarının tek satırı. */
export function winterPrepLine(needs) {
  return WINTER_PREP_TEXT.line(needs);
}
