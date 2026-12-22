// (47.0) Suçun Yankısı: SAF hesaplar (durum değiştirmez, zar çekmez). Sayılar ve metinler data/crimeEcho.js'te.
import { CRIME_ECHO as E, CRIME_ECHO_TEXT as T } from '../data/crimeEcho.js';
import { caseVars, fill, courtOf } from './Justice.js';
import { getFriendship } from './RelationshipSystem.js';
import { guardsOnDuty } from './Crisis.js';
import { hasMoodlet } from './Moodlets.js';
import { genitive } from '../utils/turkish.js';

export const crimeWeight = (k) => E.weight[k?.crime] ?? 0;

/** Faili hâlâ bilinmeyen taze suçlar (son windowDays gün; sonradan aydınlananlar sayılmaz). */
export function freshUnsolved(state) {
  const from = state.time.day - E.windowDays;
  return (state.justice?.log ?? []).filter((k) => k.unsolved && !k.revealed && k.day > from);
}

/** Kasabadaki korkunun kaynağı: taze ve faili meçhul suçların toplam ağırlığı. */
export function fearLevel(state) {
  return Math.round(freshUnsolved(state).reduce((a, k) => a + crimeWeight(k), 0) * 100) / 100;
}

/** Bu sakin haberi duyunca kaç saat tedirgin olur (0: olmaz). Kişilik, kese ve nöbetteki bekçi belirler. */
export function uneasyHours(state, c) {
  if (!c || c.role || c.isChild || fearLevel(state) < E.uneasyAt) return 0;
  let h = E.uneasyHours;
  for (const t of c.traits ?? []) h *= E.traits[t] ?? 1;
  h *= E.quirks[c.quirk] ?? 1;
  if ((c.coins ?? 0) >= E.purseCoins) h *= E.purseMul;
  if (guardsOnDuty(state) > 0) h *= E.guardMul;
  return h < E.uneasyMinHours ? 0 : Math.round(h);
}

/** Kurbanın aklına gelen kişi: kasabadaki yetişkinlerden arası en kötü olan (ilişki puanı eksi değilse kimse). */
export function suspectOf(state, victim) {
  let best = null;
  let low = E.suspect.below;
  for (const c of state.characters) {
    if (c === victim || c.role || c.isChild || c.away || c.id === victim.partnerId) continue;
    const f = getFriendship(state, victim, c);
    if (f < low) {
      low = f;
      best = c;
    }
  }
  return best;
}

/** Tedirgin ya da soyulmuş yetişkinler. */
export function uneasyPeople(state) {
  return state.characters.filter((c) => !c.role && !c.isChild && (hasMoodlet(c, 'uneasy') || hasMoodlet(c, 'robbed')));
}

/** Haberin cümlesi: "Leyla'dan, … duydu" kalıbına uyar. */
export function crimeStory(k) {
  const vars = caseVars(k);
  if (!k.unsolved) return fill(T.caughtStory, { whoGen: genitive(k.offenderName), act: vars.act });
  return fill(T.lostStory[k.crime], { loot: vars.loot, victimGen: vars.victimGen });
}

/** Oyuncuya ne yapabileceğini söyleyen tek cümle. */
export function echoHint(state) {
  if (guardsOnDuty(state) === 0) return T.hintTower;
  return courtOf(state) ? T.hintWait : T.hintCourt;
}
