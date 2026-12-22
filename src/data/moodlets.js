// (29.2 "Yaşayan Ruh") Dinamik ruh halleri (moodlet), yas ve teselli. Saf hesaplar src/systems/Moodlets.js'te, olaylar ve
// davranış src/systems/MoodletSystem.js'te; burada yalnızca sayılar, adlar ve sözler var.
//
// c.moodlets = [{ key, tier, since, until, reason, whoId?, whoName?, harsh?, comfortedAt? }]
//   Üç katman, katman başına tavan (toplam en çok 6):
//     core   (1) : derin travmalar ve zaferler (yas, sarsıntı, kalp kırıklığı, ihmal, coşku, ilham)
//     action (3) : günlük eylem x kişilik / huy rezonansı (üretim gururu, angarya, damak şöleni, tatlı sohbet, teselli...)
//     need   (2) : anlık ihtiyaç ve çevre baskısı (tükenmiş, aç, yalnız, ıslak, doğa keyfi, estetik)
//   tier: şiddet kademesi; etkinin 1'den sapması TIER_SCALE ile çarpılır (minor 1, major 1,5, critical 2).
//   until: bitiş dakikası (state.totalMinutes); koşula bağlı ihtiyaç moodlet'lerinde null (koşul geçince silinir).
//
// Etkiler (hepsi çarpan; 1 = etkisiz): workMul iş hızı, moveMul yürüme, joyRateMul keyfin AZALMA hızı (küçük = iyi),
// socialMul sohbette sosyallik / keyif kazancı, xpMul meslek deneyimi, energyMul enerjinin azalma hızı, quarrelMul atışma
// olasılığı, scareMul karanlıkta ürkme; masterwork: usta işi eser şansına EKLENEN pay (0,02 = +%2).
// Davranış bayrakları (Brain): shirk ağır işten kaçar / erken dinlenir, focus mola vermez ve tezgâhta uzun kalır,
// seek dost arar (İçine Kapanık tenha köşe arar), grief eğlenceye ve flörte girmez.

import { WANTS, FEARS } from './wants.js';

export const MOODLET_SEED_OFFSET = 38; // izole üreteç: tohum + 38 (yalnızca söz seçimi ve söz olasılığı)
export const MOODLET_CAPS = { core: 1, action: 3, need: 2 };
export const MOODLET_LAYERS = ['core', 'action', 'need'];
export const TIER_SCALE = { minor: 1, major: 1.5, critical: 2 };
export const TIER_NAMES = { minor: 'hafif', major: 'güçlü', critical: 'çok güçlü' };

