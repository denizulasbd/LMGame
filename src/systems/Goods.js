// (35.0) Mallar penceresinin SAF hesapları: durum değiştirmez, olay yaymaz, DOM bilmez. Kurallar data/goods.js'te.
//   goodsCategoryOf(key)      : malın kategorisi (yazılmamış / bilinmeyen -> 'other')
//   goodsKeys()               : pencerede gösterilecek mal anahtarları (her çağrıda RESOURCES'tan; hazine hariç)
//   goodsCatalog(state)       : kategorilere göre kartlar [{ key, name, icon, order, items: [...] }]
//   producersOf(state, key)   : çalışan üretici sayısı ve bugünkü üretim { count, today } (eskiden Hud.js'teydi)
//   goodsSources(state, key)  : nereden gelir: üreten yapılar, tüccar teklifleri, ithalat
//   goodsUses(key)            : neyin girdisi: işleme, eşya, yapı, araştırma, kasaba projesi, notlar (veri sabit: önbellekli)
//   goodsPrices(state, key)   : liman fiyatı, ihracat sözleşmesi, tüccar takasları, ithalat fiyatı
//   goodsDetail(state, key)   : yukarıdakilerin hepsi + depo, bugünkü üretim, ısınma gideri
//   pinnedGoods()             : üst çubukta ayrı duran mallar (GOODS_UI.pinned)
// Yeni mal: yalnız data/resources.js'e girdi + category. Burada hiçbir mal adı sabit yazılmaz.
import { RESOURCES } from '../data/resources.js';
import { foodGroupOf, dietSummary, dietVariety } from './Diet.js';
import { FOOD_GROUPS, DIET_TEXT } from '../data/diet.js';
import { BUILDINGS } from '../data/buildings.js';
import { CROPS } from '../data/crops.js';
import { FIELD_CROPS, FIELD_TEXT } from '../data/fields.js';
import { isPerennial } from './Fields.js';
import { EQUIPMENT } from '../data/equipment.js';
import { RESEARCH } from '../data/research.js';
import { CIVIC_PROJECTS, PROVISION_KEYS, TOWN_TIERS } from '../data/town.js';
import { CLOCK_GEAR } from '../data/goldenAge.js';
import { EXPORT, TRADE_OFFERS } from '../data/trade.js';
import { CONTRACTS, IMPORTS } from '../data/tradePost.js';
import { GOODS_CATEGORIES, HIDDEN_CATEGORIES, GOODS_UI, GOODS_NOTES, GOODS_LIVE, GOODS_TEXT } from '../data/goods.js';
import { WINE_TEXT } from '../data/wine.js';
import { SEASONS } from '../data/seasons.js';
import { productionOf, storageLimit, spoilRuleOf, hasGranary } from './Granary.js';
import { processingOf, processingEntries } from './Recipes.js';
import { producerTypes, goodsHint, buildingStatus } from './Money.js';
import { priceMultiplier } from './TradePost.js';
import { heatingPerDay } from './HeatingSystem.js';

const tierNameOf = (tier) => (tier && tier > 1 ? TOWN_TIERS[Math.min(TOWN_TIERS.length, tier) - 1]?.name ?? '' : '');
const nameOf = (key) => RESOURCES[key]?.name ?? key;
const lower = (s) => s.toLocaleLowerCase('tr');
// cap: dönüşüm satırlarında ad olduğu gibi ("2 Keten → 1 Kumaş"), takas satırlarında küçük harfle ("12 yiyecek → 6 yün")
const amountsText = (map, cap = false) => Object.entries(map).map(([k, v]) => `${v} ${cap ? nameOf(k) : lower(nameOf(k))}`).join(' + ');

export function goodsCategoryOf(key) {
  const category = RESOURCES[key]?.category;
  return category && GOODS_CATEGORIES[category] ? category : 'other';
}

