// (56) Mahalle Hayatı: sıradan günlerde kasabada kendiliğinden yaşanan küçük, sıcak sahnelerin sabitleri ve kataloğu.
// Saf kurallar src/systems/Mahalle.js'te, durum ve yürütme src/systems/MahalleSystem.js'te, söz havuzu src/data/mahalleLines.js'tedir.

export const MAHALLE_RULES = {
  maxConcurrent: 3,           // aynı anda kasabada en çok 3 sahne
  maxPerTypePerDay: 2,        // aynı sahne türü günde en çok 2 kez
  maxPerPersonPerDay: 2,      // aynı sakin günde en çok 2 sahnede yer alabilir
  maxPerSpotPerDay: 2,        // aynı karo/köşe günde en çok 2 sahnede kullanılır
  maxPlazaShare: 0.4,         // meydan sahnelerinin gün içi payı en çok %40
  plazaRadiusTiles: 7,        // meydan sayılan yarıçap (karo)
  minSceneGapTiles: 8,        // iki sahne arasında en az 8 karo uzaklık
  scanMinutes: 3,             // yeni sahne tarama aralığı (oyun dakikası; adım maliyetini düşük tutar)
  maxSpeechChars: 45,         // sahne sözleri en çok 45 harf
  coverThreshold: 0.15,       // CoverMap örtülme eşiği (< %15: bina/ağaç arkasında değil)
  hideCoverThreshold: 0.28,   // saklambaçta bile görünür kalma eşiği
  recruitRadiusTiles: 12,     // aday sakinlerin sahne yerine en çok bu kadar karo uzaklıktan çağrılması
  maxPathTiles: 14,           // gerçek yürüyüş yolu üst sınırı (toplanmada herkes yetişsin)
  catNearRadiusTiles: 12,     // kediyi ışınlama yok: kedi sahne yerine bu kadar yakınken açılır

  // Hıza göre gerçek saniye süreleri (1x: 1 oyun saati = 15 sn; 4x: 3,75 sn)
  // Asıl olay 1x'te >= 10 gerçek sn, 4x'te >= 4 gerçek sn izlenebilir.
  gatherMaxSeconds: { 1: 14.0, 2: 7.5, 4: 3.8 },
  mainSeconds: { 1: 10.8, 2: 6.2, 4: 4.15 },
  closeSeconds: { 1: 2.2, 2: 1.3, 4: 0.75 },

  // Sahne içi söz zamanlaması (gerçek saniye; aynı sahnede aynı anda tek kişi konuşur)
  speechSeconds: { 1: 2.6, 2: 1.8, 4: 1.1 },
  speechGapSeconds: { 1: 0.65, 2: 0.45, 4: 0.25 },

  // Süre güvenliği: sahne açmak için gereken boş zaman payı (ekstra oyun dakikası)
  freeBufferMinutes: 12,
  needBufferPoints: 3,        // açlık / enerji acil eşiğinin üstünde bırakılacak pay (~36 dk)

  // Yağmur sonrası su birikintisi penceresi (oyun dakikası)
  puddleAfterRainMinutes: 360,

  // Etkiler (küçük ve gerçek: oyun dengesini bozmaz, keyfi düşük olanı toparlar)
  funGainBase: 0.45,
  funGainLowMood: 3.5,
  relGainBase: 0.12,
  relGainWarm: 0.22,
  maxMemoriesPerDay: 2,
  maxJournalPerDay: 2,
  maxStoryCardsPerDay: 1,

  // Yeni gelene ekmek: yalnızca son bu kadar günde gelenlere, kişi başına bir kez, kasabada günde en çok bir kez
  breadNewcomerDays: 5,

  // Kayıt sınırı (state.mahalle isteğe bağlı, SAVE_VERSION 43 kalır, <= 0,5 KB)
  saveMaxBytes: 480,
  recentKeep: 4,
  recentExpireDays: 2,
};

// Yalnızca sıradan boş zaman etkinliklerindeki sakinler sahneye çağrılır.
// İş, uyku, yemek, tedavi, yas, sefer, kriz, şenlik, randevu, kulüp, okul ve dava bölünmez.
export const FREE_LEISURE_ACTIVITIES = new Set([
  'wait', 'stroll', 'bench', 'shade', 'river', 'flowers', 'monument',
  'ancientSpring', 'campRest', 'play', 'fountain', 'campfire', 'gazebo',
  'inn', 'picnicTable', 'marbleDoubleBench', 'teaGarden', 'koiPond',
  'craftExhibit', 'observatoryTerrace', 'viewpoint', 'readBench',
  'petAnimal', 'music',
]);

