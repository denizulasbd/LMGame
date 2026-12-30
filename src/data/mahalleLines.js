// (56) Mahalle Hayatı söz havuzu: her söz rolüne, sırasına (step) ve hava/mevsim/yer şartına (req) bağlıdır.
// Her söz en çok 45 harftir (kesilmez); ortak SpeechFilter'dan geçer ve aynı sahnede tekrarlanmaz.
import { accusative, dative, genitive } from '../utils/turkish.js';

const ANIMAL_ACC = {
  tavuk: 'tavuğu',
  keçi: 'keçiyi',
};

export function animalAccusative(kind) {
  return ANIMAL_ACC[kind] ?? 'hayvanı';
}

export const MAHALLE_LINES = {
  kids_hopscotch: {
    gather: [
      { t: 'Tebeşiri getirdim, seksek çizelim!', roles: ['hopper'], step: 0 },
      { t: 'İlk taş benden, çizgiye basmak yok!', roles: ['hopper'], step: 0 },
      { t: 'Gelin çocuklar, meydanda seksek var!', roles: ['hopper', 'kid'], step: 0, req: ['plaza'] },
      { t: 'Taşımı buldum, sıraya geçin bakalım!', roles: ['kid'], step: 1 },
      { t: 'Hemen geldim, önce kim atlıyor?', roles: ['kid'], step: 1 },
    ],
    main: [
      { t: 'Bir, iki, üç... tek ayak üstünde!', roles: ['hopper'], step: 0 },
      { t: 'Çizgiye basmadım, gördünüz mü?!', roles: ['hopper'], step: 0 },
      { t: 'Hop hop, dengemi hiç bozmadım!', roles: ['hopper', 'kid'], step: 0 },
      { t: 'Aferin, bir tur daha dön bakalım!', roles: ['kid', 'watcher'], step: 1 },
      { t: 'Şu taşın şansına bak, tam karede!', roles: ['kid'], step: 1 },
      { t: 'Sıra bende, sekize kadar atlarım!', roles: ['kid'], step: 2 },
    ],
    close: [
      { t: 'Çok eğlenceliydi, yarın yine oynayalım!', roles: ['hopper', 'kid'], step: 0 },
      { t: 'Ayaklarım yoruldu ama çok güldük!', roles: ['hopper', 'kid'], step: 0 },
      { t: 'Bir dahakine on kare çizeriz!', roles: ['hopper', 'kid'], step: 1 },
      { t: 'Tebeşir bitene kadar oynadık valla!', roles: ['hopper', 'kid'], step: 1 },
    ],
    watcher: [
      { t: 'Ne güzel zıplıyorlar, çocukluk işte!', roles: ['watcher'] },
      { t: 'Biz de eskiden akşama kadar oynardık.', roles: ['watcher'] },
      { t: 'Düşmeyin ha, yavaş zıplayın çocuklar!', roles: ['watcher'] },
    ],
    grumpy: [
      { t: 'Taşları yolun ortasına atmayın bari!', roles: ['grumpy'] },
      { t: 'Ayak altında zıplıyorlar... neyse.', roles: ['grumpy'] },
    ],
  },

  kids_hide: {
    gather: [
      { t: 'Saklambaç oynayalım, ben sayıyorum!', roles: ['seeker'], step: 0 },
      { t: 'Herkes saklansın, gözümü kapadım!', roles: ['seeker'], step: 0 },
      { t: 'On, dokuz, sekiz... çabuk kaçın!', roles: ['seeker'], step: 0 },
      { t: 'Kimse bakmasın, güzel köşe bulalım!', roles: ['hider'], step: 1 },
      { t: 'Çabuk dağılalım, beni bulamayacak!', roles: ['hider'], step: 1 },
    ],
    main: [
      { t: 'Önüm arkam sağım solum sobe!', roles: ['seeker'], step: 0 },
      { t: 'Neredesiniz, az kaldı bulacağım!', roles: ['seeker'], step: 0 },
      { t: 'Kıkırdamayın, sesinizi duyuyorum!', roles: ['seeker'], step: 0 },
      { t: 'Şşt, beni hiç bulamayacak!', roles: ['hider'], step: 1 },
      { t: 'Kımıldamayayım da görmesin beni!', roles: ['hider'], step: 1 },
      { t: 'Sobe! Seni orada gördüm işte!', roles: ['seeker'], step: 2 },
      { t: 'Haha, tam köşeden yakalandım!', roles: ['hider'], step: 2 },
    ],
    close: [
      { t: 'Herkes sobelendi, süper oyundu!', roles: ['seeker'], step: 0 },
      { t: 'En iyi sen saklandın, bulamadım!', roles: ['seeker'], step: 0 },
      { t: 'Bir dahakine ben ebe olacağım!', roles: ['hider'], step: 1 },
      { t: 'Nefes nefese kaldık ama çok güldük!', roles: ['hider', 'seeker'], step: 1 },
    ],
    watcher: [
      { t: 'Şu köşede saklanıyor ama söylemeyeyim!', roles: ['watcher'] },
      { t: 'Ne güzel gülüyorlar, kasabaya neşe geldi.', roles: ['watcher'] },
    ],
    grumpy: [
      { t: 'Evimin dibine saklanmayın, ödüm koptu!', roles: ['grumpy'] },
      { t: 'Çalıları ezmeyin de ne oynarsanız.', roles: ['grumpy'] },
    ],
  },

  kids_tag: {
    gather: [
      { t: 'Yakalamaca! İlk ebe benim, kaçın!', roles: ['chaser'], step: 0 },
      { t: 'Hazır mısınız? Üç deyince kaçıyoruz!', roles: ['chaser'], step: 0 },
      { t: 'Meydanda yakalamaca başlıyor, koşun!', roles: ['chaser', 'runner'], step: 0, req: ['plaza'] },
      { t: 'Kimse beni yakalayamaz, hodri meydan!', roles: ['runner'], step: 1 },
      { t: 'Başla bakalım, yetişebilirsen!', roles: ['runner'], step: 1 },
    ],
    main: [
      { t: 'Az kaldı yakalayacaktım seni!', roles: ['chaser'], step: 0 },
      { t: 'Koş koş, soluklanmak yok!', roles: ['chaser'], step: 0 },
      { t: 'Yetişemezsin ki, çok hızlıyım!', roles: ['runner'], step: 1 },
      { t: 'Dön dön, arkandan geliyor!', roles: ['runner'], step: 1 },
      { t: 'Sobe! Şimdi ebe sensin, koş!', roles: ['chaser', 'runner'], step: 2 },
      { t: 'Hah, dokundum, sıra sende!', roles: ['chaser', 'runner'], step: 2 },
    ],
    close: [
      { t: 'Uf, ne koştuk ama, nefesim kesildi!', roles: ['chaser', 'runner'], step: 0 },
      { t: 'Kimse beni iki kez ebeleyemedi!', roles: ['runner'], step: 0 },
      { t: 'Süper yarıştı, yarın rövanş var!', roles: ['chaser', 'runner'], step: 1 },
      { t: 'Çok güldük, biraz su içelim!', roles: ['chaser', 'runner'], step: 1 },
    ],
    watcher: [
      { t: 'Rüzgâr gibi koşuyorlar maşallah!', roles: ['watcher'] },
      { t: 'Böyle koşuşturunca sokaklar şenleniyor.', roles: ['watcher'] },
    ],
    grumpy: [
      { t: 'Yavaş koşun çocuklar, çarpacaksınız!', roles: ['grumpy'] },
      { t: 'Bana toslamayın da ne yaparsanız.', roles: ['grumpy'] },
    ],
  },

  kids_jumprope: {
    gather: [
      { t: 'İpi getirdim, kim çeviriyor?', roles: ['jumper'], step: 0 },
      { t: 'İki kişi uçlardan tutsun, atlıyorum!', roles: ['jumper'], step: 0 },
      { t: 'Biz uçları tuttuk, hadi ritim tutalım!', roles: ['turner'], step: 1 },
      { t: 'Hazırız, yavaş çevirerek başlayalım!', roles: ['turner'], step: 1 },
    ],
    main: [
      { t: 'Bir, iki, üç, dört... hiç takılmadım!', roles: ['jumper'], step: 0 },
      { t: 'Biraz daha hızlı çevirin bakalım!', roles: ['jumper'], step: 0 },
      { t: 'Hop! Tam zamanında zıpladım!', roles: ['jumper'], step: 0 },
      { t: 'Ritim hiç bozulmadı, harika gidiyor!', roles: ['turner'], step: 1 },
      { t: 'Hızlanıyoruz ha, ayağına dikkat et!', roles: ['turner'], step: 1 },
      { t: 'Sıra değişsin, şimdi ben atlıyorum!', roles: ['kid'], step: 2 },
      { t: 'Çifte zıplama yapayım mı, izleyin!', roles: ['jumper', 'kid'], step: 2 },
    ],
    close: [
      { t: 'On kere üst üste atladım, gördünüz mü?', roles: ['jumper'], step: 0 },
      { t: 'Kollarım yoruldu ama çok eğlenceliydi!', roles: ['turner'], step: 0 },
      { t: 'Yarın daha uzun ip bulup oynayalım!', roles: ['jumper', 'kid'], step: 1 },
      { t: 'Çok güzel oyundu, elinize sağlık!', roles: ['turner', 'kid'], step: 1 },
    ],
    watcher: [
      { t: 'Ne güzel ritim tutturmuşlar, alkış!', roles: ['watcher'] },
      { t: 'Hiç takılmadan atlıyor, helal olsun!', roles: ['watcher'] },
    ],
    grumpy: [
      { t: 'İpi ayağıma dolamayın da gerisi tamam.', roles: ['grumpy'] },
      { t: 'Şak şak ip sesi... ama iyi oynuyorlar.', roles: ['grumpy'] },
    ],
  },

  kids_kite: {
    gather: [
      { t: 'Hava tam uçurtmalık, koşalım!', roles: ['flyer'], step: 0 },
      { t: 'Uçurtmamın kuyruğunu bağladım, gelin!', roles: ['flyer'], step: 0 },
      { t: 'İpi tut, şimdi koşup bırakıyorum!', roles: ['flyer'], step: 0 },
      { t: 'Rüzgârı yakalarsak buluta çıkar!', roles: ['kid', 'watcher'], step: 1 },
      { t: 'Hadi bırak, ben kuyruğunu tuttum!', roles: ['kid'], step: 1 },
    ],
    main: [
      { t: 'Bakın bakın, ne kadar yükseldi!', roles: ['flyer', 'kid'], step: 0 },
      { t: 'İpi biraz daha salıyorum, yükseliyor!', roles: ['flyer'], step: 0 },
      { t: 'Rüzgârı yakaladı, dans ediyor havada!', roles: ['kid', 'watcher'], step: 1 },
      { t: 'Kuyruğu ne güzel dalgalanıyor!', roles: ['kid', 'watcher'], step: 1 },
      { t: 'Güneşe değecek neredeyse, yaşasın!', roles: ['flyer', 'kid'], step: 2, req: ['sunnyDay'] },
      { t: 'Sırayla tutalım, çekmesi çok zevkli!', roles: ['kid'], step: 2 },
    ],
    close: [
      { t: 'Yavaş yavaş saralım, ipi kopmasın!', roles: ['flyer'], step: 0 },
      { t: 'Hiç ağaca takılmadan indirdik, süper!', roles: ['flyer', 'kid'], step: 0 },
      { t: 'Bugün gökyüzü uçurtmamızla şenlendi!', roles: ['kid', 'watcher'], step: 1 },
      { t: 'Rüzgâr çıktıkça yine uçururuz!', roles: ['flyer', 'kid'], step: 1 },
    ],
    watcher: [
      { t: 'Gökyüzünde ne hoş görünüyor uçurtma!', roles: ['watcher'] },
      { t: 'İpi sıkı tut ufaklık, kaçmasın!', roles: ['watcher'] },
    ],
    grumpy: [
      { t: 'Çatıma takmayın o uçurtmayı sakın!', roles: ['grumpy'] },
      { t: 'Gözünüz havada, önünüze de bakın biraz.', roles: ['grumpy'] },
    ],
  },

  kids_puddles: {
    gather: [
      { t: 'Yağmur dindi, koca birikinti olmuş!', roles: ['splasher'], step: 0, req: ['noRain'] },
      { t: 'Bakın ne berrak gölet olmuş burada!', roles: ['splasher'], step: 0 },
      { t: 'Çizmeleri giydim, doğru birikintiye!', roles: ['splasher'], step: 0 },
      { t: 'Kim daha büyük su sıçratacak, gelin!', roles: ['kid'], step: 1 },
      { t: 'İlk zıplayışı izleyin, kenara çekilin!', roles: ['splasher', 'kid'], step: 1 },
    ],
    main: [
      { t: 'Şap şup! Her yer su oldu, yaşasın!', roles: ['splasher'], step: 0 },
      { t: 'Bir, iki, üç... hep birlikte atlayalım!', roles: ['splasher'], step: 0 },
      { t: 'Vay, ne yükseğe sıçrattın öyle!', roles: ['kid'], step: 1 },
      { t: 'Haha, burnuma kadar damla geldi!', roles: ['kid'], step: 1 },
      { t: 'Su halkaları kocaman açıldı!', roles: ['splasher', 'kid'], step: 2 },
      { t: 'Sıra bende, kenara çekilin!', roles: ['kid'], step: 2 },
    ],
    close: [
      { t: 'Ayakkabılar ıslandı ama değdi valla!', roles: ['splasher', 'kid'], step: 0 },
      { t: 'Yağmur sonrası en güzel oyun bu!', roles: ['splasher', 'kid'], step: 0, req: ['noRain'] },
      { t: 'Eve gidip kurulanmadan gülelim biraz!', roles: ['kid'], step: 1 },
      { t: 'Bir dahaki yağmurda yine buradayız!', roles: ['splasher', 'kid'], step: 1 },
    ],
    watcher: [
      { t: 'Neşeyle sıçratıyorlar, çocuk olmak var!', roles: ['watcher'] },
      { t: 'Su damlaları güneşte pırıl pırıl.', roles: ['watcher'], req: ['sunnyDay'] },
    ],
    grumpy: [
      { t: 'Üstünüz başınız çamur olacak, yapmayın!', roles: ['grumpy'] },
      { t: 'Bana sıçratmayın ha! Çocuklar işte...', roles: ['grumpy'] },
    ],
  },

  kids_snow: {
    gather: [
      { t: 'Kar tutmuş! Kardan adam yapalım!', roles: ['builder'], step: 0 },
      { t: 'Gelin çocuklar, en büyük kardan adam!', roles: ['builder'], step: 0 },
      { t: 'Koca bir kartopu yuvarlayalım hele!', roles: ['builder', 'kid'], step: 1 },
      { t: 'Havuç burnu benden, karı toplayın!', roles: ['kid', 'builder'], step: 1 },
    ],
    main: [
      { t: 'Yuvarla yuvarla, gövdesi hazır oldu!', roles: ['builder'], step: 0 },
      { t: 'Şimdi başını koyalım, şahane oldu!', roles: ['builder'], step: 1 },
      { t: 'Kardan adamımız bize gülümsüyor sanki!', roles: ['kid', 'builder'], step: 1 },
      { t: 'Dikkat! Kartopu geliyor, eğilin!', roles: ['builder', 'kid'], step: 2 },
      { t: 'Haha, tam omzundan yakaladım seni!', roles: ['kid', 'builder'], step: 2 },
    ],
    close: [
      { t: 'Ellerimiz kızardı ama harika oldu!', roles: ['builder', 'kid'], step: 0 },
      { t: 'Kardan adamımız meydana çok yakıştı!', roles: ['builder', 'kid'], step: 0, req: ['plaza'] },
      { t: 'Kardan adamımız sokağa çok yakıştı!', roles: ['builder', 'kid'], step: 0 },
      { t: 'Gidip sobanın başında ısınalım artık!', roles: ['builder', 'kid'], step: 1 },
    ],
    watcher: [
      { t: 'Ne yakışıklı kardan adam yapmışlar!', roles: ['watcher'] },
      { t: 'Kartopunu yumuşak atın çocuklar, gülün!', roles: ['watcher'] },
    ],
    grumpy: [
      { t: 'Üşüteceksiniz karda! Eh, güzel olmuş.', roles: ['grumpy'] },
      { t: 'Bana kartopu gelmesin de ne yaparsanız!', roles: ['grumpy'] },
    ],
  },

  kids_story: {
    gather: [
      { t: 'Gelin çocuklar, size masal anlatayım.', roles: ['teller'], step: 0 },
      { t: 'Oturun şöyle çevreme, kulak kesilin.', roles: ['teller'], step: 0 },
      { t: 'Yaşasın, masal saati başlıyor!', roles: ['kid'], step: 1 },
      { t: 'En sevdiğimiz masalı anlatır mısın?', roles: ['kid'], step: 1 },
    ],
    main: [
      { t: 'Bir varmış bir yokmuş, bu vadide...', roles: ['teller'], step: 0 },
      { t: 'Eski zamanlarda cesur bir tilki varmış...', roles: ['teller'], step: 0 },
      { t: 'Aaa, sonra ne olmuş peki?!', roles: ['kid'], step: 1 },
      { t: 'Peki o tilki tepeyi aşabilmiş mi?', roles: ['kid'], step: 1 },
      { t: 'Yolcu fenerini yakıp tepeyi aşmış...', roles: ['teller'], step: 2 },
      { t: 'Masalın sonunda bütün köy sevinmiş!', roles: ['teller'], step: 2 },
    ],
    close: [
      { t: 'Gökten üç elma düşmüş, biri sizlere!', roles: ['teller'], step: 0 },
      { t: 'Masalımız burada biter, haydi oyuna.', roles: ['teller'], step: 0 },
      { t: 'Çok güzeldi, yarın yenisini anlat!', roles: ['kid'], step: 1 },
      { t: 'Bunu hiç unutmayacağım, sağ ol!', roles: ['kid'], step: 1 },
    ],
    watcher: [
      { t: 'Ben bile kulak kesildim, ne tatlı ses.', roles: ['watcher'] },
      { t: 'Çocuklar gözünü kırpmadan dinliyor.', roles: ['watcher'] },
    ],
    grumpy: [
      { t: 'Ben bu masalın öteki sonunu bilirdim.', roles: ['grumpy'] },
      { t: 'Hımm, fena anlatmıyor doğrusu.', roles: ['grumpy'] },
    ],
  },

  neigh_porch_tea: {
    gather: [
      { t: 'Tabureleri kapın, çay demlendi!', roles: ['host'], step: 0 },
      { t: 'Buyurun komşular, demlik hazır.', roles: ['host'], step: 0 },
      { t: 'Güneş tam kapı önüne vuruyor, buyurun.', roles: ['host'], step: 0, req: ['sunnyDay'] },
      { t: 'İki bardak çay iyi gelir şimdi.', roles: ['guest'], step: 1 },
      { t: 'Çayın kokusu sokağa taştı valla!', roles: ['guest'], step: 1 },
      { t: 'Şöyle kenardan oturayım, sağ olasın.', roles: ['introvert'], step: 1 },
    ],
    main: [
      { t: 'Bir bardak daha doldurayım mı komşu?', roles: ['host'], step: 0 },
      { t: 'Sıcak çay insana hemen can veriyor.', roles: ['host'], step: 0 },
      { t: 'Çay tam kıvamında olmuş, eline sağlık.', roles: ['guest'], step: 1 },
      { t: 'İki soluklanınca günün yorgunluğu gitti.', roles: ['guest', 'introvert'], step: 1 },
      { t: 'Mahallede kapı önü muhabbeti gibisi yok.', roles: ['host', 'guest'], step: 2 },
      { t: 'Esinti de tatlı, tam oturmalık hava.', roles: ['guest', 'host'], step: 2 },
    ],
    close: [
      { t: 'Eline sağlık, sohbet de çay da güzeldi.', roles: ['guest', 'introvert'], step: 0 },
      { t: 'İyi geldi valla, yarın yine oturalım.', roles: ['guest'], step: 0 },
      { t: 'Yine demleyelim, kapım hep açık.', roles: ['host'], step: 1 },
      { t: 'Afiyet olsun komşular, kolay gelsin.', roles: ['host'], step: 1 },
    ],
  },

  neigh_sweep: {
    gather: [
      { t: 'Şu kapı önünü bir süpürelim mi?', roles: ['lead'], step: 0 },
      { t: 'Yapraklar birikmiş, bir el atalım.', roles: ['lead'], step: 0, req: ['noWinter'] },
      { t: 'Sokağımız tertemiz dursun biraz.', roles: ['lead'], step: 0 },
      { t: 'Süpürgeyi kaptım, haydi başlayalım.', roles: ['helper'], step: 1 },
      { t: 'İki elin sesi var, çabuk biter.', roles: ['helper'], step: 1 },
      { t: 'Söyleniyorum ama ver bir süpürge bana.', roles: ['grumpy'], step: 1 },
    ],
    main: [
      { t: 'Ben şuradan alayım, sen buradan.', roles: ['lead'], step: 0 },
      { t: 'Kırıntıları kenara toplayalım bari.', roles: ['lead'], step: 0 },
      { t: 'İki kişi tutunca hemen parladı yer!', roles: ['helper'], step: 1 },
      { t: 'Bak şu köşede toz kalmış, alıvereyim.', roles: ['helper', 'grumpy'], step: 1 },
      { t: 'Birlikte yapınca iş bile keyifli.', roles: ['lead', 'helper'], step: 2 },
      { t: 'Oh, mis gibi oldu kapı önümüz!', roles: ['lead', 'helper'], step: 2 },
    ],
    close: [
      { t: 'Yardımın için sağ olasın komşu.', roles: ['lead'], step: 0 },
      { t: 'Ellerimize sağlık, pırıl pırıl oldu!', roles: ['lead', 'helper'], step: 0 },
      { t: 'Tertemiz sokak, insanın içi açılıyor.', roles: ['helper'], step: 1 },
      { t: 'İşte böyle, şimdi çay hak ettik!', roles: ['helper', 'grumpy'], step: 1 },
    ],
    grumpy: [
      { t: 'Hep ben süpürüyorum sanki... neyse.', roles: ['grumpy'] },
      { t: 'Köşeleri de alalım bari, yarım kalmasın.', roles: ['grumpy'] },
    ],
  },

  neigh_musician: {
    gather: [
      { t: 'Teller akortlu, bir ezgi çalayım!', roles: ['musician'], step: 0 },
      { t: 'Şöyle oturun bakalım, eski bir türkü!', roles: ['musician'], step: 0 },
      { t: 'Bakın, sokaktan tatlı müzik geliyor!', roles: ['listener'], step: 1 },
      { t: 'Meydandan müzik sesi geliyor, koşun!', roles: ['listener'], step: 1, req: ['plaza'] },
      { t: 'Biraz nefeslenelim, güzel bir melodi!', roles: ['listener', 'introvert'], step: 1 },
    ],
    main: [
      { t: 'Ne güzel çalıyor, eline koluna sağlık!', roles: ['listener'], step: 0 },
      { t: 'Bu ezgiyi duyunca insanın içi açılıyor.', roles: ['listener', 'introvert'], step: 0 },
      { t: 'Ritim tutalım komşular, harika gidiyor!', roles: ['listener'], step: 1 },
      { t: 'Bir kuple daha çal, çok iyi geldi!', roles: ['listener'], step: 1 },
      { t: 'Beğendiyseniz bir ezgi daha geliyor!', roles: ['musician'], step: 2 },
      { t: 'Şu nağmeye bak, bütün sokak durdu!', roles: ['listener'], step: 2 },
    ],
    close: [
      { t: 'Alkışlar sana, ne güzel dinlendik!', roles: ['listener'], step: 0 },
      { t: 'Sokak şenlendi, sağ olasın çalgıcı!', roles: ['listener'], step: 0 },
      { t: 'Dinlediğiniz için sağ olun komşular!', roles: ['musician'], step: 1 },
      { t: 'Yarın başka bir türkü çalarım size!', roles: ['musician'], step: 1 },
    ],
    grumpy: [
      { t: 'Sesi biraz kısık çal... neyse güzelmiş.', roles: ['grumpy'] },
      { t: 'Ayağım istemsiz ritim tuttu valla.', roles: ['grumpy'] },
    ],
  },

  neigh_bread_gift: {
    gather: [
      { t: 'Yeni komşumuza sıcak ekmek getirdik!', roles: ['giver'], step: 0 },
      { t: 'Buyur komşu, kasabamıza hoş geldin!', roles: ['giver'], step: 0 },
      { t: 'Fırından yeni çıktı, sıcacık hâlâ.', roles: ['helper'], step: 1 },
      { t: 'Aaa, buyurun, ne güzel sürpriz bu!', roles: ['newcomer'], step: 1 },
    ],
    main: [
      { t: 'Aaa, ne zahmet ettiniz, çok sağ olun!', roles: ['newcomer'], step: 0 },
      { t: 'Kokusuna bak, mis gibi sıcacık ekmek!', roles: ['newcomer'], step: 0 },
      { t: 'Yabancılık çekme, ne gerekirse buradayız.', roles: ['giver'], step: 1 },
      { t: 'Komşuluk böyle başlar, afiyet olsun!', roles: ['giver', 'helper'], step: 1 },
      { t: 'İyi ki geldiniz, hemen ısındım buraya.', roles: ['newcomer'], step: 2 },
      { t: 'İlk ekmek bizden, çayı da sonra içeriz.', roles: ['giver', 'helper'], step: 2 },
    ],
    close: [
      { t: 'Ellerinize sağlık, çok mutlu oldum!', roles: ['newcomer'], step: 0 },
      { t: 'Böyle karşılanmak paha biçilmez valla.', roles: ['newcomer'], step: 0 },
      { t: 'Tekrar hoş geldin, kapımız hep açık.', roles: ['giver', 'helper'], step: 1 },
      { t: 'Afiyetle ye komşu, yarın görüşürüz!', roles: ['giver', 'helper'], step: 1 },
    ],
  },

  neigh_soup_sick: {
    gather: [
      { t: '{extra} hastaymış, sıcak çorba yaptık.', roles: ['carrier'], step: 0 },
      { t: 'Dumanı üstünde, hemen kapıya bırakalım.', roles: ['carrier'], step: 0 },
      { t: 'Sessiz olalım da uykusunu bölmeyelim.', roles: ['helper'], step: 1 },
      { t: 'Kapısına kadar getirdik, yorulmasın.', roles: ['helper'], step: 1 },
    ],
    main: [
      { t: 'Kapının önüne bıraktık, şifa olsun!', roles: ['carrier'], step: 0 },
      { t: 'Nane limon da kattım, boğazına iyi gelir.', roles: ['carrier'], step: 0 },
      { t: 'Bir kâse sıcak çorba hemen toparlar.', roles: ['helper'], step: 1 },
      { t: 'Geçmiş olsun {extra}, tez iyileş!', roles: ['carrier', 'helper'], step: 1 },
      { t: 'Rahat rahat dinlensin, işini düşünmesin.', roles: ['helper'], step: 2 },
      { t: 'Komşuluk kara günde belli olur işte.', roles: ['carrier', 'helper'], step: 2 },
    ],
    close: [
      { t: 'Allah şifa versin, yarın yine uğrarız.', roles: ['carrier'], step: 0 },
      { t: 'Gidelim de güzelce uyuyup dinlensin.', roles: ['helper'], step: 1 },
      { t: 'Böyle el verince herkes çabuk toparlar.', roles: ['carrier', 'helper'], step: 1 },
    ],
  },

  neigh_masterwork: {
    gather: [
      { t: 'Komşular, yeni eserim bitti, bakın!', roles: ['maker'], step: 0 },
      { t: 'Günlerdir uğraşıyordum, sonunda tamam!', roles: ['maker'], step: 0 },
      { t: 'Vay, ustanın yeni işi çıkmış, koşun!', roles: ['admirer'], step: 1 },
      { t: 'Merak ettim, yakından görelim bakalım!', roles: ['admirer', 'introvert'], step: 1 },
    ],
    main: [
      { t: 'İnce ince işledim, nasıl buldunuz?', roles: ['maker'], step: 0 },
      { t: 'Bu {extra} şahane olmuş!', roles: ['admirer'], step: 1 },
      { t: 'Şu detaya bak, eline emeğine sağlık!', roles: ['admirer', 'introvert'], step: 1 },
      { t: 'Böyle ince işçilik her yerde görülmez.', roles: ['admirer'], step: 1 },
      { t: 'Beğendiyseniz yorgunluğuma değdi!', roles: ['maker'], step: 2 },
      { t: 'Kasabamızın gururu oldu bu eser valla!', roles: ['admirer'], step: 2 },
    ],
    close: [
      { t: 'Ellerin dert görmesin usta, harika!', roles: ['admirer', 'introvert'], step: 0 },
      { t: 'Gözümüz gönlümüz açıldı, tebrikler!', roles: ['admirer'], step: 0 },
      { t: 'Sağ olun komşular, beğendiniz ya yeter.', roles: ['maker'], step: 1 },
      { t: 'Nice güzel eserlere inşallah!', roles: ['admirer'], step: 1 },
    ],
  },

  neigh_stargaze: {
    gather: [
      { t: 'Gökyüzü pırıl pırıl, yıldızlara bakalım.', roles: ['spotter'], step: 0 },
      { t: 'Bu gece hiç bulut yok, tam seyirlik.', roles: ['spotter'], step: 0 },
      { t: 'Gecenin serinliği ne hoş, geldim.', roles: ['gazer'], step: 1 },
      { t: 'Şöyle sessizce başımızı kaldıralım.', roles: ['gazer', 'introvert'], step: 1 },
    ],
    main: [
      { t: 'Bak şu parlak yıldız her gece orada.', roles: ['spotter'], step: 0 },
      { t: 'Şu üçlü kepçeye benziyor, gördün mü?', roles: ['spotter'], step: 0 },
      { t: 'Evet! Sanki el uzatsak değecek gibi.', roles: ['gazer'], step: 1 },
      { t: 'Geceleri kasaba ne kadar huzurlu oluyor.', roles: ['gazer', 'introvert'], step: 1 },
      { t: 'Kayan bir yıldız gördüm sanki, dilek tut!', roles: ['spotter', 'gazer'], step: 2 },
      { t: 'Şu sessizlikte gökyüzünü izlemek şifa.', roles: ['introvert', 'gazer'], step: 2 },
    ],
    close: [
      { t: 'Yıldızlar altında içimiz ferahladı.', roles: ['spotter', 'gazer'], step: 0 },
      { t: 'Güzel seyrettik, artık uyku vakti.', roles: ['spotter'], step: 0 },
      { t: 'İyi geceler komşular, tatlı rüyalar.', roles: ['gazer', 'introvert'], step: 1 },
      { t: 'Hava açtıkça yine çıkıp bakalım.', roles: ['spotter', 'gazer'], step: 1 },
    ],
  },

  neigh_reconcile: {
    gather: [
      { t: 'Gelin hele ikiniz, şu kırgınlık bitsin.', roles: ['mediator'], step: 0 },
      { t: 'İki güzel insan küs kalmasın artık.', roles: ['mediator'], step: 0 },
      { t: 'Benim hatırıma yüz yüze konuşun bari.', roles: ['mediator'], step: 0 },
      { t: 'Peki, senin hatırına bir dinleyeyim.', roles: ['sideA', 'sideB'], step: 1 },
    ],
    main: [
      { t: 'O gün biraz sert çıktım, kusura bakma.', roles: ['sideA'], step: 0 },
      { t: 'Ben de alttan alabilirdim, haklısın.', roles: ['sideB'], step: 1 },
      { t: 'İşte böyle, kırgınlık büyütmeye değmez!', roles: ['mediator'], step: 2 },
      { t: 'El sıkışın bakalım, eski defter kapansın!', roles: ['mediator'], step: 2 },
      { t: 'Oh be, üstümden koca bir yük kalktı.', roles: ['sideA', 'sideB'], step: 2 },
    ],
    close: [
      { t: 'Helalleştik ya, artık gönlümüz rahat!', roles: ['sideA'], step: 0 },
      { t: 'İyi ki araya girdin, çok sağ olasın.', roles: ['sideB'], step: 0 },
      { t: 'Bundan sonra selamımız hiç eksilmesin.', roles: ['sideA', 'sideB'], step: 1 },
      { t: 'Mahalle barışıyla güzel, yüzünüz gülsün!', roles: ['mediator'], step: 1 },
    ],
  },

  mishap_spill: {
    gather: [
      { t: 'Eyvah! Sepetim devrildi, her yer dağıldı!', roles: ['carrier'], step: 0 },
      { t: 'Aman, takıldım! Elmalar hep yuvarlandı!', roles: ['carrier'], step: 0 },
      { t: 'Dur komşu, hemen yetişiyoruz toplamaya!', roles: ['helper'], step: 1 },
      { t: 'Telaş etme, iki dakikada toplarız!', roles: ['helper'], step: 1 },
      { t: 'Önüne baksana... ver şunu toplayayım.', roles: ['grumpy'], step: 1 },
    ],
    main: [
      { t: 'Sakarlığım tuttu bugün, kusura bakmayın.', roles: ['carrier'], step: 0 },
      { t: 'Şu köşeye yuvarlananı yakaladım, al!', roles: ['helper'], step: 1 },
      { t: 'Ezilmemiş hiçbiri, tertemiz duruyorlar.', roles: ['helper', 'grumpy'], step: 1 },
      { t: 'İyi ki buradan geçiyordunuz, sağ olun!', roles: ['carrier'], step: 2 },
      { t: 'Bir elin nesi var, sepet hemen doldu!', roles: ['helper'], step: 2 },
    ],
    close: [
      { t: 'Hepsi tamam, bir tanesi bile ziyan yok!', roles: ['helper'], step: 0 },
      { t: 'Çok sağ olun, hızır gibi yetiştiniz!', roles: ['carrier'], step: 0 },
      { t: 'Ne demek komşu, dikkatli yürü artık!', roles: ['helper', 'grumpy'], step: 1 },
      { t: 'Gülüp geçtik, iyi ki varsınız valla.', roles: ['carrier'], step: 1 },
    ],
    grumpy: [
      { t: 'Hep yolun ortasında dökülür... tut al.', roles: ['grumpy'] },
      { t: 'Önüne baksana... neyse hepsi toplandı.', roles: ['grumpy'] },
    ],
  },

  mishap_cat_stuck: {
    gather: [
      { t: 'Eyvah, {extra} yine yükseğe tırmanmış!', roles: ['rescuer'], step: 0 },
      { t: 'Bakın yukarı, {extra} aşağı inemiyor!', roles: ['rescuer'], step: 0 },
      { t: 'Gel yardım edeyim, usulca alalım aşağı.', roles: ['helper'], step: 1 },
      { t: 'Korkma {extra}, şimdi indiriyoruz seni!', roles: ['helper', 'rescuer'], step: 1 },
    ],
    main: [
      { t: 'Pisi pisi {extra}, yavaşça uzan bakalım!', roles: ['rescuer'], step: 0 },
      { t: 'Nasıl çıktın oraya kadar yaramaz kedi!', roles: ['helper'], step: 1 },
      { t: 'İndi iniyor, aşağıda dikkatle tutalım!', roles: ['helper'], step: 1 },
      { t: 'Hah! Sağ salim kucağımda, mırlıyor bile!', roles: ['rescuer'], step: 2 },
      { t: 'Bir daha bu kadar yükseğe çıkma olur mu?', roles: ['rescuer', 'helper'], step: 2 },
    ],
    close: [
      { t: 'Şükür indi aşağı, pek de keyfi yerinde!', roles: ['helper'], step: 0 },
      { t: 'Eline sağlık, kedimiz sağ salim yerde.', roles: ['helper'], step: 0 },
      { t: 'Patilerini sallayıp yürüyüp gidiyor bile!', roles: ['rescuer'], step: 1 },
      { t: 'Yine kurtardık yaramaz kediyi, haha!', roles: ['rescuer', 'helper'], step: 1 },
    ],
    grumpy: [
      { t: 'Tırmanmayı biliyor da inmeyi bilmiyor.', roles: ['grumpy'] },
      { t: 'İnatçı kedi... gel usulca in bakalım.', roles: ['grumpy'] },
    ],
  },

  mishap_escape_animal: {
    gather: [
      { t: 'Amanın! Ağıldan bir {extra} kaçmış!', roles: ['chaser'], step: 0 },
      { t: 'Sen sağdan çevir, ben soldan keseyim!', roles: ['chaser'], step: 0 },
      { t: 'Geldim! Ürkütmeden önünü keselim!', roles: ['helper'], step: 1 },
      { t: 'Hızlı kaçıyor ama nereye gidecek, haydi!', roles: ['helper'], step: 1 },
    ],
    main: [
      { t: 'Dur bakalım {extra}, kapı bu tarafta!', roles: ['chaser'], step: 0 },
      { t: 'Yavaş, ürkütmeden ağıla doğru sürelim!', roles: ['helper'], step: 1 },
      { t: 'Haha, az kalsın elimden sıyrılıyordu!', roles: ['chaser'], step: 1 },
      { t: 'Aferin, kendi kapısına doğru yöneldi!', roles: ['helper', 'chaser'], step: 2 },
      { t: 'Ne koşturdu bizi bugün, nefesim kesildi!', roles: ['chaser', 'helper'], step: 2 },
    ],
    close: [
      { t: 'Tamamdır, sağ salim ağılına geri döndü!', roles: ['chaser'], step: 0 },
      { t: 'Mandalı da sıkıladık, bir daha kaçamaz!', roles: ['helper'], step: 0 },
      { t: 'Yardımın için sağ olasın, tez yakaladık.', roles: ['chaser'], step: 1 },
      { t: 'İyi spor oldu valla, çok güldük!', roles: ['helper'], step: 1 },
    ],
  },

  mishap_laundry_rain: {
    gather: [
      { t: 'Yağmur bastırdı! Çamaşırlar ipte kaldı!', roles: ['owner'], step: 0 },
      { t: 'Koşun komşular, ıslanmadan toplayalım!', roles: ['owner'], step: 0 },
      { t: 'Dur yardım edeyim, tek başına yetişmez!', roles: ['helper'], step: 1 },
      { t: 'Mandalı bırak, kucağına topla çabuk!', roles: ['helper'], step: 1 },
      { t: 'Bulutlar kapkaraydı zaten... ver tutayım.', roles: ['grumpy'], step: 1 },
    ],
    main: [
      { t: 'Şu gömleği aldım, sıradakini uzat!', roles: ['owner'], step: 0 },
      { t: 'Yağmur da ne ansızın bastırdı öyle!', roles: ['owner', 'helper'], step: 0 },
      { t: 'Tam zamanında yetiştik, hâlâ kupkuru!', roles: ['helper'], step: 1 },
      { t: 'Son parça da indi, sepeti kaptım!', roles: ['owner'], step: 2 },
      { t: 'İki el daha olunca şipşak bitti valla!', roles: ['helper'], step: 2 },
    ],
    close: [
      { t: 'Kurtardık hepsini, eline sağlık komşu!', roles: ['owner'], step: 0 },
      { t: 'Komşuluk böyle günde belli olur, sağ ol!', roles: ['owner'], step: 0 },
      { t: 'Kuru kuru topladık, haydi saçağın altına!', roles: ['helper'], step: 1 },
      { t: 'Çok şükür ıslanmadan aldık hepsini.', roles: ['helper', 'grumpy'], step: 1 },
    ],
    grumpy: [
      { t: 'İpte unutulur mu bu havada! Ver çabuk.', roles: ['grumpy'] },
      { t: 'Sırılsıklam olmadan aldık bari, iyi.', roles: ['grumpy'] },
    ],
  },

  mishap_wind_hat: {
    gather: [
      { t: 'Eyvah, rüzgâr şapkamı uçurdu, tutun!', roles: ['owner'], step: 0 },
      { t: 'Uçuyor! Dur şapka, nereye gidiyorsun?!', roles: ['owner'], step: 0 },
      { t: 'Ben önündeyim, yakalıyorum şimdi!', roles: ['catcher'], step: 1 },
      { t: 'Merak etme, rüzgârla beraber koşuyorum!', roles: ['catcher'], step: 1 },
    ],
    main: [
      { t: 'Esinti de ne sertmiş, kaptı götürdü!', roles: ['owner'], step: 0 },
      { t: 'Az kaldı tutuyordum, yine havalandı!', roles: ['catcher'], step: 0 },
      { t: 'Haha, sanki yarışıyor bizimle şapka!', roles: ['watcher', 'owner'], step: 1 },
      { t: 'Hah! Havada kaptım, tek parça burada!', roles: ['catcher'], step: 1 },
      { t: 'Ne refleksmiş be, tam ucundan yakaladın!', roles: ['owner'], step: 2 },
      { t: 'Buyur komşu, bir daha sıkı geçir başına!', roles: ['catcher'], step: 2 },
    ],
    close: [
      { t: 'Çok sağ olasın, en sevdiğim şapkamdı!', roles: ['owner'], step: 0 },
      { t: 'Bir daha sıkı geçiririm başıma valla!', roles: ['owner'], step: 0 },
      { t: 'Rica ederim, rüzgâra kaptırmadık!', roles: ['catcher'], step: 1 },
      { t: 'Mahallede şapka bile kaybolmaz, helal!', roles: ['watcher', 'catcher'], step: 1 },
    ],
  },

  mishap_same_bench: {
    gather: [
      { t: 'Oh, boş bank buldum... aa, sen de mi?', roles: ['first'], step: 0 },
      { t: 'Tam aynı anda geldik banka valla!', roles: ['second'], step: 1 },
      { t: 'Haha, ikimiz de bu bankı gözlemişiz!', roles: ['second'], step: 1 },
    ],
    main: [
      { t: 'Buyur komşu, önce sen otur lütfen.', roles: ['first'], step: 0 },
      { t: 'Olur mu hiç, ikimize de yer var burada!', roles: ['second'], step: 1 },
      { t: 'Biraz yana kayayım, rahat rahat sığarız.', roles: ['first'], step: 1 },
      { t: 'Bank paylaşılınca sohbet bedava geldi!', roles: ['second'], step: 2 },
      { t: 'Güneş tam bu köşeye güzel vuruyor.', roles: ['first', 'second'], step: 2, req: ['sunnyDay'] },
      { t: 'İyi ki denk geldik, tek sıkıcıydı.', roles: ['first', 'second'], step: 2 },
    ],
    close: [
      { t: 'İyi ki aynı anda gelmişiz, dinlendik!', roles: ['first'], step: 0 },
      { t: 'Bir dahakine yine bu bankta buluşalım.', roles: ['second'], step: 1 },
      { t: 'Keyifli mola oldu, kolay gelsin komşu.', roles: ['first', 'second'], step: 1 },
    ],
  },

  // Kişiliğe göre sahne içi tepkiler — yalnızca anlamlı sahnelerde ve rollerde seçilir
  personality: {
    introvert: [
      { t: 'Buradan izlemesi de pek huzurlu.', allow: ['neigh_porch_tea', 'neigh_musician', 'neigh_masterwork', 'neigh_stargaze'] },
      { t: 'Kenardan bakmak bile içimi ısıttı.', allow: ['neigh_porch_tea', 'neigh_musician', 'neigh_masterwork', 'neigh_stargaze'] },
      { t: 'Kalabalığa girmeyeyim ama hoş olmuş.', allow: ['neigh_musician', 'neigh_masterwork', 'neigh_porch_tea'] },
      { t: 'Uzakta dursam da keyfim yerine geldi.', allow: ['neigh_porch_tea', 'neigh_musician', 'neigh_stargaze'] },
    ],
    grumpy: [
      { t: 'Söyleniyorum ama elim boş durmuyor.', allow: ['neigh_sweep', 'mishap_spill', 'mishap_laundry_rain', 'mishap_cat_stuck'] },
      { t: 'İşim vardı ama neyse, bir el atayım.', allow: ['neigh_sweep', 'mishap_spill', 'mishap_laundry_rain', 'mishap_cat_stuck'] },
      { t: 'Eh, fena olmadı hani, hakkını yemeyeyim.', allow: ['neigh_musician', 'neigh_masterwork', 'kids_snow', 'kids_story'] },
      { t: 'Çok da uzatmayın, bitirelim hemen.', allow: ['neigh_sweep', 'mishap_spill', 'mishap_laundry_rain'] },
    ],
    socialButterfly: [
      { t: 'Hey komşular, buraya gelin, kaçırmayın!', allow: ['neigh_musician', 'neigh_masterwork', 'neigh_porch_tea'] },
      { t: 'Böyle toplanınca mahalle şenleniyor!', allow: ['neigh_porch_tea', 'neigh_musician', 'neigh_masterwork', 'neigh_bread_gift'] },
      { t: 'Ne güzel denk geldik, herkes burada!', allow: ['neigh_porch_tea', 'neigh_musician', 'neigh_bread_gift'] },
      { t: 'Gülüşümüz sokağa taştı, harika!', allow: ['neigh_porch_tea', 'neigh_musician', 'kids_snow', 'mishap_spill'] },
    ],
    glutton: [
      { t: 'İkram varsa ben buradan ayrılmam!', allow: ['neigh_porch_tea', 'neigh_bread_gift'] },
      { t: 'Kokusunu ta köşeden aldım, geldim!', allow: ['neigh_porch_tea', 'neigh_bread_gift'] },
      { t: 'Ekmek ya da çay kokusu aldıysam tamam!', allow: ['neigh_porch_tea', 'neigh_bread_gift'] },
      { t: 'Bir bardak daha kaldı mı acaba?', allow: ['neigh_porch_tea'] },
    ],
    child: [
      { t: 'Vay canına, bunu nasıl yapıyorsun?', allow: ['neigh_musician', 'neigh_masterwork'] },
      { t: 'Ben de yakından bakabilir miyim?', allow: ['neigh_musician', 'neigh_masterwork'] },
      { t: 'Yaşasın, ben de yardım edeyim!', allow: ['mishap_spill', 'mishap_escape_animal'] },
      { t: 'Aaa, çok komik oldu bu!', allow: ['mishap_wind_hat', 'mishap_escape_animal', 'mishap_spill'] },
    ],
    lowMoodRecover: [
      { t: 'İyi ki katıldım, biraz toparlandım.' },
      { t: 'Tadım yoktu ama yüzüm güldü valla.' },
      { t: 'Yalnız kalmamak gerçekten iyi geldi.' },
      { t: 'İçim açıldı biraz, sağ olun komşular.' },
    ],
  },
};

