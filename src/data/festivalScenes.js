// (53) Şenlik sahneleri: bir şenlik sırayla gelen "perde"lerden oluşur. Saf hesaplar src/systems/FestivalScene.js'te, sakinleri yürüten
// ve ilişkiye dokunan sistem src/systems/FestivalSceneSystem.js'te. Zar yoktur: kim ne yapar, kişilik + ruh hâli + ilişki + yıl söyler.
//
// Yeni bir şenlik eklemek için SCENES'e perdelerini yazmak yeter (share: şenliğin süresinden pay; toplamı 1). Perde türleri (stage):
//   gather : toplanma ve süsleme        race   : çevreden çiçek toplayıp sepete taşıma, birincinin ilanı
//   ring   : el ele dönen halka         gifts  : karşılıklı sıra, birbirine çiçek uzatma
//   pairs  : ikili dans ve vedalaşma
export const SCENES = {
  blossom: {
    memory: "Çiçek Şenliği'nde",
    acts: [
      { key: 'gather', stage: 'gather', share: 0.14 },
      { key: 'race', stage: 'race', share: 0.2 },
      { key: 'halay', stage: 'ring', share: 0.3 },
      { key: 'give', stage: 'gifts', share: 0.16 },
      { key: 'couples', stage: 'pairs', share: 0.2, farewell: true },
    ],
  },
  // Sıradan akşam şenliği tek perdedir: bir şenlikte halay, ötekinde eşli dans (EVENING)
  eveningRing: { acts: [{ key: 'halay', stage: 'ring', share: 1 }] },
  eveningPairs: { acts: [{ key: 'couples', stage: 'pairs', share: 1 }] },
};
export const EVENING = { everyDays: 3, ringFrom: 5 }; // sıra gün sayısından gelir; bundan az kişiyle halay kurulmaz

export const SCENE_RULES = {
  zone: 10, // sahnenin kullandığı alan: yapının çevresinde bu kadar karo
  hurry: 1.3, // perde değişince yerine yürürken acele
  repathMinutes: 4,
  // Halka: yapının kenarından uzaklık (karo); küçük halka doluysa dıştakiler. Ortası boş durmayan yerlerde (han, iskele) açık alana kurulur
  ring: { distances: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5], inner: 1.5, single: 2.5, gap: 2, band: 1.2, openVenues: ['inn', 'harbor', 'fishingPier', 'market'], openTiles: 9, openFrom: 1.5, minLoop: 8 },
  ringWait: 0.22, // halka, yerini alanlar bu orana varınca (ya da perdenin bu payı geçince) dönmeye başlar
  ringReady: 0.8,
  edge: [1, 4], // seyirciler sahnenin bu kadar karo dışında
  benchTiles: 9, // yaşlılar bu kadar yakındaki boş banka oturur
  tableTiles: 14,
  near: 5,
  oddsTiles: 3, // küs olduğu kişiye bundan yakın durmaz
  odds: 40,
  // Ruh hâli: keyfi bunun altındaki ya da öfkeli sakin isteksizdir; huysuz ve isteksiz son perdede keyfi yerindeyse katılır
  lowFun: 25,
  joinFun: 45,
  tiredEnergy: 18, // bundan yorgun olan kenarda dinlenir
  race: {
    racers: [3, 8], // en az / en çok yarışçı
    pickGap: [4, 8], // çiçeklerin yapıya uzaklığı (karo)
    pickMinutes: 5,
    dropMinutes: 3,
    speed: 1.7,
    finish: 0.76, // perdenin bu payında yarış biter, birinci ilan edilir
    base: 2,
    young: 1, // çocuk ve genç daha çok toplar
    energy: 60,
    fun: 60,
    traits: { hardworking: 1, natureLover: 1, ambitious: 1, sleepyhead: -1, glutton: -1 },
  },
  give: { roundMinutes: 40, maxRounds: 3, offer: 5, pass: 9, back: 14, passBack: 18, score: 2, minScore: -5, refuseBelow: -35, refuseFeuds: 3 },
  pairs: { radius: [7, 6], turnBeats: 16, slowFrom: 0.72, slow: 0.45, farewell: 0.88, second: 0.5 },
  speech: { seconds: 3.4, every: 1.5, max: 4, rest: 7 }, // gerçek saniye: iki söz arası, aynı anda en çok, aynı kişinin susma süresi
  keepPast: 4, // hatırlanan eski şenlik (galip ve halaybaşı art arda aynı kişi olmasın)
};

