// (53) Şenlik sahneleri: bir şenlik sırayla gelen "perde"lerden oluşur. Saf hesaplar src/systems/FestivalScene.js'te, sakinleri yürüten
// ve ilişkiye dokunan sistem src/systems/FestivalSceneSystem.js'te. Zar yoktur: kim ne yapar, kişilik + ruh hâli + ilişki + yıl söyler.
//
// Yeni bir şenlik eklemek için SCENES'e perdelerini yazmak yeter (share: şenliğin süresinden pay; toplamı 1). Perde türleri (stage):
//   gather : toplanma ve süsleme        race   : çevreden çiçek toplayıp sepete taşıma, birincinin ilanı
//   ring   : el ele dönen halka         gifts  : karşılıklı sıra, birbirine çiçek uzatma
//   pairs  : ikili dans ve vedalaşma    finale : çiçeğini veren, eşiyle dansa geçer (kısa şenlikte gifts + pairs)
//   (54) yaz: fishing · tug · lantern · horon; güz: pumpkin · harman · feast; kış: snowman · snowball · parade · fireside
// big: perdeli büyük şenlik (sözleri, anısı ve galibi olan) · family: şenliğin türü (galip ve başı çeken kendi türünde art arda aynı kişi olmaz)
// Perdede contest: yarışma (galibi belli olunca "after" sözleri) · calm: herkese yakışan sakin perde (içine kapanık, huysuz, keyifsiz de
// katılır) · solemn: yaslı sakin de katılabilir · farewell: sonunda vedalaşılır
// (54) Öteki mevsimlerin perdeleri, sayıları ve sözleri: data/scenes/{summer,autumn,winter}.js; burada birleşir.
import { SUMMER } from './scenes/summer.js';
import { AUTUMN } from './scenes/autumn.js';
import { WINTER } from './scenes/winter.js';

const SEASONS = [SUMMER, AUTUMN, WINTER];
const merge = (part) => Object.assign({}, ...SEASONS.map((s) => s[part]));

export const SCENES = {
  // Mevsim şenliği (15:00 - gece yarısı): beş perde
  blossom: {
    big: true,
    family: 'blossom',
    memory: "Çiçek Şenliği'nde",
    acts: [
      { key: 'gather', stage: 'gather', share: 0.14 },
      { key: 'race', stage: 'race', share: 0.2, contest: true },
      { key: 'halay', stage: 'ring', share: 0.3 },
      { key: 'give', stage: 'gifts', share: 0.16 },
      { key: 'couples', stage: 'pairs', share: 0.2, farewell: true },
    ],
  },
  // Panayır (18:00 - 22:00): dört perde; toplanma ve yarış kısa, halay uzun
  blossomFair: {
    big: true,
    family: 'blossom',
    memory: "Bahar Çiçek Panayırı'nda",
    acts: [
      { key: 'gather', stage: 'gather', share: 0.12 },
      { key: 'race', stage: 'race', share: 0.18, contest: true },
      { key: 'halay', stage: 'ring', share: 0.38 },
      { key: 'finale', stage: 'finale', share: 0.32, farewell: true },
    ],
  },
  // Sıradan akşam şenliği tek perdedir: bir şenlikte halay, ötekinde eşli dans (EVENING)
  eveningRing: { acts: [{ key: 'halay', stage: 'ring', share: 1 }] },
  eveningPairs: { acts: [{ key: 'couples', stage: 'pairs', share: 1 }] },
  ...merge('scenes'),
};
// Mevsim (ya da panayır türü) -> perdeli şenlik: [mevsim şenliği, panayır, su kıyısındaki mevsim şenliği]
export const SCENE_KINDS = { spring: ['blossom', 'blossomFair'], summer: ['sun', 'sunFair', 'sunShore'], autumn: ['harvest', 'harvestFair'], winter: ['lights', 'lightsFair'] };
export const SHORE_VENUES = ['harbor', 'fishingPier'];
export const EVENING = { everyDays: 3, ringFrom: 5 }; // sıra gün sayısından gelir; bundan az kişiyle halay kurulmaz