// Oturma yapı türleri (aynı banka oturma sahnesi için)
export const BENCH_BUILDING_TYPES = new Set([
  'bench', 'logBench', 'parkBench', 'marbleDoubleBench',
]);

// Sahne kataloğu: Bölüm 1'de temel komşuluk sahneleriyle açılır; Bölüm 2, 3, 4'te tüm sahneler eklenir.
// Her sahne:
//   id       : benzersiz anahtar
//   category : 'kids' | 'neighbor' | 'mishap'
//   name     : kısa ad (kart, günlük, log)
//   icon     : BUBBLE_ICONS anahtarı (var olan ikon balonu diliyle)
//   minPeople, maxPeople : 2..6
//   label    : katılımcının "Ne yapıyor" satırı (rol bazlı override olabilir)
//   travelLabel : toplanırken "Ne yapıyor" satırı
//   rare     : true ise nadir/özel (hikâye kartı adayı, günde en çok 1)
//   memorable: true ise anı yazabilir (günde en çok 2)
//   journal  : true ise günlüğe yazılabilir (günde en çok 2)
export const MAHALLE_SCENES = {
  // --- Bölüm 2: Çocuklar ve oyunlar (8 sahne) ---
  kids_hopscotch: {
    id: 'kids_hopscotch',
    category: 'kids',
    name: 'Seksek oyunu',
    icon: 'laugh',
    minPeople: 2,
    maxPeople: 4,
    travelLabel: 'Seksek oynamaya koşuyor',
    label: 'Seksek oynuyor',
    roleLabels: {
      hopper: 'Seksek taşını atıp zıplıyor',
      kid: 'Seksekte sırasını bekliyor',
      watcher: 'Çocukların seksekini izleyip gülüyor',
      grumpy: 'Çocukların seksekine söylene söylene bakıyor',
    },
    journal: false,
    memorable: false,
    rare: false,
  },
  kids_hide: {
    id: 'kids_hide',
    category: 'kids',
    name: 'Saklambaç',
    icon: 'sparkle',
    minPeople: 2,
    maxPeople: 5,
    travelLabel: 'Saklambaç oynamaya koşuyor',
    label: 'Saklambaç oynuyor',
    roleLabels: {
      seeker: 'Saklambaçta ebe olmuş, arkadaşlarını arıyor',
      hider: 'Saklambaçta saklanıp kıkırdıyor',
      watcher: 'Çocukların saklambacını gülerek izliyor',
      grumpy: 'Çocukların koşuşturmasına göz kulak oluyor',
    },
    journal: false,
    memorable: false,
    rare: false,
  },
  kids_tag: {
    id: 'kids_tag',
    category: 'kids',
    name: 'Yakalamaca',
    icon: 'laugh',
    minPeople: 2,
    maxPeople: 5,
    travelLabel: 'Yakalamaca oynamaya koşuyor',
    label: 'Yakalamaca oynuyor',
    roleLabels: {
      chaser: 'Yakalamacada ebe olmuş, koşturuyor',
      runner: 'Yakalamacada gülerek kaçıyor',
      watcher: 'Çocukların yakalamacasını izliyor',
      grumpy: 'Koşan çocuklara yavaş olun diye sesleniyor',
    },
    journal: false,
    memorable: false,
    rare: false,
  },
  kids_jumprope: {
    id: 'kids_jumprope',
    category: 'kids',
    name: 'İp atlama',
    icon: 'note',
    minPeople: 2,
    maxPeople: 5,
    travelLabel: 'İp atlamaya koşuyor',
    label: 'İp atlıyor',
    roleLabels: {
      jumper: 'Ritimle ip atlıyor',
      turner: 'Arkadaşlarına ip çeviriyor',
      kid: 'İp atlamada sırasını bekliyor',
      watcher: 'İp atlayan çocukları alkışlıyor',
      grumpy: 'İp atlayanlara kenardan bakıyor',
    },
    journal: false,
    memorable: false,
    rare: false,
  },
  kids_kite: {
    id: 'kids_kite',
    category: 'kids',
    name: 'Uçurtma uçurma',
    icon: 'sparkle',
    minPeople: 2,
    maxPeople: 4,
    travelLabel: 'Uçurtma uçurmaya koşuyor',
    label: 'Uçurtma uçuruyor',
    roleLabels: {
      flyer: 'Koşarak uçurtmasını havalandırıyor',
      kid: 'Uçurtmayı izlerken sevinçle alkışlıyor',
      watcher: 'Çocukların uçurtmasını gülümseyerek izliyor',
      grumpy: 'Uçurtmanın ipine dikkat edin diye sesleniyor',
    },
    journal: true,
    memorable: false,
    rare: false,
  },
  kids_puddles: {
    id: 'kids_puddles',
    category: 'kids',
    name: 'Su birikintisinde zıplama',
    icon: 'laugh',
    minPeople: 2,
    maxPeople: 4,
    travelLabel: 'Su birikintisine koşuyor',
    label: 'Su birikintisinde zıplıyor',
    roleLabels: {
      splasher: 'Su birikintisine zıplayıp su sıçratıyor',
      kid: 'Birikintide sırayla zıplıyor',
      watcher: 'Sıçrayan sulara gülüyor',
      grumpy: 'Üstünüz başınız çamur olacak diye söyleniyor',
    },
    journal: false,
    memorable: false,
    rare: false,
  },
  kids_snow: {
    id: 'kids_snow',
    category: 'kids',
    name: 'Kardan adam ve kartopu',
    icon: 'cold',
    minPeople: 2,
    maxPeople: 5,
    travelLabel: 'Karda oynamaya koşuyor',
    label: 'Kardan adam yapıp kartopu oynuyor',
    roleLabels: {
      builder: 'Kardan adam yapıp kartopu atıyor',
      kid: 'Karda yuvarlanıp kartopu oynuyor',
      watcher: 'Kardan adam yapan çocukları izliyor',
      grumpy: 'Üşüteceksiniz diye söylenip gülümsüyor',
    },
    journal: true,
    memorable: true,
    rare: false,
  },
  kids_story: {
    id: 'kids_story',
    category: 'kids',
    name: 'Masal saati',
    icon: 'book',
    minPeople: 2,
    maxPeople: 6,
    travelLabel: 'Masal dinlemeye koşuyor',
    label: 'Büyüğün anlattığı masalı dinliyor',
    roleLabels: {
      teller: 'Çocuklara eski bir masal anlatıyor',
      kid: 'Büyüğün çevresinde masal dinliyor',
      watcher: 'Masal saatini kenardan gülümseyerek dinliyor',
      grumpy: 'Ben de bu masalı bilirim diye dinliyor',
    },
    journal: true,
    memorable: true,
    rare: false,
  },

  // --- Bölüm 3: Komşuluk (8 sahne, barışma dahil) ---
  neigh_porch_tea: {
    id: 'neigh_porch_tea',
    category: 'neighbor',
    name: 'Kapı önü çay sohbeti',
    icon: 'chat',
    minPeople: 2,
    maxPeople: 4,
    travelLabel: 'Kapı önü çayına gidiyor',
    label: 'Kapı önünde çay içip sohbet ediyor',
    roleLabels: {
      host: 'Kapı önünde komşularına çay ikram ediyor',
      guest: 'Kapı önünde çay içip sohbet ediyor',
      introvert: 'Kapı önündeki sohbeti kenardan dinliyor',
    },
    hasTreat: true,
    journal: false,
    memorable: false,
    rare: false,
  },
  neigh_sweep: {
    id: 'neigh_sweep',
    category: 'neighbor',
    name: 'Birlikte kapı önü süpürme',
    icon: 'sparkle',
    minPeople: 2,
    maxPeople: 3,
    travelLabel: 'Kapı önünü süpürmeye gidiyor',
    label: 'Komşularıyla kapı önünü süpürüyor',
    roleLabels: {
      lead: 'Komşularıyla kapı önünü süpürüyor',
      helper: 'Kapı önünü süpürmeye yardım ediyor',
      grumpy: 'Söylene söylene kapı önünü süpürüyor',
    },
    journal: false,
    memorable: false,
    rare: false,
  },
  neigh_musician: {
    id: 'neigh_musician',
    category: 'neighbor',
    name: 'Sokak çalgıcısı',
    icon: 'note',
    minPeople: 2,
    maxPeople: 5,
    travelLabel: 'Sokak çalgıcısını dinlemeye gidiyor',
    label: 'Sokak çalgıcısının ezgisini dinliyor',
    roleLabels: {
      musician: 'Meydanda komşulara ezgi çalıyor',
      listener: 'Sokak çalgıcısını alkışla dinliyor',
      introvert: 'Ezgiyi kenardan huzurla dinliyor',
      grumpy: 'Söylense de ritim tutup dinliyor',
    },
    journal: true,
    memorable: true,
    rare: false,
  },
  neigh_bread_gift: {
    id: 'neigh_bread_gift',
    category: 'neighbor',
    name: 'Yeni gelene ekmek götürme',
    icon: 'heart',
    minPeople: 2,
    maxPeople: 3,
    travelLabel: 'Yeni komşuya sıcak ekmek götürüyor',
    label: 'Yeni komşuya sıcak ekmek ikram ediyor',
    roleLabels: {
      giver: 'Yeni komşuya sıcak ekmek uzatıyor',
      newcomer: 'Komşuların getirdiği ekmeğe seviniyor',
      helper: 'Yeni komşuya hoş geldin diyor',
    },
    hasTreat: true,
    journal: true,
    memorable: true,
    rare: true,
  },
  neigh_soup_sick: {
    id: 'neigh_soup_sick',
    category: 'neighbor',
    name: 'Hastaya çorba götürme',
    icon: 'heart',
    minPeople: 2,
    maxPeople: 3,
    travelLabel: 'Hasta komşunun kapısına çorba götürüyor',
    label: 'Hasta komşunun kapısına sıcak çorba bırakıyor',
    roleLabels: {
      carrier: 'Hasta komşunun kapısına sıcak çorba bırakıyor',
      helper: 'Hasta komşuya geçmiş olsun diliyor',
    },
    hasTreat: true,
    journal: true,
    memorable: true,
    rare: true,
  },
  neigh_masterwork: {
    id: 'neigh_masterwork',
    category: 'neighbor',
    name: 'Usta işi eser gösterimi',
    icon: 'masterpiece',
    minPeople: 2,
    maxPeople: 4,
    travelLabel: 'Ustanın yeni eserini görmeye gidiyor',
    label: 'Ustanın yeni eserini hayranlıkla inceliyor',
    roleLabels: {
      maker: 'Yeni usta işi eserini komşularına gösteriyor',
      admirer: 'Ustanın eserini hayranlıkla inceliyor',
      introvert: 'Eserin ince işçiliğini sessizce süzüyor',
    },
    journal: true,
    memorable: true,
    rare: true,
  },
  neigh_stargaze: {
    id: 'neigh_stargaze',
    category: 'neighbor',
    name: 'Gece yıldız izleme',
    icon: 'sparkle',
    minPeople: 2,
    maxPeople: 4,
    travelLabel: 'Yıldızları izlemeye çıkıyor',
    label: 'Gece gökyüzünde yıldızları izliyor',
    roleLabels: {
      spotter: 'Gökyüzündeki takımyıldızları gösteriyor',
      gazer: 'Gece yıldızlarını huzurla izliyor',
      introvert: 'Yıldızları sessizce seyrediyor',
    },
    journal: false,
    memorable: false,
    rare: false,
  },
  neigh_reconcile: {
    id: 'neigh_reconcile',
    category: 'neighbor',
    name: 'Mahalle barışması',
    icon: 'handshake',
    minPeople: 3,
    maxPeople: 3,
    travelLabel: 'Komşularla konuşup barışmaya gidiyor',
    label: 'Kırgınlığı geride bırakıp barışıyor',
    roleLabels: {
      mediator: 'Küs iki komşunun arasını buluyor',
      sideA: 'Eski kırgınlığı konuşup barışıyor',
      sideB: 'El sıkışıp kırgınlığı geride bırakıyor',
    },
    journal: true,
    memorable: true,
    rare: true,
  },

  // --- Bölüm 4: Küçük aksilikler (6 sahne; tatlı biter, mal kaybı/yaralanma/suç yok) ---
  mishap_spill: {
    id: 'mishap_spill',
    category: 'mishap',
    name: 'Dökülen yükü toplama',
    icon: 'apple',
    minPeople: 2,
    maxPeople: 4,
    travelLabel: 'Dökülen eşyaları toplamaya koşuyor',
    label: 'Dökülen yükü komşularla topluyor',
    roleLabels: {
      carrier: 'Dökülen sepetini komşularla topluyor',
      helper: 'Komşunun dökülen yükünü toplamaya yardım ediyor',
      grumpy: 'Söylense de dökülenleri tek tek topluyor',
    },
    hasTreat: true,
    journal: false,
    memorable: false,
    rare: false,
  },
  mishap_cat_stuck: {
    id: 'mishap_cat_stuck',
    category: 'mishap',
    name: 'Kediyi yüksekten indirme',
    icon: 'paw',
    minPeople: 2,
    maxPeople: 3,
    travelLabel: 'Yüksekte kalan kediyi indirmeye gidiyor',
    label: 'Çatıda kalan kediyi indiriyor',
    roleLabels: {
      rescuer: 'Yüksekte kalan kediyi dikkatle indiriyor',
      helper: 'Kediyi aşağıdan seslenip sakinleştiriyor',
      grumpy: 'Yine mi çıkmış diye söylenip el uzatıyor',
    },
    journal: true,
    memorable: true,
    rare: true,
  },
  mishap_escape_animal: {
    id: 'mishap_escape_animal',
    category: 'mishap',
    name: 'Kaçan hayvanı yakalama',
    icon: 'paw',
    minPeople: 2,
    maxPeople: 3,
    travelLabel: 'Ağıldan kaçan hayvanı yakalamaya koşuyor',
    label: 'Kaçan hayvanı ağılına döndürüyor',
    roleLabels: {
      chaser: 'Kaçan hayvanı gülerek kovalıyor',
      helper: 'Kaçan hayvanın önünü kesip ağıla yönlendiriyor',
    },
    journal: true,
    memorable: true,
    rare: false,
  },
  mishap_laundry_rain: {
    id: 'mishap_laundry_rain',
    category: 'mishap',
    name: 'Yağmurda çamaşır toplama',
    icon: 'cloth',
    minPeople: 2,
    maxPeople: 3,
    travelLabel: 'Yağmurda çamaşır toplamaya koşuyor',
    label: 'Islanmadan ipteki çamaşırları topluyor',
    roleLabels: {
      owner: 'Yağmurda koşturup çamaşırları topluyor',
      helper: 'Komşunun çamaşırlarını toplamaya koşuyor',
      grumpy: 'Hava bozacağı belliydi deyip yardım ediyor',
    },
    journal: false,
    memorable: false,
    rare: false,
  },
  mishap_wind_hat: {
    id: 'mishap_wind_hat',
    category: 'mishap',
    name: 'Uçan şapka',
    icon: 'laugh',
    minPeople: 2,
    maxPeople: 3,
    travelLabel: 'Rüzgârda uçan şapkanın peşinden koşuyor',
    label: 'Rüzgârın uçurduğu şapkayı yakalıyor',
    roleLabels: {
      owner: 'Uçan şapkasının peşinden koşuyor',
      catcher: 'Rüzgârda uçan şapkayı yakalayıp uzatıyor',
      watcher: 'Şapka kovalamacasına gülüyor',
    },
    journal: false,
    memorable: false,
    rare: false,
  },
  mishap_same_bench: {
    id: 'mishap_same_bench',
    category: 'mishap',
    name: 'Aynı banka oturma',
    icon: 'chat',
    minPeople: 2,
    maxPeople: 2,
    travelLabel: 'Banka oturmaya gidiyor',
    label: 'Bankta yer paylaşıp gülüşüyor',
    roleLabels: {
      first: 'Bankta yer paylaşıp komşusuyla gülüşüyor',
      second: 'Aynı anda banka varıp yer paylaşıyor',
    },
    journal: false,
    memorable: false,
    rare: false,
  },
};