// Kim nerede: özelliklere göre rol. Sıra önemlidir (ilk uyan).
export const SCENE_ROLES = {
  edge: ['introvert'],
  grumpy: ['grumpy'],
  table: ['glutton'],
  lead: { socialButterfly: 40, cheerful: 30, ambitious: 12, hardworking: 5, sleepyhead: -15 },
  leadQuirks: { festive: 35, musician: 20 },
};

// Hareketler: rol -> sırayla yapılanlar (her biri birkaç saniye). acts: bu perdenin hareketi sayılanlar
export const SCENE_GESTURES = {
  gather: { own: ['wave', 'adorn', 'laugh', 'bend', 'cheer'], front: ['adorn', 'wave', 'laugh', 'wave'], decorate: ['bend', 'bend', 'wave'], kids: ['cheer', 'laugh'] },
  race: { own: ['clap', 'cheer', 'bend', 'carry', 'sitclap'], crowd: ['clap', 'clap', 'cheer'], referee: ['wave', 'clap'] },
  ring: { own: ['halay', 'lead'] },
  gifts: { own: ['give', 'hold', 'laugh', 'bend'] },
  pairs: { own: ['duet', 'wave', 'cheer'], kids: ['cheer', 'dance'] },
};
export const GESTURE_SLOT_SECONDS = 2.4;

// Sakin kartındaki durum yazıları. {name}: öteki kişi, {to}: "Elif'e", {from}: "Elif'ten"
export const SCENE_LABELS = {
  gather: { front: 'Gelenleri el sallayarak karşılıyor', decorate: 'Çiçek kemerlerini süslüyor', table: 'Şenlik sofrasının tadına bakıyor', kids: 'Meydanda öteki çocuklarla koşturuyor' },
  race: {
    racer: 'Çiçek yarışında koşuyor', pick: 'Yarış için çiçek topluyor', carry: 'Sepetiyle geri koşuyor', drop: 'Çiçeklerini sepete bırakıyor', crowd: 'Çiçek yarışını alkışlıyor',
    referee: 'Çiçek yarışında hakemlik yapıyor', table: 'Yarışı sofranın başından izliyor', star: 'Çiçek Yıldızı seçildi, yerinde duramıyor', cheer: '{name} için tezahürat yapıyor',
  },
  ring: { ring: 'Halayda el ele dönüyor', lead: 'Halayın başını çekiyor', table: 'Halaya bakıp atıştırıyor' },
  gifts: { offer: '{to} çiçek uzatıyor', take: '{from} çiçek alıyor', peace: '{name} ile barışmak istiyor', refuse: '{name} ile biraz mesafeli', wait: 'Elinde çiçeğiyle bekliyor', after: '{name} ile gülüşüyor' },
  pairs: { pair: '{name} ile dans ediyor', kids: 'Dans edenlerin çevresinde koşturuyor', bye: 'Dostlarıyla vedalaşıyor' },
  any: { edge: 'Kenardan tempo tutuyor', bench: 'Bankta oturmuş el çırpıyor', grumpy: 'Kollarını bağlamış seyrediyor', sad: 'Şenliğe ısınamadı, kenarda duruyor', tired: 'Yoruldu, kenarda soluklanıyor', still: 'Şenliği sessizce izliyor' },
};

