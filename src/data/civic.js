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
  sections: ['welfare', 'pulse', 'trust', 'renown', 'residents', 'hall', 'security'], // (47.2) security
  defaultSection: 'welfare',
  residentFilters: ['all', 'attention', 'watched'],
  defaultResidentFilter: 'all',
  windowIcon: 'people',
  welfareIcon: 'heart',
  hallIcon: 'tierTown',
  hallTabs: [
    { id: 'manage', label: 'Yönetim', icon: 'coin', title: 'İç vergi, Krallık, yönetim güveni ve acil işler' },
    { id: 'decrees', label: 'Fermanlar', icon: 'decree', title: 'Kasaba doktrini, belediye fermanları, yadigârlar ve altın fermanları' },
    { id: 'square', label: 'Meydan', icon: 'bell', title: 'Toplanma zili, keşif seferleri ve konak özeti' },
  ],
  defaultHallTab: 'manage',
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

const signed = (n) => `${n < 0 ? '−' : '+'}${Math.abs(n)}`;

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
    goldClickTip: 'Tıkla: iç vergi ve Belediye yönetimi',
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
      definition: (critical, graceHours) => `İsyan ölçüsü. %${critical} altında ${graceHours} saat kalırsa halk ayaklanır.`,
    },
    residents: {
      name: 'Sakinler',
      definition: 'Kasabadaki herkes: ne yaptığı, dikkat isteyip istemediği. Birine tıklayınca kartı açılır.',
    },
    renown: {
      name: 'Krallık İtibarı',
      definition: 'Krallığın seni nasıl gördüğü. Krallık Vergisi ve ferman ödüllerini etkiler.',
    },
    hall: {
      name: 'Belediye',
      definition: 'İç vergi, Krallık vergisi, fermanlar ve kasaba yönetimi.',
    },
    security: {
      name: 'Güvenlik',
      definition: 'Haydutlar, yangınlar ve kayıp mallar: ne oldu, ne olabilir, ne yapabilirsin.',
    },
  },
  metaLine: (valueText, statusText) => (statusText ? `${valueText} · ${statusText}` : valueText),
  welfare: {
    whyTitle: 'Neyden oluşuyor?',
    immTitle: 'Yeni sakin gelir mi?',
    avgBase: (avg) => `Sakinler ortalama %${avg} mutlu`,
    // (51) Puanlı satırların toplamı ekrandaki refahtır; "İçinde" satırları bonusun ayrıntısıdır, ayrıca sayılmaz
    extraBonus: (points, capped = false) => `Yapı ve olay bonusları: ${signed(points)}${capped ? ' (en çok bu kadarı sayılır)' : ''}`,
    beautyName: 'Kasaba güzelliği',
    goldenName: 'Altın Çağ',
    inside: (names) => `İçinde: ${names.join(', ')}`,
    aesthetic: (points, pct) => `Kasaba güzelliği: ${signed(points)} (%${pct})`,
    golden: (points) => `Altın Çağ: ${signed(points)}`,
    heart: (points, causes) => `Halkın gönlü: ${signed(points)} (${causes.length ? causes.join(', ') : points < 0 ? 'eski kırgınlıklar' : 'yönetimden memnun'})`,
    top: (points) => (points > 0 ? `Eski hesaptan kalan, yavaşça azalıyor: ${signed(points)}` : `Zirveye yaklaştıkça zorlaşır: ${signed(points)}`),
    missingLuxury: (names, loss) => `Eksik lüks: ${names} (−${loss})`,
    expectation: (causes, pct) => `${causes} akışı aksıyor: kalıcı bonuslar %${pct}`,
    buffHappiness: (name, delta) => `İçinde: ${name} ${signed(delta)}`,
    advice: 'Süs, fener ve ağaç plakaları refahı yükseltir.',
  },
  pulse: {
    offStatus: 'Ölçülmüyor',
    offTitle: 'Sadakat takibi',
    offDetail: 'Bu dünyada Halkın Nabzı kapalı; vergi ve yardım için Belediye Konağı\'na bakabilirsin.',
    spreadTitle: 'Halk nasıl dağılıyor?',
    recentTitle: 'Son iki günde ne oldu?',
    actionTitle: 'Ne yapabilirim?',
    levelPill: (name, count) => `${name} ${count}`,
    noReason: 'Sakin iki gün: kayda değer bir değişim yok.',
    advice: 'Vergiyi düşür, dilekçeleri karşıla, erzak dağıt.',
  },
  trust: {
    revoltTitle: 'İsyan uzak mı?',
    petitionsTitle: 'Açık dilekçeler',
    reliefTitle: 'Acil yardım',
    gapOk: (points) => `İsyan eşiğine ${points} puan var.`,
    gapAtOrBelow: (critical) => `Güven isyan eşiğinin (%${critical}) altında.`,
    revoltActive: (count, leader) => `İSYAN sürüyor: ${count} isyancı${leader ? ` · elebaşı: ${leader}` : ''}`,
    revoltCalm: (endTrust) => `Güven %${endTrust} üstüne çıkınca yatışır.`,
    revoltCard: 'İsyan sürüyor!',
    driftHint: 'Dilekçeleri karşılamak ve yüksek refah güveni artırır; reddetmek, açlık ve soğuk eritir.',
    noPetitions: 'Açık dilekçe yok.',
    petitionRow: (name, kind, left) => `${name}: ${kind} · ${left}`,
    petitionTip: (text) => `"${text}" · tıkla: sakini seç`,
    reliefTrust: (trust) => `güven +${trust}`,
    panelStatusRevolt: (count, raids) => `İSYAN: ${count} sakin işi bıraktı${raids ? ` · ${raids} yağmalanıyor` : ''}`,
    panelStatus: (name, welfare) => `${name} · Refah %${welfare}`,
  },
  renown: {
    eyesTitle: 'Krallığın gözünde',
    expectsTitle: 'Krallık senden ne bekliyor?',
    noReasons: 'Henüz belirgin bir neden yok.',
    levyLine: (amount, left) => `Sıradaki Krallık Vergisi: ${amount} altın, ${left} sonra`,
    noticeLine: (amount, left) => `Kraliyet Tahsildarı yolda: ${amount} altın, ${left} sonra`,
    decreeLine: (name, left) => `Süren ferman: ${name} · ${left}`,
    panelSummary: (pct, name) => `Krallık İtibarı %${pct} · ${name}`,
  },
  hall: {
    taxTitle: 'İç Vergi ve Öşür',
    crownTitle: 'Krallık ve Meydan',
    townHallTitle: 'Belediye Konağı',
    decreesTitle: 'Belediye Fermanları',
    luxuryTitle: 'Yadigârlar ve Altın Fermanları',
    expeditionTitle: 'Keşif Seferleri',
    buildingNote: (pct) => `Belediye Konağı inşa ediliyor (%${pct}). Tamamlanınca fermanlar, yadigârlar ve keşif seferleri burada açılır.`,
    lockedNote: (tierName) => `Belediye Konağı ${tierName} seviyesinde açılır. O zamana dek iç vergiyi ve meydan işlerini buradan yönetebilirsin.`,
    readyNote: (costText) => `Belediye Konağı artık kurulabilir (${costText}). Kurulunca fermanlar, yadigârlar ve keşif seferleri burada da açılır.`,
    buildBtn: 'İnşa et',
    buildTip: 'İnşa aracını Belediye Konağı seçili aç',
    bellLabel: 'Toplanma Zili',
    bellBtn: 'Zili Çal',
    bellActive: 'Toplanıyorlar',
    goToHallBtn: 'Vergiyi ayarla ▸',
    goToHallTip: 'Belediye sekmesinde iç vergiyi ayarla',
  },
  buttons: {
    openHall: "Belediye Konağı'nı aç",
    openFountain: "Meydan Havuzu'nu aç",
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
      attention: (count) => `Dikkat (${count})`,
      watched: 'İzlenen',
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
