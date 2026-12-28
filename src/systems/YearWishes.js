// (52) Halkın üç dileğinin saf hesapları: hangi dilekler yapılabilir, ne kadar mal ister, hangi üçü seçilir (zar yok: aynı durum aynı
// üçlü), şu an depodan ne kadar verilebilir, ilerleme ne kadar. Durumu YearbookSystem değiştirir; sayılar data/yearWishes.js'te.
//
// Seçim kuralı (üçü ayrı türden):
//   1) Deposu en dolu olan ve miktarı hemen karşılanabilen mal dileği; yoksa hemen yapılabilir davranış dileği.
//   2) Kasabanın en çok eksiğini çektiği davranış dileği (gönüller kırgınsa dilekçe, geçen kış ocak söndüyse ocak, düğünsüz yılda düğün...).
//   3) Kalanlardan en uygunu.
import { YEAR_WISH, YEAR_WISHES, YEAR_WISH_KEYS } from '../data/yearWishes.js';
import { RESOURCES } from '../data/resources.js';
import { BUILDINGS, buildTabFor } from '../data/buildings.js';
import { storageLimit, canProduce } from './Granary.js';
import { foodSupply } from './TownStatus.js';
import { winterReserve } from './TownDemand.js';
import { pulseStats } from './Loyalty.js';
import { clamp } from '../utils/math.js';

const HAND = ['wood', 'stone']; // elle de toplanır: yapısı olmasa da biter
const adults = (state) => state.characters.filter((c) => !c.role && !c.isChild);

/** Kasabadaki işleyen süs sayısı (Süsleme ve Peyzaj). */
export function decorCount(state) {
  return state.buildings.filter((b) => b.functional && buildTabFor(b.type) === 'decor').length;
}

/** Bu malı kasabada bugün üreten işler bir yapı var mı? */
export function makesGood(state, res) {
  return state.buildings.some((b) => {
    if (!b.functional) return false;
    const def = BUILDINGS[b.type];
    return canProduce(b.type, res) || def.production?.extra?.[res] > 0 || def.processing?.output?.[res] > 0;
  });
}

/** Depodan şu an verilebilecek en çok miktar: kış payındaki odun ve yiyecek ayrıldıktan sonra kalan. */
export function spareOf(state, res) {
  const have = Math.floor(state.resources[res] ?? 0);
  const reserve = winterReserve(state);
  if (res === 'wood') return Math.max(0, have - reserve.wood);
  const value = RESOURCES[res]?.foodValue ?? 0;
  if (value > 0) return Math.max(0, Math.min(have, Math.floor((foodSupply(state) - reserve.food) / value)));
  return have;
}

/** Dileğin bu kasabadaki miktarı (mal) ya da hedefi (davranış). */
export function wishAmount(state, key) {
  const def = YEAR_WISHES[key];
  const tier = state.town?.tier ?? 1;
  if (!def.res) return tier < 3 && def.goalSmall ? def.goalSmall : def.goal;
  const limit = storageLimit(state, def.res);
  const step = YEAR_WISH.roundTo;
  if (tier < 4) return Math.max(YEAR_WISH.minAmount, Math.round((limit * YEAR_WISH.share[tier]) / step) * step);
  const [lo, hi] = YEAR_WISH.cityShare;
  const fill = clamp((state.resources[def.res] ?? 0) / Math.max(1, limit), 0, 1);
  return Math.min(Math.floor((limit * hi) / step) * step, Math.ceil((limit * (lo + (hi - lo) * fill)) / step) * step);
}

/** Yapılamayacak dilek (yapısı, malı, kişisi olmayan) hiç çıkmaz. */
export function wishPossible(state, key) {
  const def = YEAR_WISHES[key];
  if (def.res) {
    const n = wishAmount(state, key);
    if (spareOf(state, def.res) >= n) return true;
    if (!HAND.includes(def.res) && !makesGood(state, def.res)) return false;
    // Kış payı deponun neredeyse tamamıysa odun dileği yıl boyu yerinde sayar
    return def.res !== 'wood' || storageLimit(state, 'wood') - winterReserve(state).wood >= n / 2;
  }
  const people = adults(state);
  switch (key) {
    case 'heard': return people.length >= def.goal;
    case 'wedding': return people.some((c) => c.partnerId !== null && !c.married) || people.filter((c) => c.partnerId === null).length >= 4;
    case 'warmWinter': return people.some((c) => c.homeId !== null && c.homeId !== undefined);
    default: return true;
  }
}

/** Şu an rahatça yapılabilir mi? */
export function wishEasy(state, key, n = wishAmount(state, key)) {
  const def = YEAR_WISHES[key];
  if (def.res) return spareOf(state, def.res) >= n;
  switch (key) {
    case 'heard': return true; // dilekçeler 2-3 günde bir gelir
    case 'wedding': return adults(state).some((c) => c.partnerId !== null && !c.married);
    case 'warmWinter': return (state.resources.wood ?? 0) >= winterReserve(state).wood;
    default: return (state.resources.wood ?? 0) >= n * 4; // bir bank / saksı birkaç odun
  }
}