export const MAHALLE_SCENE_IDS = Object.keys(MAHALLE_SCENES);

// Kişilik davranışı eşlemesi
export const PERSONALITY_STYLE = {
  introvert: { edge: true, gesture: 'think' },
  grumpy: { initialGesture: 'sulk', laterGesture: 'clap' },
  socialButterfly: { gesture: 'wave', callsOthers: true },
  glutton: { nearTreat: true, gesture: 'sip' },
  child: { gesture: 'cheer', curious: true },
};

// Her sahnenin kendi dizilişi (karo kaydırmaları [dx, dy]):
//   slots        : rol sırasına göre katılımcı karoları (hiçbir iki kişi aynı x sütununda |dy| <= 1 üst üste binmez!)
//   requireEmpty : açık ve boş olması gereken ön/orta karolar (ör. çalgıcının önü, seksek karesi, uçan şapka yolu)
export const MAHALLE_FORMATIONS = {
  // Çocuk oyunları
  kids_hopscotch: {
    slots: [[-1, 0], [1, 0], [-2, 1], [2, 1]],
    requireEmpty: [[0, 0], [0, 1]],
  },
  kids_hide: {
    slots: [[0, 0], [-3, 0], [3, 0], [-2, 2], [2, 2]],
    requireEmpty: [[0, 1]],
  },
  kids_tag: {
    slots: [[-2, 0], [2, 0], [-1, 2], [1, 2], [3, 1]],
    requireEmpty: [[0, 0], [0, 1]],
  },
  // İp atlama: iki çeviren iki uçta aynı hizada (y=0), atlayan tam ortada (0,0), ip hep görünür
  kids_jumprope: {
    slots: [[0, 0], [-2, 0], [2, 0], [-1, 2], [1, 2]],
    requireEmpty: [[-1, 0], [1, 0], [0, 1]],
  },
  kids_kite: {
    slots: [[-1, 0], [2, 0], [-2, 2], [1, 2]],
    requireEmpty: [[0, 0], [1, 0]],
  },
  kids_puddles: {
    slots: [[-1, 0], [1, 0], [-2, 1], [2, 1]],
    requireEmpty: [[0, 0], [0, 1]],
  },
  kids_snow: {
    slots: [[-2, 0], [2, 0], [-1, 2], [1, 2], [3, 1]],
    requireEmpty: [[0, 0]],
  },
  // Masal: anlatan taburede ortada (0,0), çocuklar önünde yarım halka (anlatanın ön sütunu x=0 boş!)
  kids_story: {
    slots: [[0, 0], [-2, 1], [-1, 2], [1, 2], [2, 1], [3, 0]],
    requireEmpty: [[0, 1]],
  },

  // Komşuluk sahneleri
  // Çay: evin kapısının önünde, tabureler iki yanda, ortada çay masası/demlik görünür
  neigh_porch_tea: {
    slots: [[-1, 0], [1, 0], [-2, 1], [2, 1]],
    requireEmpty: [[0, 0]],
  },
  // Süpürme: yan yana kapının önünde (aynı yatay hizada, üst üste binmez)
  neigh_sweep: {
    slots: [[-1, 0], [1, 0], [2, 0]],
    requireEmpty: [[0, 0]],
  },
  // Çalgıcı: çalgıcı önde yüzü bize dönük (0,0), önü (0,1) boş, dinleyenler yarım halka
  neigh_musician: {
    slots: [[0, 0], [-2, 1], [-1, 2], [1, 2], [2, 1]],
    requireEmpty: [[0, 1]],
  },
  // Yeni gelene ekmek: kapı önünde yüz yüze
  neigh_bread_gift: {
    slots: [[-1, 0], [1, 0], [2, 1]],
    requireEmpty: [[0, 0]],
  },
  // Hastaya çorba: hastanın kapısının tam önünde, ortada sıcak çorba tenceresi
  neigh_soup_sick: {
    slots: [[-1, 0], [1, 0], [2, 1]],
    requireEmpty: [[0, 0]],
  },
  // Eser gösterme: usta ve eser ortada, bakanlar iki yanda
  neigh_masterwork: {
    slots: [[0, 0], [-2, 1], [2, 1], [1, 2]],
    requireEmpty: [[0, 1], [1, 0]],
  },
  // Gece yıldız izleme: yan yana açık gökyüzüne bakış
  neigh_stargaze: {
    slots: [[-2, 0], [0, 0], [2, 0], [1, 2]],
    requireEmpty: [[0, 1]],
  },
  // Barışma: iki küs yan yana birbirine dönük (-1,1 ve 1,1), arabulucu aralarında bir adım geride (0,0)
  neigh_reconcile: {
    slots: [[-1, 1], [1, 1], [0, 0]],
    requireEmpty: [[0, 1]],
  },

  // Küçük aksilikler
  mishap_spill: {
    slots: [[-1, 0], [1, 0], [-2, 1], [2, 1]],
    requireEmpty: [[0, 0]],
  },
  mishap_cat_stuck: {
    slots: [[-1, 0], [1, 0], [2, 1]],
    requireEmpty: [[0, 0]],
  },
  mishap_escape_animal: {
    slots: [[-2, 0], [2, 0], [1, 2]],
    requireEmpty: [[0, 0]],
  },
  mishap_laundry_rain: {
    slots: [[-2, 0], [2, 0], [1, 1]],
    requireEmpty: [[-1, 0], [0, 0], [1, 0]],
  },
  // Uçan şapka: yatay koridor (-2,0 -> 2,0) boyunca uçuş
  mishap_wind_hat: {
    slots: [[-2, 0], [2, 0], [0, 2]],
    requireEmpty: [[-1, 0], [0, 0], [1, 0]],
  },
  // Aynı banka oturma: bankın hemen önünde yan yana omuz omuza
  mishap_same_bench: {
    slots: [[0, 0], [1, 0]],
    requireEmpty: [],
  },
};