export const MAHALLE_JOURNAL = {
  kids_kite: (a) => `${a} ve arkadaşları rüzgârı yakalayıp uçurtma uçurdu.`,
  kids_snow: (a) => `${a} ile çocuklar kardan adam yapıp kartopu oynadı.`,
  kids_story: (a) => `${a} çocukları çevresine toplayıp eski bir masal anlattı.`,
  neigh_porch_tea: (a, b) => `${a} ile ${b} kapı önünde çay demleyip komşularla sohbet etti.`,
  neigh_sweep: (a, b) => `${a} ve ${b} el birliğiyle kapı önünü süpürüp pırıl pırıl yaptı.`,
  neigh_musician: (a) => `${a} sokakta ezgi çaldı; komşular çevresinde toplanıp alkış tuttu.`,
  neigh_bread_gift: (a, b) => `${a}, yeni komşu ${genitive(b)} kapısına sıcak ekmek götürdü.`,
  neigh_soup_sick: (a, b, extra) => `${a} ile ${b}, hasta olan ${extra ? genitive(extra) : 'komşularının'} kapısına sıcak çorba bıraktı.`,
  neigh_masterwork: (a, _b, extra) => `${a}, yeni eseri ${extra ? accusative(extra) : 'usta işi yapıtı'} komşularına gösterdi.`,
  neigh_reconcile: (a, b, extra) => `${extra || 'Ortak dostları'} araya girdi; ${a} ile ${b} kırgınlığı geride bırakıp barıştı.`,
  mishap_cat_stuck: (a, _b, extra, place) => `${a}, ${/tepesi/i.test(place ?? '') ? 'ağaçta' : 'çatıda'} kalan ${extra ? accusative(extra) : 'kediyi'} sağ salim aşağı indirdi.`,
  mishap_escape_animal: (a, b, extra) => `${a} ile ${b}, ağıldan kaçan ${animalAccusative(extra)} gülüşerek yerine döndürdü.`,
};

