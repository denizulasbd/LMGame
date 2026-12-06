// (45.1) Kayıt bildirim metinleri ve kayıt boyutu budama sınırları.
// Kod içinde gömülü metin ve sihirli sayı olmasın diye SaveManager / SaveSystem / MemorySystem buradan okur.

export const SAVE_TEXT = {
  writeFailed:
    'Oyun kaydedilemedi: tarayıcı depolaması dolu olabilir. Ayarlar\'dan kaydını dosya olarak indirip kullanılmayan el kayıtlarını ya da tarayıcı verilerini temizleyebilirsin.',
  manualWriteFailed:
    'Kayıt başarısız: tarayıcı depolaması dolu ya da kullanılamıyor. Ayarlar\'dan kaydını dosya olarak indirip yer açabilirsin.',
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
