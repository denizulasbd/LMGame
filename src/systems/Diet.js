// (35.1) Kasaba Sofrası: saf hesaplar (durum değiştirmez, olay yaymaz). Sayılar ve metinler data/diet.js'te; olaylar DietSystem.js'te.
//   foodKeys()                          : gıda sayılan mallar (foodValue > 0); her çağrıda hesaplanır (çalışma anında eklenen gıda da)
//   foodGroupOf(key)                    : malın besin grubu (yazılmamışsa DEFAULT_FOOD_GROUP)
//   mealOrder(resources, history)       : öğünde harcama sırası: en az yenen grup önce, grup içinde yüksek foodValue önce
//   planMeal(resources, credit, units, history) : öğünün harcama planı { ok, spend, credit, groups, bread }
//   richTable(history)                  : son öğünlerde Zengin Sofra'ya yetecek çeşit var mı
//   sanitizeDiet / emptyDiet / restoreDiet : sakin hafızası (c.diet) ve kasabanın günlük sofra kaydı (state.diet)
//   dietVariety(state) / dietSummary(state) : dün yenen grup sayısı; pencere özeti
// Bugünkü oyunda yalnız Tahıl (yiyecek, ekmek) var: plan eski "önce pay, sonra ekmek, sonra yiyecek" kuralıyla birebir aynıdır.
import { RESOURCES } from '../data/resources.js';
import { FOOD_GROUPS, DEFAULT_FOOD_GROUP, DIET, DEFERRED_FOODS } from '../data/diet.js';

const EPSILON = 1e-9; // EconomySystem ile aynı

export function foodKeys() {
  return Object.keys(RESOURCES).filter((k) => RESOURCES[k].foodValue > 0);
}

export function foodGroupOf(key) {
  const g = RESOURCES[key]?.foodGroup;
  return g && FOOD_GROUPS[g] ? g : DEFAULT_FOOD_GROUP;
}

/** (43.1) İşleyicisi (Kasap ve Tütsühane) tamamlanmış ham gıdalar: öğünde en sona kalır. Dönüş: Set<mal anahtarı>. */
export function deferredFoods(state) {
  const out = new Set();
  for (const { key, building } of DEFERRED_FOODS) {
    if ((state?.buildings ?? []).some((b) => b.type === building && b.functional)) out.add(key);
  }
  return out;
}

/**
 * Elde olan gıdaların harcama sırası (mal anahtarları). preferRaw: Tahıl grubu içinde düşük foodValue önce (handaki aşçı).
 * defer (43.1): bu gıdalar grup sırasına bakılmadan en sona alınır (stoktan başka gıda kalmayınca yine yenir).
 */
export function mealOrder(resources, history = [], { preferRaw = false, defer = null } = {}) {
  const keys = foodKeys();
  const index = new Map(keys.map((k, i) => [k, i]));
  const seen = {};
  for (const g of Array.isArray(history) ? history : []) seen[g] = (seen[g] ?? 0) + 1;
  const groupRank = (g) => [seen[g] ?? 0, FOOD_GROUPS[g]?.order ?? 99];
  return keys
    .filter((k) => (resources?.[k] ?? 0) > 0)
    .sort((a, b) => {
      const da = defer?.has(a) ? 1 : 0;
      const db = defer?.has(b) ? 1 : 0;
      if (da !== db) return da - db;
      const ga = foodGroupOf(a);
      const gb = foodGroupOf(b);
      const [ca, oa] = groupRank(ga);
      const [cb, ob] = groupRank(gb);
      if (ca !== cb) return ca - cb;
      if (oa !== ob) return oa - ob;
      const va = RESOURCES[a].foodValue;
      const vb = RESOURCES[b].foodValue;
      if (va !== vb) return preferRaw && ga === DEFAULT_FOOD_GROUP ? va - vb : vb - va;
      return index.get(a) - index.get(b);
    });
}

