// (55) Konu ailesi 4: Üçüncü kişi (7 konu).
// YALNIZCA gerçek, kasabada yaşayan/olmuş olaylar ve iyi niyetli, sıcak sözler.

export const THIRD_TOPICS = [
  {
    id: 'third_baker_cook',
    family: 'third',
    tone: 'warm',
    open: [
      { t: '{gen} ekmeği bugün bir başkaydı.', req: 'bakery', tag: 'bread' },
      { t: '{who} bugün mutfakta harika iş çıkarmış.', tag: 'cook' },
      { t: '{gen} pişirdiği koku bütün sokağı sardı.', tag: 'smell' },
    ],
    reply: {
      grumpy: [
        'Doğruya doğru, elinin lezzeti var.',
        { t: 'Pek övmem ama ekmeği güzel olmuş.', tags: ['bread'] },
      ],
      introvert: ['Ben de kokusunu aldım, çok hoştu.', 'Eline sağlık, herkes memnun kalmış.'],
      cheerful: [
        { t: 'Sıcak sıcak kaptım bir tane, enfesti!', tags: ['bread'] },
        'Bir de türkü mırıldanarak pişiriyormuş!',
      ],
      glutton: [
        { t: 'İki dilim yedim, üçüncüyü zor tuttum!', tags: ['bread'] },
        'Aklıma düşürdün, şimdi acıktım yine!',
      ],
      ambitious: ['İşini böyle özenle yapan kazanır.', 'Kalite dediğin budur işte.'],
      natureLover: [
        { t: 'Taze tahıl kokusu tarlayı hatırlatır.', tags: ['bread'] },
        'Toprağın bereketi ellerinde can bulmuş.',
      ],
      elder: [
        { t: 'Ekmeğe sevgi katanın sofrası bereketli.', tags: ['bread'] },
        { t: 'Eskiden de böyle kokardı fırınlar.', req: 'bakery' },
        'Yemeğe sevgi katanın sofrası bereketli.',
      ],
      child: [
        { t: 'Kenarından çıtır yerini bana verir mi?', tags: ['bread'] },
        { t: 'Fırın çok mu sıcak oluyor içinde?', req: 'bakery' },
        'Tadı çok mu güzelmiş, ben de yer miyim?',
      ],
      default: ['Gerçekten öyle, herkes çok beğendi.', 'Ellerine sağlık, kasabamız şanslı.'],
    },
    follow: [
      'Yarın görünce teşekkür edeceğim kendisine.',
      'Böyle ustalar olunca sofralar şenleniyor.',
      'İnsanın morali taze yemekle bile düzelir.',
    ],
    react: [
      'Benim selamımı da söyle mutlaka.',
      'Emeğinin karşılığını bulsun hep.',
      'Yarın ben de uğrayayım erkenden.',
    ],
  },
  {
    id: 'third_masterwork',
    family: 'third',
    tone: 'proud',
    open: [
      { t: '{item} herkesi hayran bıraktı!', req: 'hasItem' },
      '{who} şahane bir eser çıkarmış, duydun mu?',
      '{gen} el işçiliği herkesi hayran bıraktı.',
    ],
    reply: {
      grumpy: ['Gördüm, kusur aradım ama bulamadım.', 'Eh, usta dediğin böyle olur işte.'],
      introvert: ['Sessizce inceledim, gerçekten zarif.', 'Büyük sabır istemiş belli ki.'],
      cheerful: ['Gözlerim kamaştı, alkışladım resmen!', 'Kasabamızın adı yürür bu eserle!'],
      glutton: ['Kutlamaya bir tepsi tatlı hak etti!', 'Baktıkça içim açıldı, çay koyalım!'],
      ambitious: ['Müthiş iş, bana da ilham verdi!', 'Bizim atölyeden de böyle işler çıkmalı.'],
      natureLover: ['Doğal çizgileri var, göze çok hoş.', 'İnce işçilik çiçek yaprağı gibi duruyor.'],
      elder: ['Zanaat ölmedi, böyle ellerde yaşıyor.', 'Gençlere güzel örnek oldu ne mutlu.'],
      child: ['O eseri yakından görebilir miyim?', 'Çok mu uzun sürmüş yapması?'],
      default: ['Gördüm, gerçekten harika olmuş.', 'Helal olsun, büyük yetenek var onda.'],
    },
    follow: [
      'Kasabanın en gözde işi oldu bu eser.',
      'Kendisi de çok mütevazı, hiç böbürlenmiyor.',
      'Ustalarımızla gurur duyuyoruz doğrusu.',
    ],
    react: [
      'Haklısın, kıymetini bilmek gerek.',
      'Ellerine sağlık, nicelerini yapsın.',
      'Böyle haberler insanı sevindiriyor.',
    ],
  },
  {
    id: 'third_newlyweds',
    family: 'third',
    tone: 'warm',
    open: [
      '{who} ile {other} ne güzel yakışıyor.',
      '{who} ve {other} hep gülerek geziyorlar.',
      '{who} ile {gen2} yuvası pek huzurluymuş.',
    ],
    reply: {
      grumpy: ['İyi geçinsinler de, nazar değmesin.', 'Örnek oldular herkese, iyi insanlar.'],
      introvert: ['Çok uyumlular, sevindim onlara.', 'Huzurlu bir çift olmuşlar gerçekten.'],
      cheerful: [
        { t: 'Düğünleri de şenlik gibiydi zaten!', req: 'recentWed' },
        'Her gördüğümde yüzüm gülüyor!',
      ],
      glutton: [
        'Evinin önünden hep güzel yemek kokuyor!',
        { t: 'Düğün sofrasının tadı hâlâ damağımda.', req: 'recentWed' },
      ],
      ambitious: ['İki güçlü insan birleşince ev büyür.', 'Birlikte çok güzel işler başarırlar.'],
      natureLover: [
        { t: 'Çardakta otururken tabloya benziyorlar.', req: 'gazebo' },
        'İki kumru gibi, pek hoş bir görüntü.',
      ],
      elder: ['Ömür boyu el ele yürüsünler inşallah.', 'Sağlam yuvalar kasabanın geleceğidir.'],
      child: [
        'Onların da bebekleri olacak mı?',
        { t: 'Düğünde konfeti atmıştık, çok güzeldi!', req: 'recentWed' },
      ],
      default: ['Mutlulukları daim olsun, çok tatlılar.', 'İkisi de iyi insanlar, hak ettiler.'],
    },
    follow: [
      'Komşular da onları çok seviyor.',
      'Böyle güzel yuvalar çoğalsın burada.',
      'İnsanın içi ısınıyor onları görünce.',
    ],
    react: [
      'Aynen öyle, hep mutlu olsunlar.',
      'Darısı tüm sevenlerin başına.',
      'Güzel haberler hep böyle gelsin.',
    ],
  },
  {
    id: 'third_healer',
    family: 'third',
    tone: 'gentle',
    open: [
      { t: '{who} şifacı kulübesinde çok koşturuyor.', req: 'healer' },
      '{gen} otları herkesi hemen toparlıyor.',
      '{who} olmasa hastalıkta hâlimiz zordu.',
    ],
    reply: {
      grumpy: ['İksiri acı ama işini iyi biliyor.', 'Hakkı ödenmez, lafım yok ona.'],
      introvert: ['Sessizce herkese yetişiyor, sağ olsun.', 'Çok şefkatli, güler yüzlü biri.'],
      cheerful: ['Kasabanın meleği gibi valla, var olsun!', 'Bir gülüşü bile yarı şifa zaten!'],
      glutton: ['Ona da sıcak bir yemek götürmek lazım.', 'O kadar emek verene börek ikram edilir.'],
      ambitious: ['Bilgisini hep artırıyor, takdir ettim.', 'Şifacılık en hayati meslek burada.'],
      natureLover: ['Ormandaki her otun dilinden anlıyor.', 'Doğanın şifasını ne güzel kullanıyor.'],
      elder: ['Eski hekimler gibi eli hafif, bereketli.', 'Allah razı olsun, başımızdan eksik olmasın.'],
      child: ['Şifalı otları ormanda nasıl buluyor?', 'Bana da yaprakların adını öğretir mi?'],
      default: ['Gerçekten büyük emek, sağ olsun.', 'Herkese yetişiyor, gönlü çok güzel.'],
    },
    follow: [
      'Bir gün ot toplamaya yardım etmeli.',
      'Yüzünde hiç şikâyet görmedim bugüne dek.',
      'Kasabanın gönlü rahat onun sayesinde.',
    ],
    react: [
      'Çok haklısın, kıymetini bilelim.',
      'Ellerine sağlık, hep dinç kalsın.',
      'Gördüğümde teşekkür edeceğim ben de.',
    ],
  },
  {
    id: 'third_elder',
    family: 'third',
    tone: 'gentle',
    open: [
      '{who} yine gençlere güzel öğütler vermiş.',
      '{gen} hikâyelerini dinlemek pek keyifli.',
      '{who} bu kasabanın hafızası gibi valla.',
    ],
    reply: {
      grumpy: ['Bazen uzun anlatır ama hep doğru söyler.', 'Saygımız sonsuz, çok görmüş geçirmiş.'],
      introvert: ['Sakin sesi insanı dinlendiriyor.', 'Yanında oturup dinlemeyi severim.'],
      cheerful: ['Hem bilge hem de ince esprileri var!', 'Bir gün bütün anılarını yazalım!'],
      glutton: ['Sohbetinin yanında çay da demli olur.', 'Eski ziyafetleri anlatınca acıkıyorum!'],
      ambitious: ['Tecrübeden faydalanmak akıllıca iş.', 'O bilgiyi gençlere aktarması paha biçilmez.'],
      natureLover: ['Ulu çınar gibi gölgesinde dinleniyoruz.', 'Eski mevsimleri hep ondan öğreniriz.'],
      elder: ['Bizim kuşağın sözü hâlâ dinleniyor, ne hoş.', 'Sağ olsun, hepimiz birbirimize destek.'],
      child: ['Eskiden burada büyük ağaçlar mı varmış?', 'Bana da masal anlatır mı acaba?'],
      default: ['Çok kıymetli biri, uzun ömürlü olsun.', 'Saygı duyuyorum, her sözü yerinde.'],
    },
    follow: [
      { t: 'Akşam ateş başında denk gelirsek dinleriz.', req: 'campfire' },
      'Büyükler olunca kasaba daha köklü duruyor.',
      'Hal hatır sormayı eksik etmeyelim.',
    ],
    react: [
      'Kesinlikle, yarın bir uğrarım yanına.',
      'Sağlığı hep yerinde olsun.',
      'İyi ki aramızda, başımızın tacı.',
    ],
  },
  {
    id: 'third_new_child',
    family: 'third',
    tone: 'warm',
    open: [
      'Küçük {who} ne çabuk boy attı öyle!',
      { t: '{acc} meydanda oynarken gördüm, neşeli.', req: 'noRain' },
      '{who} büyüyüp kasabaya renk katıyor.',
    ],
    reply: {
      grumpy: ['Gürültü yapıyorlar ama neşesi güzel.', 'İyi büyüsün, sağlıklı olsun yeter.'],
      introvert: ['Çok tatlı bir çocuk, gülüşü sıcak.', 'İzlemek bile insanın içini açıyor.'],
      cheerful: ['Kahkahası bütün meydanı dolduruyor!', 'Yakında hepimizi koşuda geçer o!'],
      glutton: ['Elinde hep meyveyle koşturuyor, afiyet!', 'Sağlıklı besleniyor belli, maşallah.'],
      ambitious: ['İleride harika bir usta yetişecek!', 'Yeni kuşak çok parlak geliyor.'],
      natureLover: [
        { t: 'Kelebek peşinde koşarken gördüm onu.', req: ['noWinter', 'noRain'] },
        { t: 'Çiçeklerin arasında ne güzel oynuyor.', req: ['noWinter', 'noRain'] },
        'Doğada büyüyen çocuk hep dinç olur.',
      ],
      elder: ['Çocuk sesi olmayan yer soğuk olur.', 'Geleceğimiz onlar, gözümüz gibi bakalım.'],
      child: ['{who} benim arkadaşım, hep oynarız!', 'Az önce yakalamaca oynadık onunla!'],
      default: ['Maşallah, çok sevimli büyüyor.', 'Ailesinin de gözü aydın, ne güzel.'],
    },
    follow: [
      'Kasabada çocuklar güvendeyken içimiz rahat.',
      'Birkaç yıla çıraklık bile konuşuruz.',
      'Böyle canlı bir kasaba kurduk şükür.',
    ],
    react: [
      'Öyle gerçekten, bahtı açık olsun.',
      'Hep böyle neşeyle büyüsünler.',
      'İnsana umut veriyor onları görmek.',
    ],
  },
  {
    id: 'third_pet_friend',
    family: 'third',
    tone: 'warm',
    open: [
      { t: '{who} yine {gen2} başını okşuyordu.', tag: 'pet' },
      { t: '{other} hep {gen} peşinde dolanıyor.', tag: 'pet' },
      { t: '{who} hayvanlara pek şefkatli davranıyor.', tag: 'general' },
    ],
    reply: {
      grumpy: [
        { t: 'İyi anlaşıyorlar, zararı yok kimseye.', tags: ['pet'] },
        'Şımartıyor biraz ama tatlı görüntü.',
      ],
      introvert: ['Hayvanlar iyi insanı hemen tanır.', 'Çok sıcak bir manzara gerçekten.'],
      cheerful: [
        { t: 'İkisi ayrılmaz ikili oldu resmen!', tags: ['pet'] },
        'Görenin yüzü hemen gülüyor valla!',
      ],
      glutton: [
        { t: 'Cebinde kesin lokma taşıyordur onun için!', tags: ['pet'] },
        'Hayvan karnı doyuranın eli bereketli.',
      ],
      ambitious: ['Merhametli kasaba her zaman büyür.', 'Küçük dostlarımıza iyi bakmak yakışır.'],
      natureLover: ['Doğayla gönül bağı kurmak budur işte.', 'Hayvanların huzuru sokağa da yansıyor.'],
      elder: ['Dilsiz cana merhamet büyük erdemdir.', 'Eskiden beri hayvanlı sokak bereketlidir.'],
      child: [
        { t: 'Ben de gidip başını okşayabilir miyim?', tags: ['pet'] },
        { t: 'Beni görünce de kuyruk sallıyor mu?', tags: ['pet'] },
        'Hayvanları ben de çok seviyorum!',
      ],
      default: [
        { t: 'Çok hoşuma gidiyor onları öyle görmek.', tags: ['pet'] },
        'Gönlü güzel biri gerçekten.',
      ],
    },
    follow: [
      { t: 'Geçen gün kapısının önünde uyuyormuş.', tags: ['pet'] },
      { t: 'Kasabanın maskotu oldu artık.', tags: ['pet'] },
      'Böyle küçük şeyler günü güzelleştiriyor.',
    ],
    react: [
      'Aynen öyle, hiç eksilmesin bu sıcaklık.',
      'Bir dahakine ben de biraz süt koyarım.',
      'Ne güzel komşularımız var.',
    ],
  },
];
