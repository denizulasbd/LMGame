// (54.1) Şenlik Tezgâhı: yalnızca şenlik günü satılan on altı ürün, fiyatları, sakinlerin kendi alışverişi ve tezgâh başı sözleri.
// Saf hesaplar src/systems/Stall.js'te, olayları dinleyen ve sakinleri oynatan src/systems/StallSystem.js'te, görseller
// src/art/sprites/{stall,structuresFestival,festivalWear}.js'te. Zar yoktur. Ürünler güç vermez: üretim, iş hızı, refah ya da altın
// bonusu olan eşya eklenmez; en büyük etki herkese küçük, bir kerelik keyiftir (bir dilekçe karşılamanın keyfinden, 20'den az).

export const STALL = {
  // Dört tür ürünün fiyatı (altın), kasabanın kademesine göre: [Mezra, Köy, Kasaba, Gelişmiş Şehir]. Şenlik günlerindeki ortalama hazine
  // (otopilot, acemi oyuncu ve ölçüm raporları) yaklaşık 50 / 130 / 400 / 2000 altın; dördünün toplamı bunun %20-22'sidir (11 / 29 / 86 / 410)
  prices: {
    keepsake: [2, 4, 14, 50],
    wear: [3, 8, 22, 110],
    decor: [3, 8, 24, 120],
    surprise: [3, 9, 26, 130],
  },
  colors: 3, // kalıcı süsün ve giysinin rengi yıla göre sırayla: 1. yıl 0, 2. yıl 1, 3. yıl 2, 4. yıl yine 0
  wearDays: 7, // giysi şenliğin ertesi gününden başlayarak bu kadar gün takılır
  wearFun: 3, // giysiyi ilk taktığı gün
  surpriseFun: 8, // sürprizi görenlere, bir kez
  tries: 24, // yer seçerken dans dizilerine etkisine bakılan en iyi aday sayısı
  seatWorth: 0.5, // dizide yitirilen bir kişilik yerin bedeli
  gap: [2.2, 4.6], // tezgâhın şenlik yerine uzaklığı (karo): en az, istenen
  // Sürprizin anı: mevsimin şu perdesinin şu payı; süresi gerçek saniye (hızlı oyunda en çok şenliğin maxShare payı kadar). Geç alınırsa
  // hemen başlar; şenliğin `latest` payından sonra artık alınamaz
  show: { at: { spring: [null, 0.2], summer: [null, 0.3], autumn: ['harman', 0.66], winter: [null, 0.14] }, latest: 0.86, seconds: 9, maxShare: 0.2 },
  // Sakinlerin alışverişi: aynı anda tezgâha gidenler, kuyruk, oyun dakikası olarak işlerin süresi
  shop: {
    max: 3, // yolda, kuyrukta ve hediyesini götürenler toplamı (kalabalık şenlikte; azsa her dokuz kişiye biri)
    perPerson: 9,
    everyMinutes: 4,
    buyMinutes: 4,
    giveMinutes: 4,
    hurryBack: 20, // sıradaki perdede işi olan, perdenin bitmesine bu kadar dakika kala çağrılmaz (halaya geç kalmasın)
    packMinutes: 10, // son perdeden bu kadar önce tezgâhtar toplanır
    patience: 45, // bu kadar dakikada bitmeyen iş bırakılır
    quietFrom: 0.45, // içine kapanık: şenliğin bu payından sonra, kuyruk boşken
    holdMinutes: 240, // hediye bu kadar süre elde ya da göğüste durur
    score: 2, // hediyenin ilişkiye etkisi (Çiçek Şenliği'ndeki çiçekle aynı)
    fun: 2,
    peace: ['sun', 'harvest'], // küsler tezgâhtan alınan kurabiyeyle bu şenliklerde barışır; ötekilerde çiçek ve kartopu barıştırır
    haggle: 1, // girişimcinin pazarlıkta kırdığı
  },
  goods: { cookie: { name: 'kurabiye', price: 2 }, hanky: { name: 'mendil', price: 3 }, badge: { name: 'rozet', price: 3 }, toy: { name: 'oyuncak at', price: 4 } },
  skipActs: ['snowman'], // herkesin eline iş düşen ilk perde: tezgâhtar da kardan adama yardım eder, tezgâhı tabela bekler
  closeActs: ['harman'], // son perdeden önce de olsa bu perde başlarken alışveriş biter: tezgâhtar harmana koşar
  skipUntil: 0.7, // o perdenin bu payına dek
  minPeople: 16, // şenlikte bundan az kişi varsa tezgâhtar durmaz, tabela bekler (oyuncu yine alabilir)
  callEvery: 9, // tezgâhtarın seslenişi (gerçek saniye)
  speechSeconds: 3.4,
  // Tezgâhtar: huyuna göre (en yüksek puan; eşitlikte kasabaya önce gelen). Geçen şenliğin tezgâhtarı bir kez dinlenir
  seller: { quirks: { entrepreneur: 50, festive: 12 }, traits: { socialButterfly: 30, cheerful: 25, ambitious: 6, grumpy: -60, introvert: -60, sleepyhead: -15 }, elder: 34, rest: -28 }, // elder: yaşı büyük olan oturup satar, halay gençlere kalır
};