// tone: positive | negative | trauma (çip rengi ve baskın ruh hali işareti); weight: baskın ruh halindeki ağırlığı;
// priority: aynı katmanda yer kalmayınca düşük öncelikli olan çıkar (çekirdekte: yeni olan ancak eşit / yüksek öncelikliyse yerleşir)
export const MOODLETS = {
  // --- Katman A: eylem x kişilik ---
  proud_work: { name: 'Alın Teri', layer: 'action', tone: 'positive', icon: 'hammer', hours: 8, weight: 2, priority: 3, feel: 'Keyifli', effects: { workMul: 1.08, joyRateMul: 0.85 }, focus: true },
  drudgery: { name: 'Angarya Bıkkınlığı', layer: 'action', tone: 'negative', icon: 'sweat', hours: 6, weight: 2, priority: 4, feel: 'Bıkkın', effects: { workMul: 0.9, joyRateMul: 1.25 }, shirk: true },
  flow_state: { name: 'Ustalık Akışı', layer: 'action', tone: 'positive', icon: 'masterpiece', hours: 10, weight: 3, priority: 5, feel: 'İlhamlı', effects: { workMul: 1.12, xpMul: 1.25, masterwork: 0.02 }, focus: true },
  feast_bliss: { name: 'Damak Şöleni', layer: 'action', tone: 'positive', icon: 'sherbet', hours: 8, weight: 2, priority: 2, feel: 'Keyifli', effects: { joyRateMul: 0.7, energyMul: 0.9 } },
  raw_ration: { name: 'Kuru Tayın', layer: 'action', tone: 'negative', icon: 'apple', hours: 6, weight: 1, priority: 2, feel: 'Bıkkın', effects: { joyRateMul: 1.15 } },
  rich_table: { name: 'Zengin Sofra', layer: 'action', tone: 'positive', icon: 'berry', hours: 8, weight: 1, priority: 2, feel: 'Keyifli', effects: { joyRateMul: 0.85 } }, // (35.1) son öğünlerde çeşitli besin grubu
  vintage_joy: { name: 'Bağbozumu Neşesi', layer: 'action', tone: 'positive', icon: 'grapes', hours: 10, weight: 1, priority: 2, feel: 'Keyifli', effects: { joyRateMul: 0.85 } }, // (35.6) Bağbozumunda hasada katıldı
  well_rested: { name: 'Deliksiz Uyku', layer: 'action', tone: 'positive', icon: 'zzz', hours: 10, weight: 2, priority: 2, feel: 'Dingin', effects: { moveMul: 1.08, workMul: 1.06 } },
  cold_wake: { name: 'Üşüyerek Uyandı', layer: 'action', tone: 'negative', icon: 'cold', hours: 8, weight: 2, priority: 4, feel: 'Yorgun', effects: { workMul: 0.9, moveMul: 0.92 }, shirk: true },
  warm_chat: { name: 'Tatlı Sohbet', layer: 'action', tone: 'positive', icon: 'chat', hours: 6, weight: 1, priority: 1, feel: 'Keyifli', effects: { socialMul: 1.2 } },
  sour_encounter: { name: 'Tatsız Karşılaşma', layer: 'action', tone: 'negative', icon: 'angry', hours: 8, weight: 2, priority: 3, feel: 'Bıkkın', effects: { joyRateMul: 1.2, quarrelMul: 1.3 }, seek: true },
  quiet_peace: { name: 'İç Huzuru', layer: 'action', tone: 'positive', icon: 'book', hours: 8, weight: 2, priority: 2, feel: 'Dingin', effects: { workMul: 1.08, joyRateMul: 0.8 } },
  // Teselli eylem katmanındadır: çekirdekteki travmayla birlikte durur ve onun cezalarını yarıya indirir
  comforted: { name: 'Yüreği Ferahladı', layer: 'action', tone: 'positive', icon: 'handshake', hours: 24, weight: 2, priority: 6, feel: 'Dingin', effects: {}, soothes: 0.5 },
  // (29.3) Arzu / korku sonucu: eylem katmanındadır, çekirdekteki yası / coşkuyu ezmez
  wish_come_true: { name: 'Dileği Oldu', layer: 'action', tone: 'positive', icon: 'sparkle', hours: 12, weight: 3, priority: 5, feel: 'Coşkulu', effects: { workMul: 1.05, joyRateMul: 0.75 } },
  // (29.5) Yan yana çalışma: dostla Omuz Omuza, kırgınla Diken Üstünde
  side_by_side: { name: 'Omuz Omuza', layer: 'action', tone: 'positive', icon: 'handshake', hours: 4, weight: 2, priority: 3, feel: 'Keyifli', effects: { workMul: 1.06, joyRateMul: 0.85 } },
  rubbing_wrong: { name: 'Diken Üstünde', layer: 'action', tone: 'negative', icon: 'angry', hours: 4, weight: 2, priority: 3, feel: 'Bıkkın', effects: { workMul: 0.95, quarrelMul: 1.3 } },
  // (29.7) Anma Töreni ve özel günler (eylem katmanı: çekirdekteki yası ezmez)
  farewell: { name: 'Helalleşti', layer: 'action', tone: 'positive', icon: 'candle', hours: 24, weight: 2, priority: 5, feel: 'Dingin', effects: { joyRateMul: 0.9 } },
  special_day: { name: 'Bugün Onun Günü', layer: 'action', tone: 'positive', icon: 'sparkle', hours: 16, weight: 2, priority: 4, feel: 'Keyifli', effects: { joyRateMul: 0.85 } },
  celebrated: { name: 'Hatırlandı', layer: 'action', tone: 'positive', icon: 'heart', hours: 12, weight: 2, priority: 4, feel: 'Keyifli', effects: { joyRateMul: 0.85 } },
  forgotten: { name: 'Unutuldu', layer: 'action', tone: 'negative', icon: 'sulk', hours: 12, weight: 2, priority: 4, feel: 'Kırgın', effects: { joyRateMul: 1.15 } },
  // (32.2) Sürgün edilen sakinin geride kalan ailesi: keyif çabuk kaçar, sohbetten az tat alır, kalabalıktan hafifçe kaçınır (Brain)
  shamed: { name: 'Mahcup', layer: 'action', tone: 'negative', icon: 'sulk', hours: 72, weight: 2, priority: 4, feel: 'Kederli', effects: { joyRateMul: 1.12, socialMul: 0.8 } },
  dread_realized: { name: 'Korktuğu Başına Geldi', layer: 'action', tone: 'negative', icon: 'sulk', hours: 12, weight: 3, priority: 5, feel: 'Sarsılmış', effects: { joyRateMul: 1.2, scareMul: 1.5 }, seek: true },
  // (47.0) Suçun Yankısı (data/crimeEcho.js): kesesi boşalan ve hırsızlık haberini duyan
  robbed: { name: 'Kesesi Hafifledi', layer: 'action', tone: 'negative', icon: 'purse', hours: 36, weight: 3, priority: 5, feel: 'Kırgın', effects: { workMul: 0.9, joyRateMul: 1.2, scareMul: 1.5 }, seek: true },
  uneasy: { name: 'Tedirgin', layer: 'action', tone: 'negative', icon: 'whisper', hours: 24, weight: 2, priority: 4, feel: 'Tedirgin', effects: { workMul: 0.95, joyRateMul: 1.1, socialMul: 0.9, scareMul: 1.8 } },
  // (39.0) Fazla mesai yorgunluğu: işi bırakmasın diye shirk: false
  overtime: { name: 'Fazla Mesai Yorgunluğu', layer: 'action', tone: 'negative', icon: 'sweat', hours: 24, weight: 2, priority: 5, feel: 'Yorgun', effects: { workMul: 0.92, joyRateMul: 1.2 }, shirk: false },

  // --- Katman B: ihtiyaç ve çevre ---
  exhausted: { name: 'Tükenmiş', layer: 'need', tone: 'negative', icon: 'zzz', hours: null, weight: 3, priority: 6, feel: 'Yorgun', effects: { moveMul: 0.82, workMul: 0.8 }, shirk: true },
  hangry: { name: 'Açlıktan Gözü Dönmüş', layer: 'need', tone: 'negative', icon: 'apple', hours: null, weight: 3, priority: 5, feel: 'Bıkkın', effects: { workMul: 0.85, joyRateMul: 1.4 } },
  lonely_ache: { name: 'Yalnızlık Sızısı', layer: 'need', tone: 'negative', icon: 'sulk', hours: null, weight: 2, priority: 4, feel: 'Kederli', effects: { joyRateMul: 1.3 }, seek: true },
  drenched: { name: 'Sırılsıklam', layer: 'need', tone: 'negative', icon: 'sneeze', hours: 3, weight: 1, priority: 2, feel: 'Bıkkın', effects: { joyRateMul: 1.15, moveMul: 0.95 } },
  chilled: { name: 'Donuyor', layer: 'need', tone: 'negative', icon: 'cold', hours: 3, weight: 2, priority: 3, feel: 'Yorgun', effects: { joyRateMul: 1.2, workMul: 0.94, moveMul: 0.94 } },
  nature_bliss: { name: 'Doğa Keyfi', layer: 'need', tone: 'positive', icon: 'herb', hours: 4, weight: 2, priority: 2, feel: 'Dingin', effects: { joyRateMul: 0.8, workMul: 1.05 } },
  aesthetic_joy: { name: 'Gözü Gönlü Açıldı', layer: 'need', tone: 'positive', icon: 'sparkle', hours: 6, weight: 1, priority: 1, feel: 'Keyifli', effects: { joyRateMul: 0.85 } },

  // --- Katman C: travmalar ve zaferler ---
  mourning: { name: 'Derin Yas', layer: 'core', tone: 'trauma', icon: 'candle', hours: 72, weight: 6, priority: 6, feel: 'Kederli', effects: { moveMul: 0.85, workMul: 0.8, joyRateMul: 1.4 }, grief: true, consolable: true },
  heartbroken: { name: 'Kalbi Kırık', layer: 'core', tone: 'trauma', icon: 'sulk', hours: 36, weight: 4, priority: 5, feel: 'Kederli', effects: { socialMul: 0.75, joyRateMul: 1.15 }, consolable: true },
  shaken: { name: 'Sarsılmış', layer: 'core', tone: 'trauma', icon: 'fire', hours: 24, weight: 4, priority: 4, feel: 'Sarsılmış', effects: { workMul: 0.9, scareMul: 2 }, consolable: true },
  neglected: { name: 'Sesimiz Duyulmadı', layer: 'core', tone: 'trauma', icon: 'scroll', hours: 36, weight: 3, priority: 3, feel: 'Kırgın', effects: { joyRateMul: 1.1 }, harshEffects: { workMul: 0.9 } },
  euphoric: { name: 'Hayatının Günü', layer: 'core', tone: 'positive', icon: 'love', hours: 48, weight: 6, priority: 3, feel: 'Coşkulu', effects: { workMul: 1.15, joyRateMul: 0.5 } },
  inspired: { name: 'İlham Dolu', layer: 'core', tone: 'positive', icon: 'melody', hours: 24, weight: 4, priority: 2, feel: 'İlhamlı', effects: { xpMul: 1.3, masterwork: 0.03 }, focus: true },
};
export const MOODLET_KEYS = Object.keys(MOODLETS);
// Toplam çarpanların sınırları: altı moodlet üst üste binse de etki bu aralıkta kalır (enflasyon / çöküş olmaz)
export const MOOD_LIMITS = { workMul: [0.6, 1.25], moveMul: [0.7, 1.15], joyRateMul: [0.45, 2.2], socialMul: [0.5, 1.5], xpMul: [0.5, 1.6], energyMul: [0.8, 1.3], quarrelMul: [0.5, 3], scareMul: [1, 3] };
export const NEUTRAL_FEEL = 'Dengeli';

