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
  shy: 40, // açılamayanın yakınlığı: gerçekten dost (üstüne en az ROMANCE.minFriendDays gün)
  shyFirstDay: 7, // yeni kasabanın ilk günlerinde aşk derdi açılmaz
  tiredAt: 60, // "günlerdir yorgun": öğleden sonra (tiredHour) enerjisi bunun altında...
  tiredHour: 14, // ...akşam yorgunluğu sayılmaz
  tiredDays: 2, // ...en az bu kadar gün üst üste
  tiredKeep: 8, // sayımda tutulan en yorgun kişi (kayıt küçük kalır)
  secretMax: 6, // özel derdi (aşk, para) en çok bu kadar kişi bilir: ikisi, aynı evdekiler, en yakın dostlar
  secretFriends: 2, // her birinin en yakın dost sayısı
  pupAge: 8, // yavru bulan çocuk konuşacak ve ormana gidecek yaşta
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
      o('tell', 'Sözünü sen ilet', ['{who2} böyle şeyi ilk ağızdan duymak ister gibi.', '{who2} açık sözü sever, lafı dolandırmaz.'], 'Sözü ilettin. {who2} gülümsedi: "Ben de bekliyordum."', { bad: 'Sözü ilettin; {who2} kızarıp kaldı: "Bunu ondan duymak isterdim."', soon: 'Sözü ilettin. {who2} gülümsedi: "Biraz daha tanışalım, olur mu?"' }),
      o('table', 'Aynı sofraya denk getir', ['{who2} sofrada herkesle konuşur, sıra zor gelir.', 'Sakin bir sofrada {who} belki açılır.'], 'Akşam sofrasında ikisinin yeri yan yana. Bakalım laf açılacak mı.', { bad: 'Sofrada yan yana oturacaklar; {who} şimdiden susup kaldı.' }),
      o('time', 'Zamana bırak', 'Acele etmez; kendi kendine açılır ya da açılmaz.', '"Haklısın," dedi. "Bu mevsim bitmeden belki."', { default: true }),
    ],
    self: 'time', selfText: '{who} sözünü içinde tutmaya karar verdi; belki bir gün.',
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
      o('quiet', 'Gece sessizlik rica et', ['{who2} uyarıya pek gelmez.', '{who2} güzelce istenince anlar gibi.'], '{who2} söz verdi: gece terlik giyecek, kapıların önünde dolaşmayacak.', { bad: '{who2} alındı: "Evimde de mi fısıldayacağım?" Selam kısaldı.' }),
      o('move', 'Yatakları ayrı evlere taşı', ['İkisi can dost; ayrılmak koyabilir.', 'İkisi de kendi köşesine razı görünüyor.'], '{who} yatağını yeni eve taşıdı.', { bad: '{who} yatağını yeni eve taşıdı; gözü eski pencerede kaldı.', requires: 'bed' }),
      o('walk', 'Gece yürüyüşüne bir yol çiz', '{who2} birkaç gece uzağa yürür; kapı daha az gıcırdar.', '{who2} gece yürüyüşünü uzağa taşıyacağına söz verdi.', { default: true }),
    ],
    self: 'walk', selfText: '{who} ile {who2} şimdilik idare etmeye karar verdi.',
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
      o('rest', 'Yarın dinlen, karar bu', ['{who} boş durunca huzursuzlanır.', 'Bir günlük mola {who:dat} iyi gelecek gibi.'], '{who} yarın işe gitmeyecek, söz.', { bad: '"Olur," dedi {who}; ama gözü yine işinde.' }),
      o('help', 'Yanına bir çırak ver', 'Genç bir el yükü böler; {who:da} öğretmiş olur.', '{other} artık {who:gen} yanında çırak.', { requires: 'helper' }),
      o('supper', 'Akşam sofrasını sen kur', 'Birkaç akşam işi vaktinde bırakıp sofraya oturur.', '{who} akşam sofrasına oturacağına söz verdi.', { default: true }),
    ],
    self: 'supper', selfText: '{who} "biraz yavaşlarım" dedi, işine döndü.',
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
      o('host', 'Bir komşu kasabayı gezdirsin', ['Uzun bir gezi {who:acc} yorabilir.', '{who} lafı seven bir rehberle açılır.'], '{other} {who:acc} gezdirmeye söz verdi.', { bad: '{other} gezdirmeye söz verdi; {who} biraz çekingen.' }),
      o('work', 'Bir işe ortak et', 'Yan yana çalışınca laf kendiliğinden açılır.', '{who} işe yazıldı.', { requires: 'slot' }),
      o('bench', 'Sofraya bir sandalye ayır', 'Zorlamadan, sırası gelince konuşur.', '{other} sofrada ona yer açacağını söyledi.', { default: true }),
    ],
    self: 'bench', selfText: '{who} "akşamları ateş başına giderim belki" dedi.',
  },
  path: {
    name: 'Elim Başka İşe Yatkın', icon: 'axe',
    text: '{who2} kendi işini sürdürsün istiyor; {who} {craft} diyor.',
    say: {
      default: 'Bizimkilerin işi güzel ama elim {craft} istiyor.',
      introvert: 'Bizimkileri kırmak istemem. Ama {craft} beni çağırıyor.',
      social: '{Craft} öyle eğlenceli ki! Bizimkiler "ocak" diyor, gülüyorum.',
      grumpy: '{Craft} ustası olacağım. Bizimkiler anlamak istemiyor.',
    },
    other: {
      default: 'Bizim {trade} ocağı sönmesin istiyorum, hepsi bu.',
      grumpy: 'Boş heves! Ocak hazır dururken nereye?',
      elder: 'Ellerim yoruluyor; bu ocağı kime bırakayım?',
      social: 'Yanımda olsun isterim. Birlikte çalışmak ne güzel olurdu!',
    },
    opts: [
      o('own', 'Gönlündeki işe çırak olsun', ['{who2} bunu zor sindirir.', '{who2} söylenir ama destekler.'], '{who}, {craft} çırağı oldu.', { bad: '{who}, {craft} çırağı oldu. "{who2} ne der?" diye mırıldandı.', requires: 'enroll' }),
      o('family', 'Bir mevsim aile ocağında dene', ['{who} sevmediği işte pek sabırlı değil.', '{who} denemekten kaçmaz.'], '{who} bir mevsim için aile ocağına girdi.', { bad: '{who} bir mevsim için aile ocağına girdi; yüzünde heves az.', requires: 'family' }),
      o('week', 'İkisini de sırayla dene', 'İkişer gün iki işte çalışır; eli hangisine yatkınsa orada kalır.', 'İki gün bir işte, iki gün ötekinde. Sonunda {who} kendi seçecek.', { default: true }),
    ],
    self: 'week', selfText: '{who} iki işi de aklında tartmaya devam ediyor.',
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
      o('move', 'Boş yataklı eve taşınsın', ['{who} alıştığı köşeyi özleyebilir.', '{who} yeni kapıya çabuk alışır.'], '{who} yeni evine taşındı.', { bad: '{who} yeni evine taşındı; eski kapıya dönüp dönüp baktı.', requires: 'bed' }),
      o('fix', 'Evi düzenle: sedir ve perde', 'Yer açılmaz ama herkes birkaç gün daha rahat eder.', '20 odun eve gitti; sedirle perde kuruluyor.', { cost: { wood: 20 } }),
      o('wait', 'Bir süre daha idare edin', 'Sıkışık geçer; yakında belki bir çare bulunur.', '"İdare ederiz," dedi {who}.', { default: true }),
    ],
    self: 'wait', selfText: '{who} "idare ederiz" dedi.',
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
      o('keep', 'Evde sen bak', ['Yavrular gece ağlar, evin sabrı ölçülür.', '{who} söz verirse tutar gibi.'], '{pet} bu gece sizin evde. Bakalım nasıl geçecek.', { bad: '{pet} bu gece sizin evde. Pek huzursuz görünüyor.' }),
      o('town', 'Kasabanın olsun, herkes baksın', 'Herkesin {pet} olur; {who} paylaşmayı öğrenir.', '{pet} artık kasabanın. Herkes sırayla bakacak.', { default: true }),
      o('forest', 'Annesine geri götürelim', ['{who} ayrılığa pek hazır görünmüyor.', '{who} ormanın dilinden anlar.'], '{who} yavruyu annesine götürmeye razı oldu.', { bad: '{who} götürmeye razı oldu ama yüzü asıldı.' }),
    ],
    self: 'town', selfText: '{pet} artık kasabanın; herkes göz kulak olacak.',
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
      o('tell', 'Dostuna usulca sen çıtlat', ['{who} bunu başkasından duymasını istemeyebilir.', '{who2} sorulmadan verenlerden.'], '{who2:dat} usulca çıtlattın.', { bad: '{who2:dat} çıtlattın; {who} kulaklarına kadar kızardı.' }),
      o('job', 'Akşamları kasaba işi ver', 'Alın teriyle kazanır; yorulur ama başı dik kalır.', '{who} iki akşam kasaba işinde çalışacak; kazancını iş bitince alacak.', { cost: { gold: 15 } }),
      o('loan', 'Kasadan küçük bir borç ver', 'Sır kalır; vakti gelince geri öder.', 'Kasadan küçük bir kese çıktı. {who} "Elime geçince öderim" dedi.', { cost: { gold: 20 }, default: true, secret: true }),
    ],
    self: 'job', selfText: '{who} kendi işini kendi gördü; kesesine birkaç akçe girdi.',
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
      o('a', '{who:gen} çorbası', ['{who2} yenilgiyi kolay yutmaz.', '{who2} gülüp geçecek biri.'], 'Hakem kararını verdi: {who:gen} çorbası!', { bad: 'Hakem kararını verdi: {who:gen} çorbası! {who2} kaşını çattı.' }),
      o('b', '{who2:gen} çorbası', ['{who} yenilgiyi kolay yutmaz.', '{who} gülüp geçecek biri.'], 'Hakem kararını verdi: {who2:gen} çorbası!', { bad: 'Hakem kararını verdi: {who2:gen} çorbası! {who} kaşını çattı.' }),
      o('both', 'İkisi bir kazanda pişirsin', ['Birinciliğe oynayanlar ortaklığı sevmeyebilir.', 'İki kepçe bir kazanda iyi anlaşır.'], 'İkisi bir kazanda pişirecek.', { bad: 'İkisi bir kazanda pişirecek; ikisi de omuz silkti.', default: true }),
    ],
    self: 'both', selfText: '{who} ile {who2} iddiayı kendi aralarında sürdürmeye karar verdi.',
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
      o('tales', 'Akşamları masal anlatsın', ['Kalabalığa anlatmak {who:acc} çekindirebilir.', '{who} anlattıkça açılır.'], '{who} masal anlatmaya razı oldu; dinleyenler akşamı bekliyor.', { bad: '{who} razı oldu; "ya unutursam" diye mırıldandı.' }),
      o('garden', 'Bahçede bir köşe senin', ['Dizleri eğilmeyi pek sevmiyor.', 'Toprakla arası iyi görünüyor.'], '{who} gülümsedi: "Toprağa el atalım bakalım."', { bad: '{who} "toprak uzak" diye söylense de razı oldu.' }),
      o('teach', 'Gençlere ustalığını göstersin', 'Öğretmek yorar ama insanı ayakta tutar.', '{who} gençleri toplayacağını söyledi.', { default: true, noYoung: { label: 'Komşulara ustalığını göstersin', ok: '{who} komşuları toplayacağını söyledi.' } }),
    ],
    self: 'teach', selfText: '{who} "bir işe yararım elbet" deyip bankta oturmayı sürdürdü.',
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
