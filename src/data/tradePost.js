// (24.3) Dış ticaret: Ticaret İskelesi / Kervan Konağı, ihracat sözleşmeleri, pazar doygunluğu ve hammadde ithalatı.
// Yapı tanımı data/buildings.js -> tradingPost; saf hesaplar systems/TradePost.js'te, takvim ve olaylar systems/TradePostSystem.js'te.
// Rastgelelik kullanılmaz: talepler ve takvim ziyaret sayısından türetilir, hiçbir üretecin sırası değişmez.
//
//   VISIT
//     firstHours    : yapı tamamlandıktan sonra ilk geminin / kervanın gelmesine kalan en az süre (saat); varışlar arrivalHour'da
//     intervalDays  : iki ziyaret arası gün (sırayla 3 ve 4: "3-4 günde bir")
//     arrivalHour   : gemi / kervan bu saatte demir atar (çadır kurar)
//     stayHours     : rıhtımda / konakta kalma süresi (24 saat)
//   CONTRACTS       : ihracat talepleri (her ziyarette 3 tane): Kumaş ve Fıçı Şerbeti her zaman, üçüncüsü sırayla Ekmek, Erzak, Yün
//     qty / gold    : teslim edilecek birim ve karşılığındaki taban altın (pazar çarpanıyla çarpılır)
//     regional      : (35.1, isteğe bağlı) kasaba bu malı en az bir kez ürettiyse ziyaretlere sırayla 4. talep olarak eklenir
//                     ("Yöresel Talep"; 35.x yeni ürünleri). Altını da EXPORT.values × qty'nin en az CONTRACT_MIN_PREMIUM katıdır
//   MARKET          : pazar doygunluğu
//     streak        : aynı mal bu kadar kez peş peşe ihraç edilince ...
//     drop          : ... o malın fiyat çarpanı bu kadar düşer (her ek satışta yeniden)
//     floor         : çarpan bundan aşağı inmez
//     recoverOnOther: başka bir mal satıldığında, satılmayan her malın düşük çarpanı bu kadar toparlanır
//     recoverPerVisit: her yeni ziyarette, önceki ziyarette satılmayan malların çarpanı bu kadar toparlanır (en çok 1)
//                     (44, tek pazar) Liman da aynı çarpanları kullanır (state.tradePost.market): Büyük Ticaret Limanı'nın otomatik
//                     ihracatı, İhracat Sandığı ve Büyük İhracat Seferi satışları da malın fiyatını düşürür.
//     recoverPerDay : (44) her yeni günde bütün düşük çarpanlar bu kadar toparlanır ("birkaç günde toparlanır")
//     defaultLot    : (44) bir "parti": o maldan bu kadar birim satılınca fiyat drop / streak (= %4) düşer. Sözleşmesi olan malların
//                     partisi sözleşme miktarıdır (CONTRACTS[mal].qty); `lot` bunun üzerine yazar. Düşüş birim birim, doğrusal akar
//     noteBelow     : (44) çarpan bunun altına inince panellerde "pazar doydu" cümlesi gösterilir
//   IMPORTS         : tüccardan ithal edilen hammadde paketleri (yalnızca gemi / kervan buradayken; ziyaret başına stock kez)
export const VISIT = {
  firstHours: 12,
  intervalDays: [3, 4],
  arrivalHour: 9,
  stayHours: 24,
};

// (28.1) Sözleşme tabanları, Büyük Ticaret Limanı'nın otomatik satış fiyatının (data/trade.js -> EXPORT.values) EN AZ %40 üstündedir:
// el ile imza atmak limana göre her zaman daha kârlıdır (tools/sim/audit.mjs ve tests.mjs bunu doğrular).
export const CONTRACT_MIN_PREMIUM = 1.4;
export const CONTRACTS = {
  cloth: { qty: 10, gold: 85, title: 'Kumaş Talebi', buyer: 'Krallık dokuma loncası' },
  sherbet: { qty: 8, gold: 80, title: 'Şerbet Talebi', buyer: 'Saray mahzeni' },
  bread: { qty: 25, gold: 105, title: 'Ekmek Talebi', buyer: 'Garnizon fırını' },
  food: { qty: 40, gold: 75, title: 'Erzak Talebi', buyer: 'Kervan kumanyası' },
  wool: { qty: 15, gold: 65, title: 'Yün Talebi', buyer: 'Şehir terzileri' },
  // (35.3) ilk Yöresel Talepler: kasaba ürettiğinde gemiler 4. talep olarak sırayla ister
  cowCheese: { qty: 8, gold: 105, title: 'Peynir Talebi', buyer: 'Şehir mahzeni', regional: true },
  goatCheese: { qty: 6, gold: 95, title: 'Tulum Peyniri Talebi', buyer: 'Saray mutfağı', regional: true },
  // (35.6) Şarap ve Yıllanmış Şarap Yöresel Talepleri (prim >= 1,4: 6x14x1,4=117,6; 3x32x1,4=134,4)
  wine: { qty: 6, gold: 120, title: 'Şarap Talebi', buyer: 'Liman meyhaneleri', regional: true },
  agedWine: { qty: 3, gold: 135, title: 'Yıllanmış Şarap Talebi', buyer: 'Saray kilercisi', regional: true },
  // (35.7, 36.0) Pastırma Yöresel Talebi (prim >= 1,4: 8x9x1,4=100,8)
  pastirma: { qty: 8, gold: 105, title: 'Pastırma Talebi', buyer: 'Garnizon kileri', regional: true },
};
export const FIXED_CONTRACTS = ['cloth', 'sherbet'];
export const ROTATING_CONTRACTS = ['bread', 'food', 'wool'];
// (35.1) Yöresel Talep: regional: true girdilerden, kasabanın ürettiği mallar sırayla (ziyaret başına slots tane, bugün 1)
export const REGIONAL_CONTRACT = { slots: 1, title: 'Yöresel Talep' };

export const MARKET = {
  streak: 3,
  drop: 0.12,
  floor: 0.55,
  recoverOnOther: 0.05,
  recoverPerVisit: 0.05,
  recoverPerDay: 0.06, // (44)
  defaultLot: 40, // (44)
  lot: {}, // (44) mal başına parti büyüklüğü (boşsa sözleşme miktarı ya da defaultLot)
  noteBelow: 0.9, // (44)
};

// (44) Pazar doygunluğu cümleleri (Liman paneli, İskele paneli, Mallar penceresi: var olan piyasa satırı)
export const MARKET_TEXT = {
  saturated: (name, pct) => `${name} pazarı doydu: fiyat %${pct}, birkaç günde toparlanır`,
  tipHead: 'Doygun pazarlar (Liman ve İskele aynı pazarı kullanır):',
  tipRow: (name, pct) => `${name}: fiyat %${pct}`,
};

// (36.1, ECO-05) Her ithalat paketi fiyatı içeriğinin liman değerine (EXPORT.values) eşit ya da üstündedir.
export const IMPORTS = {
  wood: { name: 'Odun Paketi', give: { gold: 30 }, get: { wood: 30 }, stock: 3 },
  stone: { name: 'Taş Paketi', give: { gold: 25 }, get: { stone: 25 }, stock: 3 },
  iron: { name: 'Demir Paketi', give: { gold: 45 }, get: { iron: 10 }, stock: 3 },
};
export const IMPORT_KEYS = Object.keys(IMPORTS);