/**
 * Öğünün harcama planı (hiçbir şeyi değiştirmez). Önce dilimlenmiş paydan (credit), sonra mealOrder sırasıyla her gıdadan
 * birer birim; birimin artanı pay olarak kalır. Toplam değer yetmezse { ok: false } ve hiçbir şey harcanmaz.
 */
export function planMeal(resources, credit, units, history = [], { preferRaw = false, defer = null } = {}) {
  let pay = Number.isFinite(credit) ? credit : 0;
  let need = units;
  const spend = {};
  const groups = [];
  const takeCredit = () => {
    const take = Math.min(pay, need);
    pay -= take;
    need -= take;
  };
  takeCredit();
  for (const key of mealOrder(resources, history, { preferRaw, defer })) {
    if (need <= EPSILON) break;
    const value = RESOURCES[key].foodValue;
    let stock = resources[key] ?? 0;
    while (need > EPSILON && stock > 0) {
      stock -= 1;
      spend[key] = (spend[key] ?? 0) + 1;
      pay += value;
      takeCredit();
    }
    const g = foodGroupOf(key);
    if (spend[key] && !groups.includes(g)) groups.push(g);
  }
  if (need > EPSILON) return { ok: false, spend: {}, credit, groups: [], bread: false };
  if (pay < EPSILON) pay = 0;
  return { ok: true, spend, credit: pay, groups, bread: (spend.bread ?? 0) > 0 };
}

/** (35.8) Handaki pişmiş porsiyonların besin gruplarını porsiyon sayısıyla (meals) hizalar. */
export function alignMealGroups(meals, raw) {
  const count = Math.max(0, Math.floor(Number(meals) || 0));
  const list = Array.isArray(raw) ? raw.filter((g) => typeof g === 'string' && FOOD_GROUPS[g]) : [];
  if (list.length >= count) return list.slice(0, count);
  while (list.length < count) list.push(DEFAULT_FOOD_GROUP);
  return list;
}

/** Son DIET.richWindow öğün grubunda en az DIET.richGroups farklı grup var mı. */
export function richTable(history) {
  if (!Array.isArray(history)) return false;
  return new Set(history.slice(-DIET.richWindow)).size >= DIET.richGroups;
}

/** Sakin hafızası: yalnız bilinen grup adları, en çok DIET.memory eleman (eskiler atılır). */
export function sanitizeDiet(diet) {
  if (!Array.isArray(diet)) return [];
  return diet.filter((g) => typeof g === 'string' && FOOD_GROUPS[g]).slice(-DIET.memory);
}

/** Kasabanın günlük sofra kaydı: grup -> o gün yenen öğün sayısı. */
export function emptyDiet(day = 0) {
  return { day, today: {}, yesterday: {} };
}

function cleanCounts(data) {
  const out = {};
  if (!data || typeof data !== 'object') return out;
  for (const g of Object.keys(FOOD_GROUPS)) {
    const n = Math.floor(Number(data[g]) || 0);
    if (n > 0) out[g] = n;
  }
  return out;
}

export function restoreDiet(data) {
  if (!data || typeof data !== 'object') return emptyDiet();
  const day = Number.isFinite(data.day) ? data.day : 0;
  return { day, today: cleanCounts(data.today), yesterday: cleanCounts(data.yesterday) };
}

/** Dün yenen farklı besin grubu sayısı (kayıt yoksa 0). */
export function dietVariety(state) {
  const y = state?.diet?.yesterday ?? {};
  return Object.keys(FOOD_GROUPS).filter((g) => (y[g] ?? 0) > 0).length;
}

/** Pencere özeti: her grup { key, name, icon, available, yesterday, inStock } (order sırasıyla). */
export function dietSummary(state) {
  const keys = foodKeys();
  return Object.entries(FOOD_GROUPS)
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([key, def]) => {
      const members = keys.filter((k) => foodGroupOf(k) === key);
      return {
        key,
        name: def.name,
        icon: def.icon,
        available: members.length > 0,
        yesterday: state?.diet?.yesterday?.[key] ?? 0,
        inStock: members.some((k) => (state?.resources?.[k] ?? 0) > 0),
      };
    });
}