/** Pencerede gösterilecek mal anahtarları (nesnedeki sıra). Her çağrıda hesaplanır: çalışma anında eklenen mal da görünür. */
export function goodsKeys() {
  return Object.keys(RESOURCES).filter((k) => !RESOURCES[k].treasury && !HIDDEN_CATEGORIES.includes(RESOURCES[k].category));
}

function limitOf(state, key) {
  try {
    const limit = storageLimit(state, key);
    return Number.isFinite(limit) ? limit : Infinity;
  } catch {
    return state.storageCapacity ?? 0;
  }
}

/**
 * Bir malın üreticileri ve bugünkü üretimi: { count, today }. Üretim yapısının ana ürünü (producedToday),
 * yan ürünü (extraToday / extraTodayBy), işleme yapısının ürünü, mahzende yıllanan ürün ve döngülü tarla ekinleri sayılır.
 */
export function producersOf(state, resource) {
  let count = 0;
  let today = 0;
  for (const b of state.buildings) {
    if (!b.functional) continue;
    const def = BUILDINGS[b.type];
    if (productionOf(b)?.resource === resource) {
      count++;
      today += b.producedToday;
    } else if (def.production?.extra?.[resource] !== undefined) {
      count++;
      today += b.extraTodayBy?.[resource] ?? (Object.keys(def.production.extra).length === 1 ? (b.extraToday ?? 0) : 0);
    } else if (processingOf(b, state.resources)?.output?.[resource] !== undefined) {
      count++;
      today += b.producedToday;
    } else if (def.cellar && (def.cellar.output ?? 'agedWine') === resource) {
      count++;
      today += b.agedToday ?? 0;
    } else if (b.field && FIELD_CROPS[b.field.crop ?? b.field.next]?.resource === resource) {
      count++;
      today += b.producedToday;
    }
  }
  return { count, today };
}

/** Kategorilere göre kart listesi (kategori order'ına göre; boş kategori yok). */
export function goodsCatalog(state) {
  const groups = new Map();
  for (const key of goodsKeys()) {
    const category = goodsCategoryOf(key);
    const def = RESOURCES[key];
    const amount = state.resources[key] ?? 0;
    const limit = limitOf(state, key);
    const locked = amount === 0 && goodsHint(state, key).open === false && producersOf(state, key).count === 0;
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push({ key, name: def.name, icon: def.icon, amount, limit, full: amount >= limit, empty: amount === 0, locked });
  }
  return [...groups.entries()]
    .map(([category, items]) => ({ key: category, name: GOODS_CATEGORIES[category].name, icon: GOODS_CATEGORIES[category].icon, order: GOODS_CATEGORIES[category].order, items }))
    .sort((a, b) => a.order - b.order);
}

/** Üst çubukta ayrı duran mallar (gerçekten tanımlı olanlar). */
export function pinnedGoods() {
  return GOODS_UI.pinned.filter((k) => RESOURCES[k]);
}

/** Nereden gelir: { buildings, merchant, imports } */
export function goodsSources(state, key) {
  const buildings = producerTypes(key).map((type) => {
    const def = BUILDINGS[type];
    const access = buildingStatus(state, type);
    const crop = (def.crops ?? []).find((c) => CROPS[c]?.resource === key);
    const fieldCrop = (def.field?.crops ?? []).find((c) => FIELD_CROPS[c]?.resource === key); // (35.4)
    const feed = def.production?.resource === key ? def.production.feed : null; // (35.2) yem isteyen yapı
    const cellar = def.cellar && (def.cellar.output ?? 'agedWine') === key ? def.cellar : null; // (35.6)
    const extraSeasons = def.production?.extraSeasons?.[key]; // (35.7) mevsimlik yan ürün
    const detail = crop && def.production?.resource !== key
      ? `ekim tercihi: ${CROPS[crop].shortName}`
      : fieldCrop
        ? (isPerennial(fieldCrop) ? FIELD_TEXT.perennialGoodsDetail : FIELD_TEXT.goodsDetail)
        : feed
          ? GOODS_TEXT.feedSource(feed.keys.map((k) => lower(nameOf(k))).join(', '))
          : cellar
            ? WINE_TEXT.cellarSource(cellar.ageDays)
            : extraSeasons?.length
              ? GOODS_TEXT.seasonOnly(extraSeasons.map((s) => lower(SEASONS.find((x) => x.key === s)?.name ?? s)).join(', '))
              : '';
    const entry = processingEntries(def).find((e) => e.output?.[key] !== undefined);
    const input = entry ? GOODS_TEXT.convert(amountsText(entry.input, true), amountsText(entry.output, true)) : '';
    const have = state.buildings.filter((b) => b.type === type && b.functional).length;
    return { type, name: def.name, detail, input, status: access.status, statusText: access.tail, canBuild: access.canBuild, have };
  });
  const merchant = TRADE_OFFERS.filter((o) => o.get?.[key] !== undefined && !o.buff).map((o) => ({
    id: o.id,
    text: GOODS_TEXT.merchantBuy(amountsText(o.give), amountsText(o.get), tierNameOf(o.minTier)),
  }));
  const imp = IMPORTS[key];
  const imports = imp?.get?.[key] !== undefined ? [{ id: key, text: GOODS_TEXT.importLine(amountsText(imp.give), amountsText(imp.get)) }] : [];
  return { buildings, merchant, imports };
}

