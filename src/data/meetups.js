// (47.4) Buluşmalar: dostların kendi köşeleri, kalabalık rahatlığı ve şenlikte meydana yayılma. Kararlar kuralla verilir (zar yok);
// saf hesaplar systems/Meetups.js ve systems/FestivalCorners.js'te, Brain yalnızca çağırır.

/** Kalabalık rahatlığı: kişi bu kadar kişinin olduğu yerde rahat eder; fazlası onu kaçırır. */
export const COMFORT = {
  base: 6,
  traits: { introvert: -3, grumpy: -2, natureLover: -1, cheerful: 2, socialButterfly: 5 },
  elder: -1,
  min: 2,
  join: 0.4, // rahat edilen her kişinin cazibesi
  crowd: 1, // rahatlığın üstündeki her kişinin itişi
  bondScore: 40, // bu kadar ilişki puanı 1 kişilik cazibe demektir
  bondRange: [-3, 3],
  venue: { inn: 1.5, campfire: 0.5, gazebo: 1 },
  busy: 1.6, // boş zamanda birilerinin olduğu yerin cazibesi (rahatken)
  busyMin: 0.2,
  angry: 0.2, // öfkeli olduğu biri oradaysa
  eveningInn: { introvert: 0.5, natureLover: 0.7, grumpy: 1.1, socialButterfly: 1.2 },
};

export const MEETUP = {
  minScore: 12, // en az bu puandaki tanıdık çağrılır
  joinScore: 25, // süren buluşmaya katılmak için ortalama puan
  maxSize: 4,
  share: 0.5, // sohbet arayan sakinin meydan / han yerine kendi köşesini seçme payı
  shareTraits: { introvert: 1.6, natureLover: 1.25, sleepyhead: 1.1, grumpy: 1.1, cheerful: 0.9, socialButterfly: 0.65 },
  closeScore: 60,
  closeMul: 1.25,
  winterMul: 0.55, // kışın dışarıda az oturulur
  shareRange: [0.1, 0.85],
  leisure: { day: 0.8, evening: 2.6 }, // boş zaman ağırlığı (müsait bir dost varsa)
  maxTiles: 24, // buluşma yeri ikisine de bundan uzak olmasın
  quiet: 2, // başka birinin tuttuğu yere bu kadar karodan yakın yer seçilmez
  waitMinutes: 25, // dostu gelmezse (ya da kalkıp giderse) bu kadar bekler
  phase: 0.37,
};

/**
 * Buluşma türleri. pool: yerin nereden bulunacağı ('river' | 'flowers' | 'shade' | 'home' | 'work' | yapı türleri dizisi).
 * base: temel ağırlık; likes: kişilik / huy çarpanları (iki kişinin ortalaması); lovers: sevgililerde; night: 21'den sonra; winter: kışın.
 * to / at (iki kişiyken pairAt): durum metnindeki yer ({host}: ev sahibi, {place}: iş yeri).
 */
export const MEETUP_KINDS = {
  river: { pool: 'river', base: 1, likes: { natureLover: 2.4, introvert: 1.6, nightOwl: 1.4, natureEnthusiast: 2 }, lovers: 1.6, winter: 0.2, to: 'Nehir kıyısına', at: 'nehir kıyısında' },
  shade: { pool: 'shade', base: 0.9, likes: { sleepyhead: 1.8, natureEnthusiast: 2, bookworm: 1.5, philosopher: 1.8, introvert: 1.3 }, winter: 0.2, night: 0.4, to: 'Ağaç gölgesine', at: 'ağaç gölgesinde' },
  flowers: { pool: 'flowers', base: 0.6, likes: { natureLover: 2, cheerful: 1.4 }, lovers: 3, winter: 0.1, night: 0.4, to: 'Çiçekliğe', at: 'çiçeklerin arasında' },
  home: { pool: 'home', base: 0.9, minScore: 30, likes: { introvert: 1.8, glutton: 1.4, grumpy: 1.5, sleepyhead: 1.4 }, family: 1.8, winter: 0.8, night: 1.3, to: '{host} evinin önüne', at: '{host} kapısının önünde', pairAt: 'kapı önünde' },
  work: { pool: 'work', base: 0.9, likes: { hardworking: 1.8, ambitious: 1.7, craftsman: 1.6 }, night: 0.6, to: 'İş arkadaşının yanına', at: '{place} önünde' },
  well: { pool: ['well'], base: 0.7, likes: { grumpy: 1.4, cheerful: 1.3, socialButterfly: 1.4 }, night: 0.6, to: 'Kuyu başına', at: 'kuyu başında' },
  market: { pool: ['market', 'tradingPost'], base: 0.6, likes: { glutton: 1.8, entrepreneur: 2.2, socialButterfly: 1.6 }, night: 0.3, to: 'Pazar tezgâhlarına', at: 'pazar tezgâhlarının önünde' },
  library: { pool: ['academy', 'university'], base: 0.4, likes: { bookworm: 4, philosopher: 3.5 }, to: 'Bilgelik Evi basamaklarına', at: 'okul basamaklarında' },
  exhibit: { pool: ['craftExhibit'], base: 0.7, likes: { craftsman: 2.6, ambitious: 1.7, hardworking: 1.3 }, night: 0.4, to: "Zanaat Sergisi'ne", at: "Zanaat Sergisi'nde" },
  pond: { pool: ['koiPond', 'marbleFountain', 'ancientFountain'], base: 0.9, likes: { natureLover: 1.8, introvert: 1.3, natureEnthusiast: 1.8 }, lovers: 1.8, winter: 0.3, to: 'Su başına', at: 'su başında' },
  monument: { pool: ['monument', 'heroStatue', 'wonder'], base: 0.5, likes: { ambitious: 2.4, philosopher: 1.6, festive: 1.3 }, to: 'Anıtın önüne', at: 'anıtın önünde' },
};

export const MEETUP_TEXT = {
  solo: '{place} dostunu bekliyor',
  pair: '{partner} ile {place} sohbet ediyor',
  private: '{partner} ile {place} baş başa',
};

/** Şenlik ve toplanmalar: meydan kalabalıkla birlikte genişler, herkes huyuna göre bir köşe bulur. */
export const FESTIVAL_SPREAD = {
  ring: [{ upTo: 12, tiles: 2 }, { upTo: 22, tiles: 3 }, { upTo: Infinity, tiles: 4 }], // törenler, düğün, toplanma zili
  fixed: ['bandstand'], // dinleme yarıçapı olan yer genişlemez
  core: 3, // dans alanı (karo)
  edge: [3, 6], // kenardan seyredenler
  tableTiles: 14, // ikram sofrası bu kadar yakındaki handa / pazarda kurulur
  near: 5, // bir karo yakındaki her kişi için ceza
  angryTiles: 4,
  angry: 8,
  friendTiles: 2, // en sevdiği kişiye bundan uzaksa çekilir
  friendPull: 0.7,
  walk: 0.05,
};
export const FESTIVAL_CORNERS = {
  dance: null, // etkinliğin kendi metinleri
  edge: { solo: 'Şenliği kenardan keyifle seyrediyor', pair: '{partner} ile kenardan şenliği seyrediyor' },
  kids: { solo: 'Şenlikte öteki çocuklarla koşturuyor', pair: '{partner} ile şenlikte oyun oynuyor' },
  table: { solo: 'Şenlikte ikramların tadına bakıyor', pair: '{partner} ile ikram sofrasının başında' },
};
export const CORNER_TRAITS = { edge: ['introvert', 'grumpy'], table: ['glutton'] };
