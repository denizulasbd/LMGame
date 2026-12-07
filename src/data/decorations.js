// (46.0) Yeni dekoratif yapılar: saf veri, denge sabitleri, boş zaman ağırlıkları ve Türkçe metinler.
// Mantık ve saf hesaplar systems/Decorations.js'te, görseller art/sprites/structuresDecorExtra.js'tedir.

export const EXTRA_DECOR_TYPES = [
  'logBench',
  'picnicTable',
  'gardenSwing',
  'marbleDoubleBench',
  'birdhouse',
  'flowerCart',
  'topiaryBush',
  'beeHives',
  'vinePergola',
  'koiPond',
  'townClockPost',
  'observatoryTerrace',
  'teaGarden',
];

export const BEE_HIVES = {
  radius: 3, // karo: ayak izleri arası Chebyshev uzaklığı
  gardenBonus: 0.05, // yakındaki Sebze Bahçesi üretimine +%5 (yığılmaz)
  orchardBonus: 0.05, // yakındaki Meyve Bahçesi hasadına +%5 (yığılmaz)
  targets: ['garden', 'orchard'],
};

// Boş zaman tercih ağırlıkları (yalnızca ilgili tamamlanmış yapı haritada varsa uygulanır)
export const DECOR_LEISURE = {
  picnicTable: { base: 0.85, pairBoost: 1.35 },
  marbleDoubleBench: { base: 0.9, pairBoost: 1.5 },
  teaGarden: { base: 1.25, eveningBoost: 1.35, winterMul: 0.35 },
  koiPond: { base: 0.9, natureBoost: 1.5, winterMul: 0.25 },
  observatoryTerrace: { base: 0.65, nightBoost: 2.2, nightFrom: 18, nightTo: 6, bookwormBoost: 1.8 },
};

