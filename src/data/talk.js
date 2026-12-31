// (55) "Söz Sözü Açar": karşılıklı, konulu sohbetlerin sabitleri, açılış / kapanış / yürüyüş / üçüncü kişi sözleri
// ve yüz-hareket eşlemeleri. Konu kataloğu src/data/talkTopics/ altındadır. Saf kurallar src/systems/Talk.js'te,
// yürütme src/systems/TalkSystem.js'te, tekrar süzgeci src/systems/SpeechFilter.js'tedir.

export const TALK_RULES = {
  maxChars: 45,              // hiçbir söz 45 harfi aşmaz
  townRepeatPerDay: 2,       // aynı cümle aynı gün kasabada en çok 2 kez
  charRepeatDays: 3,         // aynı kişi aynı cümleyi 3 gün içinde yinelemez
  pairTopicDays: 7,          // aynı ikili bir hafta içinde aynı konuyu yinelemez
  soloCooldownMinutes: 40,   // tek başına sözler arası en az süre (oyun dakikası)
  soloThinRate: 0.45,        // eski tek başına sözlerin seyreltme payı (kuralla, zarsız)

  // Oyun hızına göre sohbet uzunluğu (söz sayısı)
  turnsBySpeed: {
    1: [3, 6],
    2: [2, 3],
    4: [2, 2],
  },
  passMaxTurns: 2,           // yolda karşılaşmada en çok 2 söz

  // Her sözün ekranda kalma ve iki söz arası nefes süresi (gerçek saniye)
  turnSecondsBySpeed: { 1: 2.5, 2: 1.9, 4: 1.0 },
  passTurnSecondsBySpeed: { 1: 1.5, 2: 1.0, 4: 0.65 },
  gapSecondsBySpeed: { 1: 0.22, 2: 0.14, 4: 0.08 },

  lingerMaxMinutes: 16,      // buluşma biterken söz yarıda kalmasın diye en çok bu kadar oyalanır
  nearPixels: 56,            // bank / iş arası / kuyruk / üçüncü kişi yakınlığı (3,5 karo)
  passPixels: 30,            // yolda karşılaşma uzaklığı (~2 karo)
  maxActiveWide: 5,          // aynı anda en çok süren sohbet (her birinde tek kişi konuştuğu için 5 balon sınırı içinde)
  maxActiveNarrow: 3,
  charCooldownMinutes: 12,   // biten sohbetten sonra aynı sakinin yeni sohbete ara vermesi
  pairCooldownMinutes: 75,   // aynı ikilinin yeni sohbete ara vermesi
  passCooldownMinutes: 160,  // aynı ikilinin yolda karşılaşma arası
  scanMinutes: 1.2,          // yeni sohbet arama aralığı (oyun dakikası; adım süresini düşük tutar)

  // Kulaktan kulağa haberler (Bölüm 3)
  newsMaxItems: 6,
  newsExpireDays: 3,
  newsWitnessRadius: 160,    // 10 karo içindekiler olayı doğrudan görmüş sayılır
  saveMaxBytes: 1450,        // kayıtta en çok ~1,45 KB (1,5 KB sınırının altında)

  // Kartta "Şimdi konuşuyor" görünümü (Bölüm 4)
  cardHoldSeconds: 10,       // sohbet bitince kartta bu kadar gerçek saniye daha kalır
  cardMaxLines: 4,

  // Etkiler (Bölüm 4 — küçük ve gerçek, bugünkü ilişki ve oyun dengesini en çok %10 etkiler)
  effectRelWarm: 0.05,
  effectRelConfide: 0.09,
  effectRelNews: 0.03,
  effectRelPass: 0.015,
  effectFunWarm: 0.2,
  effectFunConfide: 0.45,
  memoryCooldownDays: 7,     // aynı ikiliyle unutulmaz sohbet anısı arası
  memoryTownCooldownMinutes: 360, // kasabada unutulmaz sohbet anısı arada bir (en çok 6 saatte bir)
  workChatChanceStep: 3,     // yan yana çalışanlar daha seyrek sohbet açar (her 3. kontrolde bir)
};

// Söze uygun hareketler (src/data/gestures.js anahtarları; oturan için sit karşılığı)
export const TALK_GESTURES = {
  warm: { stand: 'wave', sit: null },
  laugh: { stand: 'laugh', sit: 'sitlaugh' },
  cheer: { stand: 'cheer', sit: 'sitclap' },
  clap: { stand: 'clap', sit: 'sitclap' },
  think: { stand: 'think', sit: null },
  sulk: { stand: 'sulk', sit: null },
  wave: { stand: 'wave', sit: null },
  gentle: { stand: 'bow', sit: null },
  toast: { stand: 'sip', sit: null },
  hold: { stand: 'hold', sit: null },
};

