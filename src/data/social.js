// Sosyal yaşam (19. aşama): flört ve randevular, düğün kutlaması, evli çiftlerin akşam yemeği, karakter huyları
// ve kasaba dedikodusu. Hesaplar src/systems/SocialSystem.js ve src/ai/Brain.js'te; burada yalnızca sayılar ve adlar var.

// Flört: bekâr iki yetişkinin ilişkisi crushScore'u (Dost) geçtiyse (ya da zaten sevgililerse) boş zamanlarında birbirlerini
// randevuya çağırırlar. (36.2, NPC-08) Karar şansla değil ilişki puanı, kişilik çarpanı ve kişiliğe bağlı bekleme süresiyle
// verilir (systems/LeisureChoice.js). Randevu yerleri: çardak (baş başa), han (aynı masa; yalnızca akşam açıkken) ve yan yana
// iki bank (en çok benchGap karo aralıklı). Randevudaki çift birlikteyken dakikada bonusRate fazladan ilişki puanı ve
// funPerMinute keyif kazanır; banktaki çift de aşık olabilir / evlenebilir.
export const DATING = {
  crushScore: 40, // "Dost" seviyesi
  baseRate: 0.35, // bekârlar için temel randevu eğilimi
  partnerRate: 0.55, // sevgililer için temel randevu eğilimi
  scoreBonus: 0.2, // ilişki puanı 40..100 arasında arttıkça eklenen eğilim payı
  rateRange: [0.15, 0.85],
  cooldownMinutes: 240,
  traitRate: { socialButterfly: 1.35, cheerful: 1.15, introvert: 0.65, grumpy: 0.75 },
  traitCooldown: { socialButterfly: 0.75, cheerful: 0.85, introvert: 1.5, grumpy: 1.25 },
  bonusRate: 0.12,
  funPerMinute: 0.25,
  socialPerMinute: 1.1,
  benchGap: 3,
  nearPixels: 40, // randevudakiler bu kadar yakınsa "birlikte" sayılır
  venues: { gazebo: 3, inn: 2, bench: 1.5 }, // yer seçim ağırlıkları
};

// (36.2, NPC-08) Kişiliğe bağlı boş zaman ve davet kararlarının katsayıları (saf hesap: systems/LeisureChoice.js).
export const LEISURE_CHOICE = {
  gazebo: {
    otherBase: 1.85, // nötr sakinde çiçek (1) / (1 + 1.85) ≈ 0,35 pay
    introvertMul: 1.5,
    introvertOtherMul: 0.65,
    elderMul: 1.5,
    socialOtherMul: 1.7,
    closeBondScore: 40,
    closeBondMul: 1.3,
    shareRange: [0.15, 0.75],
  },
  music: {
    fountainBase: 1.5, // nötr sakinde han (1,5) ile eşit -> iki yer arasında sırayla döner
    socialInnMul: 2.2,
    cheerfulInnMul: 1.3,
    introvertInnMul: 0.55,
    introvertFountainMul: 1.5,
    natureFountainMul: 1.6,
    shareRange: [0.2, 0.8],
  },
  viewpoint: {
    shareRange: [0.2, 0.8],
  },
};

// Düğün kutlaması: evlenen çift ve en çok guests kadar dostu (ilişki puanı en az guestScore, uyanık, seferde değil)
// kasaba meydanında (havuz başı) minutes dakika kutlar: konfeti yağar, el çırpılır. Kutlamaya katılanların keyfi
// funPerMinute dolar ve Yaşam Günlüğü'ne "düğününde konfeti attı" anısı düşer.
export const WEDDING_PARTY = { minutes: 45, guests: 6, guestScore: 25, funPerMinute: 0.6 };

// Ortak yaşam: evli ve aynı evde yaşayan çift akşam (from-to) evde birlikte yemek yer. Biri acıkınca
// (tokluk hungerBelow'un altında) eşini sofraya çağırır; birlikte yerken ikisinin keyfi ve sosyalliği dolar,
// ertesi sabah Mutlu Yuva moraliyle uyanırlar. Çift günde bir kez birlikte yer.
export const HOME_DINNER = { from: 18, to: 20.5, hungerBelow: 80, funPerMinute: 0.35, socialPerMinute: 0.9 };

