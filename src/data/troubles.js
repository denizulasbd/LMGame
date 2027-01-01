// (57.1) Komşunun Gönlü: derdi olan sakin oyuncuya kendisi gelir. Sayılar, karar penceresinin sözleri ve kısa kartlar.
// Kurallar (kim, neden, hangi seçenek nasıl biter) systems/Troubles.js, yürütme systems/TroubleSystem.js; seçimin anı, izi, sohbeti ve
// dönüşü data/troubleStory.js (57'nin düzeninde).
// Yer tutucular: {who} {who2} {pet} {other} {craft} {Craft} {trade} {place} {kids} {Kids}; ekli hâlleri {who:dat} {who2:gen} {who:acc} {who2:abl}; "de / da": {who:da}.
//   say   : derdi olanın sözü, sese göre (child | elder | grumpy | introvert | social | default)
//   other : öteki tarafın tek sözü (aynı sesler). private: özel mesele (aşk, para); yalnız yakınları bilir
//   opts  : { id, label, hint: [ters gidebilir ipucu, iyi gider ipucu] | metin, cost?, ok (sonuç), bad? (ters giderse), default? }

export const TROUBLE = {
  gap: [5, 7], // iki dert arası (gün)
  first: 2, // yeni oyunda ve eski kayıtta ilk dert en erken bu kadar gün sonra
  coolDays: 28, // aynı dert ve aynı kişi bu kadar gün tekrar gelmez
  perWindow: 5, // 28 günde en çok dert
  hours: [11, 19], // sakin meydana bu saatlerde gelir
  evening: 20, // akşam evine döner
  visits: 2, // en çok iki gün gelir
  giveUp: 4, // bu kadar gün boş vakit bulamazsa dert sessizce kapanır
  margin: 12, // beklemeye başlarken açlık ve enerji eşiğin bu kadar üstünde olmalı
  tap: 26, // dokunma yarıçapı (ekran pikseli): en az 44 piksellik hedef
  lift: 14, // bekleyen sakin yanından geçenlerin önünde çizilir (piksel)
  lines: 90, // pencere cümlesi en çok
  seats: 9, // meydanda bekleme yeri aranan yarıçap (karo)
  poor: 10, // kesesi bu kadardan az olan "boş kese"
  rich: 35, // dostunun kesesi bu kadarsa "dolu"
  loan: 20, // kasadan verilen küçük borç
  wage: 15, // akşam işinin kazancı
  friend: 40, // dost sayılan puan
  shy: 35, // açılamayanın yakınlığı
  tiredAt: 55, // "günlerdir yorgun" enerjisi
  tiredDays: 2,
  pets: 6, // kasabada en çok hayvan
};

const o = (id, label, hint, ok, extra = {}) => ({ id, label, hint, ok, ...extra });

