// (56) Mahalle Hayatı söz havuzu: her söz en çok 45 harf, sıcak ve hafif mizahi Türkçe.
// Tekrar süzgecinden (SpeechFilter) geçer; aynı cümle günde kasabada en çok 2 kez söylenir.

export const MAHALLE_LINES = {
  kids_hopscotch: {
    gather: [
      'Tebeşiri getirdim, seksek çizelim!',
      'İlk taş benden, çizgiye basmak yok!',
      'Gelin çocuklar, meydanda seksek var!',
      'Taşımı buldum, sıraya geçin bakalım!',
    ],
    main: [
      'Bir, iki, üç... tek ayak üstünde!',
      'Çizgiye basmadım, gördünüz mü?!',
      'Sıra bende, sekize kadar atlarım!',
      'Hop hop, dengemi hiç bozmadım!',
      'Şu taşın şansına bak, tam karede!',
      'Aferin, bir tur daha dön bakalım!',
    ],
    close: [
      'Çok eğlenceliydi, yarın yine oynayalım!',
      'Ayaklarım yoruldu ama çok güldük!',
      'Tebeşir bitene kadar oynadık valla!',
      'Bir dahakine on kare çizeriz!',
    ],
    watcher: [
      'Ne güzel zıplıyorlar, çocukluk işte!',
      'Biz de eskiden akşama kadar oynardık.',
      'Düşmeyin ha, yavaş zıplayın çocuklar!',
    ],
    grumpy: [
      'Taşları yolun ortasına atmayın bari!',
      'Ayak altında zıplıyorlar... neyse, oynasınlar.',
    ],
  },
  kids_hide: {
    gather: [
      'Saklambaç oynayalım, ben sayıyorum!',
      'Herkes saklansın, gözümü kapadım!',
      'On, dokuz, sekiz... çabuk kaçın!',
      'Kimse bakmasın, güzel bir köşe bulalım!',
    ],
    main: [
      'Önüm arkam sağım solum sobe!',
      'Kıkırdamayın, sesinizi duyuyorum!',
      'Sobe! Seni orada gördüm işte!',
      'Şşt, beni hiç bulamayacak!',
      'Neredesiniz, az kaldı bulacağım!',
      'Haha, tam köşeden yakalandım!',
    ],
    close: [
      'Herkes sobelendi, süper oyundu!',
      'En iyi sen saklandın, vallahi bulamadım!',
      'Bir dahakine ben ebe olacağım!',
      'Nefes nefese kaldık ama çok güldük!',
    ],
    watcher: [
      'Şu köşede saklanıyor ama söylemeyeyim!',
      'Ne güzel gülüyorlar, kasabaya neşe geldi.',
    ],
    grumpy: [
      'Evimin dibine saklanmayın, ödüm koptu!',
      'Çalıları ezmeyin de ne oynarsanız oynayın.',
    ],
  },
  kids_tag: {
    gather: [
      'Yakalamaca! İlk ebe benim, kaçın!',
      'Kimse beni yakalayamaz, hodri meydan!',
      'Meydanda yakalamaca başlıyor, koşun!',
      'Hazır mısınız? Üç deyince kaçıyoruz!',
    ],
    main: [
      'Sobe! Şimdi ebe sensin, koş!',
      'Yetişemezsin ki, çok hızlıyım!',
      'Dön dön, arkandan geliyor!',
      'Az kaldı yakalayacaktım seni!',
      'Hah, dokundum, sıra sende!',
      'Koş koş, soluklanmak yok!',
    ],
    close: [
      'Uf, ne koştuk ama, nefesim kesildi!',
      'Süper yarıştı, yarın rövanş var!',
      'Kimse beni iki kez ebeleyemedi!',
      'Çok güldük, biraz su içelim!',
    ],
    watcher: [
      'Rüzgâr gibi koşuyorlar maşallah!',
      'Böyle koşuşturunca sokaklar şenleniyor.',
    ],
    grumpy: [
      'Yavaş koşun çocuklar, çarpacaksınız!',
      'Bana toslamayın da nerede koşarsanız koşun.',
    ],
  },
  kids_jumprope: {
    gather: [
      'İpi getirdim, kim çeviriyor?',
      'Hadi sıraya, ritim tutalım!',
      'İki kişi uçlardan tutsun, atlıyorum!',
      'Çabuk olun, ip atlama başlıyor!',
    ],
    main: [
      'Bir, iki, üç, dört... hiç takılmadım!',
      'Biraz daha hızlı çevirin bakalım!',
      'Hop! Tam zamanında zıpladım!',
      'Sıra değişsin, şimdi ben atlıyorum!',
      'Çifte zıplama yapayım mı, izleyin!',
      'Ritim hiç bozulmadı, harikayız!',
    ],
    close: [
      'On kere üst üste atladım, gördünüz mü?',
      'Kollarım yoruldu ama çok eğlenceliydi!',
      'Yarın daha uzun ip bulup oynayalım!',
      'Çok güzel oyundu, elinize sağlık!',
    ],
    watcher: [
      'Ne güzel ritim tutturmuşlar, alkış!',
      'Hiç takılmadan atlıyor, helal olsun!',
    ],
    grumpy: [
      'İpi ayağıma dolamayın da gerisi mühim değil.',
      'Şak şak ip sesi... ama iyi oynuyorlar.',
    ],
  },
  kids_kite: {
    gather: [
      'Hava tam uçurtmalık, koşalım!',
      'Uçurtmamın kuyruğunu bağladım, gelin!',
      'Rüzgârı yakalarsak buluta çıkar!',
      'İpi tut, şimdi koşup bırakıyorum!',
    ],
    main: [
      'Bakın bakın, ne kadar yükseldi!',
      'Rüzgârı yakaladı, dans ediyor havada!',
      'İpi biraz daha sal, iyice yükselsin!',
      'Kuyruğu ne güzel dalgalanıyor!',
      'Güneşe değecek neredeyse, yaşasın!',
      'Sırayla tutalım, çekmesi çok zevkli!',
    ],
    close: [
      'Yavaş yavaş saralım, ipi kopmasın!',
      'Bugün gökyüzü uçurtmamızla şenlendi!',
      'Rüzgâr çıktıkça yine uçururuz!',
      'Hiç ağaca takılmadan indirdik, süper!',
    ],
    watcher: [
      'Gökyüzünde ne hoş görünüyor uçurtma!',
      'İpi sıkı tut ufaklık, kaçmasın!',
    ],
    grumpy: [
      'Çatıma takmayın o uçurtmayı sakın!',
      'Gözünüz havada, önünüze de bakın biraz.',
    ],
  },
  kids_puddles: {
    gather: [
      'Yağmur dindi, koca birikinti olmuş!',
      'Kim daha büyük su sıçratacak, gelin!',
      'Çizmeleri giydim, doğru birikintiye!',
      'Bakın ne berrak gölet olmuş burada!',
    ],
    main: [
      'Şap şup! Her yer su oldu, yaşasın!',
      'Vay, ne yükseğe sıçrattın öyle!',
      'Bir, iki, üç... hep birlikte atlayalım!',
      'Su halkaları kocaman açıldı!',
      'Haha, burnuma kadar damla geldi!',
      'Sıra bende, kenara çekilin!',
    ],
    close: [
      'Ayakkabılar ıslandı ama değdi valla!',
      'Yağmur sonrası en güzel oyun bu!',
      'Eve gidip kurulanmadan gülelim biraz!',
      'Bir dahaki yağmurda yine buradayız!',
    ],
    watcher: [
      'Neşeyle sıçratıyorlar, çocuk olmak var!',
      'Su damlaları güneşte pırıl pırıl.',
    ],
    grumpy: [
      'Üstünüz başınız çamur olacak, yapmayın!',
      'Bana sıçratmayın ha! Çocuklar işte...',
    ],
  },
  kids_snow: {
    gather: [
      'Kar tutmuş! Kardan adam yapalım!',
      'Koca bir kartopu yuvarlayalım hele!',
      'Gelin çocuklar, en büyük kardan adam!',
      'Havuç burnu benden, karı toplayın!',
    ],
    main: [
      'Yuvarla yuvarla, gövdesi hazır oldu!',
      'Şimdi başını koyalım, şahane oldu!',
      'Dikkat! Kartopu geliyor, eğilin!',
      'Haha, tam omzundan yakaladım seni!',
      'Kardan adamımız bize gülümsüyor sanki!',
      'İki kartopu daha, savaş kızıştı!',
    ],
    close: [
      'Ellerimiz kızardı ama harika oldu!',
      'Kardan adamımız meydana çok yakıştı!',
      'Gidip sobanın başında ısınalım artık!',
      'Kışın en güzel günü bugün oldu!',
    ],
    watcher: [
      'Ne yakışıklı kardan adam yapmışlar!',
      'Kartopunu yumuşak atın çocuklar, gülün!',
    ],
    grumpy: [
      'Üşüteceksiniz karda! Eh, güzel olmuş.',
      'Bana kartopu gelmesin de ne yaparsanız!',
    ],
  },
  kids_story: {
    gather: [
      'Gelin çocuklar, size bir masal anlatayım.',
      'Oturun şöyle çevreme, kulak kesilin.',
      'Yaşasın, masal saati başlıyor!',
      'En sevdiğimiz masalı anlatır mısın?',
    ],
    main: [
      'Bir varmış bir yokmuş, bu vadide...',
      'Eski zamanlarda cesur bir tilki varmış...',
      'Aaa, sonra ne olmuş peki?!',
      'Peki o dev gerçekten iyi kalpli miymiş?',
      'Yolcu fenerini yakıp tepeyi aşmış...',
      'Masalın sonunda bütün köy sevinmiş!',
    ],
    close: [
      'Gökten üç elma düşmüş, biri sizlere!',
      'Çok güzeldi, yarın yenisini anlat!',
      'Masalımız burada biter, haydi oyuna.',
      'Bunu hiç unutmayacağım, sağ ol!',
    ],
    watcher: [
      'Ben bile kulak kesildim, ne tatlı ses.',
      'Çocuklar gözünü kırpmadan dinliyor.',
    ],
    grumpy: [
      'Ben bu masalın öteki sonunu bilirdim.',
      'Hımm, fena anlatmıyor doğrusu.',
    ],
  },

  neigh_porch_tea: {
    gather: [
      'Tabureleri kapın, çay demlendi!',
      'Buyurun komşular, demlik hazır.',
      'İki bardak çay iyi gelir şimdi.',
      'Şöyle kapı önüne oturalım hele.',
      'Güneş tam kapı önüne vuruyor.',
      'Çayın kokusu sokağa taştı valla.',
    ],
    main: [
      'Çay tam kıvamında olmuş, eline sağlık.',
      'İki soluklanınca günün yorgunluğu gitti.',
      'Mahallede kapı önü muhabbeti gibisi yok.',
      'Bir bardak daha doldurayım mı komşu?',
      'Esinti de tatlı, tam oturmalık hava.',
      'Şöyle hep birlikte oturmak ne güzel.',
      'Sıcak çay insana hemen can veriyor.',
      'Sokaktan geçenlere de selam olsun.',
    ],
    close: [
      'Eline sağlık, sohbet de çay da güzeldi.',
      'İyi geldi valla, yarın yine oturalım.',
      'Kalkalım bakalım, bereketli çaydı.',
      'Ağzına sağlık komşu, hoşça kalın.',
      'Güzel dinlendik, haydi kolay gelsin.',
      'Yine demleyelim, kapım hep açık.',
    ],
  },
  neigh_sweep: {
    gather: [
      'Şu kapı önünü bir süpürelim mi?',
      'Süpürgeyi kaptım, haydi başlayalım.',
      'İki elin sesi var, çabuk biter.',
      'Yapraklar birikmiş, bir el atalım.',
      'Sokağımız tertemiz dursun biraz.',
      'Ben şuradan alayım, sen buradan.',
    ],
    main: [
      'İki kişi tutunca hemen parladı yer!',
      'Bak şu köşede toz kalmış, alıvereyim.',
      'Birlikte yapınca iş bile keyifli.',
      'Şu taşlar açılınca ne ferah oldu.',
      'Kırıntıları kenara toplayalım bari.',
      'Süpürdükçe mahalle ne güzel açılıyor.',
      'Oh, mis gibi oldu kapı önümüz!',
      'Yorulmadan bitirdik sayılır valla.',
    ],
    close: [
      'Ellerimize sağlık, pırıl pırıl oldu!',
      'Tertemiz sokak, insanın içi açılıyor.',
      'Yardımın için sağ olasın komşu.',
      'Bakınca insanın yüzü gülüyor valla.',
      'İşte böyle, şimdi çay hak ettik!',
      'Eline sağlık, yine haberleşiriz.',
    ],
  },

  neigh_musician: {
    gather: [
      'Teller akortlu, gelin bir ezgi çalayım!',
      'Meydandan müzik sesi geliyor, koşun!',
      'Şöyle oturun bakalım, eski bir türkü var.',
      'Biraz nefeslenelim, tatlı bir melodi!',
    ],
    main: [
      'Ne güzel çalıyor, eline koluna sağlık!',
      'Bu ezgiyi duyunca insanın içi açılıyor.',
      'Ritim tutalım komşular, harika gidiyor!',
      'Şu nağmeye bak, bütün sokak durdu!',
      'Bir kuple daha çal, çok iyi geldi!',
      'İnsanın yorgunluğu uçup gidiyor valla.',
    ],
    close: [
      'Alkışlar sana, ne güzel dinlendik!',
      'Yüreğine sağlık, yarın da bekleriz!',
      'Sokak şenlendi, sağ olasın çalgıcı!',
      'Ne güzel anı oldu, eline sağlık.',
    ],
    grumpy: [
      'Sesi biraz kısık çal... neyse güzelmiş.',
      'Başıma iş açtın ama ayağım ritim tuttu.',
    ],
  },
  neigh_bread_gift: {
    gather: [
      'Yeni komşumuza sıcak ekmek götürelim!',
      'Fırından yeni çıktı, hoş geldin diyelim.',
      'Buyur komşu, kasabamıza hoş geldin!',
      'Kapıyı çaldık, sıcak ekmek getirdik.',
    ],
    main: [
      'Aaa, ne zahmet ettiniz, çok sağ olun!',
      'Kokusuna bak, mis gibi sıcacık ekmek!',
      'Yabancılık çekme, ne gerekirse buradayız.',
      'Komşuluk böyle başlar, afiyet olsun!',
      'İyi ki geldiniz, hemen ısındım buraya.',
      'İlk ekmek bizden, çayı da sonra içeriz.',
    ],
    close: [
      'Ellerinize sağlık, çok mutlu oldum!',
      'Tekrar hoş geldin, kapımız hep açık.',
      'Afiyetle ye komşu, yarın görüşürüz!',
      'Böyle karşılanmak paha biçilmez valla.',
    ],
  },
  neigh_soup_sick: {
    gather: [
      '{extra} hastaymış, sıcak çorba yaptık.',
      'Kapısına kadar götürelim, yorulmasın.',
      'Sessiz olalım da dinlenmesini bölmeyelim.',
      'Dumanı üstünde, hemen kapıya bırakalım.',
    ],
    main: [
      'Kapının önüne bıraktık, şifa olsun!',
      'Bir kâse sıcak çorba hemen toparlar.',
      'Geçmiş olsun {extra}, tez vakte iyileş!',
      'Rahat rahat dinlensin, işini düşünmesin.',
      'Nane limon da kattım, boğazına iyi gelir.',
      'Komşuluk kara günde belli olur işte.',
    ],
    close: [
      'Allah şifa versin, yarın yine uğrarız.',
      'İçini ısıtsın, tez zamanda ayağa kalksın.',
      'Gidelim de güzelce uyuyup dinlensin.',
      'Böyle el verince herkes çabuk toparlar.',
    ],
  },
  neigh_masterwork: {
    gather: [
      'Komşular, yeni eserim bitti, bir bakın!',
      'Vay, ustanın yeni işi çıkmış, koşun!',
      'Günlerdir uğraşıyordum, sonunda tamam.',
      'Gelin yakından görün, ince işçilik!',
    ],
    main: [
      'Aman Allahım, bu {extra} şahane olmuş!',
      'Şu detaya bak, eline emeğine sağlık!',
      'Böyle ince işçilik her yerde görülmez.',
      'Kasabamızın gururu oldu bu eser valla!',
      'Her çizgisinde ayrı bir emek var, helal!',
      'Beğendiyseniz bütün yorgunluğuma değdi.',
    ],
    close: [
      'Ellerin dert görmesin usta, harika!',
      'Gözümüz gönlümüz açıldı, tebrikler!',
      'Sağ olun komşular, beğendiniz ya yeter.',
      'Nice böyle güzel eserlere inşallah!',
    ],
  },
  neigh_stargaze: {
    gather: [
      'Gökyüzü pırıl pırıl, yıldızlara bakalım.',
      'Bu gece hiç bulut yok, tam seyirlik.',
      'Şöyle başımızı kaldırıp nefes alalım.',
      'Gecenin serinliği ne hoş, gelin hele.',
    ],
    main: [
      'Bak şu parlak yıldız her gece orada.',
      'Şu üçlü kepçeye benziyor, gördün mü?',
      'Geceleri kasaba ne kadar huzurlu oluyor.',
      'Yıldızlar sanki el uzatsak değecek gibi.',
      'Kayan bir yıldız gördüm sanki, dilek tut!',
      'Şu sessizlikte gökyüzünü izlemek şifa.',
    ],
    close: [
      'Güzel seyrettik, artık uyku vakti.',
      'İyi geceler komşular, tatlı rüyalar.',
      'Yıldızlar altında içimiz ferahladı.',
      'Hava açtıkça yine çıkıp bakalım.',
    ],
  },
  neigh_reconcile: {
    gather: [
      'Gelin hele ikiniz, şu kırgınlık bitsin.',
      'İki güzel insan küs kalmasın artık.',
      'Bir soluklanıp yüz yüze konuşalım bari.',
      'Benim hatırıma şu dargınlığı kapatalım.',
    ],
    main: [
      'Aslında o gün biraz sert çıktım, kusura bakma.',
      'Ben de alttan alabilirdim, haklısın.',
      'İşte böyle, kırgınlık büyütmeye değmez!',
      'Aynı mahalledeyiz, birbirimize lazım oluruz.',
      'El sıkışın bakalım, eski defter kapansın!',
      'Oh be, üstümden koca bir yük kalktı.',
    ],
    close: [
      'Helalleştik ya, artık gönlümüz rahat!',
      'İyi ki araya girdin, çok sağ olasın.',
      'Bundan sonra selamımız hiç eksilmesin.',
      'Mahalle barışıyla güzel, yüzünüz gülsün!',
    ],
  },

  // Kişiliğe göre sahne içi tepkiler (her sahnede uygun yerde kullanılabilir)
  personality: {
    introvert: [
      'Buradan izlemesi de pek huzurlu.',
      'Ses etmeyeyim, izlemek bana yetiyor.',
      'Kenardan bakmak bile içimi ısıttı.',
      'Sakin sakin izliyorum, ne güzel.',
      'Kalabalığa girmeyeyim ama hoş olmuş.',
      'Uzakta dursam da keyfim yerine geldi.',
    ],
    grumpy: [
      'Gürültü etmeyin... ver şunu yardım edeyim.',
      'İşim gücüm vardı ama neyse, tutayım.',
      'Söyleniyorum ama elim boş durmuyor.',
      'Off, yine mi iş çıktı... neyse halledelim.',
      'Çok da uzatmayın, bitirelim hemen.',
      'Eh, fena olmadı hani, hakkını yemeyeyim.',
    ],
    socialButterfly: [
      'Hey komşular, buraya gelin, kaçırmayın!',
      'Herkes toplansın, neşemiz bol olsun!',
      'Ne güzel denk geldik, herkes burada!',
      'Çağırın ötekileri de, hep birlikte!',
      'Böyle toplanınca mahalle şenleniyor!',
      'Gülüşümüz sokağa taştı, harika!',
    ],
    glutton: [
      'İkram varsa ben buradan ayrılmam!',
      'Bir lokma daha kaldı mı acaba?',
      'Kokusunu ta köşeden aldım, geldim!',
      'Sohbet güzel de sıcak bir şey yok mu?',
      'Ekmek ya da çay kokusu aldıysam tamam!',
      'Karnım şenlendi, muhabbet de şenlendi!',
    ],
    child: [
      'Vay canına, bunu nasıl yapıyorsunuz?',
      'Ben de bakabilir miyim, ne oluyor?',
      'Çok eğlenceli! Bir daha yapalım mı?',
      'Neden öyle oldu, anlatsana!',
      'Yaşasın, ben de yardım edeyim!',
      'Aaa, çok komik oldu bu!',
    ],
    lowMoodRecover: [
      'İyi ki katıldım, biraz toparlandım.',
      'Tadım yoktu ama yüzüm güldü valla.',
      'Yalnız kalmamak gerçekten iyi geldi.',
      'İçim açıldı biraz, sağ olun komşular.',
    ],
  },
};