const usesCache = new Map();

function computeUses(key) {
  const out = { processing: [], feed: [], items: [], buildings: [], research: [], projects: [], notes: [] };
  for (const def of Object.values(BUILDINGS)) {
    for (const entry of processingEntries(def)) {
      const need = entry.input?.[key];
      if (need !== undefined) out.processing.push({ name: def.name, amount: need, text: `${def.name}: ${GOODS_TEXT.convert(amountsText(entry.input, true), amountsText(entry.output, true))}` });
    }
    // (35.2) Yem: "Tavuk Kümesi: yumurta başına 0,5"
    const feed = def.production?.feed;
    if (feed?.keys.includes(key)) out.feed.push({ name: def.name, amount: feed.per, text: GOODS_TEXT.feedUse(def.name, lower(nameOf(def.production.resource)), feed.per) });
  }
  for (const def of Object.values(EQUIPMENT)) {
    const need = def.cost?.[key];
    if (need !== undefined) out.items.push({ name: def.name, amount: need, text: GOODS_TEXT.itemUse(def.name, need) });
  }
  if (CLOCK_GEAR.cost?.[key] !== undefined) out.items.push({ name: CLOCK_GEAR.name, amount: CLOCK_GEAR.cost[key], text: `${GOODS_TEXT.gearCast} ×${CLOCK_GEAR.cost[key]}` });
  for (const def of Object.values(BUILDINGS)) {
    const need = def.cost?.[key];
    if (def.buildable && need !== undefined) out.buildings.push({ name: def.name, amount: need, text: GOODS_TEXT.buildingUse(def.name, need) });
  }
  for (const def of Object.values(RESEARCH)) {
    const need = def.cost?.[key];
    if (need !== undefined) out.research.push({ name: def.name, amount: need, text: GOODS_TEXT.itemUse(def.name, need) });
  }
  for (const def of Object.values(CIVIC_PROJECTS)) {
    if (def.cost?.[key] !== undefined) out.projects.push({ name: def.name, amount: def.cost[key], text: GOODS_TEXT.itemUse(def.name, def.cost[key]) });
    (def.levels ?? []).forEach((level, i) => {
      if (level.cost?.[key] !== undefined) {
        const name = GOODS_TEXT.levelName(def.name, i + 1);
        out.projects.push({ name, amount: level.cost[key], text: GOODS_TEXT.itemUse(name, level.cost[key]) });
      }
    });
    if (def.provisions && (def.provisionsKeys ?? PROVISION_KEYS).includes(key)) out.projects.push({ name: def.name, amount: def.provisions, text: GOODS_TEXT.provisionsUse(def.name, def.provisions) });
  }
  for (const note of GOODS_NOTES[key] ?? []) out.notes.push({ name: note, amount: 0, text: note });
  return out;
}

