// (35.4) Büyük Tarla: döngülü tarım (ekim -> büyüme -> bakım -> toplu hasat) ve kış kuralları.
// (35.5) Çok yıllık ekinler (Meyve Bahçesi, Bağ): bir kez dikilir, matureDays boyunca büyür (yağmur bonusu yok,
// kışın ölmez uykuya yatar), olgunlaşınca harvestSeasons mevsimlerinde regrowDays sonra kendiliğinden meyve bağlar;
// hasattan sonra nadasa dönmez; kışın dalda kalan ürün ilk gün yarıya iner, ertesi gün tamamen donar (ağaç kalır).
// Saf hesaplar systems/Fields.js'te, olaylar ve ilerleme systems/FieldSystem.js'te, panel ui/components/fieldCards.js'te.
//
//   FIELD
//     sowSeasons    : ekim / dikim yapılabilen mevsimler (ilkbahar ve yaz; sonbaharda yeni ekim başlamaz, kışın kapalı)
//     untendedSpeed : o gün bakım yapılmadıysa büyüme hızı çarpanı (bakımlı = 1)
//     rainBonus     : yağmurlu saatte büyüme hızı çarpanı (yalnız tek yıllık tarlada; çok yıllıkta yağmur bonusu yok)
//     tendHours     : günlük bakımın tamamlanması için gereken işçi-saati (tamamlanınca yapı o gün boşta kalır)
//     minCare       : hiç bakım yapılmadan yetişen ekinin verim tabanı (tam bakımla 1)
//     winterLoss    : kış başladığında tarlada / dalda kalmış olgun / biçilen hasadın kalan payı (yarısı yatar)
//     warnDays      : kışa bu kadar gün kala panelde erken uyarı gösterilir
//   FIELD_CROPS     : Tarla / bahçe / bağ ekinleri (sowWork, harvestWork: işçi-saati; growDays / perennial.matureDays: oyun günü; yield: tam bakım hasadı)
//     barley        : Arpa (gıda değil, hayvan yemi: kiler kıtken de verilir)
//     vegetables    : Sebze (sofraya Meyve ve Sebze grubunu getirir)
//     wheat         : Buğday (Yiyecek: bahçeden daha verimli toplu hasat)
//     orchard       : Meyve Ağaçları (çok yıllık: 6 günde olgunlaşır, her yaz ve sonbahar 2 günde meyve bağlar, 88 meyve)
//     vines         : Asmalar (çok yıllık: 10 günde olgunlaşır, yalnız sonbaharda 193 şaraplık üzüm; gıda değil)
// (42.1) Çok yıllık hasat 7/4 oranında arttı (50 -> 88, 110 -> 193): mevsim 4 günden 7 güne çıkınca mevsim başına tek hasat
// günlük verimi %43 düşürmüştü; matureDays / regrowDays aynı, günlük verim 41.0'daki düzeye döndü.
export const FIELD = {
  sowSeasons: ['spring', 'summer'],
  untendedSpeed: 0.6,
  rainBonus: 1.25,
  tendHours: 1,
  minCare: 0.6,
  winterLoss: 0.5,
  warnDays: 2,
  stages: ['fallow', 'sowing', 'growing', 'ripe', 'harvesting'],
};

