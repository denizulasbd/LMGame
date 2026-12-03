// (35.0) Mallar penceresi: kategoriler, üst çubukta sabitlenen mallar, pencere metinleri.
// Yeni mal eklemek: data/resources.js'e girdi + category. Yeni kategori: buraya bir satır (order ile sıralanır).
import { MEAL_FOOD_COST, RESOURCES } from './resources.js';
import { BUILDINGS } from './buildings.js';
import { WINE_TEXT } from './wine.js';

export const GOODS_CATEGORIES = {
  basic: { name: 'Temel Malzemeler', icon: 'wood', order: 1 },
  food: { name: 'Gıda', icon: 'bread', order: 2 },
  animal: { name: 'Hayvansal Ürünler', icon: 'wool', order: 3 },
  crop: { name: 'Tarım Ürünleri', icon: 'flax', order: 4 },
  mineral: { name: 'Maden', icon: 'iron', order: 5 },
  craft: { name: 'Zanaat Ürünleri', icon: 'cloth', order: 6 },
  other: { name: 'Diğer', icon: 'wood', order: 99 }, // kategorisi yazılmamış ya da bilinmeyen mal buraya düşer
};

export const HIDDEN_CATEGORIES = ['treasury']; // pencerede mal olarak gösterilmez (altın başlıkta)

export const GOODS_UI = {
  pinned: ['food'], // üst çubukta ayrı görünen mallar (kullanıcı kararı: yalnız Yiyecek)
  refreshMs: 500,
  maxBuildingUses: 6,
  prefKey: 'lmgame.goods.selected',
  filterPrefKey: 'lmgame.goods.filter',
  narrowPx: 700,
  toggleIcon: 'bread', // üst çubuktaki Mallar düğmesinin simgesi (resources.js simge adı)
  filters: ['all', 'owned'],
  defaultFilter: 'all',
};

// Kodla türetilemeyen kullanım alanları (kısa, güler yüzlü). Türetilenleri (yapı / eşya / araştırma / proje maliyeti,
// işleme girdisi) buraya YAZMA.
export const GOODS_NOTES = {
  food: [`Sakinlerin öğünleri (öğün başı ${MEAL_FOOD_COST} yiyecek değeri)`, 'Handaki sıcak yemek'],
  bread: [`Öğünlerde önce ekmek yenir (her biri ${String(RESOURCES.bread.foodValue).replace('.', ',')} yiyecek değeri)`],
  wood: ['Kışın ısınma gideri'],
  cloth: ["Pazar Yeri'nde Dayanıklı Giysi dikilir (kışın soğuğa karşı korur)", 'Dokunan kumaş refaha kalıcı katkı verir'],
  sherbet: ['Hana taşınır: handa içenlerin keyfi ve sosyalliği iki kat hızlı dolar'],
  gears: ["Ulu Saat Kulesi'nin Mekanizma & Çan aşaması"],
  wine: [WINE_TEXT.goodsWineNote(BUILDINGS.winery.cellar.ageDays)],
};

// Canlı (duruma bağlı) ek satırlar: mal anahtarı -> ek türü. Şimdilik yalnız kışın ısınma gideri.
export const GOODS_LIVE = { wood: 'heating' };

// Kullanım gruplarının pencere başlıkları (Goods.js -> goodsUses alan adlarıyla aynı)
export const GOODS_USE_GROUPS = [
  ['processing', 'İşleme'],
  ['feed', 'Yem'], // (35.2) production.feed
  ['items', 'Eşya'],
  ['buildings', 'Yapı'],
  ['research', 'Araştırma'],
  ['projects', 'Kasaba projesi'],
  ['notes', 'Diğer'],
];