export const DECOR_TEXT = {
  describe: {
    logBench: () => 'Sakinler oturup dinlenir',
    picnicTable: () => 'İki kişilik piknik ve sohbet köşesi',
    gardenSwing: () => 'Rüzgârda hafifçe sallanan keyifli bir salıncak',
    marbleDoubleBench: () => 'İki kişilik mermer dinlenme ve sohbet bankı',
    birdhouse: () => 'Minik serçelerin cıvıldadığı yemlik',
    flowerCart: () => 'Rengârenk çiçeklerle dolu el arabası',
    topiaryBush: () => 'Mevsimlere göre şekil alan özenli süs çalısı',
    beeHives: ({ gardens, orchards, bonusPct }) => {
      if (gardens + orchards === 0) return '3 karo yakınındaki Sebze ve Meyve Bahçelerini tozlaştırır';
      const parts = [];
      if (gardens > 0) parts.push(`${gardens} sebze bahçesi`);
      if (orchards > 0) parts.push(`${orchards} meyve bahçesi`);
      return `Vızıldayan arılar · ${parts.join(' ve ')} +%${bonusPct} verimli`;
    },
    vinePergola: () => 'Altından geçilebilir · mor salkımlı kemer',
    koiPond: () => 'Koi balıkları yüzüyor · keyifli seyir noktası',
    townClockPost: ({ lit }) => (lit ? 'Kadranı aydınlık · meydana yön ve ışık verir' : 'Akşam 18:30\'da kadranı aydınlanır'),
    observatoryTerrace: ({ lit }) => (lit ? 'Yıldız haritaları ışıl ışıl · gökyüzü seyredilir' : 'Usturlap dönüyor · akşamları ışık verir'),
    teaGarden: ({ lit }) => (lit ? 'Şemsiyeler altında akşam fenerleriyle çay sohbeti' : 'Dört kişilik gölgeli çay ve sohbet bahçesi'),
  },
  panel: {
    logBench: () => [
      'Erken oyunun sade kütük bankı: sakinler oturup yorgunluk atar ve etrafı izler',
    ],
    picnicTable: () => [
      'Aynı anda 2 sakin oturup sohbet eder, neşeleri ve dostlukları artar',
      'Yakınından geçenlere hafif bir neşe katar',
    ],
    gardenSwing: () => [
      'Sakinler oturup hafifçe sallanır; çevresi güzelleştikçe keyifleri daha hızlı dolar',
    ],
    marbleDoubleBench: () => [
      'Aynı anda 2 sakin yan yana oturabilir; dostluk ve romantizm biraz daha çabuk filizlenir',
    ],
    birdhouse: () => [
      'Minik serçeler yemliğe konar; çevresinden geçenlerin keyfine küçük bir tebessüm katar',
    ],
    flowerCart: () => [
      'Çevresindeki sakinler çiçek kokusunu içine çeker ve burada keyifle soluklanır',
    ],
    topiaryBush: () => [
      'Budanmış şimşir küreleri ve taş kaidesiyle bulunduğu köşeye seçkin bir düzen katar',
    ],
    beeHives: ({ gardens, orchards, radius, bonusPct }) => {
      const lines = [];
      if (gardens + orchards > 0) {
        const parts = [];
        if (gardens > 0) parts.push(`${gardens} sebze bahçesi`);
        if (orchards > 0) parts.push(`${orchards} meyve bahçesi`);
        lines.push(`Tozlaşma etkin: ${radius} karo içindeki ${parts.join(' ve ')} için verim/hasat +%${bonusPct}`);
      } else {
        lines.push(`${radius} karo yakınındaki Sebze Bahçesi üretimini ve Meyve Bahçesi hasadını +%${bonusPct} artırır (aynı bahçeye en fazla bir kez uygulanır)`);
      }
      lines.push('Kışın arılar kovanda uykuya çekilir');
      return lines;
    },
    vinePergola: () => [
      'Altından yürünür, yolu kapatmaz; sokak ve meydanların üstünü gölgeler',
      'İlkbahar ve yazda mor salkımlar, sonbaharda altın sarısı yapraklar açar',
    ],
    koiPond: () => [
      'Sakinler gölet kıyısında durup koi balıklarını ve nilüferleri seyreder',
      'Çevresinden geçenlere güçlü bir dinginlik ve keyif verir',
    ],
    townClockPost: ({ lit, rangeTiles }) => [
      lit
        ? `Kadranı yanıyor: ${rangeTiles} karo çevreyi aydınlatır, gece buradan geçenler karanlıktan ürkmez`
        : `18:30-06:30 arası kadranı yanar ve ${rangeTiles} karo çevreyi aydınlatır`,
      'Meydan ve cadde kavşaklarına hem yön hem estetik kazandırır',
    ],
    observatoryTerrace: ({ lit, rangeTiles }) => [
      'Sakinler özellikle akşamları terasta toplanıp yıldızları ve usturlap küresini inceler',
      lit
        ? `Fenerleri yanıyor: ${rangeTiles} karo alanı aydınlatır`
        : `18:00-06:00 arası teras fenerleri yanar ve ${rangeTiles} karo çevreyi aydınlatır`,
    ],
    teaGarden: ({ lit, rangeTiles }) => [
      'Açık havada aynı anda 4 sakin oturup çay eşliğinde uzun sohbetler eder',
      lit
        ? `Köşe fenerleri yanıyor: ${rangeTiles} karo alanı yumuşak ışıkla aydınlatır`
        : `18:00-23:30 arası akşam fenerleri yanar ve ${rangeTiles} karo çevreyi aydınlatır`,
    ],
  },
  gardenPollinated: (pct) => `Arı kovanı tozlaşması: +%${pct}`,
  orchardPollinated: (pct) => `Arı kovanı tozlaşması: hasat +%${pct}`,
  beePreviewHive: (gardens, orchards, pct) => {
    const parts = [];
    if (gardens > 0) parts.push(`${gardens} sebze bahçesi`);
    if (orchards > 0) parts.push(`${orchards} meyve bahçesi`);
    return `Tozlaşma: ${parts.join(' ve ')} +%${pct}`;
  },
  beePreviewTarget: (pct) => `Yakında Arı Kovanları var: tozlaşma +%${pct}`,
};
