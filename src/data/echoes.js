// (57) Sözün Ağırlığı: sayılar ve ortak metinler. Kararın dört adımı: görüş (echoViews.js), aynı gün sahnesi ve iz (echoScenes.js), sohbet
// (echoTalk.js), dönüş (echoReturns.js). Saf kurallar systems/Echoes.js, yer bulma systems/EchoPlaces.js, yürütme systems/EchoSystem.js.
import { TROUBLES } from './troubles.js';
import { TROUBLE_SHORT } from './troubleStory.js';
export const ECHO = {
  dilemmas: ['refugees', 'bards', 'storm', 'wolves', 'masterOffer', 'neighborFeud', 'drought', 'census', 'plagueRumor', 'travelingTheater', 'lostChild', 'bumperHarvest'],
  maxBytes: 1000, // state.echoes'in kayıttaki üst sınırı
  momentRaidHours: 6, // (57.1) küçük dert anı yalnız baskın bu kadar yakınken ertelenir
  totalBytes: 1536, // (57.1) dert alanıyla birlikte üst sınır
  troubleLate: 19, // (57.1) bu saatten sonra verilen cevabın anı ertesi sabaha kalır
  troublePatience: 18, // (57.1) dert anındaki adı belli sakin bu kadar fazla açlığa dayanır
  troubleExtraWait: 45, // (57.1) dert anında yan oyuncu bu kadar oyun dakikası beklenir
  troubleNoon: 12, // (57.1) ertesi gün bu saatten sonra, işteki de kısa an için çağrılır
  witness: 8, // (57.1) anı gören sakinin en uzak olduğu karo
  cardAfter: 30, // (57.1) derdin kartı an başladıktan bu kadar oyun dakikası sonra okunur
  maxItems: 7, // aynı anda izlenen karar
  views: { max: 3, chars: 70, pleased: 3, hurt: -2 }, // dinlenen / dinlenmeyen görüş sahibinin sadakati
  speechChars: 45,
  // Dönüş: karardan en az / en çok kaç gün sonra; vade [a, b] arasından kararın gününe göre kuralla seçilir, engel çıkarsa ertesi güne kayar
  back: { min: 3, max: 12, due: [4, 8], hours: [11, 17], festivalFrom: 3, festivalLast: 8, festivalWait: 4, lateFrom: 16 },
  youthAge: 24, // bu yaşa kadar yetişkin de "genç" sayılır (ustanın aletini alan)
  talkDays: 5, // karar en çok bu kadar gün konuşulur (dönüşten sonra 2 gün daha)
  backTalkDays: 2,
  scene: {
    arriveMax: 170, // kafile bu kadar oyun dakikasında varamazsa sahne eldekilerle başlar
    waitNamed: 165, // konunun kişisi işinin arasında en çok bu kadar beklenir (dakika)
    waitPair: 240, // yolcusu olmayan anda (husumet) kişiler en çok bu kadar beklenir
    stayNamed: 100, // işi olan konu kişisi anda en çok bu kadar kalır
    minPlay: 90, // sahne en az bu kadar oyun dakikası oynar
    joinEvery: 10, // boş yerlere katılacak sakin bu aralıkla aranır
    joinFree: 45, // katılacak sakinin en az bu kadar boş dakikası olmalı
    speech: { 1: 3.4, 2: 2.6, 4: 1.9 }, // söz süresi (gerçek saniye), oyun hızına göre
    gap: { 1: 0.9, 2: 0.6, 4: 0.35 },
    radius: 11, // yer aranan yarıçap (karo)
    cover: 0.35, // bundan çok örtülen karo görünmez sayılır
  },
  // Bütün kasabanın kararı: akşam bölümü (from-until; mesai 17:00'de biter, çocuklar ve emekliler biraz önce gelir), sakinler hurry kat hızlı yürür, meydana en çok reach karo; yer sayısı nüfusla artar. crew: seferberliğe çağrılanlar
  crowd: {
    from: 16.5, until: 20, hurry: 1.9, reach: 8, share: 0.65, min: 10, max: 26, edge: 0.3, walk: 16, weight: 45, quietFun: 45, joinEvery: 5, joinFree: 30, backAfter: 20, meal: 20,
    crew: { share: 0.32, min: 5, max: 14, wait: 75, posts: [4, 7, 3] },
  },
  lost: { found: 40, dawn: 6, latest: 8 }, // kayıp çocuk: "herkes arasın"da sahne başlayınca kaç dakikada bulunur; sabah en geç kaçta evdedir
  daily: { hour: 17, until: 20, play: 75 }, // izin günlük küçük anı (akşamüstü, yalnızca boş sakinlerle)
};