export const SCENE_RULES = {
  view: [20, 12], // sahne tek bakışta görülsün: bütün ana roller bu kadar karoluk pencereye yerleşir
  viewPull: 2.5, // pencerenin ortası çeşmeden uzaklaştıkça kaybettiği değer (karo başına)
  walk: [12, 20], // çeşmeden bu kadar adıma kadar yakın sayılır; ikincisinden uzağı sahne dışıdır (saksıların arkasındaki sokak)
  hidden: 0.4, // gövdenin bu kadarı örtülüyorsa karo görünmez sayılır; yalnızca son çare
  // Dizi halayı: sıradaki en az / en çok kişi, en çok sıra; wide: bu kadar uzun boşlukta iki karo salınır
  line: { min: 3, max: 12, maxRows: 8, wide: 12 },
  hurry: 1.5, // perde değişince yerine yürürken acele
  run: 2.3, // (54.0) yeri uzaksa koşar
  watchSmoothing: 2.2, // (54.3) "İzle" kamerasının yumuşaklığı (büyüdükçe daha çabuk varır)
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
    racers: [4, 8], // en az / en çok yarışçı
    joinUntil: 0.5, // yarışın bu payına kadar gelen uygun kişi de katılır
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
  // offer .. passBack: buluşmalarından sonraki oyun dakikaları; linger: gülüşme (finale'de sonra dansa geçilir); solo: tek başına çiçeğini bırakma
  give: { offer: 4, pass: 7, back: 11, passBack: 15, linger: 4, solo: 8, apart: 4, group: 130, score: 2, minScore: -5, refuseBelow: -35, refuseFeuds: 3 },
  pairs: { rematch: 3, radius: [7, 6], turnBeats: 16, slowFrom: 0.72, slow: 0.45, farewell: 0.88, second: 0.5 },
  speech: { seconds: 3.4, every: 1.5, max: 4, rest: 7 }, // gerçek saniye: iki söz arası, aynı anda en çok, aynı kişinin susma süresi
  keepPast: 12, // hatırlanan eski şenlik: dört mevsim x üç yıl (galip ve halaybaşı art arda yıllarda aynı kişi olmasın)
  grumpyJoin: 2 / 3, // keyfi yerindeki huysuzlar halkaya / harmana perdenin bu payından sonra "söylenerek" katılır
  // (54.0) Şenlik fenerleri: sahnenin üstüne en çok bu kadar sıcak ışık; spread: iki ışığın arası, radius (piksel); posts: fener direği;
  // fire: şölen ateşinin zaten aydınlattığı kış şenliğinde ışığın payı
  lights: { max: 5, spread: 58, radius: 74, color: [255, 190, 110], intensity: 0.52, glow: 0.09, everyMinutes: 8, posts: 4, fire: 0.3, hand: { max: 7, radius: 30, color: [255, 206, 120], intensity: 0.5, glow: 0.17 } },
  ...merge('rules'),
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
  gifts: { own: ['give', 'hold', 'laugh', 'bend', 'adorn'] },
  finale: { own: ['give', 'hold', 'laugh', 'duet', 'wave'], kids: ['cheer', 'dance'] },
  pairs: { own: ['duet', 'wave', 'cheer'], kids: ['cheer', 'dance'] },
  ...merge('gestures'),
};
export const GESTURE_SLOT_SECONDS = 2.4;

// Sakin kartındaki durum yazıları. {name}: öteki kişi, {to}: "Elif'e", {from}: "Elif'ten"
export const SCENE_LABELS = {
  gather: { front: 'Gelenleri el sallayarak karşılıyor', decorate: 'Çiçek kemerlerini süslüyor', table: 'Şenlik sofrasının tadına bakıyor', kids: 'Meydanda öteki çocuklarla koşturuyor' },
  race: {
    racer: 'Çiçek yarışında koşuyor', pick: 'Yarış için çiçek topluyor', carry: 'Sepetiyle geri koşuyor', drop: 'Çiçeklerini sepete bırakıyor', crowd: 'Çiçek yarışını alkışlıyor',
    referee: 'Çiçek yarışında hakemlik yapıyor', table: 'Yarışı sofranın başından izliyor', star: 'Çiçek Yıldızı seçildi, yerinde duramıyor', cheer: '{name} için tezahürat yapıyor',
  },
  ring: { ring: 'Halayda el ele dönüyor', lead: 'Halayın başını çekiyor', joiner: 'Hatır için bir tur dönüyor', table: 'Halaya bakıp atıştırıyor' },
  gifts: { offer: '{to} çiçek uzatıyor', take: '{from} çiçek alıyor', peace: '{name} ile barışmak istiyor', refuse: '{name} ile biraz mesafeli', going: 'Çiçeğini vermeye gidiyor', wait: 'Elinde çiçeğiyle bekliyor', adorn: 'Çiçeğini saçına takıyor', fountain: 'Çiçeğini suya bırakıyor', watch: 'Çiçek verenleri gülümseyerek izliyor', after: '{name} ile gülüşüyor' },
  pairs: { pair: '{name} ile dans ediyor', kids: 'Dans edenlerin çevresinde koşturuyor', bye: 'Dostlarıyla vedalaşıyor' },
  any: { edge: 'Kenardan tempo tutuyor', bench: 'Bankta oturmuş el çırpıyor', grumpy: 'Kollarını bağlamış seyrediyor', sad: 'Şenliğe ısınamadı, kenarda duruyor', tired: 'Yoruldu, kenarda soluklanıyor', still: 'Şenliği sessizce izliyor' },
  ...merge('labels'),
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
    { who: 'joiner', text: 'Hatır için, bir tur.', now: true },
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
  ...merge('lines'),
};
SCENE_LINES.harman.push({ who: 'joiner', text: 'Hatır için, bir tur.', now: true });

// Panayırın son perdesi ikisini birleştirir
SCENE_LINES.finale = [...SCENE_LINES.give, ...SCENE_LINES.couples];
SCENE_LABELS.finale = SCENE_LABELS.pairs;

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

// Şenliğin galibi / kahramanı, şenliğin türüne göre: unvanı, tacı, günlük ve bildirim metni; names: Yıllık'taki ad listesinin anahtarı
export const SCENE_STARS = {
  blossom: { title: 'Çiçek Yıldızı', names: 's', crown: 'star', icon: 'blossom', journal: SCENE_TEXT.starJournal, toast: SCENE_TEXT.starToast },
  sun: SUMMER.star,
  harvest: AUTUMN.star,
  lights: WINTER.star,
};
/** Yıllık sayfasındaki tek satır: "Çiçek Yıldızı: Elif · Halat Pehlivanı: Ozan". names: { anahtar: [ad] }. */
export const starLine = (names) => Object.values(SCENE_STARS).filter((d) => names?.[d.names]?.length).map((d) => `${d.title}: ${names[d.names].join(', ')}`).join(' · ');
export const MEMORIES_BY_FAMILY = { blossom: SCENE_MEMORIES, sun: SUMMER.memories, harvest: AUTUMN.memories, lights: WINTER.memories };
export const familyOf = (kind) => SCENES[kind]?.family ?? 'blossom';