// Sözler: who = söyleyenin huyu / o anki rolü. Aynı söz aynı perdede bir kez çıkar. after: perdenin sonuna doğru.
// who: any · cheerful · grumpy · introvert · glutton · elder · kid · sad · lover ({name}: eşi / sevgilisi) · lead · racer · star · giver · peace · refuse · inviter
export const SCENE_LINES = {
  gather: [
    { who: 'cheerful', text: 'Hoş geldiniz, çiçekler benden!' },
    { who: 'any', text: 'Kemer biraz yamuk ama sevimli.' },
    { who: 'grumpy', text: 'Bu çiçek beni hapşırtıyor.' },
    { who: 'introvert', text: 'Şu kenar tam bana göre.' },
    { who: 'glutton', text: 'Önce sofraya bir bakayım.' },
    { who: 'elder', text: 'Biz papatya takardık, o da yeterdi.' },
    { who: 'kid', text: 'Yarış ne zaman, yarış ne zaman?' },
    { who: 'lover', text: '{name}, çiçek sana çok yakıştı.' },
    { who: 'sad', text: 'Biraz bakıp gideceğim, o kadar.' },
  ],
  race: [
    { who: 'kid', text: 'Çekilin, papatya geliyor!' },
    { who: 'racer', text: 'Sepeti tutun, geliyorum!' },
    { who: 'elder', text: 'Koşma, düşersin! Hadi, koş koş!' },
    { who: 'grumpy', text: 'Gürültüye bak... Hızlıymış ama.' },
    { who: 'cheerful', text: 'Haydi, sepet dolup taşsın!' },
    { who: 'glutton', text: 'Kazanana börek var mı?' },
    { who: 'introvert', text: 'Ben içimden bağırıyorum.' },
    { who: 'any', text: 'Arılar da yarışa katılmış!' },
    { who: 'star', text: 'Bunların hepsini ben mi topladım?', after: true },
    { who: 'any', text: 'Yıldızımız belli oldu!', after: true },
  ],
  halay: [
    { who: 'lead', text: 'Mendil bende, ayak sizde!' },
    { who: 'lead', text: 'Omuz omuza, bir daha!' },
    { who: 'any', text: 'Sağ ayak hangisiydi?' },
    { who: 'grumpy', text: 'Tempo tutmuyorum, ayağım uyuştu.' },
    { who: 'introvert', text: 'Kenardan tempo bende.' },
    { who: 'elder', text: 'Dizlerim izin verse görürdünüz.' },
    { who: 'kid', text: 'Ben hiç yorulmam ki!' },
    { who: 'cheerful', text: 'Bu ezgi hiç bitmesin!' },
    { who: 'glutton', text: 'Halaydan sonra sofra var, değil mi?' },
    { who: 'sad', text: 'Güzel çalıyorlar, hakkını vereyim.' },
  ],
  give: [
    { who: 'giver', text: 'Bunu görünce aklıma sen geldin.' },
    { who: 'lover', text: '{name}, en güzelini sana sakladım.' },
    { who: 'kid', text: 'Bunu senin için kopardım!' },
    { who: 'grumpy', text: 'Al işte. Yüzüme öyle bakma.' },
    { who: 'introvert', text: 'Şey... Bu senin için.' },
    { who: 'elder', text: 'Çiçek verenin eli de güzel kokar.' },
    { who: 'cheerful', text: 'Herkese bir çiçek, bir de sarılma!' },
    { who: 'glutton', text: 'Yenmiyor ama çok güzel.' },
    { who: 'peace', text: 'Geçen gün için... Barışalım mı?', now: true },
    { who: 'refuse', text: 'Sağ ol. Biraz daha zaman ver bana.', now: true },
  ],
  couples: [
    { who: 'lover', text: 'Ayağıma basmak serbest, {name}.' },
    { who: 'grumpy', text: 'Bir tur dönerim. Belki iki.' },
    { who: 'inviter', text: '{name}, sen de gel!', now: true },
    { who: 'elder', text: 'Şunlara bakınca içim gençleşti.' },
    { who: 'kid', text: 'Başım dönene kadar döneceğim!' },
    { who: 'cheerful', text: 'Gün batsın, biz dönelim!' },
    { who: 'introvert', text: 'Buradan da çok güzel görünüyor.' },
    { who: 'glutton', text: 'Cebimde kurabiye var, biri senin.' },
    { who: 'any', text: 'Seneye yine burada!', after: true },
    { who: 'any', text: 'İyi geceler, çiçekler de uyusun.', after: true },
  ],
};

// Anılar: gerçekten yaptığı şey (ilk uyan yazılır). {to}: "Elif'e"
export const SCENE_MEMORIES = {
  star: 'Çiçek Yıldızı seçildi',
  lead: 'halayın başını çekti',
  peace: '{name} ile çiçekle barıştı',
  gave: '{to} çiçek verdi',
  raced: 'sepete {n} çiçek taşıdı',
};
export const SCENE_TEXT = {
  starJournal: (name, n) => `Çiçek yarışını ${n} çiçekle ${name} kazandı; bu yılın Çiçek Yıldızı o`,
  starToast: (name) => `Bu yılın Çiçek Yıldızı: ${name}!`,
  starYearbook: (names) => `Çiçek Yıldızı: ${names}`,
};