// Pencere metinleri: başlıklar, boş durum, süzgeç adları, düğmeler, ... (arayüz kodunda gömülü metin olmasın)
export const GOODS_TEXT = {
  title: 'Mallar',
  toggleLabel: 'Mallar',
  toggleTip: 'Mallar (E): bütün hammaddeler ve ürünler, kategorilere göre',
  treasury: (n) => `Hazine: ${n} altın`,
  filters: { all: 'Tümü', owned: 'Elde olanlar' },
  emptyFilter: 'Elde mal yok. "Tümü"ne bakarak neyin geleceğini görebilirsin.',
  locked: 'Kilitli',
  heating: (n) => `Kışın ısınma gideri: −${n}/gün`,
  sections: { storage: 'Depo', sources: 'Nereden gelir', uses: 'Neler üretilir / nerede kullanılır', prices: 'Satış ve takas' },
  storage: (amount, limit) => `${amount} / ${limit}`,
  foodValue: (v) => `1 birim = ${String(v).replace('.', ',')} yiyecek değeri`,
  foodGroup: (name) => `Besin grubu: ${name}`, // (35.1)
  dietHeader: (n) => `Sofra: dün ${n} çeşit`, // (35.1) başlıkta; ipucu satırları data/diet.js -> DIET_TEXT
  today: (n) => `bugün +${n}`,
  working: (n) => `${n} yapı çalışıyor`,
  noneWorking: 'şu an çalışan yapı yok',
  buildBtn: 'İnşa et',
  buildTip: 'İnşa menüsünde bu yapıyı seç',
  builtTag: 'kurulu',
  noProducer: 'Üreten yapı yok',
  status: { open: 'şimdi kurulabilir', locked: 'açılmamış', needs: 'önce gerekli yapı' },
  convert: (inputs, outputs) => `${inputs} → ${outputs}`,
  moreBuildings: (n) => `ve ${n} yapı daha`,
  merchantBuy: (give, get, tier) => `Gezgin tüccardan: ${give} → ${get}${tier ? `, ${tier} seviyesinden` : ''}`,
  merchantSell: (give, get, tier) => `Tüccara verilir: ${give} → ${get}${tier ? `, ${tier} seviyesinden` : ''}`,
  importLine: (give, get) => `Ticaret İskelesi ithalatı: ${give} → ${get}`,
  exportLine: (value) => `Liman ihracatı: birim başı ${value} altın`,
  exportNoHarbor: (value) => `Liman ihracatı: birim başı ${value} altın (Büyük Ticaret Limanı kurulunca)`,
  exportCrateLine: (value, keep) => `Liman ihracatı: birim başı ${value} altın (İhracat sandığıyla satılır; ${keep} birim kasabada kalır)`,
  exportCrateNoHarbor: (value, keep) => `Liman ihracatı: birim başı ${value} altın (Büyük Ticaret Limanı kurulunca · İhracat sandığıyla satılır; ${keep} birim kasabada kalır)`,
  contract: (qty, gold, buyer) => `Sözleşme: ${qty} birim → ${gold} altın · ${buyer}`,
  contractSaturated: (pct) => `pazar doygun: %${pct}`,
  regional: (qty, gold, buyer) => `Yöresel Talep: ${qty} birim → ${gold} altın · ${buyer}`, // (35.1)
  regionalLocked: 'kasaba bu malı üretince gemiler sormaya başlar',
  regionalOpen: 'gemiler sırayla soruyor',
  buildingUse: (name, amount) => `${name} inşası ×${amount}`,
  feedUse: (name, product, per) => `${name}: ${product} başına ${String(per).replace('.', ',')}`, // (35.2)
  feedSource: (feeds) => `yem: ${feeds}`, // (35.2)
  seasonOnly: (seasons) => `yalnız ${seasons}`, // (35.7) mevsimlik yan ürün
  itemUse: (name, amount) => `${name} ×${amount}`,
  levelName: (name, level) => `${name} (${level}. kademe)`,
  provisionsUse: (name, n) => `${name}: ${n} erzak (önce ekmek, sonra yiyecek)`,
  gearCast: 'Kadim Dişli dökümü',
  spoilMilk: (safe, pct) => `Bekledikçe ekşir: kilerde ${safe}'i aşan sütün saatte %${pct}'ü bozulur`,
  spoilAlways: (safe, pct) => `Bekledikçe bozulur: kilerde ${safe}'i aşan kısmın saatte %${pct}'ü bozulur`,
  spoilCrop: (safe, pct) => `Yağmurda ve kışın bozulur: silosuzken ${safe}'i aşan mahsulün saatte %${pct}'ü bozulur`,
  spoilProtected: 'Ürün Silosu korur: yağmurda ve kışın bozulmaz',
  empty: 'Bir mal seç.',
};