// Sosyal ve boş zaman yerleri (sohbetin açıldığı etkinlikler)
export const SOCIAL_VENUES = new Set([
  'inn', 'fountain', 'gazebo', 'campfire', 'meetup',
  'picnicTable', 'marbleDoubleBench', 'teaGarden',
  'rally', 'weddingParty', 'ageCelebration', 'clubSession',
]);

export const REST_VENUES = new Set([
  'bench', 'shade', 'readBench', 'monument', 'ancientSpring',
  'koiPond', 'craftExhibit', 'observatoryTerrace', 'campRest',
  'shop', 'play', 'wait',
]);

// Bu etkinliklerdeki sakin sohbete girmez
export const SILENT_ACTIVITIES = new Set([
  'sleep', 'festival', 'grieve', 'memorial', 'heal', 'tendWound',
  'fightFire', 'fetchWater', 'protest', 'raid', 'strike', 'expedition',
  'meal', 'innMeal', 'homeDinner', 'school', 'lecture', 'readLibrary',
  'clubSessionIn', 'clubHobby', 'moveIn', 'relocate', 'cook', 'teach', 'profess', 'mahalle',
]);

// Üzgün / yorgun / sarsılmış sakin (ruh hâli kişiliğin önüne geçer)
export const LOW_MOOD_FEELS = new Set(['Kederli', 'Kırgın', 'Sarsılmış', 'Yorgun', 'Bıkkın', 'Tedirgin']);

// Ruh hâli düşük dinleyicinin açılışa uygun kısa cevabı ve dostunun / komşunun ilgilenmesi
export const LOW_MOOD_REPLIES = {
  quiet: [
    'Öyledir... kafam biraz dağınık bugün.',
    'Kusura bakma, pek tadım yok bugün.',
    'Hımm... biraz sessizlik iyi gelir.',
    'Dalmışım, kusura bakma bugün.',
    'Sesim çıkmıyor bugün, aldırma.',
    'Aklım başka yerde, dinleyemedim pek.',
  ],
  tired: [
    'Gözlerim kapanıyor, zor dinliyorum.',
    'Sırtım ağrıyor, pek halim kalmadı.',
    'Kusura bakma, hiç dermanım yok.',
    'Yorgunluktan lafı toplayamadım.',
  ],
  question: [
    'Duymadım... kafam pek yerinde değil.',
    'Bilmiyorum, pek halim yok bugün.',
    'Fark etmedim, biraz dalgınım bugün.',
    'Bakamadım henüz, durgunum bugün.',
  ],
  news: [
    'Öyle mi... bugün pek tadım yok.',
    'Anladım, kafam biraz dolu bugün.',
    'Duymuştum galiba, dalgınım bugün.',
    'İyi olmuş... biraz yorgunum bugün.',
  ],
  apology: [
    'Sorun değil... bugün kafam dağınık.',
    'Kırgın değilim, sadece yorgunum.',
    'Boş ver, bugün pek halim yok zaten.',
    'Geçti gitti, canım başka şeye sıkkın.',
  ],
  friendNotice: [
    'Neyin var {name}, durgunsun bugün?',
    'İyi misin {name}? Pek sessizsin.',
    'Yüzün asık {name}, bir derdin mi var?',
    'Bir şey mi oldu {name}, anlat hele.',
    'Sen böyle susmazdın {name}, ne oldu?',
    'Canın sıkkın gibi {name}, buradayım.',
  ],
  confideBack: [
    'Sağ ol, sorman bile iyi geldi.',
    'Biraz ağır bir gün, geçer elbet.',
    'Yalnız değilim ya, o yeter bana.',
    'Söyleyince azıcık hafifledim.',
    'İçim daralmıştı, iyi ki sordun.',
    'İki kelam edince nefes aldım.',
  ],
  friendComfort: [
    'Ne zaman istersen gel, dinlerim.',
    'Üstüne gitme kendinin, yarın başka.',
    'Bir tas sıcak çay çözer birazını.',
    'Omuz omuza hallederiz, sıkma canını.',
    'Buradayım, aklında olsun.',
    'Senin yükün bizim de yükümüz.',
  ],
  politeNotice: [
    'Yorgun gibisin, tutmayayım seni.',
    'Çok yormayayım, kolay gelsin komşu.',
    'İyi değilsen biraz dinlen, görüşürüz.',
    'Umarım tez toparlanırsın, geçmiş olsun.',
  ],
  politeThanks: [
    'Sağ olasın, incelik ettin.',
    'Teşekkür ederim, görüşürüz komşu.',
    'Sağ ol, biraz dinlensem iyi olur.',
  ],
};