// Dışarıdan gelenlerin görünüşü (nüfusa sayılmazlar)
export const ECHO_LOOKS = {
  oldWoman: { name: 'yaşlı kadın', app: { hair: 'bun', hairColor: 'gray', skin: 'medium', shirt: 'plum', pants: 'brown' }, age: 70 },
  oldMan: { name: 'yaşlı yolcu', app: { hair: 'short', hairColor: 'gray', skin: 'tan', shirt: 'brown', pants: 'navy' }, age: 70 },
  father: { name: 'kafileden baba', app: { hair: 'short', hairColor: 'black', skin: 'tan', shirt: 'teal', pants: 'brown' }, age: 38 },
  mother: { name: 'kafileden anne', app: { hair: 'long', hairColor: 'brown', skin: 'medium', shirt: 'lavender', pants: 'plum' }, age: 34 },
  neighbor: { name: 'komşu köyden kadın', app: { hair: 'long', hairColor: 'auburn', skin: 'light', shirt: 'mustard', pants: 'teal' }, age: 41 },
  boy: { name: 'kafiledeki oğlan', app: { hair: 'spiky', hairColor: 'brown', skin: 'tan', shirt: 'mustard', pants: 'denim' }, age: 8, child: true },
  bardA: { name: 'ozan', app: { hair: 'long', hairColor: 'auburn', skin: 'light', shirt: 'red', pants: 'plum' }, age: 30 },
  bardB: { name: 'ozanbaşı', app: { hair: 'hat', hairColor: 'black', skin: 'tan', shirt: 'mustard', pants: 'navy' }, age: 42 },
  bardC: { name: 'dansçı', app: { hair: 'bun', hairColor: 'ginger', skin: 'light', shirt: 'mint', pants: 'brown' }, age: 26 },
  shepherd: { name: 'çoban', app: { hair: 'hat', hairColor: 'gray', skin: 'deep', shirt: 'forest', pants: 'brown' }, age: 58 },
  guildMaster: { name: 'lonca ustası', app: { hair: 'short', hairColor: 'gray', skin: 'light', shirt: 'navy', pants: 'plum' }, age: 52 },
  trader: { name: 'gezgin tüccar', app: { hair: 'hat', hairColor: 'brown', skin: 'tan', shirt: 'sky', pants: 'brown' }, age: 45 },
  traderB: { name: 'kervancı', app: { hair: 'bun', hairColor: 'black', skin: 'deep', shirt: 'mustard', pants: 'teal' }, age: 40 },
  clerk: { name: 'sayım memuru', app: { hair: 'short', hairColor: 'black', skin: 'light', shirt: 'plum', pants: 'navy' }, age: 48 },
  recruitA: { name: 'gönüllü', app: { hair: 'spiky', hairColor: 'blonde', skin: 'light', shirt: 'forest', pants: 'denim' }, age: 21 },
  recruitB: { name: 'öteki gönüllü', app: { hair: 'short', hairColor: 'auburn', skin: 'medium', shirt: 'forest', pants: 'denim' }, age: 22 },
  healer: { name: 'şifacı kadın', app: { hair: 'long', hairColor: 'gray', skin: 'medium', shirt: 'mint', pants: 'teal' }, age: 60 },
  actorA: { name: 'oyuncu', app: { hair: 'long', hairColor: 'black', skin: 'light', shirt: 'red', pants: 'navy' }, age: 28 },
  actorB: { name: 'soytarı', app: { hair: 'spiky', hairColor: 'ginger', skin: 'medium', shirt: 'lavender', pants: 'mustard' }, age: 33 },
  actorC: { name: 'kumpanya ustası', app: { hair: 'hat', hairColor: 'blonde', skin: 'tan', shirt: 'mint', pants: 'plum' }, age: 40 },
  guard: { name: 'bekçi', app: { hair: 'hat', hairColor: 'black', skin: 'tan', shirt: 'navy', pants: 'navy' }, age: 36 },
  guardB: { name: 'ikinci bekçi', app: { hair: 'short', hairColor: 'brown', skin: 'deep', shirt: 'navy', pants: 'navy' }, age: 44 },
};

