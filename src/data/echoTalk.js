// (57) Karardan sonra sakinlerin sohbeti. Karar yaşanırken kasabada olanlar konuşur; seçimi beğenen "pro", beğenmeyen "con" ile açar.
//   pro / con : açılış · py: beğenene katılan, pn: beğenene karşı çıkan · cy: beğenmeyene katılan, cn: beğenmeyene karşı çıkan · f: devam
//   back / br : dönüşten sonraki açılış ve karşılığı. En çok 45 harf; {who} {who2} ekli kullanılabilir.
const t = (pro, con, py, pn, cy, cn, f, back, br) => ({ pro, con, py, pn, cy, cn, f, back, br });

export const ECHO_TALK = {
  'refugees.feed': t(
    ['Kafileye çorba verdik ya, içim rahat uyudum.', 'O küçük oğlan ekmeği nasıl yedi, gördün mü?'], ['Kafileye verdiğimiz erzak az değildi hani.', 'Her gelene kazan kurarsak kazan dayanmaz.'],
    ['Benim de. Tok uğurlamak başka şey.', 'Gördüm, üç dilim! Afiyet olsun.'], ['İyi ettik de, kilere de bir göz atalım.', 'Güzeldi, yalnız her seferinde olmaz.'],
    ['Haklısın, ölçüyü kaçırmayalım.', 'Ben de onu dedim, kimse duymadı.'], ['Aç insana hesap sorulmaz ama komşu.', 'Kazan dolar da, o an geri gelmez.'],
    ['Taşlardan küçük bir işaret bırakmışlar.'], ['Kafiledeki baba tohumla dönmüş, duydun mu?', 'Bir kazan çorba, bir çuval tohum etti!'], ['İyilik yolunu buluyormuş demek.', 'O tohumu en güzel köşeye ekelim.']),
  'refugees.recruit': t(
    ['{who} iyi ki kaldı, eli iş tutuyor.', 'Kafileden yeni bir komşumuz oldu!'], ['Bir kişiyi aldık, ötekiler yola düştü.', 'En ustasını seçmek biraz ayıp olmadı mı?'],
    ['Selamı da güzel, işi de.', 'Çabuk ısındı buraya, sevindim.'], ['Güzel de, gidenler aklımda kaldı.', 'Hele bir alışsın, sonra konuşuruz.'],
    ['Benim de içim buruldu doğrusu.', 'Arabanın arkasından uzun baktım.'], ['Hepsine yer yoktu, birine olsun oldu.', 'Kendisi istedi kalmayı, zorlayan yok.'],
    ['Bohçasını hâlâ tam açmamış.'], ['{who:gen} eski yoldaşları gelmiş, ne güzel!', 'Yol arkadaşları {who:acc} unutmamış.'], ['Elleri boş da gelmemişler üstelik.', 'Demek geride kırgınlık kalmamış.']),
  'refugees.decline': t(
    ['Kafileyi geri çevirdik ama kiler korundu.', 'Herkese yetişemezdik, doğrusu buydu.'], ['Kafilenin arkasından bakakaldım o gün.', 'Kapıda bir bez bebek kalmış, gördün mü?'],
    ['Zor karardı ama birinin vermesi gerekti.', 'Kendi soframız önce gelir, doğru.'], ['Doğru olan hep rahat uyutmuyor.', 'Bir tas çorba kileri batırmazdı.'],
    ['Gördüm. Kimse yerinden kalkamadı.', 'Bir tas çorba verseydik keşke.'], ['Yol tarif ettik, o da bir şeydir.', 'Üzülme, ilerideki köy geniştir.'],
    ['Tekerlek izleri hâlâ yolda duruyor.'], ['O kafileyi komşu köy almış, rahatladım.', 'Tüccar kafileden haber getirmiş.'], ['İyi olmalarına sevindim, vallahi.', 'Demek yol onları doğru yere götürmüş.']),
  'bards.fair': t(
    ['Panayırda ayaklarım su topladı, değdi!', 'O ne panayırdı! Kulağımda hâlâ saz var.'], ['Panayırın gürültüsü hâlâ başımda dönüyor.', 'O kadar ekmek bir panayıra gitti ya...'],
    ['Halaybaşı sensin, belli oldu.', 'Ben de iki gün mırıldanıp durdum.'], ['Güzeldi de, biraz uzun sürdü bence.', 'Eğlendik de, sabah kalkmak zor oldu.'],
    ['Pencereyi kapattım, saz yine girdi.', 'Bir gün yeterdi, ben de öyle derim.'], ['Senin ayağın da ritim tutuyordu ama!', 'Ekmek yine pişer, o akşam pişmez.'],
    ['Flamalar hâlâ asılı, bakınca gülüyorum.'], ['Ozanlar bize türkü yazmış, dinledin mi?', 'Bizim kasabanın da türküsü oldu!'], ['Nakaratı ezberledim bile.', 'Fenerli dizesi en güzeli bence.']),
  'bards.show': t(
    ['Ozanların o akşamı tam kararındaydı.', 'Ateş başında türkü gibisi yok.'], ['Bir akşam yetmedi, tadı damağımda kaldı.', 'Ozanlar gelmişken panayır kurulurdu ya.'],
    ['Ne eksik ne fazla, katılıyorum.', 'Son türküde gözüm doldu, duman sandılar.'], ['Bana sorarsan biraz daha çalsalardı.', 'İyiydi ama tam ısınmışken bitti.'],
    ['Ben de tam açılmıştım, bitti.', 'Büyüğü bir dahaki sefere inşallah.'], ['Azı karar, çoğu baş ağrısı.', 'Ertesi gün iş vardı, iyi oldu.'],
    ['Nota kâğıdını unutmuşlar, okuyan yok.'], ['Ozan mızrabı için dönmüş, ninni bırakmış.', 'Şu yeni ninniyi duydun mu?'], ['Duydum, sonunu getiremeden uyudum.', 'Unutkanlığı bize yaradı demek.']),
  'bards.decline': t(
    ['Ozanlar gitti, akşam sessizliği bize kaldı.', 'İyi ki uğurladık, işimiz vardı.'], ['Ozanları yolladık ya, akşamlar pek sessiz.', 'Bir türkü dinleseydik ne olurdu sanki?'],
    ['Sessizlik de bir türkü sayılır.', 'Herkesin eğlencesi kendine.'], ['Sessizlik iyi de, biraz fazla sessiz.', 'Arada bir türkü insana iyi gelir.'],
    ['Arabaları da ne güzeldi, değil mi?', 'Çocuklar epey el salladı arkalarından.'], ['Yol onların evi, üzülme.', 'Yine gelirler, ozan yol unutmaz.'],
    ['Yolda çiçek yaprakları bırakmışlar.'], ['Ozanlar bize takılmış, dörtlüğü duydun mu?', '"Meydan pek kazık" ne demek yahu?'], ['Duydum, gülmekten kürek düştü.', 'Alınma, kafiye bulamamışlar.']),
  'storm.fortifyIron': t(
    ['Demir kuşaklar dama pek yakıştı.', 'Kuşakları çaktık ya, rüzgâr düşünsün.'], ['O kadar demir dama gitti, içim gitti.', 'Taşla da olurdu, demire kıydık.'],
    ['Şimdi dam bizi değil, biz damı koruyoruz.', 'Sağlam iş gece uykusu demektir.'], ['Sağlam da, demir de kolay çıkmıyor.', 'Biraz fazla sağlam oldu sanki.'],
    ['Maden ocağında ter döken bilir.', 'Ben de sayarken elim titredi.'], ['Demir yine çıkar, dam bir kez uçar.', 'Uçan damın hesabı daha ağır olurdu.'],
    ['Perçinler güneşte ışıl ışıl.'], ['Çoban peynir getirmiş, damlara bakakalmış.', 'Çobanın kendi ağılı uçmuş, duydun mu?'], ['Peyniri hak ettik, tadı da yerinde.', 'Bir gün onunkini de bağlarız.']),
  'storm.fortifyStone': t(
    ['Kalasları çapraz çaktık, dam kımıldamaz.', 'Taş ve kalas, dedemin usulü. Güvenirim.'], ['Kalas çakarken parmağımı da çaktım.', 'Evler yamalı bohçaya döndü bu kalaslarla.'],
    ['Eski usul boşuna eski değil.', 'Çakarken ben de alkışladım.'], ['Usul iyi de görüntü biraz kaba.', 'Demir olsaydı daha rahat ederdim.'],
    ['Benim başparmak da hâlâ mor.', 'Bence de biraz süslü olabilirdi.'], ['Parmak iyileşir, uçan dam geri gelmez.', 'Uçmuş damdan yamalısı iyidir.'],
    ['Artan kalaslar köşede duruyor.'], ['Kalaslardan oturma sırası yapılmış!', 'Şu yeni sırada oturdun mu hiç?'], ['Oturdum, hafif gıcırdıyor, sevdim.', 'Fırtınadan bize sıra kaldı, güzel.']),
  'storm.risk': t(
    ['Hazırlık yapmadık, malzeme elimizde kaldı.', 'Bulutlardan korksak evden çıkmazdık.'], ['Fırtınaya hazırlıksız durmak bana göre değil.', 'Bir iki kalas çakıverseydik keşke.'],
    ['Şans da cesareti severmiş.', 'Odunumuz bize kaldı, o da bir şey.'], ['Şans dediğin bir kez güler, bak dikkat.', 'Ben o gece gözümü kırpmadım ama.'],
    ['Rüzgâr esince hâlâ dama bakıyorum.', 'Çobanı dinlemek lazımdı.'], ['Olan oldu, gerisine bakarız.', 'Her buluta kalas mı yeter komşu?'],
    ['Rüzgâr horozu epey döndü o günlerde.'], ['Çoban düğüm öğretti, sen yapabildin mi?', 'Çoban yine geldi, çayını içti.'], ['Yaptım ama çözemiyorum.', 'İyi adam, lafını da esirgemiyor.']),
  'wolves.fence': t(
    ['Ağılın çiti boyumu geçti, oh be.', 'Yeni çiti gördün mü? Kale gibi!'], ['Çit güzel de manzarayı kapattı.', 'O kadar taş bir ağıla... Neyse.'],
    ['Koyunlar da rahat, ben de.', 'Kurt baksın baksın dönsün.'], ['Kale dedin de, kapısı biraz sıkışıyor.', 'Güzel ama çok malzeme gitti.'],
    ['Koyunları göremez oldum, sesleri var.', 'Taşı ben taşıdım, belim şahit.'], ['Manzarayı kurt da görmüyor, fena mı?', 'Bir kez yapılır, yıllarca durur.'],
    ['Sürgüsünü üç kişi zor kapatıyor.'], ['Kurtlar çite bakıp dönmüş, izler söylüyor.', 'Koyunlar rahat ya, yünleri kabarmış.'], ['Emek boşa gitmemiş, ne güzel.', 'O yünden bir atkı isterim.']),
  'wolves.dogs': t(
    ['Köpekler nöbette, ben yatakta. Güzel düzen.', 'Ağılın bekçisi kuyruk sallıyor!'], ['Koca sürüyü köpeklere bıraktık, ne bileyim.', 'Köpek de korkar kurttan, çit lazımdı.'],
    ['Kemik parasına çalışan bekçi, bulunmaz.', 'Ben de yastığımdan kıstım, ona verdim.'], ['İyi hoş da, onlar da yorulur.', 'Yine de bir çit fena olmazdı.'],
    ['Gece havlama duyunca kalktım baktım.', 'Çit havlamaz ama durur, değil mi?'], ['Sen o dişleri görmedin galiba.', 'Kulakları benden iyi duyuyor, güven.'],
    ['Ağılın yanına bir minder koymuşlar.'], ['{dog:dat} tasma takılmış, tören bile olmuş!', '{dog} tasmasıyla pek havalı geziyor.'], ['Gördüm, göğsü kabarmıştı.', 'Hak etti. Ben selam durdum.']),
  'wolves.risk': t(
    ['Kurtlara dokunmadık, onlar da canlı işte.', 'Bir iki iz var diye telaşa gerek yoktu.'], ['Ağılın orada iz gördüm, içim ürperdi.', 'Kurda karşı bir çit bile çekmedik ya!'],
    ['Orman da onların evi sayılır.', 'Telaş koyunu da ürkütür zaten.'], ['Canlı da, koyunlarımız da canlı.', 'Sen o ulumayı duymadın herhâlde.'],
    ['Ben de kapıyı iki kez kilitliyorum.', 'O gece kimse rahat uyumadı.'], ['İzden korkma, iz ısırmaz.', 'Olur böyle şeyler, toparlanırız.'],
    ['Pati izleri avucumdan büyük.'], ['Komşu çoban ağıla uğramış, sağ olsun.', 'Kuzuyu gördün mü, ne tatlı şey!'], ['Komşuluk dediğin böyle olur.', 'Gördüm, kucağımdan inmedi.']),
  'masterOffer.pay': t(
    ['{who} kaldı ya, tezgâh boş kalmadı.', 'Emeğin karşılığı verildi, helal olsun.'], ['{who} zam aldı, bize de düşer mi?', 'Kasadan epey altın çıktı bu işe.'],
    ['Usta gidince iş yarım kalırdı.', 'İyi ustanın kıymeti bilinmeli.'], ['Güzel de, ötekilerin emeği ne olacak?', 'İyi oldu ama kasa da hatırlasın.'],
    ['Ben de sessizce çalışıyorum hani.', 'Kese bile zam istiyor artık.'], ['O gitse yerine kimi koyacaktık?', 'Altın döner, usta dönmez.'],
    ['Kapısına küçük bir levha asmışlar.'], ['{who} yepyeni aletler almış, duydun mu?', 'Yeni aletler pırıl pırıl, gördün mü?'], ['Zam yerini bulmuş desene.', 'Usta dediğin böyle çoğalır işte.']),
  'masterOffer.feast': t(
    ['{who} için kurulan sofra ne güzeldi!', 'Loncacı bile bizde kalmak istedi, bak sen.'], ['Sofra güzel de, zam olsa kalırdı bence.', 'Bir övgüyle ne kadar oyalanır ki?'],
    ['O alkışı görünce benim de gözüm doldu.', 'Böyle sofra insanı köklendirir.'], ['Sofra biter, kira kalır demişler.', 'Güzeldi de tencere erken bitti.'],
    ['Alkış karın doyurmaz, doğru.', 'Hatır da bir yere kadar.'], ['Sen o gülüşü görmedin, kalır o.', 'Hatır bazen altından ağırdır.'],
    ['Masadaki çiçeği kimse kaldıramadı.'], ['Bu kez sofrayı {who} kurmuş!', '{who:gen} sofrasında yer kapabildin mi?'], ['Hatır hatırı doğuruyor işte.', 'Kaptım, tencerenin dibi benimdi.']),
  'masterOffer.release': t(
    ['{who} şehre gitti, yolu açık olsun.', 'Gitmek isteyeni tutmadık, doğrusu bu.'], ['{who} gidince sokak eksik kaldı.', 'Tutsaydık kalırdı, gözü bizdeydi.'],
    ['Şehir ona iyi gelir umarım.', 'Gönlü rahat gitti, o da güzel.'], ['Doğru da, sesi kulağımda.', 'İyi dedik ama yerine kim geçecek?'],
    ['Selam verecek biri eksildi.', 'Tezgâhına bakamıyorum bile.'], ['Mektup yazar, unutmaz bizi.', 'Zorla kalan gönülsüz çalışır.'],
    ['Aletleri hâlâ bıraktığı gibi asılı.'], ['{who:abl} mektup gelmiş, okudun mu?', 'Şehirden hediye paketi gelmiş!'], ['Okudum, sesi satırlardan geliyor.', 'Bizi unutmamış, içim ısındı.']),
  'neighborFeud.side': t(
    ['{who} haklıydı, açık konuşuldu.', 'Çit meselesi bitti, haklı belli oldu.'], ['{who2} pek kırgın dolaşıyor bu ara.', 'Birini haklı, birini küs ettik.'],
    ['Lafı dolandırmamak iyi oldu.', 'Herkes yerini bildi en azından.'], ['Haklı olmak komşu kazandırmıyor ama.', 'Bitti dedin de, yüzler hâlâ asık.'],
    ['Ben de selam verdim, başını eğdi.', 'Bir özür çok şeyi düzeltirdi.'], ['Doğruyu söylemek de gerekir.', 'Kırgınlık geçer, çit yerinde durur.'],
    ['Aralarına ip bile çekmişler.'], ['{who2} meydanda bekliyordu, gördün mü?', '{who2:gen} meselesi yine konuşuldu.'], ['Gördüm. Beklemek de cesaret ister.', 'İyi oldu, içinde kalmasın.']),
  'neighborFeud.scold': t(
    ['İkisi de azarı yedi, sokak sustu.', 'Koca insanlara azar iyi geldi vallahi.'], ['İkisini birden azarlamak kolay iş oldu.', 'Azar işitince ikisi de küstü bak.'],
    ['Dün pencerem açık uyudum.', 'Suratları asık ama sesleri kısık.'], ['Sustular da barışmış sayılmazlar.', 'Bir tatlı söz daha iyi gelirdi.'],
    ['Haklısı da vardı aslında arada.', 'Sofra kurulsa çoktan gülerlerdi.'], ['Hiç değilse aynı şeye kızıyorlar.', 'Bağırmayı bıraktılar ya, yeter.'],
    ['İki ayrı taburede sırt sırtalar.'], ['{who} ile {who2} çiti onarmış!', 'İki küs aynı çekici paylaşmış!'], ['Ortak dertleri azar olmuş, güldüm.', 'Azarın bereketi varmış demek.']),
  'neighborFeud.reconcile': t(
    ['{who} ile {who2} el sıkıştı, oh!', 'Barış sofrası sokağa iyi geldi.'], ['Barıştılar da çit hâlâ eğri duruyor.', 'Haklı kimdi, onu konuşan olmadı.'],
    ['Aynı tabaktan yediler, gözümle gördüm.', 'Gülüşleri bizim eve kadar geldi.'], ['Dur bakalım, bir hafta geçsin.', 'Güzel de, sebep hâlâ yerinde.'],
    ['Halının altı doldu biraz.', 'Ben de onu merak ediyorum.'], ['Çit eğri olsun, komşu doğru olsun.', 'Haklılık soğur, çorba soğumasın.'],
    ['Masadaki iki bardak hiç ayrılmıyor.'], ['{who} ile {who2} fidan dikmiş!', 'Çitin yerinde artık bir fidan var.'], ['Gölgesinde ilk çayı ben içerim.', 'Küslükten ağaç çıktı, ne güzel.']),
  'drought.muster': t(
    ['Kova zincirinde kolum koptu ama değdi.', 'Kuyudan bahçeye tek sıra olduk, ne gündü!'], ['Kollarımı hâlâ kaldıramıyorum o günden.', 'Kovaları taşıdık da, dinlenen olmadı.'],
    ['Toprağın rengi döndü, gördün mü?', 'Yanımdaki yarısını üstüme döktü.'], ['Güzeldi de, belim aynı fikirde değil.', 'Bir daha olursa sıranın sonundayım.'],
    ['Ben kaşığı bile zor tutuyorum.', 'Erken yatmak hakkımızdı bence.'], ['Fideler ayakta, kol da iyileşir.', 'Yorulduk ama birlikte yorulduk.'],
    ['Kovalar bahçenin kenarında duruyor.'], ['Suladığımız bahçeden karpuz çıkmış!', 'O karpuzda benim kovanın payı var!'], ['Tadı kol ağrısını unutturdu.', 'Çekirdeğini saklıyorum, yine ekeriz.']),
  'drought.buy': t(
    ['Erzak kapıya geldi, kimse yorulmadı.', 'Kervan tam vaktinde yetişti.'], ['O unun fiyatını duyunca oturdum.', 'Kervancı kuraklığı iyi değerlendirdi.'],
    ['Altın yenmez, un yenir.', 'Çuvalları görünce rahatladım.'], ['Yorulmadık da, kese hafifledi.', 'Vaktinde de, biraz pahalıya.'],
    ['Ben de iki kez sordum, doğruymuş.', 'Kovayla su taşısak bedavaydı.'], ['Aç kalmaktan ucuzdur komşu.', 'Pazarlık yapacak hâlimiz yoktu.'],
    ['Çuvalların birkaçı hâlâ girişte.'], ['Kervancı vicdan yapmış, geri dönmüş!', 'İki çuval daha gelmiş, bedava!'], ['Dünyada böylesi de varmış.', 'Demek pazarlığı uykusunda yapmış.']),
  'drought.wait': t(
    ['Bekledik, kimse güneş altında yorulmadı.', 'Sabır da bir iştir, bekledik işte.'], ['Bahçenin toprağı çatladı, içim çatladı.', 'Bekleyince yağmur gelmiyormuş demek.'],
    ['Bu sıcakta kova taşınmazdı zaten.', 'Toprak dinlenince güçlenir derler.'], ['Biz yorulmadık, fideler yoruldu.', 'Sabır güzel de, toprak sabırsız.'],
    ['Korkuluk bile terliyor, baksana.', 'Bir kova dökseydik keşke.'], ['Yağmur geç kalır ama gelir.', 'Üzülme, kökler derindedir.'],
    ['Korkuluk çatlağın başında nöbette.'], ['Bahçıvanlar yağmur fıçısı istemiş.', 'Şu fıçı fikrini duydun mu?'], ['Akıllıca, keşke önceden olsaydı.', 'Duydum, çizimi bile varmış.']),
  'census.send': t(
    ['Gönüllülere azık verdik, yüzleri güldü.', 'Krallık defterinde adımız iyi yazıldı.'], ['Gençler giderken boğazım düğümlendi.', 'O azıkla bir hafta yerdik biz.'],
    ['O börekler sınırı görmez, söyleyeyim.', 'Uğurlamak da bir ustalıktır.'], ['İyi yazıldı da, gidenler genç daha.', 'Ad güzel, ama akşam sofrası sessiz.'],
    ['El sallarken gözüme toz kaçtı.', 'Çuvalı bağlarken ben de iç çektim.'], ['Kendi istekleriyle gittiler, unutma.', 'Aç yollamaktan iyidir komşu.'],
    ['Krallık bayrağı hâlâ meydanda.'], ['Gönüllüler dönmüş, torba bile yıkanmış!', 'Bize nişan getirmişler, gördün mü?'], ['Sağ salim ya, gerisi boş.', 'Torbayı yıkayan gençten korkma.']),
  'census.pay': t(
    ['Bedeli ödedik, kimse yola çıkmadı.', 'Altın gitti ama herkes sofrada.'], ['Memurun kesesi bizden dolgun gitti.', 'O altınla iki dam onarılırdı.'],
    ['Herkes yerinde, en güzeli bu.', 'Sayımdan çok insan önemli.'], ['İyi de, her yıl gelirse ne yaparız?', 'Sofra dolu da kasa boş kaldı.'],
    ['Sayarken elim cebime gitti.', 'Bir de makbuz bıraktı, süs gibi.'], ['Damı onarırız, giden genci getiremeyiz.', 'Kimsenin canı yanmadı, buna bak.'],
    ['Makbuzu meydana asmışlar, damgalı.'], ['Memur fazla almış, geri getirmiş!', 'Dürüst memur görmüşlüğüm oldu.'], ['Üç gece uyuyamamış, kıyamam.', 'Buna bir çay ısmarlanır.']),
  'census.refuse': t(
    ['Memuru geri çevirdik, göğsüm kabardı!', 'Gençlerimiz burada, hayır dedik.'], ['Krallığa hayır demek hayra çıkmaz.', 'Memurun yüzü sirke gibiydi giderken.'],
    ['O kapıda ben de dimdik durdum.', 'Bir "hayır" bazen yeter.'], ['Kabardı da, bunun bir de yarını var.', 'Hayır dedik ama nazikçe olabilirdi.'],
    ['Deftere büyük harfle yazdı, gördüm.', 'Bir ayran verseydik bari.'], ['Kral bizi değil, biz bizi düşündük.', 'Sirke de lazım, turşu kurarız.'],
    ['Yırtık ferman hâlâ direkte.'], ['Aynı memur gelmiş, bu kez kapı saymış.', 'Memur kendi çayını getirmiş, duydun mu?'], ['Ayran içimde kalmıştı, iyi oldu.', 'Kümesi de kapıdan saymış mı?']),
  'plagueRumor.close': t(
    ['Kapılar kapandı, o gün rahat uyudum.', 'Bir gün kimse gelmedi, ne huzurdu.'], ['Çerçiyi kapıdan çevirdik, ayıp oldu.', 'Bir söylentiye kapı kapatılır mı?'],
    ['Tedbir iyidir, zararı yok.', 'Ben evde iki iş bitirdim.'], ['Huzur da, pazar bomboştu.', 'Çerçinin yüzü gözümün önünde.'],
    ['Bari ekmek uzattık, o da bir şey.', 'Bir gün daha sürse sıkılırdım.'], ['Çocuğu olan başka düşünür.', 'Bir gün geçti gitti, büyütme.'],
    ['Kapıdaki levha hâlâ orada.'], ['Salgın dedikleri nezleymiş, güldüm.', 'Çerçi sabun getirmiş, lavantalı!'], ['Gülelim de yine elimizi yıkayalım.', 'Yemeyin demiş, demek yiyen olmuş.']),
  'plagueRumor.herbs': t(
    ['Raflar ot dolu, içim ferah.', 'Kapılar açık, şifa hazır. Akıllıca oldu.'], ['O ot çorbası hâlâ dilimde, öğh.', 'Hasta yok, ot çok. Paraya yazık.'],
    ['Kokusu bile iyi geliyor.', 'Şifacıya güvenim tam.'], ['Ferah da, tadı berbat.', 'Akıllıca ama biraz pahalı oldu.'],
    ['Ben burnumu tutup içtim.', 'Şimdi hepsini içeceğiz galiba.'], ['Lazım olunca ararsın, bulursun.', 'Hasta yoksa ottandır belki.'],
    ['Otlar kurutmada, sokak mis gibi.'], ['Otlarımız komşu köye de yetmiş!', 'Otun karşılığı bal olmuş, gördün mü?'], ['Acı gitti, tatlı geldi.', 'Paylaşınca çoğalıyor demek.']),
  'plagueRumor.ignore': t(
    ['Söylentiyle iş durmadı, tarla işlendi.', 'Panik yapmadık, iyi ettik bence.'], ['Üç komşumuz yatağa düştü, ihmal bu.', 'Bir avuç ot alsaydık böyle olmazdı.'],
    ['Panik de bir hastalık zaten.', 'Çorbayla ayağa kalkarlar.'], ['İş durmadı da üç kişi durdu.', 'Yatanlara sor bir de onu.'],
    ['Kapılarına çorba bıraktım.', 'Öksürük duyunca içim gidiyor.'], ['Olan oldu, şimdi bakmak lazım.', 'Kimse bilerek yapmadı komşu.'],
    ['Kapı önlerinde çorba tasları var.'], ['Meydana leğen istemişler, duydun mu?', 'El yıkama işi konuşuluyor meydanda.'], ['Duydum, çok da doğru söylemişler.', 'Sabunu bulan sıraya girsin.']),
  'travelingTheater.pay': t(
    ['Kral tacını çorbada buldu ya, öldüm!', 'Gerçek sahne gördük, unutulur mu?'], ['Oyun güzeldi de, altın da güzeldi.', 'O gece kahkahadan uyuyamadım, sizden.'],
    ['Soytarının düşüşüne hâlâ gülüyorum.', 'Perde açılınca nefesimi tuttum.'], ['Güldük de, kese ağladı biraz.', 'Son sahne bana biraz uzun geldi.'],
    ['Bir oyuna o kadar para... Neyse.', 'Ben de yastıkla kulak kapattım.'], ['Gülmenin fiyatı olmaz komşu.', 'Çocukların yüzünü görmedin mi?'],
    ['Sahne tahtaları meydanda kaldı.'], ['Yeni oyunda bizim meydan varmış!', 'Oyuncu geri gelmiş, bizi oynuyorlar!'], ['Beni kim oynuyor acaba?', 'Ünlü olduk desene.']),
  'travelingTheater.feed': t(
    ['Oyuncular doydu, biz güldük. Denk oldu.', 'Küçük oyun, büyük kahkaha!'], ['Gösteri kısaydı, sofra uzundu.', 'Perdesiz tiyatro mu olurmuş?'],
    ['Aç ayı lafına hâlâ gülüyorum.', 'Karnı tok oyuncu güzel düşüyor.'], ['Güldük de, tam sahne olsa başkaydı.', 'Kısacık sürdü, doyamadım.'],
    ['Onlar yedi, biz iki dakika güldük.', 'Bir çarşaf gerseler ona da razıydım.'], ['Kasadan altın çıkmadı, unutma.', 'Perde yoktu ama yürek vardı.'],
    ['Kostüm sandığını burada unutmuşlar.'], ['Soytarı tencereyi reçelle getirmiş!', 'Boş tencere dolu dönmüş, gördün mü?'], ['Şakalar da içindeymiş, dikkat.', 'Böyle misafir her gün gelsin.']),
  'travelingTheater.refuse': t(
    ['Tiyatro gitti, iş vaktinde bitti.', 'O gece sessizdi, güzel uyudum.'], ['Tiyatroyu çevirdik, çocuklar pek üzüldü.', 'Bir gece gülsek kıyamet mi kopardı?'],
    ['Her gelene sahne kurulmaz ya.', 'Ben de erken yattım, iyi geldi.'], ['İş bitti de, yüzler asık kaldı.', 'Uyku güzel, ama kahkaha da güzel.'],
    ['Kapıdan nasıl baktılar, gördüm.', 'Arabaları ne kadar renkliydi...'], ['Yine gelirler, yol hep aynı yol.', 'Çocuklar oyunu kendileri buluyor.'],
    ['Çocuklar sandıktan sahne yapmış.'], ['Çocukların oyununu izledin mi?', 'Tavuklu kral oyununu duydun mu?'], ['İzledim, tavuk çok başarılıydı.', 'Kumpanyadan iyi olmuş vallahi.']),
  'lostChild.all': t(
    ['Meşalelerle ormana indik, {who} bulundu!', 'Herkes aynı adı seslendi, içim titredi.'], ['Herkesi ormana döktük, işler kaldı.', 'O geceden beri ayaklarım sızlıyor.'],
    ['Kovukta uyuyormuş, masal gibi.', 'Böyle günde belli oluyor kasaba.'], ['Bulundu ya. Ama hepimiz tükendik.', 'Güzeldi de, bekçiler de yeterdi.'],
    ['Yarımızı yollasak da olurdu.', 'Bacaklarım bana küstü.'], ['Senin çocuğun olsa ne derdin?', 'Yorgunluk geçer, o gece geçmezdi.'],
    ['Orman kıyısında bir meşale kalmış.'], ['{who} arayanları resme dökmüş!', 'Resimdeki sincabı gördün mü?'], ['Meşaleler güneş gibiymiş, doğru.', 'Beni de çizmiş, kulağım kocaman.']),
  'lostChild.guards': t(
    ['Bekçiler {who:acc} buldu, işin ehli.', 'Sessizce arayıp buldular, helal olsun.'], ['Bekçiler ararken elim kolum bağlıydı.', 'Hepimiz çıksak daha çabuk bulunurdu.'],
    ['İzi takip etmek de sanat.', 'Biz de sabah dinç kalktık.'], ['Buldular da, beklemek zordu.', 'Ben yine de gitmek isterdim.'],
    ['Pencerede sabahı ettim.', 'Meşale bile yakmıştım, kaldı.'], ['Kalabalık izi bozar, onlar bilir.', 'Buldular ya, gerisi önemli değil.'],
    ['Oraya küçük bir levha koymuşlar.'], ['{who:dat} düdük vermişler, duydun mu?', 'İki düdük sesi duydun mu sen de?'], ['Duymayan kalmadı, günde on kez.', 'Koşa koşa gittim, sincap bulmuş.']),
  'lostChild.wait': t(
    ['Sabahı bekledik, {who} kendi döndü.', 'Karanlıkta aramak da tehlikeliydi.'], ['O gece kimse kapıya çıkmadı, ayıp.', '{who:gen} ailesi hâlâ kırgın.'],
    ['Döndü ya, gerisi laf.', 'Gün ışığı en iyi fenerdir.'], ['Kendi döndü de, ya dönmeseydi?', 'Bari seslenseydik ormana.'],
    ['Benim de içimde kaldı o gece.', 'Selam verdim, başlarını çevirdiler.'], ['Kötü niyet yoktu, onlar da anlar.', 'Zaman lazım, biraz da çay.'],
    ['Kapılarında bir fener yanıyor.'], ['O kapıdaki feneri konuşuyor herkes.', '{who:gen} ailesiyle görüşülmüş.'], ['Fenerin sönmesi zaman ister.', 'İyi olmuş, içeride kalmasın.']),
  'bumperHarvest.feast': t(
    ['Hasat şöleninde kemerim koptu!', 'O dolmayı kim yaptı, bilen var mı?'], ['Şölen bitti, tencereler bana kaldı.', 'O kadarını satsak altın olurdu.'],
    ['Ben iki delik gevşettim, sus.', 'Bereket dediğin paylaşınca güzel.'], ['Güzeldi de, mide aynı fikirde değil.', 'Bir kısmını saklasaydık keşke.'],
    ['Yıkadım yıkadım bitmedi.', 'Kervan da tam geçiyordu hani.'], ['Bir gün de böyle olsun komşu.', 'Altın o gece türkü söylemezdi.'],
    ['Başak demetleri hâlâ süs duruyor.'], ['Komşu köy tencereyi dolu yollamış!', 'Tencere içinde ne geldi, gördün mü?'], ['Boş kap yola çıkmazmış, güzel töre.', 'Gördüm, kapağını ben açtım.']),
  'bumperHarvest.sell': t(
    ['Fazla kabak altına döndü, iyi iş.', 'Kervan yüklendi, ambar nefes aldı.'], ['Koca hasadı sattık, bir şölen yapmadık.', 'Kabaklar gitti, sofra eksik kaldı.'],
    ['Emeğin karşılığı görülünce tatlı.', 'Çürüyeceğine gitsin, doğru.'], ['Altın iyi de, tadı yok.', 'Ambar boşaldı, umarım yeter.'],
    ['Bir gece eğlenseydik fena mı olurdu?', 'Kokusunu bile alamadık.'], ['Altınla kışın odun alınır ama.', 'Bize de yetecek kadar kaldı.'],
    ['Boş kasalar girişte duruyor.'], ['Kervancı kâr payı getirmiş, inanır mısın?', 'Kabağımız pazarda ün salmış!'], ['Dürüst tüccara çay bedava.', 'Şiir bile yazmışlar, okuyan var mı?']),
  'bumperHarvest.give': t(
    ['Sepetler kapı kapı dolaştı, içim ısındı.', 'Payını alanların yüzünü gördün mü?'], ['Hasadı dağıttık, bana düşen olmadı.', 'Verdik de, çalışan ne kazandı?'],
    ['Paylaşınca azalmıyor, garip.', 'Gördüm, ben de gülümsedim.'], ['Güzel de, bir şölen de olurdu.', 'İyi oldu, ama kasa da bakıyor.'],
    ['Sırayla hepimize uğrasa bari.', 'Biraz da emeğe pay düşsün.'], ['Senin sofran doluydu, şükret.', 'Kazanç bazen bir teşekkürdür.'],
    ['Kapı önlerinde sepetler var hâlâ.'], ['{who} bu kez çorba taşımış!', 'Sepeti alan şimdi tencere veriyor.'], ['İyilik elden ele dolaşıyor.', 'Bereketin yolu buymuş demek.']),
};
// Çocuk kararı kendince konuşur
export const ECHO_TALK_KID = {
  refugees: ['Kafiledeki oğlanla el salladık birbirimize!'], bards: ['Ben de ozan olacağım, sazım yok ama!'], storm: ['Rüzgâr horozu gece konuşuyor mu acaba?'], wolves: ['Kurt gelirse ona masal anlatırım!'],
  masterOffer: ['Şehirde evler bulutlara değiyor mu?'], neighborFeud: ['Büyükler de çit için küsüyormuş!'], drought: ['Kovayla su taşımak oyun gibi olur!'], census: ['Memur beni de saydı mı acaba?'],
  plagueRumor: ['Ellerimi yıkadım, bak, iki kere!'], travelingTheater: ['Ben kral olurum, sen de tavuk!'], lostChild: ['Sincapların evi nerede, biliyor musun?'], bumperHarvest: ['Kabağın içinde ev kurulur mu?'],
};
