// (35.2) Ağıl hayvanları (yalnız görsel sürü) ve yem. Mantık entities/Flock.js, yem systems/HerdSystem.js (saf hesap systems/Herds.js).
//
// HERD_SPECIES: türün görsel davranışı
//   name / plural / young : panel ve ayrıntı metinlerindeki adlar
//   speed / youngSpeed    : yürüme hızı (dünya pikseli / oyun-hızlı saniye; sakinler 28)
//   separation            : iki hayvan bu kadar pikselden fazla iç içe girmesin
//   stepSeconds           : yürürken bacak karesi
//   youngPerFlock         : yavru mevsiminde (yapının flock.youngSeasons) annelerinin peşinden gelen yavru sayısı
//   youngOffset           : yavrunun annesine göre durduğu yer (yan, alt; piksel)
//   sleepZ                : gece yataklarında uyurlar, başlarının üstünde "z" görünür
//   roost: 'inside'       : gece yatak noktasına (kümes kapısı) yürüyüp içeri girerler, sabaha kadar görünmezler
//   perchChance           : boş anında bu olasılıkla ağılın perches noktalarına (kaya tepesi) çıkıp durur
// Yapı tarafı (data/buildings.js): flock: { species, count, youngSeasons }; çizimi art/sprites/structuresHerds.js -> HERD_ART.
export const HERD_SPECIES = {
  sheep: { name: 'koyun', plural: 'koyun', young: 'kuzu', speed: 5, youngSpeed: 8, separation: 7, stepSeconds: 0.18, youngPerFlock: 1, youngOffset: { x: 7, y: 3 }, sleepZ: true },
  goat: { name: 'keçi', plural: 'keçi', young: 'oğlak', speed: 6, youngSpeed: 9, separation: 7, stepSeconds: 0.16, youngPerFlock: 1, youngOffset: { x: 6, y: 3 }, sleepZ: true, perchChance: 0.25 },
  chicken: { name: 'tavuk', plural: 'tavuk', young: 'civciv', speed: 9, youngSpeed: 10, separation: 4, stepSeconds: 0.12, youngPerFlock: 2, youngOffset: { x: 4, y: 2 }, roost: 'inside' },
  cow: { name: 'inek', plural: 'inek', young: 'buzağı', speed: 3.5, youngSpeed: 6, separation: 10, stepSeconds: 0.22, youngPerFlock: 1, youngOffset: { x: 9, y: 4 }, sleepZ: true },
};

// Gece (saat): hayvanlar yataklarına / kümese döner
export const HERD_NIGHT = { from: 20.5, to: 5.5 };

// Yem güvencesi: kasabanın besin değeri (TownStatus.foodSupply) nüfus × guardPerCapita'nın altındaysa hayvanlara
// YİYECEK yem verilmez (yalnız foodValue'su olan yem için; ileride arpa gibi gıda olmayan yem bu kuraldan etkilenmez)
export const FEED = { guardPerCapita: 4 };

// (35.3) Otlak verimi (needsPasture): boş grass / meadow karosu sayısına göre; alt sınır 0,4
export const PASTURE = { minEfficiency: 0.4, tiles: ['grass', 'meadow'] };

// Panel ve harita üstü ayrıntı metinleri. Yapı başına: place (panel satırının başı), keeper (çalışan), youngLine (yavru satırı),
// sleeping (gece satırı), seasonLine (mevsim notu), damaged (hasarlı ağıl), feedGuard (kiler kıtken yem satırı)
export const HERD_TEXT = {
  sheepFarm: {
    place: 'Ağılda',
    keeper: 'çoban başında',
    youngLine: 've annesinin peşinden koşan bir kuzu',
    sleeping: 'Koyunlar ahırın önünde uyuyor',
    seasonLine: 'İlkbaharda kırkım bereketli; kışın koyunlar ahırda, yün azalır',
    damaged: 'Kurtlar çiti yıktı, koyunların çoğu dağıldı: ağılda 2 koyun kaldı',
  },
  chickenCoop: {
    place: 'Kümeste',
    keeper: 'yem serpiliyor',
    youngLine: 've annelerinin peşinde cıvıldayan civcivler',
    sleeping: 'Tavuklar kümese girdi, tünekte uyuyor',
    seasonLine: 'İlkbaharda bol yumurtlarlar; kışın yumurta yarıya iner',
    damaged: 'Kümesin çiti bozuldu, tavukların çoğu kaçtı: avluda 2 tavuk kaldı',
    feedGuard: 'Kiler kıt: tavuklara yem verilmiyor',
  },
  goatPen: {
    place: 'Ağılda',
    keeper: 'keçi çobanı başında',
    youngLine: 've kayalarda zıplayan bir oğlak',
    sleeping: 'Keçiler barınağın önünde uyuyor',
    seasonLine: 'Kayalıkta otlarlar, yem istemezler; kışa dayanıklıdırlar',
    damaged: 'Ağılın duvarı yıkıldı, keçilerin çoğu dağıldı: ağılda 2 keçi kaldı',
  },
  cowBarn: {
    place: 'Ahırda',
    keeper: 'süt sağılıyor',
    youngLine: 've annesinin peşinde yürüyen bir buzağı',
    sleeping: 'İnekler ahır kapısının önünde uyuyor',
    seasonLine: 'İlkbaharda otlak taze, süt bol; kışın süt azalır ve yem iki katına çıkar',
    damaged: 'Ahırın çiti yıkıldı, ineklerin çoğu dağıldı: avluda 2 inek kaldı',
    feedGuard: 'Kiler kıt: ineklere yem verilmiyor',
  },
  feed: {
    rule: (perUnit, product, feedName, note = '') => `Yem: kilerden ${product} başına ${perUnit} ${feedName}${note ? ` (${note})` : ''}`,
    winterDouble: 'kışın iki kat',
    winterMore: (x) => `kışın ×${x}`,
    none: (feedName) => `Yem yok: kilerde ${feedName} bekleniyor`,
    guard: 'Kiler kıt: hayvanlara yem verilmiyor', // yapının feedGuard metni yoksa
    shortNone: 'yem yok',
    shortGuard: 'kiler kıt, yem yok',
  },
  // Harita üstü ayrıntı: "5 tavuk · bugün 12 yumurta · yem serpiliyor"
  detail: (count, plural, today, product, keeper) => `${count} ${plural} · bugün ${today} ${product}${keeper ? ` · ${keeper}` : ''}`,
  // (35.7) Sonbaharda sürüden ayrılan besi hayvanlarından et ve Kasap metinleri
  autumnMeatFirst: "Sonbahar: sürüden ayrılan besi hayvanları kesildi, taze et kilere geldi. Çabuk bozulur: yenmeli ya da Kasap'ta pastırma yapılmalı",
  autumnMeatLine: (today) => `Sonbahar: sürüden ayrılan hayvanlar kesiliyor (bugün +${today} et)`,
  firstPastirma: "Kasap ve Tütsühane'den ilk pastırma çıktı: bozulmayan kışlık gıda ve değerli ihraç malı",
};