/** Kasabanın eksiği (0-1): dilek ne kadar yerinde? last: kapanan yılın sayfası (yoksa null). */
function wishNeed(state, key, last) {
  const c = last?.c ?? {};
  const mood = pulseStats(state).avg;
  switch (key) {
    case 'heard': return 0.35 + (mood < 0 ? 0.35 : mood < 15 ? 0.15 : 0) + ((c.no ?? 0) + (c.exp ?? 0) > (c.ok ?? 0) ? 0.25 : 0);
    case 'wedding': return 0.4 + (last && !c.wed ? 0.3 : 0) + (wishEasy(state, key) ? 0.1 : 0);
    case 'warmWinter': return 0.3 + (c.cold ? 0.6 : 0) + (wishEasy(state, key) ? 0 : 0.1);
    default: return clamp(0.65 - decorCount(state) / Math.max(1, state.characters.length * 2), 0.25, 0.65); // az süslü kasaba süs ister
  }
}

/**
 * Bu yılın üç dileği: [{ k, n, easy? }]. book: state.yearbook (picked, offered); last: son kapanan sayfa. Zar çekmez.
 */
export function chooseWishes(state, book = null, year = 1, last = null) {
  const banned = new Set((book?.picked ?? []).filter(([y]) => y >= year - YEAR_WISH.avoidYears).map(([, k]) => k));
  const offered = new Set(book?.offered ?? []);
  const pool = YEAR_WISH_KEYS.filter((k) => !banned.has(k) && wishPossible(state, k)).map((k) => {
    const def = YEAR_WISHES[k];
    const n = wishAmount(state, k);
    const score = def.res ? clamp((state.resources[def.res] ?? 0) / Math.max(1, storageLimit(state, def.res)), 0, 1) : wishNeed(state, k, last);
    return { k, n, kind: def.kind, goods: Boolean(def.res), easy: wishEasy(state, k, n), score: score - (offered.has(k) ? YEAR_WISH.offeredPenalty : 0) };
  });
  const picks = [];
  const take = (test) => {
    if (picks.length >= YEAR_WISH.count) return;
    const free = pool.filter((w) => !picks.some((p) => p.kind === w.kind) && test(w));
    const best = free.reduce((m, w) => (!m || w.score > m.score ? w : m), null); // eşitlikte listenin başındaki
    if (best) picks.push(best);
  };
  take((w) => w.goods && w.easy);
  if (!picks.length) take((w) => w.easy);
  take((w) => !w.goods);
  if (!picks.some((w) => w.goods)) take((w) => w.goods);
  while (picks.length < YEAR_WISH.count) {
    const before = picks.length;
    take(() => true);
    if (picks.length === before) break;
  }
  // 4) Hiçbiri hemen yapılamıyorsa (depolar zayıf) mal dileklerinden eldekine en yakını, verilebilecek kadara küçülür: en az biri hep rahat olsun
  if (!picks.some((w) => w.easy)) {
    const small = pool.filter((w) => w.goods).map((w) => ({ ...w, n: Math.floor(spareOf(state, YEAR_WISHES[w.k].res) / YEAR_WISH.roundTo) * YEAR_WISH.roundTo, easy: true }))
      .filter((w) => w.n >= YEAR_WISH.minAmount).reduce((m, w) => (!m || w.n > m.n ? w : m), null);
    if (small) {
      const at = picks.findIndex((p) => p.kind === small.kind);
      picks.splice(at >= 0 ? at : picks.length - 1, 1, small);
    }
  }
  return picks.map(({ k, n, easy }) => ({ k, n, ...(easy ? { easy: true } : {}) }));
}

/** Davranış dileğinin sayacının şimdiki değeri (kabul anındaki değer wish.base'dir; yeni sayaç tutulmaz). */
export function wishCounter(state, key) {
  switch (key) {
    case 'heard': return state.petitions?.fulfilled ?? 0;
    case 'wedding': return state.stats.weddings ?? 0;
    case 'flowers': return decorCount(state);
    default: return 0;
  }
}

/** Kabul edilen dileğin ilerlemesi: { have, n, unit, done, spare?, slip? }. winterDay: kışın kaçıncı günündeyiz (kış değilse 0). */
export function wishProgress(state, wish, winterDay = 0) {
  const def = YEAR_WISHES[wish.k];
  if (def.res) return { have: wish.g, n: wish.n, unit: RESOURCES[def.res].name.toLocaleLowerCase('tr'), done: wish.g >= wish.n, spare: Math.min(wish.n - wish.g, spareOf(state, def.res)) };
  if (def.winter) return { have: wish.st === 'done' ? wish.n : wish.slip ? 0 : clamp(winterDay - 1, 0, wish.n), n: wish.n, unit: def.unit, done: false, slip: Boolean(wish.slip) }; // sonucu yıl bitince belli olur
  const have = clamp(wishCounter(state, wish.k) - wish.base, 0, wish.n);
  return { have: wish.st === 'done' ? wish.n : have, n: wish.n, unit: def.unit, done: have >= wish.n };
}