export const ECHO_TEXT = {
  viewsTitle: 'Sakinler ne diyor?',
  daysAgo: (n) => (n <= 0 ? 'Bugün' : n === 1 ? 'Dün' : `${n} gün önce`),
  listened: (title) => `"${title}" kararında sözü dinlendi`,
  ignored: (title) => `"${title}" kararında sözü dinlenmedi`,
  found: { all: (name) => `${name} bir ağaç kovuğunda uyurken bulundu. Orman alkışla çınladı!`, guards: (name) => `Bekçiler ${name} ile döndü: sağ salim, biraz acıkmış.`, wait: (name) => `${name} gün ağarınca ormandan kendi döndü.` },
  joining: 'Karardan sonra olanlara katılıyor',
  joined: 'Karardan sonra olanlara katıldı',
};

// Karar kartının başlığı ve simgesi: günlük, Yıllık ve sohbet bu adları kullanır
export const ECHO_NAMES = {
  refugees: 'Sığınmacı Kafilesi', bards: 'Gezgin Ozanlar', storm: 'Fırtına', wolves: 'Kurt Sürüsü', masterOffer: 'Şehirden İş Teklifi', neighborFeud: 'Komşu Husumeti',
  drought: 'Kuraklık', census: 'Kraliyet Sayımı', plagueRumor: 'Salgın Söylentisi', travelingTheater: 'Seyyar Tiyatro', lostChild: 'Kayıp Çocuk', bumperHarvest: 'Bereketli Hasat',
  ...Object.fromEntries(Object.entries(TROUBLES).map(([k, t]) => [k, t.name])), // (57.1) komşu dertleri
};

// Yıllık satırı: karar ile dönüşü bir arada, kısa. {who} / {who2} ekli kullanılabilir.
export const ECHO_SHORT = {
  ...TROUBLE_SHORT, // (57.1) 'dert.seçenek' (ters giden: '~')
  'refugees.feed': 'kafile doyuruldu, tohumla döndü', 'refugees.recruit': '{who} kaldı, eski yoldaşları ziyarete geldi', 'refugees.decline': 'kafile geri çevrildi, komşu köy yanına aldı',
  'bards.fair': 'panayır kuruldu, kasabanın türküsü oldu', 'bards.show': 'bir akşam çalındı, geriye ninni kaldı', 'bards.decline': 'ozanlar uğurlandı, takılmalı bir dörtlük yolladı',
  'storm.fortifyIron': 'damlar demirle bağlandı, çoban peynir getirdi', 'storm.fortifyStone': 'damlar kalasla tutuldu, kalastan sıra çıktı', 'storm.risk': 'şansa güvenildi, çoban yardıma geldi',
  'wolves.fence': 'çit yükseldi, koyunlar yün verdi', 'wolves.dogs': '{dog} nöbet tuttu, tasmasını hak etti', 'wolves.risk': 'önlem alınmadı, komşu çoban el uzattı',
  'masterOffer.pay': '{who} zam aldı, aletlerini paylaştı', 'masterOffer.feast': '{who} için sofra kuruldu, karşılığı da sofra oldu', 'masterOffer.release': '{who} şehre gitti, mektubu geldi',
  'neighborFeud.side': '{who} haklı bulundu, {who2} söz bekledi', 'neighborFeud.scold': '{who} ile {who2} azar işitti, çiti onardı', 'neighborFeud.reconcile': '{who} ile {who2} barıştı, fidan dikti',
  'drought.muster': 'kova zinciri kuruldu, karpuz çıktı', 'drought.buy': 'erzak alındı, kervancı vicdan yaptı', 'drought.wait': 'beklendi, yağmur fıçısı akla geldi',
  'census.send': 'gönüllüler uğurlandı, nişanla döndü', 'census.pay': 'bedel ödendi, fazlası geri geldi', 'census.refuse': 'memur geri çevrildi, kendi çayıyla döndü',
  'plagueRumor.close': 'kapılar kapandı, meğer nezleymiş', 'plagueRumor.herbs': 'ot alındı, karşılığı bal oldu', 'plagueRumor.ignore': 'kulak asılmadı, meydana leğen istendi',
  'travelingTheater.pay': 'sahne kuruldu, kasaba oyuna girdi', 'travelingTheater.feed': 'kumpanya doydu, tencere reçelle döndü', 'travelingTheater.refuse': 'kumpanya gitti, {kids} kendi oyununu kurdu',
  'lostChild.all': 'herkes {who:acc} aradı, resmi yapıldı', 'lostChild.guards': 'bekçiler {who:acc} buldu, düdük verdi', 'lostChild.wait': '{who} sabah döndü, ailesi feneri yaktı',
  'bumperHarvest.feast': 'şölen kuruldu, tencere dolu döndü', 'bumperHarvest.sell': 'hasat satıldı, kâr payı geldi', 'bumperHarvest.give': 'hasat dağıtıldı, {who} çorba taşıdı',
};
