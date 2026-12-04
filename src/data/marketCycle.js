// (40.2) Yıllık Piyasa Dalgalanması: 2. oyun yılının başından itibaren her yıl dış pazarda bir dönem başlar.
// Büyük Ticaret Limanı, Ticaret İskelesi sözleşmeleri ve hammadde ithalat paketleri bu yıllık çarpanlardan
// etkilenir; gezgin tüccar takasları ve krallık/kriz olayları etkilenmez.
// Dönem yıl numarasından kural tabanlı seçilir: (yıl - startYear) mod MARKET_CYCLES.length (rastgelelik yok).
// Saf hesaplar src/systems/MarketCycle.js'te; yıl başı duyurusu src/systems/MarketCycleSystem.js'tedir.

export const MARKET_CYCLE = {
  startYear: 2,   // 1. yılda dalga yok (her mal x1); 2. yıl başında başlar
  announceHour: 8, // yılın ilk günü sabah duyuru saati
};

// Her dönem sırayla döner. Grupların sırası çakışma kuralını belirler: bir mal birden fazla grupta geçerse
// ilk eşleşen grubun çarpanı uygulanır (aşağıdaki üç dönemde gruplar ayrık tutulmuştur).
export const MARKET_CYCLES = [
  {
    key: 'vineyardDairy',
    name: 'Bağ ve Mandıra Yılı',
    icon: 'wine',
    hotLabel: 'Şarap, Yıllanmış Şarap, Peynirler',
    coolLabel: 'Odun, Taş',
    summary: 'Şarap ve peynir gözde, odun ve taş durgun.',
    groups: [
      { label: 'Şarap ve peynirler', multiplier: 1.35, resources: ['wine', 'agedWine', 'cowCheese', 'goatCheese'] },
      { label: 'Odun ve taş', multiplier: 0.65, resources: ['wood', 'stone'] },
    ],
  },
  {
    key: 'craft',
    name: 'Zanaat Yılı',
    icon: 'cloth',
    hotLabel: 'Kumaş, Demir, Pastırma',
    coolLabel: 'Ham Yiyecek ve Mahsul',
    summary: 'Kumaş, demir ve pastırma gözde; ham tarım ve hayvansal ürünler durgun.',
    groups: [
      { label: 'Kumaş, demir ve pastırma', multiplier: 1.35, resources: ['cloth', 'iron', 'pastirma'] },
      {
        label: 'Ham yiyecek ve mahsul',
        multiplier: 0.7,
        resources: ['food', 'egg', 'milk', 'goatMilk', 'barley', 'vegetables', 'fruit', 'grapes', 'meat'],
      },
    ],
  },
  {
    key: 'construction',
    name: 'İmar Yılı',
    icon: 'stone',
    hotLabel: 'Odun, Taş, Demir',
    coolLabel: 'Şerbet ve Şaraplar',
    summary: 'Odun, taş ve demir gözde; şerbet ve şarap durgun.',
    groups: [
      { label: 'Odun, taş ve demir', multiplier: 1.3, resources: ['wood', 'stone', 'iron'] },
      { label: 'Lüks mallar (şerbet, şarap)', multiplier: 0.75, resources: ['sherbet', 'wine', 'agedWine'] },
    ],
  },
];

export const MARKET_CYCLE_TEXT = {
  calmLine: 'Yılın Piyasası: Bu yıl durağan',
  calmTip: 'İlk yılda dış piyasa fiyatları olağan seyrinde; 2. yıldan itibaren yıllık dalgalanma başlar.',
  headerLine: (cycle) => `Yılın Piyasası: ${cycle.name} · Gözde: ${cycle.hotLabel}`,
  announce: (cycle) => `Yılın Piyasası: ${cycle.name}. ${cycle.summary}`,
  tipRow: (label, mult) => `${label}: ${mult >= 1 ? '+' : '−'}%${Math.abs(Math.round((mult - 1) * 100))}`,
  tipCalm: 'Diğer mallar: olağan fiyat',
};
