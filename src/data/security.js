// (47.2) Güvenlik: haydutlar, yangınlar ve kayıp mallar tek yerde (Halk ve Krallık > Güvenlik). Metinler ve pencere sabitleri burada;
// saf özet systems/Security.js'te, kartlar ui/components/securityCards.js'te.
export const SECURITY = {
  recentDays: 12, // "Son olaylar" bu kadar günü kapsar
  recentMax: 7,
  logKinds: ['raidWarning', 'raid', 'fire', 'fireOut', 'burned', 'muster'], // crisis.log'dan gösterilenler (onarım satırları değil)
  icon: 'shield',
  logIcons: { raidWarning: 'bandit', raid: 'bandit', crime: 'purse' }, // ötekiler yangın simgesiyle
  fireIcon: 'fire',
};

export const SECURITY_TEXT = {
  card: {
    raid: 'Haydut izi',
    fire: 'Yangın var',
    uneasy: 'Tedirgin',
    ready: 'Sakin',
    open: 'Savunmasız',
  },
  nowTitle: 'Şu an ne oluyor?',
  defenseTitle: 'Baskın gelse ne olur?',
  recentTitle: 'Son olaylar',
  actionTitle: 'Ne yapabilirim?',
  calm: 'Ufukta haydut izi yok.',
  calmWhen: (min, max) => `Haydutlar aşağı yukarı ${min}-${max} günde bir uğrar; gelmeden önce ormanda iz bırakır. İz görülünce üst çubukta kırmızı "Haydut izleri" düğmesi belirir.`,
  calmEarly: (day) => `Haydutlar ${day}. günden önce buralara uğramaz. Hazırlanmak için vaktin var.`,
  calmOff: 'Tehlike sıklığı Huzurlu: haydut ve yangın kendiliğinden çıkmaz (Ayarlar).',
  burning: (name, pct) => `${name} yanıyor (%${pct}). Tıkla: yapıya git.`,
  uneasy: (n) => `${n} sakin hırsızlık yüzünden tedirgin: işler biraz ağırdan gidiyor.`,
  willRepel: 'Bekçiler haydutları püskürtür: kayıp olmaz, ganimet bile kalır.',
  willFail: (reason) => `Hazırlıksız yakalanırsın. Eksik olan: ${reason}`,
  tower: (guards) => (guards > 0 ? `Gözcü Kulesi ayakta, ${guards} bekçi nöbette: izler 2 gün önceden görülür.` : 'Gözcü Kulesi ayakta ama nöbette bekçi yok.'),
  noTower: 'Gözcü Kulesi yok: izler ancak 1 gün önceden görülür.',
  court: 'Adalet Sarayı var: yakalanan hırsızın cezasını sen verirsin, susan tanıklar da zamanla konuşur.',
  noCourt: 'Adalet Sarayı yok: yakalanan hırsızı Muhtar uyarıp bırakır, faili bulunmayan suçlar havada kalır.',
  noRecent: 'Son günlerde kayda değer bir olay yok.',
  row: (day, text) => `Gün ${day} · ${text}`,
  unsolved: 'faili bulunamadı',
  buttons: {
    buildTower: 'Gözcü Kulesi kur',
    openTower: "Gözcü Kulesi'ni aç",
    buildCourt: 'Adalet Sarayı kur',
    openCourt: "Adalet Sarayı'nı aç",
    lockedTip: (tier) => `${tier} seviyesinde açılır`,
    buildTip: 'İnşa aracını bu yapı seçili aç',
  },
  // Baskın bitince pencerede kalan rapor
  report: {
    title: { defend: 'Haydutlar püskürtüldü', tribute: 'Haydutlar haracı alıp gitti', caught: 'Haydutlar kasabayı hazırlıksız yakaladı' },
    auto: { defend: 'Sen karar vermeden vardılar; savunma yettiği için bekçiler karşı koydu.', caught: 'Sen karar vermeden vardılar; savunma yetmediği için kimse karşı koyamadı.' },
    loot: (n) => `Kaçarken ${n} altın düşürdüler: hazineye kondu.`,
    paidGold: (n) => `Hazineden ${n} altın ödendi.`,
    paidFood: (n) => `Kilerden ${n} yiyecek değerinde erzak verildi.`,
    stolen: (what) => `Çalınanlar: ${what}.`,
    nothing: 'Çalacak bir şey bulamadılar.',
    damaged: (name) => `${name} hasar gördü; ustalar onarır.`,
    injured: (name) => `${name} hafif yaralandı; birkaç günde iyileşir.`,
    unhurt: 'Kimse yaralanmadı.',
    trust: (n) => `Yönetim Güveni ${n > 0 ? '+' : '−'}${Math.abs(n)}.`,
    next: (min, max) => `Bir süre uğramazlar: sıradaki izler ${min}-${max} gün sonra beklenir.`,
    goBuilding: 'Hasarlı yapıya git',
    close: 'Tamam',
  },
  story: {
    warning: (when, ready) => `Ormanda haydut izleri var: ${when} baskın bekleniyor. ${ready ? 'Bekçiler hazır, ama karar senin.' : 'Savunma yetersiz: haraç ver ya da hazırlan.'}`,
    days: (n) => (n <= 1 ? 'bir gün içinde' : `${n} gün içinde`),
  },
};
