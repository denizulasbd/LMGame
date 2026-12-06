// Gezgin tüccar ve takas teklifleri. Kurallar src/systems/EventSystem.js'te, pencere
// src/ui/components/TradePanel.js'te.
//   give : kasabanın verdiği, get : kasabanın aldığı, buff : alınan kasaba bonusu (data/town.js)
//   stock: bir ziyarette bu teklif kaç kez yapılabilir
//   seasons: yalnızca bu mevsimlerde sunulur (yoksa her mevsim)
//   minTier: (10. aşama) kasaba en az bu seviyedeyse sunulur (data/town.js -> TOWN_TIERS); kasaba
//            büyüdükçe tüccarın mal çeşitliliği artar, her teklifin stoğu da merchantBonus kadar büyür
import { GOLDEN_OFFERS } from './goldenAge.js';
import { TOWN_TIERS } from './town.js';

/** Bu mevsimde ve bu kasaba seviyesinde sunulan teklifler; (20. aşama) Altın Çağ'da nadir tohum ve antik kitap da. */
export function offersFor(seasonKey, tier = 1, goldenAge = false) {
  const all = goldenAge ? [...TRADE_OFFERS, ...GOLDEN_OFFERS] : TRADE_OFFERS;
  return all.filter((o) => (!o.seasons || o.seasons.includes(seasonKey)) && (o.minTier ?? 1) <= tier);
}

/** Bir teklifin bu kasaba seviyesindeki ziyaret başı stoğu (seviye arttıkça mal miktarı artar). */
export function offerStock(offer, tier = 1) {
  const def = TOWN_TIERS.find((t) => t.tier === tier) ?? TOWN_TIERS[0];
  return offer.stock + (offer.buff || offer.grant ? 0 : def.merchantBonus ?? 0);
}