export const FIELD_CROPS = {
  barley: {
    name: 'Arpa',
    shortName: 'Arpa',
    genitive: 'arpanın',
    resource: 'barley',
    sowWork: 6,
    growDays: 3,
    harvestWork: 8,
    yield: 90,
    icon: 'barley',
    description: 'Hayvanların ucuz yemi: tavuklar ve inekler önce arpa yer, kiler kıtken de verilebilir.',
    colors: { sprout: 'V', growing: 'v', ripe: 'S', accent: 'P' },
    sowLabel: 'Tarlaya arpa ekiyor',
    tendLabel: 'Arpa tarlasına bakım yapıyor',
    harvestLabel: 'Arpa biçiyor',
  },
  vegetables: {
    name: 'Sebze',
    shortName: 'Sebze',
    genitive: 'sebzenin',
    resource: 'vegetables',
    sowWork: 8,
    growDays: 2,
    harvestWork: 10,
    yield: 70,
    icon: 'vegetables',
    description: 'Çabuk yetişir; sofraya Meyve ve Sebze besin grubunu getirir (1,5 yiyecek değeri).',
    colors: { sprout: 'V', growing: 'v', ripe: 'o', accent: 'O' },
    sowLabel: 'Tarlaya sebze fidesi dikiyor',
    tendLabel: 'Sebze sıralarını çapalıyor',
    harvestLabel: 'Taze sebze topluyor',
  },
  wheat: {
    name: 'Buğday',
    shortName: 'Buğday',
    genitive: 'buğdayın',
    resource: 'food',
    sowWork: 6,
    growDays: 4,
    harvestWork: 10,
    yield: 130,
    icon: 'food',
    description: 'Bol ve toplu buğday hasadı: kileri doldurur, değirmende sıcak ekmeğe döner.',
    colors: { sprout: 'V', growing: 'v', ripe: 'P', accent: 'Y' },
    sowLabel: 'Tarlaya buğday ekiyor',
    tendLabel: 'Buğday tarlasına bakım yapıyor',
    harvestLabel: 'Buğday biçiyor',
  },
  // (35.5) Çok yıllık ekinler: Meyve Bahçesi ve Bağ
  orchard: {
    name: 'Meyve Ağaçları',
    shortName: 'Meyve',
    genitive: 'meyvenin',
    resource: 'fruit',
    perennial: {
      matureDays: 6,
      harvestSeasons: ['summer', 'autumn'],
      regrowDays: 2,
      youngNoun: 'Fidanlar',
      matureNoun: 'Ağaçlar',
      plantNoun: 'Fidan',
      fruitName: 'Meyve',
    },
    sowWork: 10,
    harvestWork: 8,
    yield: 88, // (42.1) 50 x 7/4 = 87,5
    icon: 'fruit',
    description: 'Bir kez dikilir, büyüyünce her yaz ve sonbahar kendiliğinden meyve verir. Sofraya Meyve ve Sebze grubunu getirir.',
    colors: { sprout: 'V', growing: 'v', ripe: 'o', accent: 'P' },
    sowLabel: 'Fidan dikiyor',
    tendLabel: 'Meyve ağaçlarına bakıyor',
    harvestLabel: 'Meyve topluyor',
  },
  vines: {
    name: 'Asmalar',
    shortName: 'Üzüm',
    genitive: 'üzümün',
    resource: 'grapes',
    perennial: {
      matureDays: 10,
      harvestSeasons: ['autumn'],
      regrowDays: 0,
      youngNoun: 'Genç asmalar',
      matureNoun: 'Asmalar',
      plantNoun: 'Asma çubuğu',
      fruitName: 'Üzüm',
    },
    sowWork: 12,
    harvestWork: 12,
    yield: 193, // (42.1) 110 x 7/4 = 192,5
    icon: 'grapes',
    description: 'Geç olgunlaşır; her sonbahar tek ve büyük bir şaraplık üzüm hasadı verir. Sofrada yenmez, satılır (Şaraphane yakında).',
    colors: { sprout: 'V', growing: 'v', ripe: 'i', accent: 'm' },
    sowLabel: 'Asma çubuğu dikiyor',
    tendLabel: 'Asmaları budayıp bağlıyor',
    harvestLabel: 'Üzüm kesiyor',
  },
};

export const FIELD_CROP_KEYS = Object.keys(FIELD_CROPS);
export const DEFAULT_FIELD_CROP = 'wheat';