// Mevsim -> dört ürün. Sıra penceredeki sıradır. text: ne işe yaradığı, tek cümle.
export const STALL_ITEMS = {
  spring: {
    decor: { name: 'Çiçekli Tak', building: 'festivalArch', text: 'Haritaya koyduğun, altından geçilen çiçekli kapı.' },
    wear: { name: 'Bahar Kurdelesi', kind: 'ribbon', text: 'Yarından başlayarak bütün kasaba 7 gün kurdele takar.' },
    surprise: { name: 'Çiçek Yağmuru', text: 'Bu akşam şenliğin üstüne çiçek yaprakları yağar.' },
    keepsake: { name: 'Kuru Çiçek Çerçevesi', text: "Bu yılın Yıllık sayfasında, yılı yazılı durur." },
  },
  summer: {
    decor: { name: 'Flama Direği', building: 'festivalPole', text: 'Haritaya koyduğun, rüzgârda dalgalanan renkli direk.' },
    wear: { name: 'Hasır Şapka', kind: 'hat', text: 'Yarından başlayarak bütün kasaba 7 gün hasır şapka takar.' },
    surprise: { name: 'Dilek Fenerleri', text: 'Bu akşam herkes suya bir dilek feneri bırakır.' },
    keepsake: { name: 'İncili Nehir Kabuğu', text: "Bu yılın Yıllık sayfasında, yılı yazılı durur." },
  },
  autumn: {
    decor: { name: 'Kabak Korkuluk', building: 'festivalScarecrow', text: 'Haritaya koyduğun, kabak kafalı güler yüzlü bekçi.' },
    wear: { name: 'Yaprak Tacı', kind: 'leaves', text: 'Yarından başlayarak bütün kasaba 7 gün yaprak tacı takar.' },
    surprise: { name: 'Dev Elma Şekeri Kazanı', text: 'Bu akşam ortaya kazan kurulur, herkese elma şekeri dağıtılır.' },
    keepsake: { name: 'Oyma Palamut', text: "Bu yılın Yıllık sayfasında, yılı yazılı durur." },
  },
  winter: {
    decor: { name: 'Işıklı Çam', building: 'festivalTree', text: 'Haritaya koyduğun, geceleri ışıkları yanan süslü çam.' },
    wear: { name: 'Renkli Atkı', kind: 'scarf', text: 'Yarından başlayarak bütün kasaba 7 gün atkı takar.' },
    surprise: { name: 'Gökyüzü Fenerleri', text: 'Bu akşam gökyüzüne yüzlerce fener bırakılır.' },
    keepsake: { name: 'Kar Küresi', text: "Bu yılın Yıllık sayfasında, yılı yazılı durur." },
  },
};
export const STALL_KINDS = ['decor', 'wear', 'surprise', 'keepsake'];
export const DECOR_SEASONS = Object.fromEntries(Object.entries(STALL_ITEMS).map(([season, items]) => [items.decor.building, season]));