// Çocuk dinleyicilerin 4. sözde çocuk gibi konuşması için karşılık havuzu
export const TALK_CHILD_REACT = {
  warm: [
    'Ne güzel! Sonra yine konuşalım mı?',
    'Çok hoşuma gitti, ben de izlerim!',
    'Tamam, bunu hiç unutmayacağım!',
    'Oh ne iyi, içim sevindi!',
  ],
  cheer: [
    'Yaşasın! Çok eğlenceliymiş!',
    'Harika! Ben de herkese anlatayım!',
    'Çok sevindim, yaşasın!',
  ],
  gentle: [
    'Üzülme, ben de yanında dururum.',
    'İyi olacaksın, merak etme!',
    'Tamam, ben uslu uslu dinlerim.',
  ],
  think: [
    'Hımm, büyüklerin işleri ne ilginç!',
    'Ben de büyüyünce anlayacağım bunları!',
    'Vay canına, hiç böyle düşünmemiştim!',
  ],
  family: [
    'Tamam, ben de evde olacağım!',
    'O zaman sonra birlikte otururuz!',
    'Olur, eve gelince oyun oynayalım!',
  ],
  town: [
    'Kasabamızda hep heyecanlı şeyler oluyor!',
    'Ben de gidip bakabilir miyim sonra?',
    'Vay be, bunu arkadaşlarıma söyleyeyim!',
  ],
};

// Kapanış sözleri (tür / huy / acele durumu; sendOff YALNIZCA karşıdaki gideceğini söylediyse kullanılır)
export const TALK_CLOSINGS = {
  warm: [
    'İyi geldi bu sohbet, görüşürüz!',
    'Sonra yine oturalım olur mu?',
    'Kendine iyi bak, rast gele.',
    'Yine denk geliriz, hoşça kal.',
    'Gönlüm açıldı, haydi eyvallah.',
    'Bir ara çay koyayım, uğra.',
    'Hoşça kal {name}, yolun açık olsun.',
    'İki lafın belini kırdık, sağ ol.',
    'Dilin tatlı {name}, yine konuşuruz.',
    'Yine görüşürüz, esen kal.',
  ],
  grumpy: [
    'Neyse, yeter bu kadar çene.',
    'Hadi ben kalkayım, iş çok.',
    'İyi bakalım, sonra görüşürüz.',
    'Çok konuştuk, başım şişti.',
    'Hadi eyvallah, oyalanmayalım.',
    'Lafı uzatmayalım, haydi kal sağlıcakla.',
  ],
  introvert: [
    'Ben biraz yürüyeyim, görüşürüz.',
    'İyi oldu, sonra yine konuşuruz.',
    'Ben köşeme geçeyim, hoşça kal.',
    'Sağ ol, sessizce devam edeyim.',
    'Kısa ama öz oldu, esen kal.',
  ],
  cheerful: [
    'Güldük ettik, günüm güzelleşti!',
    'Keyfimiz yerine geldi, görüşürüz!',
    'Keyfin hep böyle olsun {name}!',
    'Şen kal {name}, yine buluşalım!',
    'Yüzümüz güldü, haydi kolay gelsin!',
    { t: 'Bir dahaki sefere şerbet benden!', req: 'sherbet' },
  ],
  serious: [
    'Kendine iyi bak, yine konuşuruz.',
    'İyi bak kendine, dikkatli ol.',
    'Hadi bakalım, haberleşiriz.',
    'Sağlıcakla kal, görüşürüz.',
    'Bir şey olursa haber edersin.',
    'Kolay gelsin, dikkatli olalım.',
  ],
  elder: [
    { t: 'Sağlıcakla kal evlat, yolun açık.', req: 'listenerYounger' },
    { t: 'Gençlerle konuşmak ömür uzatır.', req: 'listenerYounger' },
    { t: 'Allah rahatlık versin, görüşürüz.', req: 'evening' },
    'İyi bak kendine, hoşça kal.',
    'Yine uğra yanıma, kapım açık.',
    'Sağlıcakla kal, yine görüşürüz.',
  ],
  child: [
    'Ben oyuna kaçıyorum, bay bay!',
    'Birazdan yine konuşalım tamam mı?',
    'Koşmam lazım, arkadaş bekliyor!',
    'Çok güzeldi, ben koşuyorum!',
  ],
  workHurry: [
    'Vakit geldi, işe kaçayım ben!',
    'Tezgâh bekler, sonra konuşuruz!',
    'Mesai başladı, kolay gelsin!',
    'İşi aksatmayayım, sonra devam.',
  ],
  bedHurry: [
    'Geç oldu, eve gideyim artık.',
    'Gözüm kapanıyor, iyi geceler!',
    'Uyku vakti geldi, yarına kaldık.',
    'İyi geceler {name}, tatlı rüyalar.',
  ],
  hungryHurry: [
    'Karnım zil çalıyor, bir lokma yiyeyim.',
    'Yemek vakti, sonra devam ederiz.',
    'Mide konuşmaya başladı, görüşürüz!',
  ],
  wrapUp: [
    'Neyse, sonra yine konuşuruz!',
    'İyi oldu görüştük, hoşça kal!',
    'Hadi kolay gelsin, sonra devam!',
    'Güzel sohbetti, görüşürüz!',
  ],
  sendOff: [
    'Hadi tutmayayım seni, kolay gelsin!',
    'Geç kalma, sonra devam ederiz!',
    'Tabii, yolun açık olsun!',
    'Olur, sonra yine otururuz!',
  ],
};

