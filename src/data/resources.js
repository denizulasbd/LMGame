// Kasabanın ortak kaynakları. Miktarlar GameState.resources'ta, kurallar burada.
//
//   Temel kaynaklar  : Odun, Taş, Yiyecek (toplama ve temel üretim yapıları)
//   İşlenmiş mallar  : (10. aşama) Yün / Kumaş, Demir Cevheri, Un / Ekmek — üretim zincirlerinden gelir
//   processed        : HUD'da "İşlenmiş mallar" satırında (açılır / özet görünüm) durur; stoğu bitince günlüğe
//                      "tükendi" yazılmaz (zanaatkâr son parçayı kullandıkça her seferinde yazmasın)
//   foodValue        : 1 birimin yiyecek değeri. Ekmek 2,5'tir: öğünler ve göç koşulu ekmeği bu değerle sayar
//                      (bkz. EconomySystem.consumeFood, TownStatus.foodSupply)
//   foodGroup        : (35.1) besin grubu (data/diet.js -> FOOD_GROUPS)
//   longName / hint  : HUD ipucu ve panellerdeki uzun ad / ne işe yaradığı
//   Kumaş, Fıçı Şerbeti: (24.2) Dokuma Tezgâhı ve Şerbethane'nin işlediği katma değerli ürünler (data/refinery.js)
//   Keten, Şerbetçiotu : (24. aşama) bahçenin ekim tercihiyle yetişen tarımsal hammaddeler (data/crops.js)
//   category         : (35.0) Mallar penceresindeki kategori (data/goods.js -> GOODS_CATEGORIES)
//   treasury         : (12. aşama) Kasaba Hazinesi: depo sınırı yoktur, ihracattan gelir, harikada harcanır
export const RESOURCES = {
  wood: { name: 'Odun', icon: 'wood', category: 'basic', hint: 'İnşaat, ısınma ve zanaat malzemesi' },
  stone: { name: 'Taş', icon: 'stone', category: 'basic', hint: 'İnşaat ve yükseltme malzemesi' },
  food: { name: 'Yiyecek', icon: 'food', category: 'food', foodValue: 1, foodGroup: 'grain', hint: 'Öğünler, handaki sıcak yemek ve fırındaki ekmek' },
  wool: {
    name: 'Yün',
    longName: 'Yün ve Kumaş',
    icon: 'wool',
    category: 'animal',
    processed: true,
    hint: 'Koyun Ağılı üretir. Kışlık palto ve sırt çantası malzemesi',
  },
  iron: {
    name: 'Demir',
    longName: 'Demir Cevheri',
    icon: 'iron',
    category: 'mineral',
    processed: true,
    hint: 'Demir Madeni çıkarır. Sağlam (çelik başlı) alet malzemesi',
  },
  bread: {
    name: 'Ekmek',
    longName: 'Un ve Ekmek',
    icon: 'bread',
    category: 'food',
    processed: true,
    foodValue: 2.5,
    foodGroup: 'grain',
    hint: 'Yel Değirmeni ve Fırın 1 yiyecekten 1 sıcak ekmek yapar: her ekmek 2,5 yiyecek değerindedir',
  },
  // (24. aşama) Sebze Bahçesi'nin ekim tercihiyle yetişen tarımsal hammaddeler (gıda değildir; Ürün Silosu'nda saklanır)
  flax: {
    name: 'Keten',
    longName: 'Keten Lifi',
    icon: 'flax',
    category: 'crop',
    processed: true,
    hint: "Sebze Bahçesi'nde 'Keten' ekilince yetişir. Lifli sanayi hammaddesi (gıda değildir): ileride dokumada kullanılacak",
  },
  hops: {
    name: 'Şerbetçiotu',
    longName: 'Meyve ve Şerbetçiotu',
    icon: 'hops',
    category: 'crop',
    processed: true,
    hint: "Sebze Bahçesi'nde 'Meyve / Şerbetçiotu' ekilince yetişir. Tatlı meyve ve aromatik bitki (gıda değildir): ileride han ve şerbet için",
  },
  // (24.2) katma değerli ürünler: Dokuma Tezgâhı ve Şerbethane (data/refinery.js)
  cloth: {
    name: 'Kumaş',
    longName: 'Keten Kumaş',
    icon: 'cloth',
    category: 'craft',
    processed: true,
    hint: "Dokuma Tezgâhı 2 ketenden 1 top kumaş dokur. Pazar Yeri'nde Dayanıklı Giysi olur (kışın soğuğa karşı korur); dokunan kumaş refaha kalıcı katkı verir. Değerli bir ihraç malı olacak",
  },
  sherbet: {
    name: 'Fıçı Şerbeti',
    longName: 'Fıçı Şerbeti',
    icon: 'sherbet',
    category: 'craft',
    processed: true,
    hint: "Şerbethane 2 şerbetçiotundan 1 fıçı şerbet yapar. Hana taşınır: handa içen sakinin keyfi ve sosyalliği iki kat hızlı dolar, güne Keyifli Damak'la başlar. Kıymetli bir ihraç malı olacak",
  },
  // (20. aşama) Ulu Saat Kulesi'nin Mekanizma & Çan aşaması için Zanaat Atölyesi'nde dökülür (data/goldenAge.js)
  gears: {
    name: 'Kadim Dişli',
    longName: 'Kadim Pirinç-Çelik Dişli',
    icon: 'gears',
    category: 'craft',
    processed: true,
    hint: "Zanaat Atölyesi demir ve altından döker. Ulu Saat Kulesi'nin Mekanizma & Çan aşamasında kullanılır",
  },
  // (35.2) Tavuk Kümesi ve Keçi Ağılı: sofraya girer (Et ve Yumurta, Süt Ürünleri) ya da limanda / tüccarda satılır
  egg: {
    name: 'Yumurta',
    longName: 'Taze Yumurta',
    icon: 'egg',
    processed: true,
    category: 'animal',
    foodValue: 1.5,
    foodGroup: 'protein',
    hint: 'Tavuk Kümesi yumurtlar (tavuklar kilerden yem yer). Sofraya Et ve Yumurta olarak girer ya da satılır',
  },
  goatMilk: {
    name: 'Keçi Sütü',
    longName: 'Taze Keçi Sütü',
    icon: 'goatMilk',
    processed: true,
    category: 'animal',
    foodValue: 1,
    foodGroup: 'dairy',
    spoil: { perHour: 0.03, safeStock: 15, when: 'always' },
    hint: 'Kayalıktaki Keçi Ağılı sağar; keçiler yem istemez. Bekledikçe ekşir: sofrada içilir ya da Mandıra peynire çevirir',
  },
  // (35.3) İnek Ahırı ve Mandıra: süt ekşir, peynir bozulmaz; sofra ya da satış / Yöresel Talep
  milk: {
    name: 'İnek Sütü',
    longName: 'Taze İnek Sütü',
    icon: 'milk',
    processed: true,
    category: 'animal',
    foodValue: 1,
    foodGroup: 'dairy',
    spoil: { perHour: 0.03, safeStock: 15, when: 'always' },
    hint: 'İnek Ahırı sağar (geniş otlak ve yem ister). Bekledikçe ekşir: sofrada içilir ya da Mandıra peynire çevirir',
  },
  cowCheese: {
    name: 'İnek Peyniri',
    longName: 'Olgun İnek Peyniri',
    icon: 'cowCheese',
    processed: true,
    category: 'food',
    foodValue: 3.5,
    foodGroup: 'dairy',
    hint: 'Mandıra inek sütünden yapar; bozulmaz, sofrada değerlidir ve limanda iyi para eder',
  },
  goatCheese: {
    name: 'Keçi Peyniri',
    longName: 'Tulum Keçi Peyniri',
    icon: 'goatCheese',
    processed: true,
    category: 'food',
    foodValue: 3.5,
    foodGroup: 'dairy',
    hint: 'Mandıra keçi sütünden yapar; bozulmaz, sofrada değerlidir ve gemiler Yöresel Talep olarak ister',
  },
  // (35.4) Büyük Tarla ürünleri: arpa (ucuz hayvan yemi, gıda değil) ve sebze (sofrada Meyve ve Sebze)
  barley: {
    name: 'Arpa',
    longName: 'Arpa Tanesi',
    icon: 'barley',
    processed: true,
    category: 'crop',
    hint: "Büyük Tarla'da yetişir. Tavuk ve ineklerin yemi: kiler kıtken de verilir",
  },
  vegetables: {
    name: 'Sebze',
    longName: 'Taze Sebze',
    icon: 'vegetables',
    processed: true,
    category: 'crop',
    foodValue: 1.5,
    foodGroup: 'produce',
    hint: "Büyük Tarla'da yetişir. Sofraya Meyve ve Sebze grubunu getirir ya da satılır",
  },
  // (35.5) Meyve Bahçesi ve Bağ: meyve sofrada Meyve ve Sebze, üzüm gıda değil (şaraplık; bekleyince ezilir)
  fruit: {
    name: 'Meyve',
    longName: 'Taze Meyve',
    icon: 'fruit',
    processed: true,
    category: 'crop',
    foodValue: 1.5,
    foodGroup: 'produce',
    hint: "Meyve Bahçesi'nde yaz ve sonbaharda toplanır. Sofraya Meyve ve Sebze grubunu getirir ya da satılır",
  },
  grapes: {
    name: 'Üzüm',
    longName: 'Şaraplık Üzüm',
    icon: 'grapes',
    processed: true,
    category: 'crop',
    spoil: { perHour: 0.02, safeStock: 30, when: 'always' },
    hint: 'Bağda sonbaharda toplanır. Şaraplık üzüm: sofrada yenmez, Şaraphane şarap yapar; bekleyince ezilir',
  },
  // (35.6) Şaraphane ürünleri: gıda değil; değeri ticaret ve zaman (mahzende yıllanma)
  wine: {
    name: 'Şarap',
    longName: 'Genç Şarap',
    icon: 'wine',
    processed: true,
    category: 'craft',
    hint: 'Şaraphane 4 üzümden 1 şarap yapar; hemen satılabilir ya da mahzende bekleyip Yıllanmış Şarap olur',
  },
  agedWine: {
    name: 'Yıllanmış Şarap',
    longName: 'Mahzende Yıllanmış Şarap',
    icon: 'agedWine',
    processed: true,
    category: 'craft',
    hint: 'Şaraphane mahzeninde yıllanmış şarap: limanda yüksek fiyata gider ve gemiler Yöresel Talep olarak ister',
  },
  // (35.7) Sonbaharda sürüden ayrılan besi hayvanlarından et ve Kasap'ta pastırma
  meat: {
    name: 'Et',
    longName: 'Taze Et',
    icon: 'meat',
    category: 'animal',
    processed: true,
    foodValue: 2,
    foodGroup: 'protein',
    spoil: { perHour: 0.05, safeStock: 10, when: 'always', notice: 'meat' },
    hint: 'Sonbaharda sürüden ayrılan hayvanlar kesilir. Taze et çabuk bozulur: sofrada yenir ya da Kasap pastırma yapar',
  },
  pastirma: {
    name: 'Pastırma',
    longName: 'Tütsülenmiş Pastırma',
    icon: 'pastirma',
    category: 'food',
    processed: true,
    foodValue: 3,
    foodGroup: 'protein',
    hint: 'Kasap ve Tütsühane taze eti tuzlayıp tütsüler; bozulmaz, kışlık gıdadır ve gemiler Yöresel Talep olarak ister',
  },
  gold: {
    name: 'Altın',
    longName: 'Kasaba Hazinesi',
    icon: 'coin',
    category: 'treasury',
    processed: true,
    treasury: true,
    hint: 'Büyük Ticaret Limanı\'ndan ihraç edilen mallar altına döner. Depo sınırı yoktur; Ulu Saat Kulesi\'nin aşamalarında harcanır',
  },
};
export const RESOURCE_KEYS = Object.keys(RESOURCES);
// Temel kaynaklar ve işlenmiş mallar (HUD bunları iki satırda gösterir)
export const BASE_RESOURCE_KEYS = RESOURCE_KEYS.filter((k) => !RESOURCES[k].processed);
export const GOODS_KEYS = RESOURCE_KEYS.filter((k) => RESOURCES[k].processed);
// Yiyecek yerine sayılan kaynaklar (yiyecek, ekmek). Modül yüklenirken hesaplanır: yeni kod systems/Diet.js -> foodKeys() kullanır
export const FOOD_KEYS = RESOURCE_KEYS.filter((k) => RESOURCES[k].foodValue);

