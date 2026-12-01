// (35.4) Büyük Tarla: döngülü tarım (ekim -> büyüme -> bakım -> toplu hasat) ve kış kuralları.
// Saf hesaplar systems/Fields.js'te, olaylar ve ilerleme systems/FieldSystem.js'te, panel ui/components/fieldCards.js'te.
//
//   FIELD
//     sowSeasons    : ekim yapılabilen mevsimler (ilkbahar ve yaz; sonbaharda yeni ekim başlamaz, kışın tarla nadasta)
//     untendedSpeed : o gün bakım yapılmadıysa büyüme hızı çarpanı (bakımlı = 1)
//     rainBonus     : yağmurlu saatte büyüme hızı çarpanı
//     tendHours     : günlük bakımın tamamlanması için gereken işçi-saati (tamamlanınca tarla o gün boşta kalır)
//     minCare       : hiç bakım yapılmadan yetişen ekinin verim tabanı (tam bakımla 1)
//     winterLoss    : kış başladığında tarlada kalmış olgun / biçilen hasadın kalan payı (yarısı yatar)
//     warnDays      : kışa bu kadar gün kala panelde erken uyarı gösterilir
//   FIELD_CROPS     : Büyük Tarla'da ekilebilen ekinler (sowWork, harvestWork: işçi-saati; growDays: oyun günü; yield: tam bakım hasadı)
//     barley        : Arpa (gıda değil, hayvan yemi: kiler kıtken de verilir)
//     vegetables    : Sebze (sofraya Meyve ve Sebze grubunu getirir)
//     wheat         : Buğday (Yiyecek: bahçeden daha verimli toplu hasat)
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
};

export const FIELD_CROP_KEYS = Object.keys(FIELD_CROPS);
export const DEFAULT_FIELD_CROP = 'wheat';

export const FIELD_TEXT = {
  title: 'Tarla Durumu',
  nextTitle: 'Sıradaki ekim',
  goodsDetail: 'döngülü: ek → büyüt → hasat',
  toastCrop: (buildingName, cropName) => `${buildingName}: sıradaki ekim ${cropName}`,
  winterRipeLoss: (genitive) => `İlk kar: tarlada kalan ${genitive} yarısı yattı`,
  winterGrowingLoss: (cropLower) => `İlk kar: olgunlaşmayan ${cropLower} soğuktan yattı, tarla nadasa kaldı`,
  idleWinter: 'Kış: tarla nadasta',
  idleWinterSnow: 'Kış: tarla kar altında, ilkbaharda hasat edilir',
  idleOffSeason: 'Ekim mevsimi bekleniyor (ilkbahar / yaz)',
  idleTended: 'Bugünün bakımı tamamlandı: ekin büyüyor',
  idleFull: 'Kiler dolu: hasat bekliyor (Ürün Silosu yer açar)',
  warnWinterHarvest: (days) => `Kışa ${days} gün var: hasat bitmezse yarısı yatar`,
  warnWinterGrow: (days) => `Kışa ${days} gün var: olgunlaşmayan ekin kışın yatar`,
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
