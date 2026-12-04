// (40.4) Zorlamasız bölge uzmanlaşması (komşuluk sinerjisi) ve maden / taş ocağı estetik düşüşü:
// saf veri, yarıçaplar, çarpanlar ve Türkçe arayüz metinleri.
// Kayıt dosyasına hiçbir alan yazılmaz; tüm değerler haritadaki konumlardan canlı hesaplanır.

export const SYNERGY_RADIUS = 3; // karo: iki yapının ayak izleri arası Chebyshev uzaklığı
export const SYNERGY_BONUS = 0.15; // +%15 verim (çarpan 1,15; aynı kural birden fazla komşu olsa da bir kez uygulanır)

/**
 * Üretim zinciri komşuluk sinerjileri.
 * - mill    : Büyük Tarla (field) ya da Sebze Bahçesi (garden) yakını
 * - dairy   : İnek Ahırı (cowBarn) ya da Keçi Ağılı (goatPen) yakını (ikisi de mandırayı besler)
 * - winery  : Bağ (vineyard) yakını
 * - workshop: Demir Madeni (ironMine) yakını
 */
export const SYNERGY_RULES = [
  {
    id: 'mill_farm',
    target: 'mill',
    targetName: 'Değirmen',
    sources: ['field', 'garden'],
    sourceLabels: { field: 'Tarla', garden: 'Bahçe' },
    radius: SYNERGY_RADIUS,
    bonus: SYNERGY_BONUS,
  },
  {
    id: 'dairy_herd',
    target: 'dairy',
    targetName: 'Mandıra',
    sources: ['cowBarn', 'goatPen'],
    sourceLabels: { cowBarn: 'Ahır', goatPen: 'Keçi Ağılı' },
    radius: SYNERGY_RADIUS,
    bonus: SYNERGY_BONUS,
  },
  {
    id: 'winery_vineyard',
    target: 'winery',
    targetName: 'Şaraphane',
    sources: ['vineyard'],
    sourceLabels: { vineyard: 'Bağ' },
    radius: SYNERGY_RADIUS,
    bonus: SYNERGY_BONUS,
  },
  {
    id: 'workshop_mine',
    target: 'workshop',
    targetName: 'Atölye',
    sources: ['ironMine'],
    sourceLabels: { ironMine: 'Demir Madeni' },
    radius: SYNERGY_RADIUS,
    bonus: SYNERGY_BONUS,
  },
];

/**
 * Taş Ocağı ve Demir Madeni'nin hemen dibindeki evlerin ve hobi evlerinin estetik değeri hafif düşer.
 * Estetik değeri olmayan yapıya bir şey olmaz; puan negatife inmez.
 */
export const AESTHETIC_PENALTY = {
  sources: ['quarry', 'ironMine'],
  sourceLabels: { quarry: 'Taş Ocağı', ironMine: 'Maden' },
  targets: ['cabin', 'gardenClub', 'sewingClub', 'paintingClub'],
  radius: 2,
  multiplier: 0.8, // −%20
};

export const SYNERGY_TEXT = {
  factorLine: (percent, sourceName) => `Komşuluk: +%${percent} (${sourceName} yakını)`,
  penaltyLine: (percent, sourceName) => `${sourceName} yakını: güzellik −%${percent}`,
  previewTarget: (sourceName, targetName, percent) => `${sourceName} yakını: ${targetName} +%${percent} verim`,
  previewSource: (targetName, percent) => `Yakındaki ${targetName} +%${percent} verim alacak`,
  previewPenaltySource: (sourceName) => `${sourceName} dibinde: yakındaki evlerin güzelliği hafif düşer`,
  previewPenaltyTarget: (sourceName, percent) => `${sourceName} yakını: güzellik −%${percent}`,
};