/** Her özel sahne için düzgün Türkçe anı cümlesi (ör. "Ozan ile çatıda kalan Tekir'i indirdi"). */
export const MAHALLE_MEMORIES = {
  kids_kite: (other) => `${other} ile rüzgârı yakalayıp uçurtma uçurdu`,
  kids_snow: (other) => `${other} ile kardan adam yapıp kartopu oynadı`,
  kids_story: (other) => `${other} ile eski bir masal dinledi`,
  neigh_musician: (other) => `${other} ile sokak çalgıcısının ezgisini dinledi`,
  neigh_bread_gift: (other) => `${other} ile yeni komşuya sıcak ekmek götürdü`,
  neigh_soup_sick: (other, extra) => `${other} ile hasta olan ${extra ? dative(extra) : 'komşusuna'} çorba götürdü`,
  neigh_masterwork: (other, extra) => `${other} ile yeni ${extra ? accusative(extra) : 'usta işi eseri'} inceledi`,
  neigh_stargaze: (other) => `${other} ile açık gecede yıldızları izledi`,
  neigh_reconcile: (other) => `${other} ile kırgınlığı geride bırakıp barıştı`,
  mishap_cat_stuck: (other, extra, place) => `${other} ile ${/tepesi/i.test(place ?? '') ? 'ağaçta' : 'çatıda'} kalan ${extra ? accusative(extra) : 'kediyi'} indirdi`,
  mishap_escape_animal: (other, extra) => `${other} ile ağıldan kaçan ${animalAccusative(extra)} ağılına döndürdü`,
};