export const TRADE_OFFERS = [
  { id: 'woodForFood', give: { wood: 12 }, get: { food: 8 }, stock: 3 },
  { id: 'stoneForFood', give: { stone: 10 }, get: { food: 8 }, stock: 3 },
  { id: 'foodForWood', give: { food: 10 }, get: { wood: 10 }, stock: 3 },
  { id: 'foodForStone', give: { food: 10 }, get: { stone: 8 }, stock: 3 },
  // Sonbahar: tüccar kışlık erzak ve odun yüküyle gelir
  { id: 'winterProvisions', give: { stone: 15 }, get: { food: 25 }, stock: 2, seasons: ['autumn'], name: 'Kışlık Erzak' },
  { id: 'firewood', give: { food: 15 }, get: { wood: 25 }, stock: 2, seasons: ['autumn'], name: 'Odun Yükü' },
  // Köy (2. seviye): işlenmiş mallar
  { id: 'woolBale', give: { food: 12 }, get: { wool: 6 }, stock: 2, minTier: 2, name: 'Yün Balyası' },
  { id: 'ironIngots', give: { stone: 12 }, get: { iron: 4 }, stock: 2, minTier: 2, name: 'Demir Külçesi' },
  // (35.2) yumurta: ucuz giriş (Mezra) ve Köy'de satış
  { id: 'eggBasket', give: { wood: 10 }, get: { egg: 8 }, stock: 2, name: 'Yumurta Sepeti' },
  { id: 'sellEggs', give: { egg: 12 }, get: { stone: 10 }, stock: 2, minTier: 2, name: 'Yumurta Satışı' },
  // (35.3) peynir: Köy'de alış ve Kasaba'da demir karşılığı satış
  { id: 'cheeseWheel', give: { wood: 16 }, get: { cowCheese: 3 }, stock: 2, minTier: 2, name: 'Peynir Tekerleği' },
  // (35.4) arpa ve sebze: Mezra'da ucuz arpa çuvalı, Köy'de sebze satışı
  { id: 'barleySack', give: { wood: 10 }, get: { barley: 20 }, stock: 2, name: 'Arpa Çuvalı' },
  { id: 'sellVegetables', give: { vegetables: 15 }, get: { wood: 18 }, stock: 2, minTier: 2, name: 'Sebze Satışı' },
  // (35.5) meyve ve üzüm: Köy'de meyve kasası, Kasaba'da üzüm satışı
  { id: 'fruitCrate', give: { wood: 12 }, get: { fruit: 10 }, stock: 2, minTier: 2, name: 'Meyve Kasası' },
  // Kasaba (3. seviye): kervan; ekmek getirir, kasabanın yün ve demir fazlasını alır
  { id: 'breadBasket', give: { wood: 14 }, get: { bread: 6 }, stock: 2, minTier: 3, name: 'Ekmek Sepeti' },
  { id: 'sellWool', give: { wool: 8 }, get: { food: 16 }, stock: 2, minTier: 3, name: 'Yün Satışı' },
  { id: 'sellIron', give: { iron: 6 }, get: { stone: 18 }, stock: 2, minTier: 3, name: 'Demir Satışı' },
  { id: 'sellCheese', give: { goatCheese: 4 }, get: { iron: 5 }, stock: 2, minTier: 3, name: 'Tulum Satışı' },
  { id: 'sellGrapes', give: { grapes: 20 }, get: { stone: 15 }, stock: 2, minTier: 3, name: 'Üzüm Satışı' },
  { id: 'sellAgedWine', give: { agedWine: 2 }, get: { iron: 8 }, stock: 1, minTier: 3, name: 'Yıllanmış Şarap Takası' },
  { id: 'sellPastirma', give: { pastirma: 6 }, get: { iron: 6 }, stock: 2, minTier: 3, name: 'Pastırma Takası' },
  // Gelişmiş Şehir (4. seviye): büyük kervan ve lonca ustaları
  { id: 'cityCaravan', give: { food: 30, wood: 20 }, get: { iron: 10, wool: 10 }, stock: 1, minTier: 4, name: 'Şehir Kervanı' },
  {
    id: 'guildMasters',
    give: { iron: 6, wool: 6 },
    buff: 'guild',
    stock: 1,
    minTier: 4,
    name: 'Lonca Ustaları',
    description: '1 gün boyunca herkes %20 daha hızlı çalışır, keyfi daha yavaş düşer.',
  },
  {
    id: 'toolKit',
    give: { wood: 15, stone: 15 },
    buff: 'tools',
    stock: 1,
    name: 'Alet Paketi',
    description: '1 gün boyunca herkes %25 daha hızlı çalışır.',
  },
  {
    id: 'townFeast',
    give: { food: 25 },
    buff: 'feast',
    stock: 1,
    name: 'Kasaba İkramı',
    description: 'Herkesin keyfi hemen artar ve 1 gün boyunca yavaş düşer.',
  },
];

export const MERCHANT = {
  // Kasaba seviyesine göre tüccarın unvanı (Mezra, Köy, Kasaba, Gelişmiş Şehir)
  titles: ['Gezgin Tüccar', 'Gezgin Tüccar', 'Kervancı', 'Kervanbaşı'],
  arrivalHour: 9,
  departHour: 18,
  intervalDays: [2, 3],   // iki ziyaret arası gün
  firstVisitDelayDays: 1, // pazar tamamlandıktan sonraki ilk ziyaret
  names: ['Rıza', 'Nermin', 'Halil', 'Gülsüm'],
  appearances: [
    { hair: 'hat', hairColor: 'brown', skin: 'tan', shirt: 'mustard', pants: 'brown' },
    { hair: 'bun', hairColor: 'gray', skin: 'light', shirt: 'teal', pants: 'plum' },
    { hair: 'short', hairColor: 'black', skin: 'deep', shirt: 'red', pants: 'navy' },
    { hair: 'long', hairColor: 'auburn', skin: 'medium', shirt: 'lavender', pants: 'denim' },
  ],
};

