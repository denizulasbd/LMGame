// (37.0) Halk ve Krallık arayüzü: üst çubuk etiketleri, ipucu şablonları, pencere sabitleri ve sakin listesi metinleri.
// Sayılar ve metinler burada toplanır; saf hesaplar systems/Civic.js'te, arayüz ui/components/CivicPanel.js'tedir.

export const CIVIC_UI = {
  prefKey: 'lmgame.civic.selected',
  residentsFilterPrefKey: 'lmgame.ui.residentsFilter',
  refreshMs: 500,
  narrowPx: 700,
  trustWarnBelow: 50,
  criticalNeedBelow: 25,
  reorderIntervalMs: 2000,
  sections: ['welfare', 'pulse', 'trust', 'renown'],
  defaultSection: 'welfare',
  residentFilters: ['all', 'attention', 'watched'],
  defaultResidentFilter: 'all',
  windowIcon: 'people',
};

export const PULSE_LEVELS = {
  bitter: 'Kırgın',
  grumbling: 'Homurdanıyor',
  calm: 'Sakin',
  pleased: 'Memnun',
  loyal: 'Sadık',
};

export const PULSE_ARROWS = { up: '↑', flat: '→', down: '↓' };
export const PULSE_ARROW_TEXT = { up: 'yükseliyor', flat: 'durgun', down: 'düşüyor' };

export const CIVIC_TEXT = {
  title: 'Halk ve Krallık',
  chips: {
    welfareLabel: 'Refah',
    welfareTip: (pct, levelName, minHappiness) => [
      `Refah %${pct}: ${levelName}`,
      `Yeni sakinler için en az %${minHappiness} gerekir`,
      'Ayrıntı için tıkla (N)',
    ].join('\n'),
    pulseLabel: 'Nabız:',
    pulseNoReason: 'kayda değer bir değişim yok',
    pulseTip: (name, arrow, avg, arrowText, counts, reasons) => [
      `Halkın Nabzı: ${name} ${arrow} (ortalama sadakat ${avg > 0 ? '+' : avg < 0 ? '−' : ''}${Math.abs(avg)}, 24 saatte ${arrowText})`,
      counts,
      `Son 2 gün: ${reasons}`,
      'Ayrıntı için tıkla',
    ].join('\n'),
    pulseOffTip: (trust, revolt, critical) => [
      `Yönetim Güveni: %${trust}${revolt ? ' · İSYAN sürüyor!' : ''}`,
      `İsyan eşiği %${critical}.`,
      'Ayrıntı için tıkla (N)',
    ].join('\n'),
    renownLabel: 'İtibar',
    populationLabel: 'Sakinler',
    residentsTip: 'Sakin listesini aç / kapat için tıkla',
    clickDetail: 'Ayrıntı için tıkla',
  },
};