export const FIELD_TEXT = {
  title: 'Tarla Durumu',
  perennialTitle: 'Bahçe Durumu',
  nextTitle: 'Sıradaki ekim',
  goodsDetail: 'döngülü: ek → büyüt → hasat',
  perennialGoodsDetail: 'çok yıllık: dik → olgunlaş → her yıl hasat',
  seasonIn: { spring: 'ilkbaharda', summer: 'yazın', autumn: 'sonbaharda', winter: 'kışın' },
  toastCrop: (buildingName, cropName) => `${buildingName}: sıradaki ekim ${cropName}`,
  winterRipeLoss: (genitive) => `İlk kar: tarlada kalan ${genitive} yarısı yattı`,
  winterGrowingLoss: (cropLower) => `İlk kar: olgunlaşmayan ${cropLower} soğuktan yattı, tarla nadasa kaldı`,
  perennialWinterRipeLoss: (genitive) => `İlk kar: dalda kalan ${genitive} yarısı dondu`,
  perennialWinterFreeze: (productLower) => `Kalan ${productLower} dalda dondu`,
  idleWinter: 'Kış: tarla nadasta',
  idleWinterSnow: 'Kış: tarla kar altında, ilkbaharda hasat edilir',
  perennialIdleWinterFallow: 'Kış: dikim için ilkbahar bekleniyor',
  perennialIdleWinterYoung: 'Kış: fidanlar uykuda',
  perennialIdleWinterMature: (matureNoun) => `Kış: ${matureNoun.toLocaleLowerCase('tr')} uykuda`,
  perennialIdleWinterRipe: (productLower) => `Kış: dalda kalan ${productLower} donuyor`,
  idleOffSeason: 'Ekim mevsimi bekleniyor (ilkbahar / yaz)',
  perennialIdleOffSeason: 'Dikim mevsimi bekleniyor (ilkbahar / yaz)',
  idleTended: 'Bugünün bakımı tamamlandı: ekin büyüyor',
  perennialIdleTendedYoung: 'Bugünün bakımı tamamlandı: fidanlar büyüyor',
  perennialIdleTendedMature: (matureNoun) => `Bugünün bakımı tamamlandı: ${matureNoun.toLocaleLowerCase('tr')} dinleniyor`,
  idleFull: 'Kiler dolu: hasat bekliyor (Ürün Silosu yer açar)',
  warnWinterHarvest: (days) => `Kışa ${days} gün var: hasat bitmezse yarısı yatar`,
  warnWinterGrow: (days) => `Kışa ${days} gün var: olgunlaşmayan ekin kışın yatar`,
  perennialWarnWinter: (days, productLower) => `Kışa ${days} gün var: dalda kalan ${productLower} donar`,
  perennialAge: (matureNoun, years) => `${matureNoun} ${years}. yılında`,
  perennialFallowReady: (plantNoun) => `Dikime hazır · ${plantNoun.toLocaleLowerCase('tr')} dikimi için işçi bekleniyor`,
  perennialSowing: (plantNoun, pct) => `${plantNoun} dikiliyor: %${pct}`,
  perennialGrowingYoung: (youngNoun, pct, days) =>
    days != null ? `${youngNoun} büyüyor: %${pct} · ilk meyveye ≈ ${days} gün` : `${youngNoun} büyüyor: %${pct}`,
  perennialMatureForming: (matureNoun, productLower, pct, days) =>
    days != null ? `${matureNoun} olgun · ${productLower} bağlıyor: %${pct} (≈ ${days} gün)` : `${matureNoun} olgun · ${productLower} bağlıyor: %${pct}`,
  perennialMatureWaiting: (matureNoun, seasonWord) => `${matureNoun} olgun · sonraki hasat ${seasonWord}`,
  perennialRipe: (fruitName, left, productLower) => `${fruitName} olgunlaştı: toplanmayı bekliyor (${left} ${productLower})`,
  perennialHarvesting: (fruitName, left) => `${fruitName} toplanıyor: ${left} kaldı`,
  perennialShortFallow: (plantNoun, winter) => (winter ? 'Kış: dikim için ilkbahar bekleniyor' : `Dikime hazır · ${plantNoun}`),
  perennialShortSowing: (plantNoun, pct) => `${plantNoun} dikiliyor · %${pct}`,
  perennialShortYoung: (youngNoun, pct) => `${youngNoun} büyüyor · %${pct}`,
  perennialShortMatureWait: (matureNoun, seasonWord) => `${matureNoun} olgun · hasat ${seasonWord}`,
  perennialShortMatureForm: (fruitName, pct) => `${fruitName} bağlıyor · %${pct}`,
  perennialShortRipe: (fruitName, left) => `${fruitName} olgunlaştı · ${left} bekliyor`,
  perennialShortHarvesting: (fruitName, left) => `${fruitName} toplanıyor · ${left} kaldı`,
  statusFallowReady: (cropName) => `Nadas · ${cropName} ekilmeye hazır (işçi bekleniyor)`,
  statusSowing: (cropName, pct) => `${cropName} ekiliyor: %${pct}`,
  statusGrowing: (cropName, pct, tended, est, product) =>
    `${cropName} büyüyor: %${pct} · ${tended ? 'bugün bakıldı' : 'bakım bekliyor'} · tahmini hasat ≈ ${est} ${product}`,
  statusRipe: (cropName, left, product) => `${cropName} olgunlaştı: hasat bekliyor (${left} ${product})`,
  statusHarvesting: (cropName, left, product) => `${cropName} biçiliyor: tarlada ${left} ${product} kaldı`,
  shortFallow: (cropName, winter) => (winter ? 'Kış: tarla nadasta' : `Nadas · sıradaki ${cropName}`),
  shortSowing: (cropName, pct) => `${cropName} ekiliyor · %${pct}`,
  shortGrowing: (cropName, pct, tended) => `${cropName} büyüyor · %${pct}${tended ? ' · bakıldı' : ''}`,
  shortRipe: (cropName, left) => `${cropName} olgunlaştı · ${left} birim bekliyor`,
  shortHarvesting: (cropName, left) => `${cropName} biçiliyor · ${left} kaldı`,
  cropTip: (c, product) => `${c.name}: ${c.description}\nBüyüme ${c.growDays} gün · tam hasat ${c.yield} ${product} (ekim ${c.sowWork} sa, hasat ${c.harvestWork} sa)`,
  nextNote: (cropName, active) => (active ? `Sıradaki ekim: ${cropName} (bu hasattan sonra)` : `Seçili ekim: ${cropName}`),
};