// Yolda karşılaşma (en çok 2 söz: açılış + karşılık; üçüncü öğe varsa req koşulu)
export const TALK_PASS_PAIRS = {
  partner: [
    ['Kolay gelsin canım, evde görüşürüz.', 'Sana da canım, evde beklerim.'],
    ['Yolun açık olsun {name}!', 'Senin de, kendine dikkat et.'],
    ['Sofraya yetişirsin değil mi?', 'Yetişirim elbette, aklım sende.'],
    ['Nereye böyle acele acele?', 'İşi bitirip hemen yanına!'],
  ],
  friend: [
    ['Selam {name}, nereye böyle?', 'Selam, ufak bir işim var!'],
    ['Ooo {name}, günün nasıl geçiyor?', 'İyi sayılır, sonra hana uğra!', 'inn'],
    ['Ooo {name}, günün nasıl geçiyor?', 'İyi gidiyor, akşama görüşürüz!'],
    ['Kolay gelsin {name}!', 'Sağ olasın, sana da kolay gelsin!'],
    ['Yüzün gülüyor bugün {name}!', 'Hava güzel, keyfim yerinde!', 'sunnyDay'],
    ['Yüzün gülüyor bugün {name}!', 'Keyfim yerinde, gün iyi geçiyor!'],
    ['Hey {name}, ateş başında buluşalım mı?', 'Elbette, yerimi tut!', 'campfire'],
    ['İyi gidiyor mu işler {name}?', 'Tıkırında, sonra anlatırım!'],
  ],
  acquaintance: [
    ['Merhaba {name}, kolay gelsin.', 'Merhaba, sana da kolay gelsin.'],
    ['Hayırlı günler {name}.', 'Hayırlı günler, sağ olasın.', 'day'],
    ['İyi akşamlar {name}.', 'İyi akşamlar, sağ olasın.', 'evening'],
    ['İşin rast gitsin komşu.', 'Teşekkürler, senin de!'],
    ['Selam, acelem var sonra konuşuruz.', 'Olur, kolaylıklar dilerim!'],
    ['Yolun açık olsun komşu.', 'Sağ ol komşu, görüşürüz.'],
    ['Bugün hava tam yürüyüşlük.', 'Öyle valla, iyi gezmeler!', 'sunnyDay'],
  ],
  storm: [
    ['Fırtına bastırdı, çabuk içeri!', 'Koş koş, şimşek yakında çakıyor!'],
    ['Gök yarıldı sanki, ıslanmadan kaç!', 'Doğru saçak altına, dikkat et!'],
    ['Ne sert fırtına bu böyle {name}!', 'Sığınacak yere koşalım hemen!'],
  ],
  rain: [
    ['Sırılsıklam olmadan eve!', 'Koş koş, ben de kaçıyorum!'],
    ['Bu yağmur dinmeyecek gibi.', 'Saçak altına sığınalım bari.'],
    ['Toprak sevindi ama biz ıslandık.', 'Olsun, bereket yağsın!'],
  ],
  snow: [
    ['Kar iyice bastırdı, kayma sakın!', 'Adım adım gidiyorum, sağ ol!'],
    ['Bembeyaz oldu her yer {name}!', 'Güzel ama ayazı fena, koşalım!'],
    ['Lapa lapa yağıyor, sıkı sarın!', 'Doğru ocağın başına kaçıyorum!'],
  ],
  mist: [
    ['Sis göz gözü görmüyor bugün!', 'Yavaş yürü, adımlar belli olmuyor!'],
    ['Ne yoğun sis çökmüş vadiye {name}.', 'Sabah güneşi açınca dağılır elbet.'],
    ['Sisin içinden zor seçtim seni!', 'Ben de yaklaşınca tanıdım valla!'],
  ],
  cold: [
    ['Brr, ayaz kesiyor bugün!', 'Sıkı giyin, üşütme sakın!'],
    ['Soğuk iliğime işledi {name}.', 'Doğru ocağın başına koşalım!'],
    ['Ellerim dondu, çabuk ısınmalı!', 'Sıcak çay ilaç gibi gelir şimdi!'],
  ],
  grumpy: [
    ['Yol ver de geçeyim, işim var.', 'Tamam tamam, kolay gelsin.'],
    ['Herkes de bugün yollara dökülmüş.', 'Kasaba canlı işte, fena mı?'],
    ['Hıh, selam bari.', 'Sana da selam, sıkma canını.'],
  ],
  elder: [
    ['Yavaş yürü evlat, düşeceksin.', 'Merak etme, dikkatliyim!'],
    ['Hayırlı günler, keyfin nasıl?', 'Çok şükür, hürmetler büyük!', 'day'],
    ['İyi akşamlar evlat, keyfin nasıl?', 'Çok şükür, hürmetler büyük!', 'evening'],
  ],
  child: [
    ['Bak ne hızlı koşuyorum!', 'Aferin ama önüne bak!'],
    ['Nereye gidiyorsun {name}?', 'İşime gidiyorum ufaklık, iyi oyunlar!'],
  ],
  childPeer: [
    ['Yarışalım mı {name}?', 'Olur, yakala bakalım!'],
    ['Nereye koşuyorsun {name}?', 'Oyuna gidiyorum, sen de gel!'],
    ['Bak ne hızlı koşuyorum!', 'Ben daha hızlıyım ama!'],
  ],
};