export const MAHALLE_JOURNAL = {
  kids_kite: (a) => `${a} ve arkadaşları rüzgârı yakalayıp meydanda uçurtma uçurdu.`,
  kids_snow: (a) => `${a} ile çocuklar kardan adam yapıp kartopu oynadı.`,
  kids_story: (a) => `${a} çocukları çevresine toplayıp eski bir masal anlattı.`,
  neigh_porch_tea: (a, b) => `${a} ile ${b} kapı önünde çay demleyip komşularla sohbet etti.`,
  neigh_sweep: (a, b) => `${a} ve ${b} el birliğiyle kapı önünü süpürüp pırıl pırıl yaptı.`,
  neigh_musician: (a) => `${a} meydanda ezgi çaldı; komşular çevresinde toplanıp alkış tuttu.`,
  neigh_bread_gift: (a, b) => `${a} yeni komşu ${b} için kapısına sıcak ekmek götürdü.`,
  neigh_soup_sick: (a, b, extra) => `${a} ile ${b}, hasta olan ${extra || 'komşuları'} için kapısına sıcak çorba bıraktı.`,
  neigh_masterwork: (a, _b, extra) => `${a} yeni eseri ${extra || 'usta işi yapıtı'}nı komşularına gösterdi.`,
  neigh_reconcile: (a, b, extra) => `${extra || 'Ortak dostları'} araya girdi; ${a} ile ${b} kırgınlığı geride bırakıp barıştı.`,
};
