// (45.1, 48.0) Kayıt bildirim metinleri, sınırlar, anahtarlar ve kayıt boyutu budama kuralları.
// Kod içinde gömülü metin ve sihirli sayı olmasın diye SaveManager / SaveSystem / TownShelf / arayüz buradan okur.

export const SAVE_KEYS = {
  shelfPrefix: 'lmgame.save.town.',
  brokenPrefix: 'lmgame.save.broken.',
  tabOwner: 'lmgame.tab.owner',
  tabChannel: 'lmgame.tab.v1',
};

export const SAVE_LIMITS = {
  maxTowns: 4,
  maxBroken: 3,
  handoffTimeoutMs: 300,
  tabHeartbeatMs: 15000,
  tabStaleMs: 10 * 60 * 1000,
  confirmTimeoutMs: 6000,
};

export const SAVE_TEXT = {
  writeFailed:
    'Oyun kaydedilemedi: tarayıcı depolaması dolu olabilir. Kaydını dosya olarak indirip saklayabilir ya da Kasabalarım listesinden kullanmadığın bir kasabayı silebilirsin.',
  manualWriteFailed:
    'Kayıt başarısız: tarayıcı depolaması dolu ya da kullanılamıyor. Kaydını dosya olarak indirip saklayabilir ya da Kasabalarım listesinden kullanmadığın bir kasabayı silebilirsin.',
  shelfWriteFailed:
    'Yeni kasaba başlatılamadı: tarayıcı depolaması dolu. Önce kaydını dosya olarak indirip sakla ya da Kasabalarım listesinden kullanmadığın bir kasabayı sil.',
  shelfQuotaSwitchFailed:
    'Kasaba değiştirilemedi: tarayıcı depolaması dolu. Kaydını dosya olarak indirip Kasabalarım listesinden kullanmadığın bir kasabayı silerek yer açabilirsin.',
  townLimitReached:
    'Kasaba Defteri dolu (en çok 4 kasaba). Yeni kasaba kurmak için Kasabalarım listesinden bir kasabayı silebilirsin.',
  shelfOpenFailed:
    'Raftaki kasaba açılamadı; önceki kasaba sürüyor, kayıt yerinde duruyor.',
  shelfDeleted: 'Kasaba defterden silindi.',
  shelfDownloaded: 'Kasaba kaydı dosya olarak hazırlandı.',
  adoptBackupFailed:
    'Yükleme yapılmadı: mevcut daha yeni kayıt yedeklenemedi (depolama dolu olabilir). Önce kaydını dosya olarak indir ya da Kasabalarım listesinden yer aç.',
  brokenSectionNote:
    'Okunamayan kayıtlar ve eski bir dosya yüklenirken korunan daha yeni kayıtlar burada saklanır.',
  brokenSlotLabel: (slot) =>
    slot === 'session'
      ? 'Oturum'
      : slot === 'prev'
        ? 'Önceki gün'
        : slot === 'import'
          ? 'Dosya'
          : slot === 'shelf'
            ? 'Defter'
            : 'Ana',
  newerVersionWarning:
    'Bu kayıt oyunun daha yeni bir sürümüyle yapılmış; sayfayı yenileyip yeniden dene',
  shelfNewerVersionNote: 'Bu kayıt daha yeni bir sürümle yapılmış',
  shelfUnreadableNote: 'Bu kayıt okunamadı',
  titleBrokenWarning:
    'Bir kayıt okunamadı ve aşağıda yedeklendi. Yeniden deneyebilir ya da dosya olarak indirebilirsin.',
  newTownReassurance: (name) => `${name} defterinde saklanacak.`,
  newMapConfirm: 'Yeni harita açılsın mı? Mevcut kasaban kaydedilip defterinde saklanacak.',
  newMapYes: 'Evet, yeni harita aç',
  newMapYesTitle: 'Mevcut kasaba kaydedilip defterinde saklanır',
  newMapButtonTitle: 'Mevcut kasaba saklanır, rastgele yeni bir harita başlar',
  tabActiveElsewhere: 'Oyun başka bir sekmede açık',
  tabPausedNote: 'İlerleme kaybolmasın diye bu sekme duraklatıldı.',
  tabResumeHere: 'Burada sürdür',
};

// Sakin anılarında budama sınırları: yalnızca eski ve önemsiz anılar sınırlanır; önemli yaşam anıları her zaman korunur.
export const SAVE_PRUNE = {
  maxMemories: 24,
  maxMinorMemories: 8,
  minorMemoryKinds: ['friend', 'town', 'pet', 'festival', 'name', 'reconcile', 'stroll', 'gossip'],
  protectedMemoryKinds: [
    'arrival',
    'birth',
    'child',
    'love',
    'wedding',
    'grownUp',
    'elder',
    'home',
    'heirloom',
    'apprenticeship',
    'school',
    'university',
  ],
  protectedMemoryIcons: ['candle'], // vefat / yas anıları
};