// Üç kişilik sohbete katılan üçüncünün araya girmesi (kişiliğe göre)
export const TALK_THIRD_CHIMES = {
  cheerful: [
    'Ben de tam bunu diyecektim!',
    'Oh ne güzel sohbet, ben de varım!',
    'İkiniz de haklısınız valla!',
    'Gülüşünüzü duydum, geldim!',
  ],
  grumpy: [
    'Eh, o kadar da abartmayın canım.',
    'Ben dinliyorum ama pek ikna olmadım.',
    'Herkes konuşuyor, iş kimde?',
    'Doğru söze ne denir, devam edin.',
  ],
  glutton: [
    'Konuşurken bir lokma da yesek mi?',
    'Bunun üstüne sıcak bir çay gider!',
    'Lafı böldüm ama aç olan var mı?',
  ],
  introvert: [
    'Bence de öyle.',
    'Sessizce dinliyordum, haklısınız.',
    'Güzel dediniz.',
  ],
  ambitious: [
    'Doğru planlarsak daha da iyisi olur.',
    'İyi konuştunuz, ben de katılıyorum!',
    'Hedefi büyük tutmak gerek.',
  ],
  natureLover: [
    'Böyle temiz muhabbet insana iyi geliyor.',
    'Dinlemesi pek hoş, esinti de tatlı.',
    'Ne güzel konuştunuz, içim açıldı.',
  ],
  elder: [
    'Eskiden biz de böyle dertleşirdik.',
    'Dinliyorum sizi, ne hoş bir muhabbet.',
    'İki gönül bir olunca söz tatlı olur.',
  ],
  child: [
    'Ben de dinleyebilir miyim?',
    'Aaa, sonra ne olmuş peki?',
    'Büyükler hep böyle mi konuşur?',
  ],
  default: [
    'Kulak misafiri oldum, haklısınız.',
    'Çok yerinde bir söz bu.',
    'Katılıyorum, ben de öyle düşündüm.',
    'Ne güzel denk geldik böyle.',
  ],
};

// Karttaki "Şimdi konuşuyor" metinleri (Bölüm 4)
export const TALK_UI = {
  nowTitle: 'Şimdi konuşuyor',
  recentTitle: 'Az önce konuştu',
  withOne: (name) => `${name} ile`,
  withTwo: (a, b) => `${a} ve ${b} ile`,
};
