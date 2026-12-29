// (55) Konu ailesi 5: Gündelik (10 konu).
// Hava, mevsim, yemek, hayvanlar, yorgunluk, yarının planı, yaşlının hatırası, çocuğun sorusu, doğa/sokak, akşam/sabah.
// Her söz gerçek havaya, mevsime, saate ve kasabadaki yapılara uygundur (req / variants / tag-tags).

export const DAILY_TOPICS = [
  {
    id: 'daily_weather',
    family: 'daily',
    tone: 'warm',
    variants: {
      sunny: {
        open: [
          'Güneş bugün yüzümüzü güldürdü valla.',
          'Gökyüzü masmavi, tam yürüyüşlük hava.',
          'Bugün hava pırıl pırıl, rüzgâr da tatlı.',
          'Böyle açık havada dışarıda durmak başka.',
        ],
        reply: {
          grumpy: ['Yarın bozar, havaya güven olmaz.', 'Eh, güneşli gün fena sayılmaz tabi.'],
          introvert: ['Bu dingin güneş çok hoşuma gidiyor.', 'Tam sakin sakin yürümelik bir gün.'],
          cheerful: ['Güneş açınca neşem ikiye katlanır!', 'Kasaba pırıl pırıl parlıyor bugün!'],
          glutton: [
            { t: 'Bu güneşin altında buz gibi şerbet!', req: 'sherbet' },
            'Açık havada insan çabuk acıkıyor!',
          ],
          ambitious: ['Bu havada işler iki kat hızlı biter!', 'Tam çalışma havası, boşa harcamayalım.'],
          natureLover: ['Güneş, yaprak, gökyüzü... hepsi şahane.', 'Göğün mavisi bugün ne güzel baksana!'],
          elder: ['Güneş kemiklerimi ısıttı bugün evlat.', 'Açık günün bereketi ayrı olur.'],
          child: ['Bak gökyüzü hiç bulutsuz bugün!', 'Bu havada yakalamaca çok güzel olur!'],
          default: ['Gerçekten öyle, çok hoş bir gün.', 'Tam da dışarıda vakit geçirmelik.'],
        },
        follow: [
          'İnşallah akşama kadar böyle açık sürer.',
          'Böyle günlerde insanın eve giresi gelmiyor.',
          'Yarın da böyle güneşli olsa ne güzel.',
        ],
        react: [
          'Aynen, tadını çıkarmak gerek.',
          'İki adım yürümek bile iyi geldi.',
          'Hava açıkken her şey kolay geliyor.',
        ],
      },
      clearNight: {
        open: [
          'Gece gökyüzü tertemiz, yıldızlar pırıl pırıl.',
          'Hava açık, gece serinliği tatlı geliyor.',
          'Bu akşam gök masal gibi açık.',
        ],
        reply: {
          grumpy: ['Açık gece iyidir, yarın yağmur çıkmaz.', 'Serin ama huzurlu, lafım yok.'],
          introvert: ['Yıldızlı göğü izlemek çok sakinleştirici.', 'Bu gece sessizliği bana iyi geliyor.'],
          cheerful: ['Yıldızlara bak, ne güzel parlıyorlar!', 'Açık gece olunca sohbet de uzuyor!'],
          glutton: ['Bu serinlikte bir bardak sıcak çay!', 'Gece havası insanın iştahını açıyor.'],
          ambitious: ['Gece açık, yarın sabah erkenden iş başı.', 'Dinlenip yarın taze güçle devam ederiz.'],
          natureLover: [
            { t: 'Ateşböcekleri de çıkmış, baksana!', req: 'fireflies' },
            'Yıldızlar ve serin rüzgâr... ne huzur.',
          ],
          elder: ['Açık gecede göğe bakmak ömür uzatır.', 'Böyle duru geceleri hep sevmişimdir.'],
          child: ['Yıldızlar neden göz kırpıyor sanki?', 'Ben en parlak yıldızı buldum bile!'],
          default: ['Gerçekten çok duru bir gece.', 'Bu dingin hava insana iyi geliyor.'],
        },
        follow: [
          'Yarın da hava açık olur gibi duruyor.',
          'Böyle gecelerde yürümek bile keyifli.',
          'Gece serinliği günün yorgunluğunu aldı.',
        ],
        react: [
          'Aynen öyle, huzurlu bir akşam.',
          'Yarın da güzel bir gün olur inşallah.',
          'Çok doğru dedin, içi açılıyor insanın.',
        ],
      },
      cloudy: {
        open: [
          'Bulutlar toplandı, hava epey kapalı.',
          'Gökyüzü gri bugün, yağmur mu geliyor?',
          'Bugün güneş saklandı ama hava bunaltmıyor.',
          'Bulutlu hava ama esinti fena değil.',
        ],
        reply: {
          grumpy: ['Birazdan yağmur indirirse şaşmam.', 'Kapalı hava içimi karartıyor biraz.'],
          introvert: ['Bulutlu, dingin günleri severim ben.', 'Göz almayan yumuşak bir ışık var bugün.'],
          cheerful: ['Bulut varsa da keyfimiz yerinde olsun!', 'Güneş olmasa da işimiz rast gitsin!'],
          glutton: ['Kapalı havada sıcak çorba iyi gider!', 'Bulutlu günde çay üstüne çörek şart!'],
          ambitious: ['Sıcak bunaltmıyor, rahat çalışırız!', 'Yağmur düşmeden dış işleri bitirelim.'],
          natureLover: ['Bulutların şekli habire değişiyor bak.', 'Toprak nem kokuyor, bereket habercisi.'],
          elder: ['Eski dizlerim sızlıyor, yağış yakın.', 'Bulutlu gün de lazım, toprak soluklanır.'],
          child: ['Şu bulut kocaman koyuna benziyor bak!', 'Yağmur yağarsa su birikintisine basalım!'],
          default: ['Öyle valla, ne sıcak ne soğuk bugün.', 'Yağmadan işleri toparlasak iyi olur.'],
        },
        follow: [
          'Yağmur inmeden eve dönsek iyi olur.',
          'Böyle yumuşak havada yürümek de rahat.',
          'Akşama doğru açar belki gökyüzü.',
        ],
        react: [
          'Umarım açar, yoksa saçak altı bekler.',
          'Aynen, hazırlıklı olmakta fayda var.',
          'Hayırlısı, her havanın tadı ayrı.',
        ],
      },
      rain: {
        open: [
          'Bu yağmur iyice bastırdı, sırılsıklam olduk.',
          'Damlalar çatıda durmadan tıkırdıyor bugün.',
          'Yağmur yağdı, sokaklar çamur oldu hep.',
          'Şu sağanak bir türlü dinmedi gitti.',
        ],
        reply: {
          grumpy: ['Pabuçlarım su çekti, ne bitmez yağmur!', 'Dışarıda iş kalmıyor böyle yağışta.'],
          introvert: ['Yağmur sesi insana huzur veriyor aslında.', 'Saçak altında dinlemek hoşuma gidiyor.'],
          cheerful: ['Olsun, bahçeler bayram ediyor bugün!', 'Islansak da gülüşümüz kurumasın!'],
          glutton: ['Yağmurlu günde sıcak çorba gibisi yok!', 'İçeride çay demleyip çörek yemeli!'],
          ambitious: ['İç işleri toparlamak için tam vakit.', 'Yağmur dinince hemen tempoya döneriz.'],
          natureLover: ['Toprak suya doydu, fidanlar coşacak!', 'Yağmur sonrası toprak kokusuna bayılırım.'],
          elder: ['Rahmet yağıyor evlat, şikâyet etme.', 'Kuru kalmaya bak, üşütme sakın.'],
          child: ['Yağmur damlaları burnuma düşüyor!', 'Sonra gökkuşağı çıkacak mı acaba?'],
          default: ['Gerçekten çok yağıyor, kuru yer kalmadı.', 'Neyse ki tarlalara iyi gelir bu yağış.'],
        },
        follow: [
          'Kuru bir köşede biraz soluklanalım.',
          'Islanan giysileri ocakta kurutmak lazım.',
          'Birazdan hafiflerse işlere yetişiriz.',
        ],
        react: [
          'Aman üşütme, dikkat et kendine.',
          'Haklısın, sıcak bir çay şart oldu.',
          'Toprak sevindi ya, gerisi hallolur.',
        ],
      },
      storm: {
        open: [
          'Ne sert fırtına bu, gök gürlüyor resmen!',
          'Şimşekler çakıyor, dışarıda durulmaz şimdi.',
          'Rüzgâr çatıları sallıyor, fena bastırdı!',
        ],
        reply: {
          grumpy: ['Çatılar sağlam kalsın da, başka dert yok!', 'Böyle fırtınada dışarı çıkmak akıl işi değil.'],
          introvert: ['Gök gürültüsü epey ürkütücü bugün.', 'Kapalı yerde beklemek en güvenlisi.'],
          cheerful: ['Sert geldi ama tez geçer bu fırtına!', 'Sağlam çatımız var ya, keyfimiz bozulmasın!'],
          glutton: ['Fırtına dinerken sıcak çorba kaynasın!', 'Kuru yerde bir lokma yiyip bekleyelim.'],
          ambitious: ['Dinince hemen hasar var mı bakalım.', 'Sağlam yapı böyle günde belli olur.'],
          natureLover: ['Rüzgâr ağaçları eğiyor, dallar kırılmasa.', 'Doğanın gücü karşısında insan küçülüyor.'],
          elder: ['Fırtına şiddetli olur ama kısa sürer.', 'Saçak altında bekle, acele etme evlat.'],
          child: ['Gök gürleyince kulaklarımı kapatıyorum!', 'Şimşek neden bu kadar parlak çakıyor?'],
          default: ['Aman dikkat, kapalı yerde duralım.', 'Umarım hiçbir yapıya zarar vermez.'],
        },
        follow: [
          'Birkaç saate diner, gök yine açar.',
          'Herkes içeri girdiyse içim rahat.',
          'Fırtına bitince etrafı bir yoklarız.',
        ],
        react: [
          'İnşallah zararsız atlatırız bunu.',
          'Doğru dedin, şimdilik beklemek en iyisi.',
          'Aman kimseye bir şey olmasın yeter.',
        ],
      },
      mist: {
        open: [
          'Sis bütün vadiyi sardı, önümüz zor seçiliyor.',
          'Sabah sisi nehir üstünden yükselmiş yine.',
          'Bu yoğun siste kasaba masal gibi duruyor.',
        ],
        reply: {
          grumpy: ['Önümü göremiyorum, adımımı zor atıyorum.', 'İyi de biraz çabuk dağılsa bari.'],
          introvert: ['Sisli sabahların sessizliğini çok severim.', 'Her şey yumuşacık görünüyor siste.'],
          cheerful: ['Saklambaç havası resmen, ne hoş!', 'Güneş yükselince pırıl pırıl açar!'],
          glutton: ['Sisli sabahın ilacı dumanı tüten çay!', 'Böyle serinlikte sıcak ekmek şart!'],
          ambitious: ['Sis kalkana kadar yakın işleri bitirelim.', 'Görüş açılınca hemen hızlanırız.'],
          natureLover: ['Nehirden kalkan sis pek büyüleyici.', 'Çiy damlaları yapraklarda inci gibi.'],
          elder: ['Sisli sabahın ardı genelde açık olur.', 'Yavaş yürü evlat, acele etme siste.'],
          child: ['Sisin içinde evler kaybolmuş gibi!', 'Bulutlar yere mi inmiş yoksa?'],
          default: ['Gerçekten çok yoğun, dikkatli yürümeli.', 'Birazdan güneş çıkınca dağılır elbet.'],
        },
        follow: [
          'Sabah serinliği de cabası, pek ferah.',
          'Böyle dingin saatler çabuk geçiyor.',
          'Birazdan ortalık iyice açılır zaten.',
        ],
        react: [
          'Aynen öyle, dikkatli adımlarla gidelim.',
          'Çok hoş bir dinginlik var gerçekten.',
          'Güneş yüzünü gösterince ısınır ortalık.',
        ],
      },
      snow: {
        open: [
          'Kar lapa lapa yağıyor, her yer bembeyaz.',
          'Karda yürümek zor ama kasaba pek güzel.',
          'Kar iyice tuttu, çatılar beyaz örtü oldu.',
        ],
        reply: {
          grumpy: ['Pabuçlarım kara gömüldü, yollar kaygan!', 'Güzel ama odun yetiştirmek dert.'],
          introvert: ['Kar yağınca her yer nasıl da sessizleşiyor.', 'Pencereden karı izlemek huzur veriyor.'],
          cheerful: ['Bembeyaz kasaba kartpostal gibi oldu!', 'Gelin kar topu oynayalım diyeceğim neredeyse!'],
          glutton: ['Karlı günde dumanı tüten çorba gibisi yok!', 'İçeride sıcak yemek bekliyordur şimdi!'],
          ambitious: ['Karda da düzeni aksatmamak gerek.', 'Yolları açık tutarsak işler durmaz.'],
          natureLover: ['Kar örtüsü toprağı dinlendirir kışın.', 'Dallardaki kar ne zarif duruyor baksana.'],
          elder: ['Sıkı giyin evlat, kar ayazı aldatır.', 'Kar bereketidir toprağın, şükretmeli.'],
          child: ['Kardan adam yapalım mı birazdan?!', 'Kar taneleri burnuma konup eriyor!'],
          default: ['Çok güzel yağıyor ama üşütmemeye bak.', 'Ocaklar yanıyorken keyfi çıkar karın.'],
        },
        follow: [
          'Akşama ocağın başından kalkmam herhalde.',
          'Kayıp düşmeden dikkatli yürümek lazım.',
          'Odunumuz bol olsun da gerisi kolay.',
        ],
        react: [
          'Kesinlikle, sıcak tut kendini.',
          'Haklısın, sıcak bir çay iyi gelir.',
          'Kışın güzelliği de bu işte.',
        ],
      },
      cold: {
        open: [
          'Bugün ayaz fena kesiyor, ellerim dondu.',
          'Kuru soğuk iliğime işledi valla.',
          'Soğuktan nefesimiz buhar oluyor baksana.',
        ],
        reply: {
          grumpy: ['Bu soğukta dışarıda durulmaz ki!', 'Kalın palto bile zor koruyor bugün.'],
          introvert: ['Sıcak ocağın başını özledim doğrusu.', 'Kısa tutup içeri geçsek iyi olur.'],
          cheerful: ['Hızlı yürüyünce ısınıyor insan, devam!', 'Soğuk olsa da gönlümüz sıcak olsun!'],
          glutton: ['Şimdi sıcak bir tas çorba ilaç olur!', 'Soğukta insanın karnı iki kat acıkır!'],
          ambitious: ['Odun stoğunu hep dolu tutmalıyız.', 'Soğuk bizi yıldıramaz, işimiz yürür.'],
          natureLover: ['Kışın keskin havası insanı dinçleştirir.', 'Ağaçlar derin uykuda, baharı bekliyor.'],
          elder: ['Ayazda başını açık bırakma evlat.', 'Böyle soğuklarda komşuyu yoklamak gerek.'],
          child: ['Bak ağzımdan duman çıkıyor, ejderha gibi!', 'Ellerimi ısıtıp oyuna döneceğim!'],
          default: ['Gerçekten çok soğuk, sıkı giyinmeli.', 'Birazdan sıcak bir yere geçelim.'],
        },
        follow: [
          { t: 'Ateş başında biraz ısınıp kendimize geliriz.', req: 'campfire' },
          'Eve gidince ocağı harlamak şart oldu.',
          'Böyle günlerde sıcak çay en büyük dost.',
        ],
        react: [
          'Aman üşütme, dikkat et kendine.',
          'Haklısın, fazla oyalanmayalım dışarıda.',
          'Sıcak ocağın kıymeti bugün anlaşılıyor.',
        ],
      },
    },
  },
  {
    id: 'daily_season',
    family: 'daily',
    tone: 'warm',
    variants: {
      spring: {
        open: [
          'İlkbahar geldi, her yer yeniden yeşerdi.',
          'Bahar havası kasabaya canlılık kattı.',
          'İlkbahar rüzgârı bir başka esiyor doğrusu.',
        ],
        reply: {
          grumpy: ['Bahar güzel de yağmuru eksik olmuyor.', 'İyi bari, kışın ayazından kurtulduk.'],
          introvert: ['Taze yaprakları izlemek huzur veriyor.', 'Baharın yumuşak ışığını çok severim.'],
          cheerful: ['En sevdiğim mevsim, her yer cıvıl cıvıl!', 'Bahar geldi mi içim kıpır kıpır oluyor!'],
          glutton: ['Bahar sebzeleri çıkınca sofralar şenlenir!', 'Taze yeşillik kokusu şimdiden geldi!'],
          ambitious: ['Ekim vakti, tarlaları erkenden dolduralım.', 'Bahar emeği bütün yılın temelidir.'],
          natureLover: ['Fidanlar sürgün verdi, kuşlar döndü!', 'Doğanın uyanışını izlemek büyüleyici.'],
          elder: ['Bir bahar daha gördük, çok şükür evlat.', 'Toprak uyanınca insan da canlanır.'],
          child: ['Kelebekler ne zaman gelecek bahçeye?', 'Çiçek toplayıp taç yapalım mı?'],
          default: ['Gerçekten öyle, içimiz açıldı.', 'Baharın tazeliği herkese iyi geldi.'],
        },
        follow: [
          'Bahçeler canlanınca sokaklar da güzelleşiyor.',
          'Bu yıl bereketli geçecek gibi duruyor.',
          'Kıştan sonra bahar ilaç gibi geldi.',
        ],
        react: [
          'Aynen öyle, sağlıkla geçsin mevsim.',
          'Tadını çıkaralım bu güzel günlerin.',
          'İnşallah bolluk bereket getirir.',
        ],
      },
      summer: {
        open: [
          'Yaz sıcağı kendini iyice hissettirdi.',
          'Yaz günleri uzun, her işe vakit kalıyor.',
          'Bu yaz kasaba pek canlı, fark ettin mi?',
        ],
        reply: {
          grumpy: ['Öğlen sıcağında gölge arıyorum hep.', 'Sıcak fena ama kış ayazından iyidir.'],
          introvert: ['Yaz akşamlarının serinliğini severim.', 'Gölgelik köşede dinlenmek pek hoş.'],
          cheerful: ['Yaz geldi, nehir kenarı şenlendi!', 'Uzun günler, bol sohbet, harika!'],
          glutton: [
            { t: 'Bu sıcakta soğuk şerbet gibisi yok!', req: 'sherbet' },
            'Yaz meyveleri sofrayı şenlendiriyor!',
          ],
          ambitious: ['Uzun günlerde üretim de hızlanıyor.', 'Yazın biriktirelim ki kışa rahat girelim.'],
          natureLover: ['Ağaçlar gürleşti, her yer yemyeşil.', 'Yaz gecelerinde vadi ne güzel kokuyor.'],
          elder: ['Sıcakta bol su iç, kendini yorma evlat.', 'Eski yazları hatırlattı bu güneş bana.'],
          child: ['Nehir kenarında su sıçratalım mı?', 'Yazın hava geç kararıyor, çok güzel!'],
          default: ['Gerçekten öyle, güneş bol bu mevsim.', 'Yazın enerjisi hepimize iyi geliyor.'],
        },
        follow: [
          'Akşam serinliği çökünce ortalık ferahlıyor.',
          'Hasada kadar işler yolunda gider inşallah.',
          'Böyle uzun günlerin kıymetini bilmeli.',
        ],
        react: [
          'Kesinlikle, tadını çıkaralım yazın.',
          'Öğlen sıcağında biraz soluklanmalı.',
          'Sağlıkla geçsin bu güzel mevsim.',
        ],
      },
      autumn: {
        open: [
          'Sonbahar geldi, yapraklar sararmaya başladı.',
          'Hasat mevsimi, ortalık epey hareketli.',
          'Güz serinliği çöktü, yaz çabuk geçti.',
        ],
        reply: {
          grumpy: ['Kış kapıda, odun yığsak iyi olur.', 'Her yer yaprak doldu, süpür dur.'],
          introvert: ['Sonbaharın sarı tonları çok dingin.', 'Serin güz yürüyüşlerini pek severim.'],
          cheerful: ['Hasat zamanı bereketi gibisi yok!', 'Altın gibi parlıyor bütün ağaçlar!'],
          glutton: ['Hasat mahsulüyle sofralar dolup taşar!', 'Bu mevsimin böreği, çorbası bir başka!'],
          ambitious: ['Kış gelmeden kileri ağzına kadar dolduralım.', 'Hasadı vaktinde toplarsak kış rahat geçer.'],
          natureLover: ['Ağaçların rengi değişti, baksana ne hoş!', 'Güz rüzgârında yaprak sesi çok güzel.'],
          elder: ['Sonbaharda hazırlanan kışın rahat eder.', 'Her mevsimin hikmeti ayrıdır evlat.'],
          child: ['Sarı yaprakların üstüne basınca çıtırdıyor!', 'Yakında kar da yağacak mı peki?'],
          default: ['Zaman su gibi akıyor, kışa hazır olalım.', 'Güzün serinliği insana iyi geliyor.'],
        },
        follow: [
          'Kış gelmeden eksikleri tamamlamak gerek.',
          'Sonbahar ışığı kasabaya ayrı yakışıyor.',
          'Hasat iyi olursa içimiz rahat olur.',
        ],
        react: [
          'Aynen öyle, tedbirli olalım yeter.',
          'Bereketli bir hasat olsun inşallah.',
          'Doğru dedin, günler ne çabuk geçiyor.',
        ],
      },
      winter: {
        open: [
          'Kış kendini iyice gösterdi, ortalık soğuk.',
          'Kışın günler kısa, akşam çabuk çöküyor.',
          'Bu kış ocakları hiç söndürmemek lazım.',
        ],
        reply: {
          grumpy: ['Kış çetin geçiyor, odun yetiştirmek zor.', 'Bahar bir an önce gelse de rahatlasak.'],
          introvert: ['Kışın sakinliği ve sıcak oda bana yeter.', 'Dışarısı soğuk ama evin huzuru başka.'],
          cheerful: ['Soğuk olsa da komşuluk sımsıcak burada!', 'Kış akşamı sohbetin tadı iki kat olur!'],
          glutton: ['Kışın sıcak çorba ve taze ekmek şart!', 'Soğukta tok karın insanı ısıtır!'],
          ambitious: ['Kışı kayıpsız atlatmak iyi plan ister.', 'Odun ve erzak düzenini sıkı tutalım.'],
          natureLover: ['Toprak kış uykusunda, bahara güç topluyor.', 'Kış sessizliğinin de ayrı bir güzelliği var.'],
          elder: ['Kışın komşuyu gözetmek eski adettir.', 'Sıcak giyin, bahar elbet yine gelir evlat.'],
          child: ['Kışın ne zaman kardan adam yapacağız?', 'Eldivenlerimi taktım, hiç üşümüyorum!'],
          default: ['Sıkı giyinelim de sağlıkla atlatırız.', 'Ocaklar tüttükçe korkumuz yok şükür.'],
        },
        follow: [
          'Odun yığını yerinde olunca içim rahat.',
          'Kış bitince baharın kıymeti daha iyi bilinir.',
          'Sıcak bir çay bütün ayazı unutturur.',
        ],
        react: [
          'Aynen öyle, sağlıkla geçsin kış.',
          'Birbirimizi kolladıkça zorluk kalmaz.',
          'Doğru dedin, sıcak tut kendini.',
        ],
      },
    },
  },
  {
    id: 'daily_food',
    family: 'daily',
    tone: 'warm',
    open: [
      { t: 'Bugün handa sıcak yemek varmış, duydun mu?', req: 'inn', tag: 'inn' },
      { t: 'Taze ekmek kokusu ta buraya kadar geldi.', req: 'bread', tag: 'bread' },
      { t: 'Bugün canım soğuk bir şerbet çekti valla.', req: ['sherbet', 'noCold', 'noRain'], tag: 'sherbet' },
      { t: 'Sofrada çeşit olunca insanın keyfi geliyor.', tag: 'variety' },
    ],
    reply: {
      grumpy: [
        'Aç karnına konuşmayalım, karnım guruldadı.',
        { t: 'İyi yemek varsa handa yerimi kaparım.', req: 'inn', tags: ['inn', 'variety'] },
        'Doğru, boğazdan kısmaya gelmez.',
      ],
      introvert: ['Evde sade bir öğün de huzurludur.', 'Sıcak ekmekle çay bana yeter.'],
      cheerful: [
        { t: 'Gelin birlikte oturalım, sofra şenlensin!', tags: ['inn', 'bread', 'variety'] },
        { t: 'Gelin birlikte şerbet içelim o zaman!', tags: ['sherbet'] },
        'Güzel tat üstüne sohbet, harika!',
      ],
      glutton: [
        { t: 'Benim konuma geldin! İki tabak yerim!', tags: ['inn', 'bread', 'variety'] },
        { t: 'Soğuk şerbetse iki bardak içerim!', tags: ['sherbet'] },
        { t: 'Fırından sıcak börek de olsa tam olur!', req: 'bakery', tags: ['inn', 'bread', 'variety'] },
        'İştahımı açtın, hemen bir lokma bulmalı!',
      ],
      ambitious: [
        'İyi beslenen iyi çalışır, ihmal etmeyelim.',
        'Karnımızı doyurup işe dinç dönelim.',
      ],
      natureLover: [
        { t: 'Taze meyve ve bahçe otları gibisi yok.', req: 'noWinter' },
        'Topraktan sofraya, en güzeli bu.',
      ],
      elder: ['Eski tatları hâlâ bulmak büyük nimet.', 'Paylaşılan lokma daha tatlı olur evlat.'],
      child: [
        { t: 'Tatlı çörek de pişirmişler mi bugün?', req: 'bakery', tags: ['inn', 'bread', 'variety'] },
        'Benim de canım çekti şimdi!',
      ],
      default: [
        { t: 'Ağzım sulandı valla, sonra hana uğrayalım.', req: 'inn' },
        { t: 'Gerçekten, sıcak yemek gibisi yok.', tags: ['inn', 'bread', 'variety'] },
        'Benim de canım çekti şimdi valla!',
      ],
    },
    follow: [
      { t: 'Aşçının da fırıncının da ellerine sağlık.', req: 'bakery', tags: ['inn', 'bread', 'variety'] },
      { t: 'Bir tas sıcak çorba bütün yorgunluğu alır.', tags: ['inn', 'bread', 'variety'] },
      { t: 'Buz gibi içince ferahlar insan.', tags: ['sherbet'] },
      'Sofrada denk gelirsek beraber yeriz.',
    ],
    react: [
      'Anlaştık, yer bulursak yan yana!',
      'Afiyet olsun şimdiden hepimize.',
      'Güzel fikir, denk gelirsek otururuz.',
    ],
  },
  {
    id: 'daily_animals',
    family: 'daily',
    tone: 'warm',
    open: [
      { t: 'Bizim {pet} az önce meydandan geçti.', req: 'pet', tag: 'pet' },
      { t: '{pet} güneşin altında mışıl mışıl uyuyordu.', req: ['pet', 'sunnyDay'], tag: 'pet' },
      { t: 'Kasabanın hayvanları da pek alışkın bize.', tag: 'general' },
      { t: 'Ağıldaki hayvanlar bugün pek keyifliydi.', req: 'pen', tag: 'pen' },
    ],
    reply: {
      grumpy: [
        { t: 'Ayak altında dolaşmasın da, tatlı yine.', tags: ['pet', 'general'] },
        'İyi bakılıyorlar, bereketi bol olsun.',
      ],
      introvert: [
        'Sessiz dostlar, yanlarında rahatım.',
        { t: 'Başını okşayınca hemen sokuluyor.', tags: ['pet'] },
      ],
      cheerful: [
        { t: 'Çok şirin ya, görünce gülmeden edemem!', tags: ['pet', 'general'] },
        'Hayvanlar neşeliyse kasaba da neşeli!',
      ],
      glutton: [
        { t: 'Ona da sofradan küçük bir lokma ayırayım!', tags: ['pet'] },
        { t: 'Fırının önünde hep koku peşinde!', req: 'bakery', tags: ['pet'] },
        'Sütü peyniri bol olsun, bereketli!',
      ],
      ambitious: [
        'Hayvanların huzurlu olması iyi işaret.',
        { t: 'Sürüler sağlıklıysa yün de süt de bol.', req: 'pen', tags: ['pen', 'general'] },
      ],
      natureLover: ['Hayvanlarla iç içe yaşamak ne büyük şans.', 'Doğayla uyum içinde bir kasaba burası.'],
      elder: ['Hayvan sevgisi olanın kalbi yumuşak olur.', 'Eskiden de kapı önünden eksik olmazlardı.'],
      child: [
        { t: '{pet} beni görünce zıplıyor hep!', req: 'pet', tags: ['pet'] },
        'Hayvanlar da birbirleriyle konuşur mu?',
      ],
      default: ['Çok sevimli, sokağa canlılık katıyor.', 'Gören herkesin yüzünü güldürüyor.'],
    },
    follow: [
      { t: 'Sabah kapının önünde bekliyordu beni.', tags: ['pet'] },
      { t: 'Herkes biraz su ve yemek koyuyor ona.', tags: ['pet'] },
      'Böyle canlı görmek insanı sevindiriyor.',
      'İyi baktıkça onlar da bize alışıyor.',
    ],
    react: [
      'Gerçekten öyle, uğur getiriyorlar bize.',
      { t: 'Görünce benim yerime de başını okşa.', tags: ['pet'] },
      'Çok tatlı gerçekten.',
    ],
  },
  {
    id: 'daily_tired',
    family: 'daily',
    tone: 'gentle',
    open: [
      'Bugün epey koşturduk, ayaklarım sızlıyor.',
      'Biraz soluklanmak ne iyi geldi valla.',
      { t: 'Akşam olsa da güzelce bir uyusak.', req: 'afternoon' },
      'Gün uzun geçti ama verimliydi en azından.',
    ],
    reply: {
      grumpy: ['Çok çalışma diye boşuna demiyorum.', 'Benim de belim tutuldu, dinlenelim.'],
      introvert: ['Sessizce biraz oturmak iyi geliyor.', 'Yorulunca durmasını bilmek lazım.'],
      cheerful: ['Tatlı yorgunluk bu, uykusu şahane olur!', 'Bir fincan çay içtik mi diriliriz!'],
      glutton: ['Önce karnı doyur, sonra deliksiz uyku!', 'Yorgunluğun ilacı sıcak yemek ve yatak!'],
      ambitious: ['Emek olmadan başarı olmaz, iyi iş çıkardık.', 'Dinlenip yarın daha hızlı devam ederiz.'],
      natureLover: [
        { t: 'Şu ağaç gölgesi yorgunluğu alıyor hemen.', req: ['trees', 'sunnyDay'] },
        'Temiz hava alınca biraz açılıyor insan.',
      ],
      elder: ['Bedeni dinle evlat, işin yarını da var.', 'Vaktinde dinlenen uzun ömürlü çalışır.'],
      child: ['Ben hiç yorulmadım, hâlâ koşabilirim!', 'Büyükler neden çabuk yoruluyor?'],
      default: ['Haklısın, biraz mola vermek şart.', 'Eline sağlık, iyi dinlen bugün.'],
    },
    follow: [
      'Taş gibi uyurum bu gece herhalde.',
      'Böyle iki laflayınca biraz açıldım yine de.',
      'Yarın sabah dinç kalkarız inşallah.',
    ],
    react: [
      'İyi dinlenmeler, yarın görüşürüz.',
      'Kendini fazla zorlama, sağlık önemli.',
      'Sabaha hiçbir şeyin kalmaz.',
    ],
  },
  {
    id: 'daily_plan',
    family: 'daily',
    tone: 'think',
    open: [
      { t: 'Yarın sabah erken kalkıp işe koyulacağım.', tag: 'work' },
      { t: 'Yarın öğleden sonra biraz gezmeyi düşündüm.', tag: 'walk' },
      { t: 'Yarınki işleri şimdiden kafamda dizdim.', tag: 'work' },
      { t: 'Haftaya şöyle sakin bir gün ayırsam diyorum.', tag: 'rest' },
    ],
    reply: {
      grumpy: [
        'Plan güzel de, bakalım işler bırakır mı.',
        { t: 'Erken kalkarsan haber et, zor iş o.', tags: ['work'] },
      ],
      introvert: ['Güzel plan, ben de biraz kitap okurum.', 'Kendi temponda gitmek en iyisi.'],
      cheerful: ['Harika! Boş kalırsan meydana uğra ha!', 'Yarın da güzel geçecek, içime doğdu!'],
      glutton: [
        'Planın içine güzel bir öğün de ekle!',
        { t: 'Öğlen handa buluşalım mı yarın?', req: 'inn' },
      ],
      ambitious: ['Planlı insan her zaman öne geçer!', 'Benim de yarın için büyük hedeflerim var.'],
      natureLover: [
        { t: 'Yarın nehir kıyısına da uğra mutlaka.', req: ['noWinter', 'noRain'] },
        { t: 'Açık havada biraz yürümek iyi gelir.', req: 'noRain' },
        'Doğanın temposuna uymak en iyisi.',
      ],
      elder: [
        'Yarını planla ama bugünü de yaşa evlat.',
        { t: 'Erken kalkan yol alır, güzel düşünmüşsün.', tags: ['work'] },
      ],
      child: ['Yarın da oyun oynayacak mıyız?', 'Benim yarınki planım hep oyun oynamak!'],
      default: ['Güzel düşünmüşsün, kolaylıklar şimdiden.', 'Planın yolunda gitsin, başarılar!'],
    },
    follow: [
      { t: 'İşi bitirince akşama rahatça otururuz.', tags: ['work'] },
      'Bakalım yarın neler getirecek bize.',
      'Her gün küçük bir adım atmak yetiyor.',
    ],
    react: [
      'Öyle valla, yarın görüşürüz o zaman.',
      'Rast gitsin, kolaylıklar dilerim.',
      'Anlaştık, yarın haberleşiriz.',
    ],
  },
  {
    id: 'daily_elder_memory',
    family: 'daily',
    tone: 'gentle',
    open: [
      { t: 'Eskiden bu meydanda tek bir fidan vardı.', tag: 'sapling' },
      { t: 'İlk kurulduğumuz günleri dün gibi hatırlarım.', tag: 'founding' },
      { t: 'Yıllar çabuk geçiyor, ne çok şey gördük.', tag: 'years' },
      { t: 'Gençliğimde biz de sabah akşam koşardık.', tag: 'youth' },
    ],
    reply: {
      grumpy: ['Eski günler zordu ama sağlamdı yine de.', 'Anlat bakalım, dinliyorum seni.'],
      introvert: ['Sizi dinlemek çok güzel, devam edin.', 'O günleri hayal etmek hoşuma gidiyor.'],
      cheerful: ['Bayılıyorum eski hikâyelere, anlatın!', 'Keşke o zamanları da görebilseydim!'],
      glutton: ['Eskiden en çok ne pişerdi ocaklarda?', 'O günkü ekmeklerin tadı nasıldı?'],
      ambitious: ['O temelin üstüne daha büyüğünü kuracağız!', 'Eski tecrübe bizim pusulamız.'],
      natureLover: [
        { t: 'O fidan şimdi koca ulu ağaç oldu demek!', tags: ['sapling'] },
        'Nehir hep aynı akıyor ama biz değiştik.',
      ],
      elder: ['Hey gidi günler, birlikte çok emek verdik.', 'Hatırlamak güzel, ne mutlu bugünlere.'],
      child: ['Eskiden burada kurtlar da var mıymış?', 'Sen çocukken hangi oyunu oynardın?'],
      default: ['Ne güzel anılar, anlatmanız çok kıymetli.', 'Eski günlerden çok şey öğreniyoruz.'],
    },
    follow: [
      'Bugünkü huzuru görünce içim şükürle doluyor.',
      'Gençler işi devraldı, gözüm arkada değil.',
      { t: 'Bir gün ateş başında daha uzun anlatırım.', req: 'campfire' },
    ],
    react: [
      'Söz, mutlaka dinlemeye gelirim.',
      'Sağlıklı uzun ömürler, başımızdan eksilmeyin.',
      'Çok keyif aldım sohbetinizden.',
    ],
  },
  {
    id: 'daily_child_question',
    family: 'daily',
    tone: 'laugh',
    open: [
      { t: 'Nehirdeki sular hiç bitmiyor mu acaba?', tag: 'river' },
      { t: 'Kuşlar gece nerede uyuyor biliyor musun?', tag: 'birds' },
      { t: 'Yıldızları sayan biri olmuş mu hiç?', tag: 'stars' },
      { t: 'Ağaçlar kışın üşümüyor mu ki?', tag: 'trees' },
    ],
    reply: {
      grumpy: ['Amma soru sordun ama... merak iyidir.', 'Güzel soru ufaklık, dur düşüneyim.'],
      introvert: [
        { t: 'Ne güzel fark etmişsin, dallarda uyurlar.', tags: ['birds'] },
        'Çok ince bir soru bu, hoşuma gitti.',
      ],
      cheerful: ['Hahaha harika soru! Birlikte düşünelim!', 'Sen çok akıllısın, büyüyünce bilge olursun!'],
      glutton: [
        { t: 'Kuşlar da sabah ilk iş yem arar tabi!', tags: ['birds'] },
        'Zor soru sordun, önce bir lokma yiyelim!',
      ],
      ambitious: [
        'Meraklı çocuk büyüyünce büyük işler yapar!',
        { t: 'Okulda bunların hepsini öğreneceksin!', req: 'school' },
      ],
      natureLover: [
        { t: 'Nehir dağlardan gelir, hiç durmaz ufaklık.', tags: ['river'] },
        { t: 'Ağaçlar kışın derin uykuya dalar sadece.', tags: ['trees'] },
        { t: 'Kuşlar dalların arasına sığınır gece.', tags: ['birds'] },
        { t: 'Yıldızlar sayılmaz, gök uçsuz bucaksız.', tags: ['stars'] },
      ],
      elder: ['Ne güzel soru evlat, gel anlatayım sana.', 'Merak eden çocuk dünyayı keşfeder.'],
      child: [
        { t: 'Bence bulutların üstünde uyuyorlar!', tags: ['birds'] },
        'Hadi gidip kendimiz bakalım mı?',
        'Ben de bilmiyorum, büyükler biliyordur!',
      ],
      default: ['Çok güzel soru! Doğa hep şaşırtır bizi.', 'Bak sen şu meraka, çok hoşuma gitti!'],
    },
    follow: [
      'Aaa, demek öyleymiş! Çok ilginçmiş!',
      { t: 'Yarın okulda bunu da soracağım!', req: 'school' },
      'Bir sorum daha var ama sonra sorayım!',
    ],
    react: [
      'Her zaman sorabilirsin, kapım açık!',
      'Merakın hiç bitmesin ufaklık.',
      'Aferin sana, çok güzel düşünüyorsun.',
    ],
  },
  {
    id: 'daily_craft_nature',
    family: 'daily',
    tone: 'warm',
    open: [
      { t: 'Sokaklardaki çiçekler kasabayı süslemiş.', req: ['flowers', 'noWinter'], tag: 'flowers' },
      { t: 'Fenerler yanınca akşam sokaklar pek hoş.', req: ['lantern', 'evening'], tag: 'lantern' },
      { t: 'Ağaç gölgesinde yürümek huzur veriyor.', req: ['trees', 'sunnyDay'], tag: 'trees' },
      { t: 'Taş yollar döşenince yürümek kolaylaştı.', req: 'roads', tag: 'roads' },
      { t: 'Meydandaki banklar kasabaya çok yakıştı.', req: 'seating', tag: 'seating' },
      { t: 'Kasabanın düzeni günden güne güzelleşiyor.', req: 'landscape', tag: 'general' },
    ],
    reply: {
      grumpy: [
        'Bakımlı duruyor, hakkını teslim edelim.',
        { t: 'Çamurdan kurtulduk ya, o bile yeter.', tags: ['roads'] },
      ],
      introvert: [
        { t: 'Akşam yürüyüşü için harika oldu.', req: 'noRain', tags: ['lantern'] },
        'Gözü gönlü açılıyor insanın gerçekten.',
      ],
      cheerful: ['Kasabamız kartpostal gibi oldu valla!', 'Her köşesi ayrı güzel, bayılıyorum!'],
      glutton: [
        { t: 'Çiçek kokusu fırın kokusuna karışıyor!', req: 'bakery', tags: ['flowers'] },
        'Güzel sokakta yürüyünce iştah açılıyor.',
      ],
      ambitious: ['Gelen ziyaretçiler de hayran kalıyor!', 'Bakımlı kasaba hepimize şeref verir.'],
      natureLover: [
        { t: 'Her yeni fidan nefes gibi geliyor buraya.', tags: ['trees', 'flowers'] },
        'Doğa ile kasaba ne güzel kaynaştı!',
      ],
      elder: ['Güzellik gönlü yumuşatır, ne hoş olmuş.', 'Gençler kasabayı gelin gibi süslemiş.'],
      child: [
        { t: 'Saksıdaki çiçekleri sulayalım mı?', tags: ['flowers'] },
        { t: 'Fenerler akşam ateşböceği gibi yanıyor!', tags: ['lantern'] },
        'Sokaklar oyun oynarken pek güzel!',
      ],
      default: ['Gerçekten çok hoş, emeği geçene sağlık.', 'İnsanın yürüdükçe yürüyesi geliyor.'],
    },
    follow: [
      'Temiz tutalım ki hep böyle güzel kalsın.',
      { t: 'Akşamları fener altında oturmak ayrı keyif.', req: 'lantern', tags: ['lantern'] },
      'Böyle bakımlı yer görmek moral veriyor.',
    ],
    react: [
      'Kesinlikle, hep birlikte koruyalım.',
      'İnsanın içi açılıyor sokaklara baktıkça.',
      'Çok doğru dedin.',
    ],
  },
  {
    id: 'daily_evening',
    family: 'daily',
    tone: 'warm',
    variants: {
      morning: {
        open: [
          'Sabahın serininde meydan pek sakinmiş.',
          'Güne erken başlamak insana dinçlik veriyor.',
          'Sabah havası tertemiz, güzel gün olacak.',
        ],
        reply: {
          grumpy: ['Sabah sessizliği iyi, gürültü başlamadan.', 'Uykumu yeni açtım, acele etmeyelim.'],
          introvert: ['Günün en dingin saati, çok severim.', 'Bu sabah sakinliği insana iyi geliyor.'],
          cheerful: ['Günaydın kasaba! Enerjim tam bugün!', 'Sabah güler yüzle başlayınca gün rast gider!'],
          glutton: [
            { t: 'Fırından taze ekmek kokusu geliyor!', req: 'bakery' },
            'Güzel bir kahvaltı şart güne başlarken!',
          ],
          ambitious: ['Erken kalkan yol alır, işe koyulalım!', 'Bugün çok iş yetiştireceğiz gibi.'],
          natureLover: [
            { t: 'Kuş sesleriyle uyanmak gibisi yok.', req: 'noWinter' },
            'Sabahın taze havası içimi açtı.',
          ],
          elder: ['Sabah bereketi başkadır evlat, hayırlı gün.', 'Güne huzurla başlamak en büyük nimet.'],
          child: [
            { t: 'Bugün okuldan sonra oyun oynayalım mı?', req: 'school' },
            'Sabah hemen uyanıp dışarı koştum!',
          ],
          default: ['Gerçekten çok ferah bir sabah.', 'Hayırlı, güzel bir gün olsun hepimize.'],
        },
        follow: [
          'Şöyle güzel bir başlangıç her şeye değer.',
          'Komşularla sabah selamı günümü açıyor.',
          'Hadi bakalım, işler bizi bekler.',
        ],
        react: [
          'Aynen öyle, kolaylıklar olsun bugün.',
          'Güzel geçsin günün, akşama görüşürüz.',
          'Sağ olasın, sana da rast gitsin.',
        ],
      },
      evening: {
        open: [
          { t: 'Akşam serinliği çöktü, ateş başı tam oldu.', req: 'campfire', tag: 'fire' },
          { t: 'Gün boyu koşturduk, akşam sohbeti şart.', tag: 'chat' },
          { t: 'Akşamın bu dingin saatini çok seviyorum.', tag: 'calm' },
        ],
        reply: {
          grumpy: ['Gürültü azaldı ya, en güzel vakit bu.', 'Biraz soluklanıp eve dönerim ben de.'],
          introvert: ['Günün en dingin saati, çok severim.', 'Bu akşam sakinliği insana iyi geliyor.'],
          cheerful: [
            'Akşam oldu mu muhabbet başlar bizde!',
            { t: 'Yıldızlar da çıktı, keyfimize diyecek yok!', req: 'clearSky' },
          ],
          glutton: ['Şimdi sıcak çay yanında taze çörek olsa!', 'Akşam yemeğinden sonra çay gibisi yok.'],
          ambitious: ['Günü toparlayıp yarına hazırlanmalı.', 'İyi dinlenip yarın taze başlayalım.'],
          natureLover: [
            { t: 'Ateşböcekleri çıkmış mı baksana!', req: 'fireflies' },
            'Akşam göğünün rengi pek dingin bugün.',
          ],
          elder: ['Akşam sohbeti günün yorgunluğunu alır.', 'Bir günü daha huzurla kapattık şükür.'],
          child: [
            { t: 'Ateşin kıvılcımları göğe uçuyor bak!', req: 'campfire', tags: ['fire'] },
            'Biraz daha oturabilir miyim uyumadan?',
          ],
          default: ['Gerçekten çok huzurlu bir akşam.', 'İyi ki şöyle bir araya geldik.'],
        },
        follow: [
          'Komşularla iki kelam etmeden gün bitmiyor.',
          'İnsanın içi ısınıyor böyle akşamlarda.',
          'Yarın yine görüşürüz meydanda.',
        ],
        react: [
          'Aynen öyle, iyi akşamlar olsun.',
          'Görüşürüz, huzurla geçsin gece.',
          'Ne güzel sohbetti gerçekten.',
        ],
      },
    },
  },
];