export const TROUBLES = {
  shy: {
    name: 'Söyleyemediği Söz', icon: 'love', private: true,
    text: '{who}, {who2:dat} içini açamıyor. Yüzü kızararak seni bekliyordu.',
    say: {
      default: '{who2} aklımdan çıkmıyor. Yanında lafım dolanıyor, ne yapayım?',
      introvert: '{who2} gelince sesim kısılıyor. Bir yolunu bulsak?',
      grumpy: 'Kolay sanırsın. {who2} karşımdayken dilim tutuluyor işte.',
      elder: 'Bu yaşta da kızarırmış insan. {who2:abl} çekiniyorum.',
    },
    opts: [
      o('tell', 'Sözünü sen ilet', ['{who2} böyle şeyi ilk ağızdan duymak ister gibi.', '{who2} açık sözü sever, lafı dolandırmaz.'], 'Sözü ilettin. {who2} gülümsedi: "Ben de bekliyordum."', { bad: 'Sözü ilettin; {who2} kızarıp kaldı: "Bunu ondan duymak isterdim."' }),
      o('table', 'Aynı sofraya denk getir', ['{who2} sofrada herkesle konuşur, sıra zor gelir.', 'Sakin bir sofrada {who} belki açılır.'], 'Akşam yan yana düştüler. Çorba soğurken sohbet ısındı.', { bad: 'Sofra kalabalıklaştı; {who2} herkesle konuştu, {who} sustu.' }),
      o('time', 'Zamana bırak', 'Acele etmez; kendi kendine açılır ya da açılmaz.', '"Haklısın," dedi. "Bu mevsim bitmeden belki."', { default: true }),
    ],
    self: 'time', selfText: '{who} bir gece {who2:gen} kapısına bir kavanoz reçel bırakıp kaçtı.',
  },
  night: {
    name: 'Uykusuz Komşu', icon: 'fire',
    text: '{who2} gece dolaşıyor; yanı başındaki {who} günlerdir uyuyamıyor.',
    say: {
      default: '{who2} gece yarısı kapıları gıcırdatıyor. Gözüm açık kalıyor.',
      introvert: 'Tartışmak istemem ama {who2} yüzünden uyuyamıyorum.',
      grumpy: '{who2} gece gezer, ben sabah sersem dolaşırım. Olmaz bu!',
      elder: 'Yaşlı uykusu zaten kuş uykusu; {who2} kuşu uçuruyor.',
    },
    other: {
      default: 'Gece aklım açılıyor, ne yapayım? Kimseyi üzmek istemem.',
      grumpy: 'Gece benim vaktim. Kulağına pamuk tıkasın.',
      social: 'Ay, sahi mi? Parmak ucunda yürüyorum sanıyordum!',
    },
    opts: [
      o('quiet', 'Gece sessizlik rica et', ['{who2} uyarıya pek gelmez.', '{who2} güzelce istenince anlar gibi.'], '{who2} gece terliklerini giymeye söz verdi. Gıcırtı sustu.', { bad: '{who2} alındı: "Evimde de mi fısıldayacağım?" Selam kısaldı.' }),
      o('move', 'Yatakları ayrı evlere taşı', ['İkisi can dost; ayrılmak koyabilir.', 'İkisi de kendi köşesine razı görünüyor.'], '{who} yeni yatağına yerleşti. İlk gece mışıl mışıl.', { bad: '{who} taşındı; akşam yine eski kapının önünde buluştular.', requires: 'bed' }),
      o('walk', 'Gece yürüyüşüne bir yol çiz', '{who2} birkaç gece uzağa yürür; kapı daha az gıcırdar.', '{who2} gece yürüyüşünü uzağa taşıyacağına söz verdi.', { default: true }),
    ],
    self: 'walk', selfText: '{who} kulağına yün tıkadı, {who2} kapıyı yağladı. İdare ediyorlar.',
  },
  tired: {
    name: 'Durmayan Eller', icon: 'hammer',
    text: '{who} günlerdir yorgun ama işi bırakmıyor. Bir akıl istiyor.',
    say: {
      default: 'Gözüm kapanıyor ama iş bekliyor. Durursam kim yapacak?',
      social: 'Yoruldum galiba... Ama gülerek çalışınca sayılmaz, değil mi?',
      introvert: 'İş bitmeden oturamıyorum. Belki fazla abartıyorum.',
      grumpy: 'Yorgunum, evet. Ama kimse benim gibi yapmıyor bu işi.',
      elder: 'Eller titriyor ama alışkanlık. Bırakınca boşluğa düşerim.',
    },
    opts: [
      o('rest', 'Yarın dinlen, karar bu', ['{who} boş durunca huzursuzlanır.', 'Bir günlük mola {who:dat} iyi gelecek gibi.'], '{who} ertesi sabah geç kalktı, çorbasını oturarak içti.', { bad: '{who} dinleneceğim dedi; eli yine boş duracağa benzemiyor.' }),
      o('help', 'Yanına bir çırak ver', 'Genç bir el yükü böler; {who:da} öğretmiş olur.', '{other} işe yanında başladı. Yük ikiye bölündü.', { requires: 'helper' }),
      o('supper', 'Akşam sofrasını sen kur', 'Birkaç akşam işi vaktinde bırakıp sofraya oturur.', 'Sofra kuruldu; {who} kaşık elinde uyuyakaldı, herkes güldü.', { default: true }),
    ],
    self: 'supper', selfText: '{who} tezgâhın başında uyuyakaldı; uyanınca biraz ara verdi.',
  },
  lonely: {
    name: 'Kapım Çalınmıyor', icon: 'heart',
    text: '{who} kasabaya henüz ısınamadı; akşamları yalnız oturuyor.',
    say: {
      default: 'Herkes birbirini tanıyor. Ben kenarda duruyorum, ne yapsam?',
      introvert: 'Selam veriyorum, sonrası gelmiyor. Belki bende bir şey var.',
      social: 'Herkesle konuşuyorum ama akşam kimse kapımı çalmıyor.',
      grumpy: 'İnsanlarla aram pek yok. Ama bu kadar sessizlik de olmaz.',
    },
    opts: [
      o('host', 'Bir komşu kasabayı gezdirsin', ['Uzun bir gezi {who:acc} yorabilir.', '{who} lafı seven bir rehberle açılır.'], '{other} bütün kasabayı gezdirdi; akşam kapıda hâlâ konuşuyorlardı.', { bad: '{other} hiç susmadı; {who} yarı yolda "yoruldum" dedi.' }),
      o('work', 'Bir işe ortak et', 'Yan yana çalışınca laf kendiliğinden açılır.', '{who} artık bir iş tutuyor; ilk gün iki kez güldü.', { requires: 'slot' }),
      o('bench', 'Sofraya bir sandalye ayır', 'Zorlamadan, sırası gelince konuşur.', 'Sofrada {other} yer açtı. {who} az konuştu ama kaldı.', { default: true }),
    ],
    self: 'bench', selfText: '{who} akşam ateşinin başına kendi taburesiyle gidip oturdu.',
  },
  path: {
    name: 'Elim Başka İşe Yatkın', icon: 'axe',
    text: '{who2} kendi işini sürdürsün istiyor; {who} {craft} diyor.',
    say: {
      default: '{who2:gen} işi güzel ama elim {craft} istiyor.',
      introvert: '{who2:acc} kırmak istemem. Ama {craft} beni çağırıyor.',
      social: '{Craft} öyle eğlenceli ki! {who2} "ocak" diyor, gülüyorum.',
      grumpy: '{Craft} ustası olacağım. {who2} anlamak istemiyor.',
    },
    other: {
      default: 'Bizim {trade} ocağı sönmesin istiyorum, hepsi bu.',
      grumpy: 'Boş heves! Ocak hazır dururken nereye?',
      elder: 'Ellerim yoruluyor; bu ocağı kime bırakayım?',
      social: 'Yanımda olsun isterim. Birlikte çalışmak ne güzel olurdu!',
    },
    opts: [
      o('own', 'Gönlündeki işe çırak olsun', ['{who2} bunu zor sindirir.', '{who2} söylenir ama destekler.'], '{who}, {craft} çırağı oldu. {who2} kapıdan gizlice baktı.', { bad: '{who} gönlündeki işe başladı; {who2} sofrada hiç konuşmadı.', requires: 'enroll' }),
      o('family', 'Bir mevsim aile ocağında dene', ['{who} sevmediği işte pek sabırlı değil.', '{who} denemekten kaçmaz.'], '{who} ailenin ocağına girdi; {who2:gen} yüzü güldü.', { bad: '{who} ocağa girdi ama gözü hep öteki işte kaldı.', requires: 'family' }),
      o('week', 'İkisini de sırayla dene', 'İkişer gün iki işte çalışır; eli hangisine yatkınsa orada kalır.', 'İki gün bir işte, iki gün ötekinde. Sonunda {who} kendi seçecek.', { default: true }),
    ],
    self: 'week', selfText: '{who} iki tezgâhın arasında mekik dokumaya başladı.',
  },
  crowded: {
    name: 'Bu Ev Bize Dar', icon: 'bundle',
    text: '{who:gen} evi tıklım tıklım; kasabada boş bir yatak var.',
    say: {
      default: 'Tencereyi ayakta karıştırıyorum. Evde adım atacak yer yok.',
      grumpy: 'Gece biri ayağıma basmadan uyuyamıyorum. Yeter!',
      introvert: 'Bir köşem olsa... Kalabalıkta kendimi kaybediyorum.',
      social: 'Evimiz şen ama yatağımda başkasının çorabı var!',
      elder: 'Dizlerim için bir yatak, bir de sessizlik isterim.',
    },
    opts: [
      o('move', 'Boş yataklı eve taşınsın', ['{who} alıştığı köşeyi özleyebilir.', '{who} yeni kapıya çabuk alışır.'], '{who} yeni evine yerleşti; eski ev bir nefes aldı.', { bad: '{who} taşındı ama akşamları eski evin eşiğinde oturuyor.', requires: 'bed' }),
      o('fix', 'Evi düzenle: sedir ve perde', 'Yer açılmaz ama herkes birkaç gün daha rahat eder.', 'Perde çekildi, sedir kuruldu. Herkesin bir köşesi oldu.', { cost: { wood: 20 } }),
      o('wait', 'Bir süre daha idare edin', 'Sıkışık geçer; yakında belki bir çare bulunur.', '"İdare ederiz," dedi ve çorapları raflara dizdi.', { default: true }),
    ],
    self: 'wait', selfText: '{who} tabureleri üst üste dizdi; ev bir parmak ferahladı.',
  },
  pup: {
    name: 'Cebimdeki Sır', icon: 'paw',
    text: '{who} ormanda bir yavru bulup saklamış. Bakmak istiyor.',
    say: {
      child: 'Adını bile koydum: {pet}. Lütfen bizde kalsın!',
      introvert: 'Kimseye söylemedim... {pet} çok küçük, üşüyor.',
      social: '{pet} burnumu yaladı! Bu "bizimle kal" demek!',
      grumpy: '{pet} benim. Ben buldum, ben bakarım!',
    },
    other: {
      default: 'Bakacak vakti kim bulacak, onu soruyorum.',
      grumpy: 'Evde bir tek yaramaz yetmiyor muydu?',
      social: 'Gözlerine bak... Ben de dayanamam galiba.',
      elder: 'Yavru dediğin büyür, sorumluluk da büyür.',
    },
    opts: [
      o('keep', 'Evde sen bak', ['Yavrular gece ağlar, evin sabrı ölçülür.', '{who} söz verirse tutar gibi.'], '{pet} artık evde kalıyor; {who} sabah ilk iş mama kabını dolduruyor.', { bad: '{pet} bütün gece ağladı; ev sabaha dek nöbet tuttu.' }),
      o('town', 'Kasabanın olsun, herkes baksın', 'Herkesin {pet} olur; {who} paylaşmayı öğrenir.', '{pet} meydanın yeni sakini oldu; bakım sırası listesi asıldı.', { default: true }),
      o('forest', 'Annesine geri götürelim', ['{who} ayrılığa pek hazır görünmüyor.', '{who} ormanın dilinden anlar.'], 'Yavru annesine kavuştu; {who} uzun uzun el salladı.', { bad: 'Yavruyu bıraktık; {who} yol boyunca burnunu çekti.' }),
    ],
    self: 'town', selfText: '{pet} kendi başına meydana çıktı; kasaba onu sahiplendi.',
  },
  purse: {
    name: 'Kesem Boş', icon: 'purse', private: true,
    text: '{who:gen} kesesi boşalmış; dostu {who2:dat} söylemeye utanıyor.',
    say: {
      default: 'Kesemde ses yok. {who2:abl} istemeye yüzüm tutmuyor.',
      introvert: 'Bunu kimse duymasın... Bu ay iyice sıkıştım.',
      social: 'Gülüyorum ama kesemden rüzgâr esiyor. Aramızda kalsın.',
      grumpy: 'Kimseden bir şey istemem. Ama ekmek de bedava değil.',
      elder: 'Bu yaşta el açmak zor. Bir yolunu bilirsin belki.',
    },
    opts: [
      o('tell', 'Dostuna usulca sen çıtlat', ['{who} bunu başkasından duymasını istemeyebilir.', '{who2} sorulmadan verenlerden.'], '{who2} akşam kapıya bir kese bıraktı: "Ben de zor günler gördüm."', { bad: '{who2} verdi; {who} aldı ama gözlerini kaçırdı.' }),
      o('job', 'Akşamları kasaba işi ver', 'Alın teriyle kazanır; yorulur ama başı dik kalır.', '{who} iki akşam çit onardı; kese yeniden şıkırdadı.', { cost: { gold: 15 } }),
      o('loan', 'Kasadan küçük bir borç ver', 'Sır kalır; vakti gelince geri öder.', 'Kasadan küçük bir kese çıktı. {who} "Harmanda öderim" dedi.', { cost: { gold: 20 }, default: true }),
    ],
    self: 'job', selfText: '{who} sabah erkenden odun taşıyıp kesesini kendisi doldurdu.',
  },
  soup: {
    name: 'En İyi Çorba Kimin?', icon: 'food',
    text: '{who} ile {who2} çorba iddiasına girmiş; hakem sensin.',
    say: {
      default: 'Benim çorbam meşhurdur. Bir kaşık al, anlarsın.',
      grumpy: '{who2:gen} çorbası su gibi. Benimkisi çorba!',
      social: 'Gel gel, kâse sıcak! Ama benimki daha lezzetli.',
      elder: 'Kırk yıllık tarif bu. Yarışmak bile ayıp ona.',
      introvert: 'İddiayı ben açmadım... ama çorbam güzeldir.',
    },
    other: {
      default: 'Onunkinin biberi az. Ben tam kararında yaparım.',
      grumpy: 'Hakemmiş! Dilin varsa doğruyu söyle.',
      social: 'Hangisi seçilirse seçilsin, ikinciye de kaşık var!',
      elder: 'Annemden öğrendim bunu. Tadan bilir.',
      introvert: 'Ben sadece tadına bak istiyorum, o kadar.',
    },
    opts: [
      o('a', '{who:gen} çorbası', ['{who2} yenilgiyi kolay yutmaz.', '{who2} gülüp geçecek biri.'], '{who} kazandı; {who2} tarifi istedi, ikisi güldü.', { bad: '{who} kazandı; {who2} tencereyi kapatıp söylendi.' }),
      o('b', '{who2:gen} çorbası', ['{who} yenilgiyi kolay yutmaz.', '{who} gülüp geçecek biri.'], '{who2} kazandı; {who} "bir dahakine" deyip kepçeyi verdi.', { bad: '{who2} kazandı; {who} kazanını alıp somurttu.' }),
      o('both', 'İkisi bir kazanda pişirsin', ['Birinciliğe oynayanlar ortaklığı sevmeyebilir.', 'İki kepçe bir kazanda iyi anlaşır.'], 'Tek kazanda iki tarif: kasaba tadına bayıldı.', { bad: '"Hakem kaçtı!" diye söylendiler; çorba yine de güzel oldu.', default: true }),
    ],
    self: 'both', selfText: '{who} ile {who2} kazanları yan yana kurdu; tadan herkes iki kase içti.',
  },
  retired: {
    name: 'Bir İşe Yaramak', icon: 'book',
    text: '{who} işten el çekti; günleri uzuyor, kendini fazla sanıyor.',
    say: {
      elder: 'Sabah kalkıyorum, yapacak işim yok. Boş tencere gibiyim.',
      social: 'Otur otur, gözüm yollarda. Bana bir iş ver, koşayım!',
      grumpy: 'Beni köşeye koydunuz. Daha ölmedim ben!',
      introvert: 'Yük olmak istemem. Ama günler çok uzun geliyor.',
    },
    opts: [
      o('tales', 'Akşamları masal anlatsın', ['Kalabalığa anlatmak {who:acc} çekindirebilir.', '{who} anlattıkça açılır.'], '{Kids} halka oldu; {who} üç masal anlattı, sesi kısıldı.', { bad: '{who} masalın ortasında sustu: "Sonunu unuttum."' }),
      o('garden', 'Bahçede bir köşe senin', ['Dizleri eğilmeyi pek sevmiyor.', 'Toprakla arası iyi görünüyor.'], '{who} bir fidan dikti, adını koydu; her sabah suluyor.', { bad: '{who} bir sıra ekti, belini tuttu: "Toprak uzakta kalmış."' }),
      o('teach', 'Gençlere ustalığını göstersin', 'Öğretmek yorar ama insanı ayakta tutar.', 'Gençler toplandı; {who} "önce dinle" diye başladı.', { default: true }),
    ],
    self: 'teach', selfText: '{who} bankta oturup gelip geçene iş öğretmeye başladı.',
  },
};

export const TROUBLE_KEYS = Object.keys(TROUBLES);

export const TROUBLE_TEXT = {
  viewsTitle: 'Anlatıyor',
  card: (name) => `${name} seninle konuşmak istiyor.`,
  again: (name) => `${name} dün seni bulamadı, yine meydanda bekliyor.`,
  listen: 'Dinle',
  waiting: 'Meydanda seni bekliyor',
  coming: 'Seninle konuşmaya geliyor',
  journal: (name, label) => `${name} derdini anlattı · ${label}`,
  memo: (title) => `"${title}" derdini seninle konuştu, iyi geldi`,
  memoBad: (title) => `"${title}" derdinde sözünü dinledi; biraz zor geldi`,
  selfMemo: (title) => `"${title}" derdini kendi çözdü`,
  noHelper: 'Yanına verilecek boşta bir genç yok',
  noBed: 'Boş yatak yok',
  noSlot: 'Boş iş yeri yok',
  noEnroll: 'Şu an çırak alacak yer yok',
};