// Tetikleme kuralları
export const MOOD_RULES = {
  heavyWork: ['mine', 'quarry', 'mineIron', 'build'], // ağır işler (Maden, Taş Ocağı, İnşaat)
  drudgeryEnergy: 35, // bu enerjinin altında ağır işte çalışan bıkar
  proudTraits: ['hardworking', 'ambitious'],
  proudQuirk: 'craftsman',
  // Kişiliğe ters işler (etkinlik adları): Doğa Sever yer altını, Hırslı tarla işini sevmez
  misfit: { natureLover: ['mine', 'quarry', 'mineIron'], ambitious: ['farm', 'forage'], introvert: ['teach'] },
  flowEnergy: 50, // Ustalık Akışı: enerji ve keyif bunun ÜSTÜNDE olmalı (> %50)
  flowFun: 50,
  flowStreak: 2, // kendi uzmanlık yapısında art arda bu kadar üretim
  feastStrongTraits: ['glutton', 'cheerful'],
  rationFoodPerHead: 2, // kişi başı yiyecek değeri bunun altındaysa "kıtlık"
  restedEnergy: 95,
  restedHunger: 55, // deliksiz uyku: karnı da tok uyanmış olmalı (aç uyanan dinlenmiş sayılmaz)
  coldWakeEnergy: 50,
  chatStrong: { traits: ['socialButterfly'], quirks: ['festive'] },
  sourStrongTraits: ['grumpy'],
  warmVenues: ['gazebo', 'inn'],
  quietActivities: ['readLibrary', 'readBench', 'river', 'viewpoint', 'shade', 'flowers', 'bench', 'stroll'],
  quietTraits: ['introvert', 'natureLover'],
  quietQuirks: ['bookworm', 'philosopher'],
  quietCrowd: 2, // yakınında (48 piksel) bundan fazla sakin varsa "tenha" sayılmaz
  quietRadius: 48,
  exhausted: 20, // enerji eşiği (iyileşme: +10)
  hangry: 25,
  lonely: 25,
  lonelySocial: 40, // Sosyal Kelebek'te eşik
  recover: 10, // ihtiyaç eşiğin bu kadar üstüne çıkınca moodlet silinir
  hangryGrumpyQuarrel: 2, // Huysuz + aç: atışma olasılığı çarpanı
  outdoorWork: ['farm', 'fieldWork', 'orchardWork', 'vineyardWork', 'forage', 'herd', 'tendHens', 'herdGoats', 'tendCows', 'chop', 'fish', 'gatherHerbs'],
  aestheticAt: 2.5, // "güzel sokak" eşiği (data/landscape.js -> AESTHETIC.pleasantThreshold ile aynı)
  shakenRadius: 96, // piksel: kazaya tanık olma uzaklığı
  neglectTrust: 50, // güven bunun altındaysa "Sesimiz Duyulmadı" işi de yavaşlatır
  inspiringChemistry: 2,
  bardRadius: 150,
  rivalLevel: 'rival',
  speechChance: 0.6, // moodlet oluşunca söz söyleme olasılığı (izole üreteç)
  speechSeconds: 3.2,
  bubbleSeconds: 2.4,
  shirkEnergyBonus: 12, // shirk: enerji eşiği bu kadar yükselir (erken dinlenir)
  focusDuration: 1.15, // focus: iş görevi bu kat uzun sürer
  seekChemistry: 25, // seek: dost seçerken kimya puanı başına karo-piksel indirimi
  grieveVenues: ['monument', 'gazebo'],
};