// Karakter huyları: her sakine (çocuklar dahil) bir huy düşer. leisure: boş zaman tercih ağırlıkları (Brain.planLeisure).
//   animalLover      : kediyi / köpeği görünce yanına gidip sever (keyif +petFun, kedi mırlar)
//   bookworm         : Bilgelik Evi'nde ya da fener altındaki bir bankta kitap okur
//   musician         : akşamları handa ya da meydan havuzunda çalar; çevredeki en çok listeners sakinin keyfi dolar
//   natureEnthusiast : süs ağaçlarının gölgesinde ya da nehir kenarında manzarayı izleyip dinlenir
export const QUIRKS = {
  animalLover: {
    name: 'Hayvansever',
    icon: 'paw',
    description: 'Sokakta bir kedi ya da köpek görünce yanına gidip başını okşar; hayvanlar da onu çok sever.',
    leisure: { petAnimal: 3 },
  },
  bookworm: {
    name: 'Kitap Kurdu',
    icon: 'book',
    description: "Serbest zamanında Bilgelik Evi'ne ya da fener altındaki bir banka gidip kitap okur.",
    leisure: { readLibrary: 2.2, readBench: 2.2 },
  },
  musician: {
    name: 'Müzisyen',
    icon: 'lute',
    description: 'Akşamları handa ya da meydan havuzunun başında melodiler çalar; dinleyenlerin keyfi hızla yükselir.',
    leisure: { music: 3.5 },
  },
  natureEnthusiast: {
    name: 'Doğa Tutkunu',
    icon: 'leaf',
    description: 'Süs ağaçlarının gölgesinde ya da nehir kenarında manzarayı izleyip dinlenir.',
    leisure: { viewpoint: 3 },
  },
  // (25.3) Yeni nesil huylar: kuruluşta ve göçle dağıtılmaz; Altın Çağ'da yetişen kuşak mizaç gelişimiyle edinir
  // (data/temperament.js, systems/TemperamentSystem.js). color: kartta rozetin rengi
  craftsman: {
    name: 'Zanaatkâr Ruhu',
    icon: 'quirkCraft',
    color: 'craft',
    description: "Atölyede, tezgâhta, kulübede çalışırken şevke gelir (%8 hızlı, daha az yorulur); Pazar'dan malzeme bakar, çırak işlerini çantasında saklar, atölye için dilekçe verir.",
    leisure: { monument: 1.2, bench: 0.8 },
    generation: true,
  },
  entrepreneur: {
    name: 'Girişimci Kanı',
    icon: 'quirkTrade',
    color: 'trade',
    description: "Pazar Yeri'ne sık uğrar ama kesesindeki altını biriktirir (pazarlık payıyla her yevmiyeye +1); ihracat sözleşmeleri onu sevindirir, adil vergi ve hafif pazar harcı için dilekçe verir.",
    leisure: { inn: 0.8, fountain: 1 },
    generation: true,
  },
  philosopher: {
    name: 'Bilge Düşünür',
    icon: 'quirkSage',
    color: 'sage',
    description: "Boş zamanında Bilgelik Evi'nde, anıtın ve çardağın başında düşünür; Kıdemli Bilgelerin nasihatinden iki kat moral alır, antik kitap ve araştırma için dilekçe verir.",
    leisure: { readLibrary: 2, gazebo: 1.5, monument: 1.5, readBench: 1 },
    generation: true,
  },
  festive: {
    name: 'Şenlik Neşesi',
    icon: 'quirkFestive',
    color: 'festive',
    description: 'Akşamları hana koşar, çantasında Şerbet Testisi eksik olmaz, meydanda dans eder; yanındakilerin neşesini yükseltir, şenlik ve fazladan şerbet fıçısı için dilekçe verir.',
    leisure: { inn: 3, fountain: 2, campfire: 1.5 },
    generation: true,
  },
};
// Kuruluşta, göçte ve doğumda dağıtılan huylar: 19. aşamanın dördü (bu liste değişirse dağıtım ve tohumlar değişir)
export const QUIRK_KEYS = Object.keys(QUIRKS).filter((k) => !QUIRKS[k].generation);
// (25.3) Yeni nesil huylar ve hepsi
export const GENERATION_QUIRK_KEYS = Object.keys(QUIRKS).filter((k) => QUIRKS[k].generation);
export const ALL_QUIRK_KEYS = Object.keys(QUIRKS);

// Huyların sayıları
export const QUIRK_RULES = {
  petFun: 10, // hayvan severken bir kez
  petSearchTiles: 22, // bu kadar karo yakındaki kedi / köpeğe yürür
  petSeenTiles: 9, // bu kadar yakında bir hayvan "görürse" tercih ağırlığı seenBoost katına çıkar
  seenBoost: 2.5,
  petHoldMinutes: 25, // sakin yürürken hayvan bekler
  lanternBenchTiles: 3, // fenere bu kadar yakın bank "fener altı" sayılır
  musicFrom: 17, // müzisyen bu saatten sonra çalar (gece yarısına dek)
  musicTo: 24,
  listenRadius: 44, // piksel: dinleyici uzaklığı
  listeners: 4, // en çok kaç dinleyici
  listenFunPerMinute: 0.55,
  musicianFunPerMinute: 0.4,
  listenBoost: 1.6, // müzik çalarken handa / meydanda olmak isteyenler (ağırlık çarpanı)
  viewTreeStage: 1, // Doğa Tutkunu genç fidanın gölgesine de oturur (diğerleri yalnızca ulu ağaca)
};

// Dedikodu: büyük olaylar bir "haber" olur (usta işi eser, seferden dönüş, barışma, düğün, festival / şenlik).
// Olayın kahramanları haberi bilir; sakinler sohbette (dakikada chatChance) ya da yolda karşılaşıp selamlaşınca
// (greetRadius piksel, dakikada greetChance; aynı ikili greetCooldown dakika ara verir) bilmeyene anlatır.
// Haberi ilk kez duyan sakinin Yaşam Günlüğü'ne küçük bir not düşer. Haberler maxAgeDays gün dolaşır; en çok
// maxItems haber tutulur. Haber kasabanın spreadShare'ine ulaşınca günlüğe "dilden dile dolaştı" yazılır.
export const GOSSIP = {
  chatChance: 0.06,
  greetChance: 0.35,
  greetRadius: 14,
  greetCooldown: 180,
  maxAgeDays: 4,
  maxItems: 12,
  spreadShare: 0.75,
  reconcilePerDay: 1, // barışma haberi günde en çok bu kadar
  memoryKeep: 6, // Yaşam Günlüğü'nde en çok bu kadar dedikodu notu (en eskisi silinir; aşk, düğün, dostluk kalır)
};
