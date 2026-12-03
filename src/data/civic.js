// (37.0) Halk ve Krallık arayüzü: üst çubuk etiketleri, ipucu şablonları, pencere sabitleri, kavram tanımları ve sakin listesi metinleri.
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
  welfareIcon: 'heart',
  checkIcons: { ok: 'tickOk', no: 'crossNo', okAlt: 'tamam', noAlt: 'eksik' },
};

export const PULSE_LEVELS = {
  bitter: 'Kırgın',
  grumbling: 'Homurdanıyor',
  calm: 'Sakin',
  pleased: 'Memnun',
  loyal: 'Sadık',
};

export const DIRECTION_ICONS = { up: 'arrowUp', flat: 'arrowFlat', down: 'arrowDown' };
export const PULSE_ARROWS = { up: '↑', flat: '→', down: '↓' };
export const PULSE_ARROW_TEXT = { up: 'yükseliyor', flat: 'durgun', down: 'düşüyor' };
export const RENOWN_ARROWS = { up: '▲', flat: '▬', down: '▼' };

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
  cards: {
    welfare: {
      name: 'Refah',
      definition: 'Sakinlerin ortalama mutluluğu. Yeni sakinlerin gelmesi için gerekir.',
    },
    pulse: {
      name: 'Halkın Nabzı',
      definition: 'Halkın yönetimden ne kadar memnun olduğu. Vergi, dilekçeler ve yardımlarla değişir.',
    },
    trust: {
      name: 'Yönetim Güveni',
      definition: (critical, graceHours) => `İsyan ölçüsü. Güven %${critical} altında ${graceHours} saat kalırsa halk ayaklanır.`,
    },
    renown: {
      name: 'Krallık İtibarı',
      definition: 'Krallığın seni nasıl gördüğü. Krallık Vergisi ve ferman ödüllerini etkiler.',
    },
  },
  sections: {
    now: 'Şu an nasıl?',
    why: 'Neden böyle?',
    action: 'Ne yapabilirim?',
  },
  welfare: {
    nowLine: (pct, name) => `Refah %${pct}: ${name}`,
    minImmigration: (min) => `Göç için en az %${min} gerekir.`,
    avgBase: (avg) => `Sakinlerin ortalama mutluluğu: %${avg}`,
    bonusTotal: (bonus) => `Kalıcı ve geçici katkılar toplamı: +${String(bonus).replace('.', ',')}`,
    aesthetic: (pct, score) => `Kasaba estetiği: refah +%${pct} (${score} puan)`,
    noAesthetic: 'Kasaba estetiği katkısı henüz yok.',
    missingLuxury: (names, loss) => `Eksik lüks: ${names} (refah −${loss})`,
    buffHappiness: (name, delta) => `${name}: refah ${delta > 0 ? '+' : '−'}${Math.abs(delta)}`,
    immigrationSub: 'Neden yeni sakin gelmiyor?',
    advice: 'Süs, fener ve ağaç plakaları refahı artırır. Yeni sakinler için boş yatak ve yiyecek de gerekir.',
  },
  pulse: {
    offStatus: 'Ölçülmüyor',
    offDetail: 'Halkın Nabzı bu oyunda kapalı.',
    offWhy: 'Bu dünyada sadakat takibi kapalı tutuluyor.',
    offAction: 'Yönetim Güveni ve Belediye işleri yine açık; vergi için Belediye Konağı\'na bakabilirsin.',
    nowLine: (name, arrow, avg, arrowText) => `${name} ${arrow} (ortalama sadakat ${avg > 0 ? '+' : avg < 0 ? '−' : ''}${Math.abs(avg)}, 24 saatte ${arrowText})`,
    levelRow: (name, count) => `${name}: ${count} sakin`,
    noReason: 'Kayda değer bir değişim yok.',
    advice: 'Vergiyi düşürmek, dilekçeleri karşılamak ve erzak dağıtmak sadakati yükseltir.',
  },
  trust: {
    nowLine: (pct, levelName) => `Yönetim Güveni %${pct}: ${levelName}`,
    revoltActive: (count, leader) => `İSYAN sürüyor: ${count} isyancı${leader ? ` · elebaşı: ${leader}` : ''}`,
    revoltCard: 'İsyan sürüyor!',
    whyMain: (lowWelfareMin) => `Yüksek refah ve karşılanan dilekçeler güveni artırır; reddedilen dilekçe, açlık, soğuk ve %${lowWelfareMin} altı refah eritir.`,
    whyRevolt: (critical, graceHours, endTrust) => `Güven ya da refah %${critical} altında ${graceHours} saat kalırsa isyan çıkar; %${endTrust} üstüne çıkınca yatışır.`,
    openPetitions: 'Açık dilekçeler:',
    noPetitions: 'Açık dilekçe yok.',
    petitionRow: (name, kind, left) => `${name}: ${kind} · ${left}`,
    petitionTip: (text) => `"${text}" · tıkla: sakini seç`,
    reliefTrust: (trust) => `güven +${trust}`,
    panelStatusRevolt: (count, raids) => `İSYAN: ${count} sakin işi bıraktı${raids ? ` · ${raids} yağmalanıyor` : ''}`,
    panelStatus: (name, welfare) => `${name} · Refah %${welfare}`,
  },
  renown: {
    levyLine: (amount, left) => `Sıradaki Krallık Vergisi: ${amount} altın, ${left} sonra`,
    noticeLine: (amount, left) => `Kraliyet Tahsildarı yolda: ${amount} altın, ${left} sonra`,
    decreeLine: (name, left) => `Süren ferman: ${name} · ${left}`,
    panelSummary: (pct, name) => `Krallık İtibarı %${pct} · ${name}`,
  },
  buttons: {
    openHall: "Belediye Konağı'nı aç",
    openHallTip: 'Belediye Konağı (yoksa meydan havuzu) panelini aç',
    details: 'Ayrıntılar',
    trustDetailsTip: 'Halk ve Krallık penceresinde Yönetim Güveni ayrıntılarını aç',
    renownDetailsTip: 'Halk ve Krallık penceresinde Krallık İtibarı ayrıntılarını aç',
  },
  residents: {
    summary: (total, attention) => `${total} sakin · ${attention} dikkat istiyor`,
    summaryCalm: (total) => `${total} sakin · Herkes yolunda`,
    filters: {
      all: 'Tümü',
      attention: (count) => `Dikkat isteyenler (${count})`,
      watched: 'İzlenenler',
    },
    emptyAttention: 'Şu an dikkat isteyen yok. Herkes yolunda.',
    emptyWatched: 'Henüz yakından izlenen sakin yok.',
    footerBeds: (used, cap) => `Yatak ${used}/${cap} · Göç koşulları ▸`,
    footerTip: 'Refah ve göç koşullarını aç',
    attention: {
      rioter: { name: 'İsyancı', icon: 'torch', rank: 1 },
      ill: { name: 'Hasta', icon: 'sneeze', rank: 2 },
      injured: { name: 'Yaralı', icon: 'bandage', rank: 3 },
      need: { name: (needName) => `${needName} çok düşük`, iconFor: (key) => (key === 'hunger' ? 'food' : 'sweat'), rank: 4 },
      petition: { name: 'Dilekçesi var', icon: 'scroll', rank: 5 },
      mourning: { name: 'Yasta', icon: 'candle', rank: 6 },
    },
    legend: [
      { icon: 'torch', text: 'İsyancı (yakın takip gerekir)' },
      { icon: 'sneeze', text: 'Hasta (Şifacı iksiri ya da dinlenme gerekir)' },
      { icon: 'bandage', text: 'Yaralı (yavaş çalışır)' },
      { icon: 'food', text: 'Kritik ihtiyaç (tokluk, enerji, sosyallik veya keyif düşük)' },
      { icon: 'scroll', text: 'Açık dilekçesi var' },
      { icon: 'candle', text: 'Yasta' },
    ],
  },
};