// Yeni oyunun başlangıç stoğu: yazılmayan her mal 0 başlar (yeni eklenen mal da)
const START = { wood: 30, stone: 20, food: 25 };
export const STARTING_RESOURCES = Object.fromEntries(RESOURCE_KEYS.map((k) => [k, START[k] ?? 0]));

// Depo binası olmadan her kaynaktan saklanabilecek miktar (her Kiler buna eklenir)
export const BASE_STORAGE_CAPACITY = 100;

// Kilerden / evden yenen bir öğünün maliyeti (yiyecek değeri; en az yenen besin grubundan, grup içinde önce ekmek yenir)
export const MEAL_FOOD_COST = 3;

/** "Odun 25, Taş 10" gibi okunabilir maliyet metni. */
export function formatCost(cost) {
  const parts = Object.entries(cost ?? {}).map(([k, v]) => `${RESOURCES[k].name} ${v}`);
  return parts.length ? parts.join(', ') : 'Ücretsiz';
}

/**
 * (30.1) Yetersiz kaynak bildiriminin "nereden bulunur" ipucu (yalnızca temel kaynaklar için): oyuncu yapı kuramayınca
 * Topla aracını bulabilsin. Örn. eksik = ['stone'] -> "Topla aracıyla kayalardan."
 */
const SOURCE_PHRASES = { wood: 'ağaçlardan', stone: 'kayalardan', food: 'çalılardan' };
export function sourceHint(missingKeys) {
  const phrases = missingKeys.filter((k) => SOURCE_PHRASES[k]).map((k) => SOURCE_PHRASES[k]);
  return phrases.length ? ` · Topla aracıyla ${phrases.join(', ')}.` : '';
}

/** (36.3, NPC-09) Depo dolu olduğu için iade edilemeyen kaynak bildirimi: "Depo dolu: 12 odun iade edilemedi". */
export function formatRefundOverflow(lost) {
  const parts = Object.entries(lost ?? {})
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `${v} ${(RESOURCES[k]?.name ?? k).toLocaleLowerCase('tr')}`);
  return parts.length ? `Depo dolu: ${parts.join(', ')} iade edilemedi` : '';
}