// Teselli
export const CONSOLE = {
  minScore: 40, // dost: ilişki puanı en az bu
  minChemistry: 0,
  minutes: 12, // yan yana bu kadar oyun dakikası
  radius: 40, // piksel
  shorten: 0.4, // travmanın KALAN süresi bu oranda kısalır
  relationship: 12,
  cooldownMinutes: 180, // aynı teselli eden bu süre yeniden teselliye çıkmaz
};

// Baskın ruh hali: net ağırlık bu eşiklerin dışındaysa en ağır moodlet'in hissi, içindeyse "Dengeli"
export const DOMINANT_THRESHOLD = 1;

// Tetiklenme nedenleri (kartta görünür). {who}: kişi adı
export const MOOD_REASONS = {
  // (32.2) Adalet Sarayı: sürgün
  shamed_exile: '{who} kasabadan sürüldü; komşuların yüzüne bakmaya çekiniyor',
  heart_exile: 'Eşi {who} kasabadan sürüldü',
  // (31. aşama) Kasaba Süsleri: yeni moodlet yok, var olanlara yeni nedenler
  concert: 'Müzik Köşkü\'ndeki akşam konserinde komşularıyla eğlendi',
  craft_exhibit: '{who} sergideki eserine hayran kalmış', // (47.3)
  ancestor_pride: 'Yakını {who} için dikilen heykelin önünden geçerken gururlandı',
  hearthMonument: '{who} başında ocağının bereketiyle ferahladı', // (45.2) Ocak Çeşmesi
  child_graduate: "Evladı {who} Darülfünun'u bitirdi; göğsü kabardı", // (32.4)
  club: '{who} buluşmasında dostlarıyla el emeğine daldı', // (32.5) kulüp buluşması (Tatlı Sohbet)
  proud_trait: 'Çalışkan doğası gereği üretimden gurur duydu',
  proud_ambitious: 'Hırsı işini bitirince tatmin oldu',
  proud_craft: 'Zanaatkâr ruhu tezgâh başında şevke geldi',
  proud_loved: 'Sevdiği meslekte çalıştı',
  drudgery_sleepy: 'Uykucu bedeni ağır işe isyan etti',
  drudgery_tired: 'Yorgunken ağır işte çalıştırıldı',
  drudgery_misfit: 'Doğasına ters bir işte çalıştı',
  flow: 'Kendi tezgâhında art arda üretti',
  feast_inn: 'Handa sıcak yemek yedi',
  feast_sherbet: 'Soğuk şerbet içti',
  feast_table: 'Ziyafet sofrasından ikram aldı',
  ration_winter: 'Kışın tek tip soğuk erzakla karnını doyurdu',
  ration_scarce: 'Kıtlıkta kuru erzakla yetindi',
  rich_table: 'Son öğünlerinde çeşit çeşit yiyecekle doydu', // (35.1)
  vintage_joy: 'Bağbozumunda omuz omuza üzüm kesti', // (35.6)
  rested_stone: 'Taş evinde deliksiz uyudu',
  rested_warm: 'Sıcak odada deliksiz uyudu',
  rested_home: 'Eşinin yanında huzurla uyudu',
  cold_room: 'Soğuk odada uyandı',
  cold_homeless: 'Başını sokacak bir evi yokken uyandı',
  cold_tired: 'Dinlenemeden uyanmak zorunda kaldı',
  chat_friend: '{who} ile tatlı bir sohbet etti',
  chat_venue: 'Çardakta / handa hoş vakit geçirdi',
  sour_chat: '{who} ile gergin bir sohbet etti',
  sour_quarrel: '{who} ile atıştı',
  quiet: 'Kalabalıktan uzakta kendini dinledi',
  quiet_read: 'Sessizce kitabına daldı',
  comforted: '{who} onu teselli etti',
  exhausted: 'Enerjisi tükendi',
  hangry: 'Karnı zil çalıyor',
  lonely: 'Günlerdir kimseyle dertleşmedi',
  drenched: 'Yağmurda sırılsıklam oldu',
  chilled: 'Paltosuz soğukta kaldı',
  nature_rain: 'Yağmurun tadını çıkardı',
  nature_work: 'Açık havada, toprağın içinde çalıştı',
  aesthetic: 'Çiçekli, bakımlı bir sokakta vakit geçirdi',
  mourn_spouse: 'Eşi {who} vefat etti',
  mourn_parent: 'Ebeveyni {who} vefat etti',
  mourn_child: 'Evladı {who} vefat etti',
  mourn_kindred: 'Ruh ikizi {who} vefat etti',
  mourn_master: 'Ustası {who} vefat etti',
  mourn_pupil: 'Çırağı {who} vefat etti',
  shaken_fire: 'Yangının ortasında kaldı',
  shaken_burned: 'Evi / iş yeri gözünün önünde yandı',
  shaken_injured: 'Yaralandı',
  shaken_witness: '{who} gözünün önünde can verdi',
  heart_unrequited: '{who} başkasına gönül verdi',
  heart_rival: '{who} ile araları onarılmaz biçimde bozuldu',
  neglect_rejected: 'Dilekçesi reddedildi',
  neglect_expired: 'Dilekçesi yanıtsız kaldı',
  euphoric_wed: '{who} ile evlendi',
  euphoric_child: 'Evladı {who} dünyaya geldi',
  euphoric_master: 'Başusta oldu',
  inspired_work: 'Usta işi bir eser ortaya koydu',
  inspired_date: '{who} ile unutulmaz bir randevuya çıktı',
  side_by_side: '{who} ile omuz omuza çalıştı',
  rubbing_wrong: '{who} ile aynı tezgâhta',
  inspired_bard: 'Seyyar Ozan\'ın ezgisini dinledi',
  // (29.7) Anma Töreni ve özel günler
  farewell_rite: '{who} için anma töreninde helalleşti',
  special_birthday: 'Bugün doğum günü',
  special_anniversary: 'Bugün evlilik yıl dönümü',
  celebrated_birthday: '{who} doğum gününü kutladı',
  celebrated_anniversary: 'Eşi {who} ile yıl dönümünü kutladı',
  forgotten_birthday: 'Doğum günü unutuldu',
  forgotten_anniversary: 'Evlilik yıl dönümü unutuldu',
  robbed: 'Kesesinden altın çalındı, kimin aldığı belli değil', // (47.0)
  uneasy: 'Kasabadaki hırsızlığın haberini duydu', // (47.0)
  overtime: 'Sabit işinden alınıp fazla mesaiye çağrıldı', // (39.0)
  // (29.3) arzu / korku sonuçları: wish_<arzu> ve dread_<korku> (adı data/wants.js'ten; {who} hedef kişinin adı)
  ...Object.fromEntries(Object.entries(WANTS).map(([k, w]) => [`wish_${k}`, `Dileği oldu: ${w.name}`])),
  ...Object.fromEntries(Object.entries(FEARS).map(([k, f]) => [`dread_${k}`, `Korktuğu başına geldi: ${f.name}`])),
};