export const STALL_TEXT = {
  title: 'Şenlik Tezgâhı',
  sub: (festival, until) => `${festival} · bugün ${until} açık`,
  untilEnd: { fair: "22:00'ye kadar", season: 'gece yarısına kadar' },
  seller: (name) => `Tezgâhın başında: ${name}`,
  sign: (hour) => `Tezgâhtar ${hour}'te gelir; sen şimdiden alabilirsin.`,
  next: 'Acelesi yok: bugün almazsan aynı eşyalar gelecek yıl bu şenlikte yine gelir.',
  buy: 'Al',
  place: 'Yerleştir',
  got: 'Alındı',
  gotDecor: 'Alındı, yerleştirilmeyi bekliyor',
  gotPlaced: 'Alındı, haritada',
  poor: (n) => `Hazinede ${n} altın eksik`,
  late: 'Bu akşama yetişmez, gelecek yıl yine gelir',
  colorNote: 'Rengi her yıl değişir.',
  chip: (name) => `${name} · tezgâh açık`,
  chipTip: { why: 'Yalnızca şenlik günü kurulur.', effect: 'Dört özel eşya: süs, giysi, akşam sürprizi ve yılın hatırası. Tıkla: tezgâhı aç.' },
  card: (festival) => `${festival} tezgâhı kuruldu. Bu yıl neler var?`,
  cardAction: 'Tezgâha bak',
  mapTip: 'Şenlik Tezgâhı',
  toast: {
    decor: (n) => `${n} alındı. Haritada yerini seç; sonra İnşa Et menüsünden de koyabilirsin.`,
    wear: (n) => `${n} alındı. Yarın sabah herkes takacak.`,
    surprise: (n) => `${n} alındı. Akşamı bekle, kimse bilmiyor.`,
    keepsake: (n) => `${n} Kasaba Yıllığı'na kondu.`,
  },
  journal: {
    decor: (n) => `Şenlik tezgâhından ${n} alındı`,
    wear: (n) => `Şenlik tezgâhından bütün kasabaya ${n} alındı`,
    surprise: (n) => `Şenlik tezgâhında bir sır var: bu akşam için ${n} alındı`,
    keepsake: (n) => `Yılın hatırası seçildi: ${n}`,
  },
  shown: { spring: 'Gökten çiçek yağdı; herkes başını kaldırıp baktı', summer: 'Dilek fenerleri suya bırakıldı; kimse dileğini söylemedi', autumn: 'Dev kazandan herkese elma şekeri çıktı', winter: 'Gökyüzü fenerle doldu; yıldızlar biraz kıskandı' },
  wearOver: (n) => `${n} sandığa kaldırıldı; bir dahaki şenliğe`,
  noItem: 'Yalnızca şenlik tezgâhından alınır',
  yearbook: 'Yılın hatıraları',
  keepsakeTip: (n, y) => `${n} · ${y}. Yıl`,
  // Sakin kartındaki durum yazıları
  labels: { sell: 'Şenlik tezgâhında satış yapıyor', call: 'Şenlik tezgâhında müşteri bekliyor', go: 'Şenlik tezgâhına gidiyor', queue: 'Tezgâhta sırasını bekliyor', buy: 'Tezgâhtan {item} alıyor', pay: '{name} için {item} alıyor', bring: '{to} aldığı hediyeyi götürüyor', give: '{to} {item} veriyor', take: '{from} {item} alıyor', look: 'Başını kaldırmış, ağzı açık bakıyor', treat: 'Elma şekerini kemiriyor' },
  memory: { gave: '{place} {to} {item} aldı', got: '{place} {from} {item} hediye aldı', self: '{place} kendine {item} aldı', peace: '{place} {name} ile {item} bölüşüp barıştı' },
  wearSay: { grumpyFirst: 'Ben süs takmam.', grumpyNext: 'Üşüdüğüm için taktım. Bakma öyle.' },
};
export const STALL_GRUMPY_NEXT = { ribbon: 'Rüzgâr alıyor diye taktım.', hat: 'Güneş için. Süs diye değil.', leaves: 'Başım üşüyordu, o yüzden.', scarf: 'Üşüdüğüm için taktım.' };

// Tezgâh başı sözleri: who = söyleyen (seller: tezgâhtar · buyer: herhangi bir müşteri · huy adı · kid · payer: çocuğa alan büyük · lover · peace)
export const STALL_LINES = [
  { who: 'seller', text: 'Yılda bir gün! Sonra yine bir gün!' },
  { who: 'seller', text: 'Bakmak bedava, gülümsemek de!' },
  { who: 'seller', text: 'Taze kurabiye! Az önce azdı!' },
  { who: 'seller', text: 'Bozuk yoksa bir türkü de olur!' },
  { who: 'seller', text: 'Son at bu! Arkasında üç tane daha var.' },
  { who: 'glutton', text: 'Biri bana, biri de bana.' },
  { who: 'glutton', text: 'Hediyeydi. Yolda bitti.' },
  { who: 'entrepreneur', text: 'Üç alsam ikisi kaça? Bir alacağım.' },
  { who: 'entrepreneur', text: 'Güzel tezgâh. Yeri biraz solda olmalı.' },
  { who: 'introvert', text: 'Kalabalık dağılmış. Tam vakti.' },
  { who: 'grumpy', text: 'Çok pahalı. Sar, alıyorum.' },
  { who: 'grumpy', text: 'Bunun eskisi daha iyiydi.' },
  { who: 'kid', text: 'Param var! Bir, iki... Bir param var.' },
  { who: 'payer', text: 'Hesap bende, sen atına bak.' },
  { who: 'lover', text: '{name} görmesin, sürpriz bu.' },
  { who: 'peace', text: 'Kurabiye küslük tanımaz.' },
  { who: 'elder', text: 'Bizim zamanımızda bu, tezgâhın yarısıydı.' },
  { who: 'buyer', text: 'Hangisi daha güzel? İkisi de olmaz mı?' },
  { who: 'cheerful', text: 'Hepsini alamam ama hepsini severim!' },
];
