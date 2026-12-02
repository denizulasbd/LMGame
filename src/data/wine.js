// (35.6) Şaraphane (mahzende yıllanma) ve Bağbozumu verileri. Sayılar ve metinler tek yerde; kod içinde gömülü metin yok.
// Saf hesaplar src/systems/Cellar.js'te, durum değiştirenler CellarSystem.js ve VintageSystem.js'te.

export const CELLAR_SHARES = { none: 0, half: 0.5, all: 1 };
export const CELLAR_SHARE_KEYS = ['none', 'half', 'all'];
export const CELLAR_DEFAULT_SHARE = 'half';

export const VINTAGE = {
  extraHands: 4, // Bağbozumu süresince bağa açılan geçici ek işçi yuvası
  joyFun: 12, // Hasat bitince katılanların anlık keyif artışı
  minWorkMinutes: 60, // Bağbozumu Neşesi ve anı için bağda en az 1 saat çalışma
  memory: 'Bağbozumunda üzüm kesip türkü söyledi',
};

export const WINE_TEXT = {
  title: 'Mahzen',
  shareTitle: 'Mahzen payı',
  shares: {
    none: 'Hepsi satışa',
    half: 'Yarısı mahzene',
    all: 'Hepsi mahzene',
  },
  shareTips: {
    none: 'Üretilen şarap doğrudan kilere gider, mahzene girmez',
    half: 'Her 2 şaraptan biri mahzende yıllanır, öteki satışa gider',
    all: 'Üretilen bütün şarap mahzene girer (mahzen dolunca kilere)',
  },
  toastShare: {
    none: 'Şaraphane: üretilen şarap doğrudan kilere gidecek',
    half: 'Şaraphane: şarabın yarısı mahzende yıllanacak',
    all: 'Şaraphane: üretilen bütün şarap mahzende yıllanacak',
  },
  casksLine: (count, capacity, nextDays) => {
    if (count <= 0) return `Fıçılar: 0 / ${capacity} · mahzen boş`;
    if (nextDays <= 0) return `Fıçılar: ${count} / ${capacity} · yıllanmış şarap hazır`;
    return `Fıçılar: ${count} / ${capacity} · en yakını ${nextDays} gün sonra yıllanır`;
  },
  caskTip: (age, ageDays, left) => (left <= 0 ? 'Yıllandı: gün dönümünde kilere çıkar' : `Fıçı: ${age}/${ageDays} gün (${left} gün kaldı)`),
  emptyCaskTip: 'Boş fıçı yeri',
  waitingRoom: 'Kiler dolu: yıllanmış şarap mahzende bekliyor',
  cellarFull: 'Mahzen dolu: yeni şarap doğrudan kilere gider',
  priceHint: (wineVal, agedVal) => `Şimdi: şarap ${wineVal} altın · yıllanınca ${agedVal} altın`,
  cellarSource: (days) => `mahzende ${days} gün yıllanır`,
  goodsWineNote: (days) => `Mahzende ${days} gün bekleyince Yıllanmış Şarap olur`,
  firstWine: 'Şaraphanede ilk genç şarap sıkıldı: ister şimdi sat, ister mahzende yıllandır',
  firstAged: 'Mahzenden ilk yıllanmış şarap çıktı',
  // Bağbozumu (Bölüm 2 & 3)
  vintageStart: 'Bağbozumu başladı! Boşta olan herkes bağa davetli',
  vintageEnd: (qty) => `Bağbozumu bitti: ${qty} üzüm kilerde, bağda türküler sustu`,
  vintageEndWinter: 'Kış bastırdı, bağbozumu yarıda kaldı',
  vintagePanel: (count) => `Bağbozumu: ${count} kişi bağda`,
};