// Moodlet oluşunca söylenen sözler ({who}: kişi adı). Kişiliğe özgü sözler önce denenir (TRAIT_LINES).
export const MOOD_LINES = {
  proud_work: ['Tam bana göre bir iş!', 'Alnımın teriyle!', 'İşte böyle olur.'],
  drudgery: ['Sırtım koptu...', 'Bu iş bitmek bilmiyor.', 'Bir soluk alsam...'],
  flow_state: ['Elim kendiliğinden gidiyor.', 'Bugün tezgâh benimle konuşuyor.'],
  feast_bliss: ['Sıcak çorba gibisi yok!', 'Oh, kana kana!', 'Ellerine sağlık!'],
  raw_ration: ['Yine mi kuru ekmek...', 'Sıcak bir tas çorba olsaydı.'],
  rich_table: ['Bugün sofra bayram sofrası!', 'Her şeyden biraz, ne güzel!', 'Afiyet bal şeker!'],
  vintage_joy: ['Bağda türküler hiç bitmese!', 'Salkımlar dolu dolu, ne şenlik!', 'Ellerimiz şıra kokuyor!'],
  well_rested: ['Mışıl mışıl uyudum!', 'Bugün dağları deviririm.'],
  cold_wake: ['Kemiklerim sızlıyor...', 'Brr, oda buz gibi.'],
  warm_chat: ['Ne güzel sohbetti!', 'İçim ısındı.'],
  sour_encounter: ['Keyfimi kaçırdı.', 'Hıh, ne yüzsüzlük!'],
  quiet_peace: ['Sessizlik ne güzel.', 'Kafam dinlendi.'],
  comforted: ['Yüreğime su serptin.', 'İyi ki varsın {who}.'],
  exhausted: ['Ayakta uyuyorum...', 'Dizlerimde derman kalmadı.'],
  hangry: ['Açlıktan gözüm döndü!', 'Bir lokma ekmek!'],
  lonely_ache: ['Kimsem yok mu?', 'Bir dost sesi olsa...'],
  drenched: ['İliklerime kadar ıslandım!', 'Bu yağmur da ne böyle.'],
  chilled: ['Dondum...', 'Bir palto olsaydı.'],
  nature_bliss: ['Toprak kokusu!', 'Yağmur ne güzel yağıyor.'],
  aesthetic_joy: ['Kasabamız ne güzel olmuş.', 'Gözüm gönlüm açıldı.'],
  mourning: ['Seni hiç unutmayacağım...', 'Yerin dolmaz {who}.', 'Nur içinde yat {who}.'],
  shaken: ['Hâlâ ellerim titriyor.', 'Gözümün önünden gitmiyor.'],
  heartbroken: ['Kalbim paramparça.', 'Demek öyle...'],
  neglected: ['Sesimizi duyan yok.', 'Boşuna yazmışım.'],
  euphoric: ['Hayatımın en güzel günü!', 'Dünyalar benim oldu!'],
  inspired: ['Aklıma neler geliyor!', 'İçimde bir kıpırtı var.'],
  wish_come_true: ['Dileğim oldu!', 'Gönlümce oldu!'],
  side_by_side: ['Böyle ekip olur!', 'Seninle çalışmak keyif.'],
  rubbing_wrong: ['Yine aynı tezgâh...', 'Şu yüzü görmesem.'],
  dread_realized: ['Korktuğum başıma geldi...', 'Bunu hiç istememiştim.'],
  shamed: ['Kimsenin yüzüne bakamıyorum...', 'Onun yaptığını biz çekiyoruz.'], // (32.2)
  farewell: ['Hakkını helal et {who}.', 'Yolun açık olsun {who}.'],
  special_day: ['Bugün benim günüm!', 'Ne güzel bir sabah!'],
  celebrated: ['Beni unutmadınız!', 'İyi ki varsınız!'],
  forgotten: ['Kimse hatırlamadı...', 'Demek unuttular.'],
  robbed: ['Kesemi masada mı unuttum?', 'Kim yapar böyle şey?', 'Helal paramdı o...'], // (47.0)
  uneasy: ['Kapıyı kilitledim mi ben?', 'Kesemi yastığın altına koyayım.', 'Eskiden kapımız açık yatardık.'], // (47.0)
  overtime: ['Bir de bu çıktı başımıza...', 'Sırtım tutuldu ama bitirelim bari.', 'Fazla mesai dediler, koştuk geldik.'], // (39.0)
};
// Kişiliğe özgü söz: moodlet -> özellik / huy -> söz
export const TRAIT_LINES = {
  proud_work: { hardworking: 'Çalışmak ibadettir!', ambitious: 'Daha iyisini de yaparım!', craftsman: 'Elimin emeği, gönlümün işi.' },
  drudgery: { sleepyhead: 'Şurada bir kestirsem...', natureLover: 'Güneşi özledim.' },
  feast_bliss: { glutton: 'Bir tabak daha alırım!', cheerful: 'Sofra keyfi başka!' },
  rich_table: { glutton: 'Bu sofradan kalkılmaz!', cheerful: 'Çeşit çeşit, gönlüm şenlendi!' },
  vintage_joy: { cheerful: 'Böyle imeceye can kurban!', glutton: 'Şu tatlı üzümlerden bir salkım da bana!' },
  well_rested: { sleepyhead: 'Yatağım, canım yatağım!' },
  sour_encounter: { grumpy: 'Bugün kimse bana bulaşmasın!' },
  quiet_peace: { introvert: 'Yalnızlık da bir dosttur.', bookworm: 'Bir bölüm daha okusam.', philosopher: 'Sessizlikte düşünce demlenir.', natureLover: 'Kuş sesleri yeter bana.' },
  warm_chat: { socialButterfly: 'Sohbetin tadına doyamadım!', festive: 'Bir şerbet daha, bir sohbet daha!' },
  nature_bliss: { natureLover: 'Yağmuru seven ıslanmaz!' },
  uneasy: { grumpy: 'Bir elime geçirirsem!', cheerful: 'Benim kesemde delikten başka bir şey yok!', entrepreneur: 'Altınlarımı üç kere saydım.' }, // (47.0)
  hangry: { grumpy: 'Aç adamın sabrı olmaz!', glutton: 'Midem sırtıma yapıştı!' },
};

// Teselli sözleri ve yas metinleri
export const CONSOLE_LINES = ['Başın sağ olsun, yanındayım.', 'Geçecek, hep birlikteyiz.', 'Acını paylaşmaya geldim.'];
export const GRIEVE_LABEL = '{who} aziz hatırasını anıyor'; // {who}: tamlayan ekiyle ("Deniz'in")
export const GRIEVE_FALLBACK = 'Anılara dalmış, sessizce duruyor';