// ---------------------------------------------------------------------------
// İhracat (12. aşama): Büyük Ticaret Limanı'na nehirden ticaret teknesi gelir. Mantık src/systems/HarborSystem.js'te.
//   values       : bir birimin altın değeri (Kasaba Hazinesi)
//   thresholds   : limanın "fazlalık ihracatı" seçenekleri: bu sınırın üstündeki stok tekneyle gider (null = kapalı)
//   crate        : "İhracat Sandığı Hazırla": her kaynaktan keep[mal] (yoksa minStock) stokta kalacak şekilde en çok perResource birim
//   intervalHours: iki tekne arası (oyun saati); tekneler 06:00-20:00 arası gelir
//   dockHours    : teknenin rıhtımda yükleme süresi; capacity: bir teknenin taşıyabileceği en çok birim
//   daily        : (44 düzeltme) Liman'ın GÜNLÜK taşıma hacmi: tekneler, İhracat Sandığı ve Büyük İhracat Seferi aynı günlük sınırı paylaşır
//                  (limit birim/gün; grandMultiplier: Büyük Sefer günü sınır bu katına çıkar). Sayaç state.trade.volume = { day, units, grand }.
//                  Denizci Pusulası ve Dünya İzi kapasite çarpanları hem tekneye hem günlük sınıra oranla uygulanır.
//   text         : Liman panelindeki satırlar
//   speed        : teknenin nehirde süzülme hızı (dünya pikseli / oyun-hızlı saniye)
//   bonusChance  : yüklü bir seferin nadir ticaret bonusu (Ticaret Bereketi) getirme olasılığı
//   grandVoyage  : (14. aşama) Büyük İhracat Seferi fermanı: fiyat (altın), bekleme, kapasite katı, geçici sınır, değer bonusu
// ---------------------------------------------------------------------------
export const EXPORT = {
  values: { wood: 1, stone: 1, food: 1, wool: 3, iron: 4, bread: 3, cloth: 6, sherbet: 7, egg: 2, goatMilk: 2, milk: 2, cowCheese: 9, goatCheese: 11, barley: 1, vegetables: 2, fruit: 2, grapes: 2, wine: 14, agedWine: 32, meat: 2, pastirma: 9 }, // (24.3) kumaş, şerbet; (35.2) yumurta, keçi sütü; (35.3) inek sütü, peynirler; (35.4) arpa, sebze; (35.5) meyve, üzüm; (35.6) şarap, yıllanmış şarap; (35.7) et, pastırma; (36.0) pastırma 12 -> 9
  thresholds: [null, 250, 400, 550],
  defaultThreshold: 400,
  // (36.1, ECO-06) Değerli mallar 100 stoğa ulaşmadığı için sandıkta yalnız keep[mal] kadarı kasabada bırakılır; otomatik eşikler değişmez.
  crate: {
    perResource: 40,
    minStock: 100,
    keep: { cowCheese: 10, goatCheese: 10, wine: 10, agedWine: 10, pastirma: 10, cloth: 10, sherbet: 10 },
  },
  intervalHours: 4,
  dockHours: 1.5,
  capacity: 10, // (44 düzeltme) 864'ten 10'a: günde ~3 tekne; günlük sınır tekne + sandık + Büyük Sefer toplamını keser
  daily: { limit: 30, grandMultiplier: 2.5 }, // Büyük Sefer günü sınır, kervan kapasite katıyla (grandVoyage.capacityMultiplier) aynı oranda büyür
  text: {
    moved: (moved, limit) => `Bugün taşınan: ${moved} / ${limit} birim`,
    crateFull: (limit) => `Rıhtımda zaten ${limit} birimlik sandık bekliyor: tekneler yükleyince yenisini hazırlayabilirsin`,
  },
  speed: 18,
  hours: { from: 6, to: 20 },
  bonusChance: 0.2,
  bonusBuff: 'prosperity',
  // 14. aşama: "Büyük İhracat Seferi" fermanı (limanın paneli): büyük bir kervan teknesi hemen yola çıkar, normal
  // teknenin capacityMultiplier katı yük alır ve sınırı threshold'a indirerek fazlalığı boşaltır. Altınla ödenir,
  // cooldownDays günde bir ilan edilir.
  grandVoyage: { price: 160, cooldownDays: 2, capacityMultiplier: 2.5, threshold: 350, valueBonus: 1.1 },
};