/** Neyin girdisi: { processing, feed, items, buildings, research, projects, notes } (her girdi { name, amount, text }). */
export function goodsUses(key) {
  if (!usesCache.has(key)) usesCache.set(key, computeUses(key));
  return usesCache.get(key);
}

/** Fiyatlar ve takaslar. */
export function goodsPrices(state, key) {
  const exportValue = EXPORT.values[key];
  const crateKeep = EXPORT.crate.keep?.[key] ?? null;
  const contractDef = CONTRACTS[key];
  const multiplier = priceMultiplier(state, key);
  const offers = (side) => TRADE_OFFERS.filter((o) => o[side]?.[key] !== undefined && !o.buff);
  const imp = IMPORTS[key];
  return {
    harborBuilt: state.buildings.some((b) => b.type === 'harbor' && b.functional),
    export: exportValue !== undefined ? { value: exportValue, crateKeep } : null,
    contract: contractDef ? { qty: contractDef.qty, gold: contractDef.gold, buyer: contractDef.buyer, title: contractDef.title, multiplier, regional: Boolean(contractDef.regional), produced: (state.stats?.goods?.[key] ?? 0) > 0 } : null,
    merchantSell: offers('give').map((o) => ({ id: o.id, text: GOODS_TEXT.merchantSell(amountsText(o.give), amountsText(o.get ?? {}), tierNameOf(o.minTier)) })),
    merchantBuy: offers('get').map((o) => ({ id: o.id, text: GOODS_TEXT.merchantBuy(amountsText(o.give), amountsText(o.get), tierNameOf(o.minTier)) })),
    import: imp?.get?.[key] !== undefined ? { gold: imp.give.gold, qty: imp.get[key], text: GOODS_TEXT.importLine(amountsText(imp.give), amountsText(imp.get)) } : null,
  };
}

/** Kışın günde yakılan toplam odun (0.1 yuvarlı); yalnızca GOODS_LIVE'da 'heating' olan mal için anlamlıdır. */
export function heatingCost(state) {
  return Math.round(heatingPerDay(state) * 10) / 10;
}

/** Seçili malın bütün ayrıntısı. */
export function goodsDetail(state, key) {
  const def = RESOURCES[key];
  const { count, today } = producersOf(state, key);
  const category = goodsCategoryOf(key);
  const rule = spoilRuleOf(key);
  const spoil = rule
    ? { safeStock: rule.safeStock, perHour: rule.perHour, when: rule.when, granary: rule.granary, protected: Boolean(rule.granary && hasGranary(state)) }
    : null;
  return {
    key,
    name: def.name,
    longName: def.longName ?? def.name,
    icon: def.icon,
    hint: def.hint ?? '',
    category,
    categoryName: GOODS_CATEGORIES[category].name,
    amount: state.resources[key] ?? 0,
    limit: limitOf(state, key),
    foodValue: def.foodValue ?? null,
    foodGroup: def.foodValue > 0 ? { key: foodGroupOf(key), name: FOOD_GROUPS[foodGroupOf(key)].name } : null, // (35.1)
    spoil, // (35.3)
    today,
    producing: count,
    heating: GOODS_LIVE[key] === 'heating' ? heatingCost(state) : null,
    sources: goodsSources(state, key),
    uses: goodsUses(key),
    prices: goodsPrices(state, key),
  };
}

/** (35.1) Pencere başlığındaki Sofra özeti: { text, tip } (dün yenen grup sayısı; ipucunda her grup bir satır). */
export function goodsDiet(state) {
  const lines = dietSummary(state).map((g) => {
    if (g.yesterday > 0) return DIET_TEXT.groupEaten(g.name, g.yesterday);
    if (!g.available) return DIET_TEXT.groupNoFood(g.name);
    return g.inStock ? DIET_TEXT.groupInStock(g.name) : DIET_TEXT.groupNotStocked(g.name);
  });
  return { text: GOODS_TEXT.dietHeader(dietVariety(state)), tip: [...lines, DIET_TEXT.tipFooter].join('\n') };
}
