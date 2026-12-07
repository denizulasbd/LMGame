// (40.5) Çok Günlü Hikâye Zincirleri ve Kalıcı Dünya İzleri: sayılar, zamanlama, bölümler, rota tablosu ve metinler.
// Saf hesaplar src/systems/StoryArcs.js, durum ve zamanlama src/systems/StoryArcSystem.js içindedir.
// Rastgelelik yoktur: zincir sırası ve rota -> Dünya İzi eşlemesi tamamen kurallıdır.

export const STORY_ARC_SCHEDULE = {
  startYear: 2, // zincirler en erken 2. oyun yılında açılır
  cooldownDays: 4, // bir zincir bitince sonraki zincir en erken bu kadar gün sonra başlar
  repeatAfterDays: 56, // (45.2) bitmiş zincir en az iki takvim yılı (56 gün) sonra yeni varyantla dönebilir
  totalChapters: 3, // her zincir 3 bölümden oluşur (son bölüm finaldir)
};

// Koşulu tutan ilk tamamlanmamış zincir bu sırayla başlar (aynı anda en çok bir zincir).
export const STORY_ARC_ORDER = ['famine', 'guild', 'decree', 'generations'];

// Kalıcı Dünya İzleri: hafif, dengeli ve tek yerden okunan etkiler.
export const WORLD_TRACES = {
  // --- 1) Krallıkta Kıtlık Yılı ---
  refugeeHaven: {
    id: 'refugeeHaven',
    arcId: 'famine',
    name: 'Sığınmacı Sığınağı',
    icon: 'heart',
    effect: { immigrationBonus: 2 },
    effectText: 'Göç sınırı kalıcı +2',
    chronicleSummary: 'Kıtlık yılında kapılarını açan kasaba, sığınmacıların güvenle yerleştiği sıcak bir yuva olarak anılır oldu.',
    finalTitle: 'Sıcak Ocakların Şöhreti',
    finalText: 'Kıtlık mevsimi geride kaldı; kasabaya sığınan aileler artık fırında, bahçede ve meydanda el birliğiyle çalışıyor. Komşu diyarlarda kasabanın adı "Sığınmacı Sığınağı" diye anılıyor.',
    finalEffect: { fun: 8, loyalty: { all: 4 } },
    finalResult: 'Kasaba "Sığınmacı Sığınağı" Dünya İzi kazandı: göç sınırı kalıcı +2.',
  },
  granaryKeeper: {
    id: 'granaryKeeper',
    arcId: 'famine',
    name: 'Bereket Kileri',
    icon: 'bread',
    effect: { exportMultiplier: 1.10, exportResources: ['food', 'bread', 'vegetables', 'fruit'] },
    effectText: 'Gıda ve mahsul ihracatı kalıcı +%10',
    chronicleSummary: 'Kıtlık yılında adil paylaşımla hem komşuları doyuran hem kilerini ayakta tutan kasaba bereketiyle ünlendi.',
    finalTitle: 'Dolu Ambarın İtibarı',
    finalText: 'Zor yılı akıllıca paylaşarak atlattınız. Komşu tüccarlar artık kasabanın ekmeğine, sebzesine ve meyvesine gözü kapalı güveniyor; limanda gıda mallarınıza hep öncelik veriliyor.',
    finalEffect: { gold: 30, trust: 4 },
    finalResult: 'Kasaba "Bereket Kileri" Dünya İzi kazandı: gıda ve mahsul ihracatı kalıcı +%10.',
  },
  prudentSteward: {
    id: 'prudentSteward',
    arcId: 'famine',
    name: 'Tedbirli Kilerci',
    icon: 'shield',
    effect: { contractMultiplier: 1.08 },
    effectText: 'İskele sözleşmeleri kalıcı +%8',
    chronicleSummary: 'Kıtlık yılında ambarını titizlikle koruyan kasaba, sözünü tutan güvenilir bir tedarikçi olarak tanındı.',
    finalTitle: 'Sağlam Hesabın Karşılığı',
    finalText: 'Kıtlık boyunca tek bir sözünüzü bile aksatmadan ambarı ayakta tuttunuz. Dış tüccarlar "Bu kasaba ne söz verirse teslim eder" diyerek sözleşmelerde daha cömert davranıyor.',
    finalEffect: { trust: 5 },
    finalResult: 'Kasaba "Tedbirli Kilerci" Dünya İzi kazandı: iskele sözleşmeleri kalıcı +%8.',
  },

  // --- 2) Rakip Tüccar Loncası ---
  independentPort: {
    id: 'independentPort',
    arcId: 'guild',
    name: 'Bağımsız Liman',
    icon: 'boat',
    effect: { capacityMultiplier: 1.10 },
    effectText: 'Liman tekne kapasitesi kalıcı +%10',
    chronicleSummary: 'Rakip loncanın baskısına gülümseyip kendi rıhtımına sahip çıkan kasaba, özgür kaptanların gözdesi oldu.',
    finalTitle: 'Özgür Rıhtımın Bayrağı',
    finalText: 'Komşu lonca şapkasını çıkarıp saygıyla selam verdi: rıhtımınız artık kendi kurallarıyla işliyor. Özgür nehir kaptanları daha büyük teknelerle doğrudan sizin iskelenize yanaşıyor.',
    finalEffect: { loyalty: { all: 4 }, trust: 4 },
    finalResult: 'Kasaba "Bağımsız Liman" Dünya İzi kazandı: liman tekne kapasitesi kalıcı +%10.',
  },
  artisanMark: {
    id: 'artisanMark',
    arcId: 'guild',
    name: 'Seçkin Zanaat Damgası',
    icon: 'sparkle',
    effect: { exportMultiplier: 1.10, exportResources: ['cloth', 'sherbet', 'pastirma'] },
    effectText: 'Kumaş, şerbet ve pastırma ihracatı kalıcı +%10',
    chronicleSummary: 'Lonca rekabetine kaliteyle yanıt veren kasaba, kumaşı, şerbeti ve pastırmasıyla diyarın aranan markası oldu.',
    finalTitle: 'Damgalı Malların Ünü',
    finalText: 'Ustaların elinden çıkan kumaşlar, fıçı şerbetleri ve pastırmalar artık kasabanın kendi mührünü taşıyor. Lonca bile bu mallara ekstra değer biçmeden geçemiyor.',
    finalEffect: { fun: 6, reputation: 4 },
    finalResult: 'Kasaba "Seçkin Zanaat Damgası" Dünya İzi kazandı: kumaş, şerbet ve pastırma ihracatı kalıcı +%10.',
  },
  guildCharter: {
    id: 'guildCharter',
    arcId: 'guild',
    name: 'Lonca Ticaret Sözleşmesi',
    icon: 'coin',
    effect: { contractMultiplier: 1.08 },
    effectText: 'İskele sözleşmeleri kalıcı +%8',
    chronicleSummary: 'Rakip lonca ile adil bir ticaret anlaşması imzalayan kasaba, düzenli ve kârlı sözleşmelerin kapısını açtı.',
    finalTitle: 'El Sıkışan Tüccarlar',
    finalText: 'Rekabet tatlıya bağlandı: lonca temsilcisiyle imzalanan adil ticaret sözleşmesi sayesinde iskeleye gelen her gemi ve kervan mallarınıza daha iyi fiyat veriyor.',
    finalEffect: { gold: 40, reputation: 3 },
    finalResult: 'Kasaba "Lonca Ticaret Sözleşmesi" Dünya İzi kazandı: iskele sözleşmeleri kalıcı +%8.',
  },

  // --- 3) Yeni Kralın Fermanı ---
  royalPurveyor: {
    id: 'royalPurveyor',
    arcId: 'decree',
    name: 'Kraliyet Şarap Tedarikçisi',
    icon: 'crown',
    effect: { exportMultiplier: 1.10, exportResources: ['wine', 'agedWine', 'cowCheese', 'goatCheese'] },
    effectText: 'Şarap ve peynir ihracatı kalıcı +%10',
    chronicleSummary: 'Yeni kralın sofrasına şarap ve peynir gönderen kasaba, sarayın resmî mahzen tedarikçisi unvanını aldı.',
    finalTitle: 'Saray Mahzeninin Mührü',
    finalText: 'Kralın başkatibi altın mühürlü beratı belediyeye astı: kasabanızın şarabı ve peyniri artık saray sofralarının gözdesi. Limandaki tüccarlar bu mühürlü fıçılar için sıraya giriyor.',
    finalEffect: { reputation: 5, fun: 6 },
    finalResult: 'Kasaba "Kraliyet Şarap Tedarikçisi" Dünya İzi kazandı: şarap ve peynir ihracatı kalıcı +%10.',
  },
  royalPatent: {
    id: 'royalPatent',
    arcId: 'decree',
    name: 'Fermanlı Ticaret Beratı',
    icon: 'decree',
    effect: { contractMultiplier: 1.08 },
    effectText: 'İskele sözleşmeleri kalıcı +%8',
    chronicleSummary: 'Yeni kraldan Fermanlı Ticaret Beratı alan kasaba, krallık yollarında ayrıcalıklı sözleşme hakkı kazandı.',
    finalTitle: 'Kraliyet Beratı İlan Edildi',
    finalText: 'Meydanda okunan fermanla kasabanız "Fermanlı Ticaret Beratı" ile onurlandırıldı. Gümrük kolaylığı sayesinde iskeledeki tüm ihracat sözleşmeleri artık daha yüksek altın getiriyor.',
    finalEffect: { reputation: 4, trust: 4 },
    finalResult: 'Kasaba "Fermanlı Ticaret Beratı" Dünya İzi kazandı: iskele sözleşmeleri kalıcı +%8.',
  },
  freeCharter: {
    id: 'freeCharter',
    arcId: 'decree',
    name: 'Özgür Yerleşim Beratı',
    icon: 'star',
    effect: { immigrationBonus: 2 },
    effectText: 'Göç sınırı kalıcı +2',
    chronicleSummary: 'Yeni kraldan yerleşim kolaylığı koparan kasaba, yeni ailelerin akın ettiği huzurlu bir belde olarak mühürlendi.',
    finalTitle: 'Genişleyen Yuvalar Fermanı',
    finalText: 'Genç kral, halkına sahip çıkan bu kasabayı "Özgür Yerleşim Beratı" ile ödüllendirdi. Çevre köylerden yeni aileler artık daha kolay yol bulup kasabanıza yerleşebiliyor.',
    finalEffect: { loyalty: { all: 5 }, fun: 6 },
    finalResult: 'Kasaba "Özgür Yerleşim Beratı" Dünya İzi kazandı: göç sınırı kalıcı +2.',
  },

  // --- 4) Kuşaklar ---
  hearthChronicle: {
    id: 'hearthChronicle',
    arcId: 'generations',
    name: 'Ocak Kütüğü',
    icon: 'memory',
    effect: { contractMultiplier: 1.05 },
    effectText: 'İskele sözleşmeleri kalıcı +%5',
    chronicleSummary: 'Köklerini ve büyüklerinin sözünü kütüğe işleyen kasaba, köklü ve güvenilir bir belde olarak tanındı.',
    finalTitle: 'Nesilden Nesile Kalan Söz',
    finalText: '{hearth} başta olmak üzere eski ocakların hatıraları Tarihçe Kütüğü\'ne geçirildi. Diyar tüccarları, sözünü nesiller boyu tutan {town} halkıyla anlaşma yapmaktan memnun.',
    finalEffect: { reputation: 4, trust: 4 },
    finalResult: 'Kasaba "Ocak Kütüğü" Dünya İzi kazandı: iskele sözleşmeleri kalıcı +%5.',
  },
  craftHeritage: {
    id: 'craftHeritage',
    arcId: 'generations',
    name: 'El Emeği Mirası',
    icon: 'hammer',
    effect: { exportMultiplier: 1.05, exportResources: ['cloth', 'bread', 'agedWine'] },
    effectText: 'Kumaş, ekmek ve yıllanmış şarap ihracatı kalıcı +%5',
    chronicleSummary: 'Ustaların hünerini genç ellere emanet eden kasaba, nesiller boyu süren ince işçiliğiyle ünlendi.',
    finalTitle: 'Tezgâhtan Tezgâha Geçen Hüner',
    finalText: '{youth} ve yeni yetişen ustalar, {ancestor} ile başlayan emeği bir adım öteye taşıdı. {town} ekmeği, kumaşı ve yıllanmış şarabı artık köklü ocakların imzasını taşıyor.',
    finalEffect: { gold: 30, fun: 6 },
    finalResult: 'Kasaba "El Emeği Mirası" Dünya İzi kazandı: kumaş, ekmek ve yıllanmış şarap ihracatı kalıcı +%5.',
  },
  openRoots: {
    id: 'openRoots',
    arcId: 'generations',
    name: 'Köklü Yuvalar',
    icon: 'heart',
    effect: { immigrationBonus: 1 },
    effectText: 'Göç sınırı kalıcı +1',
    chronicleSummary: 'Yeni kuşakları ve komşu aileleri aynı sıcak sofrada buluşturan kasaba, bereketli yuvalarıyla anılır oldu.',
    finalTitle: 'Genişleyen Aile Sofraları',
    finalText: '{elder} ile {youth} yan yana meydanda oturdu; {hearth} ocağının ışığı tüm sokağa vurdu. Çevre diyarlardan genç aileler, bu köklü ama sıcak kasabaya yerleşmek için yol soruyor.',
    finalEffect: { loyalty: { all: 4 }, fun: 6 },
    finalResult: 'Kasaba "Köklü Yuvalar" Dünya İzi kazandı: göç sınırı kalıcı +1.',
  },
};

export const STORY_ARCS = {
  famine: {
    id: 'famine',
    title: 'Krallıkta Kıtlık Yılı',
    icon: 'food',
    summary: 'Komşu diyarlarda ürün kıt; kasabadan dayanışma ve sığınak beklenir.',
    requirementText: '2. yıl · Köy seviyesi ve üstü',
    requires: { minYear: 2, minTier: 2 },
    chapterGaps: [5, 6], // 1. -> 2. bölüm 5 gün, 2. -> 3. bölüm 6 gün (toplam 11 gün)
    chapters: [
      {
        title: 'Kuzeyden Gelen Elçi',
        icon: 'food',
        text: 'Komşu topraklarda yaz kurak geçti, ambarlar yarı boş. Krallığın erzak elçisi kapıda gülümseyerek bekliyor: "Sizin kilerlerin kokusu ta ovadan geliyor; komşu köyler için biraz destek rica ediyoruz."',
        options: [
          {
            id: 'share',
            label: 'Kileri paylaş ve destek gönder',
            detail: 'Keyif +6, herkes sadakat +3, krallık itibarı +4',
            cost: { food: 40 },
            effect: { fun: 6, loyalty: { all: 3 }, reputation: 4 },
            result: 'Erzak arabaları kuzeye uğurlandı; kasabanın cömertliği herkesin yüzünü güldürdü.',
          },
          {
            id: 'barter',
            label: 'Fazlasını adil bedelle gönder',
            detail: '+35 altın, krallık itibarı +2',
            cost: { food: 25 },
            effect: { gold: 35, reputation: 2 },
            result: 'Komşu köylere adil bedelle erzak yollandı; hem kiler hem hazine dengede kaldı.',
            default: true,
          },
          {
            id: 'guard',
            label: 'Önce kendi ambarımızı koruyalım',
            detail: 'Bedelsiz · güven +3, krallık itibarı −2',
            effect: { trust: 3, reputation: -2 },
            result: 'Elçi anlayışla başını sallayıp ayrıldı; sakinler ambarın güvende olmasına sevindi.',
          },
        ],
      },
      {
        title: 'Sığınmacı Aileler Kapıda',
        icon: 'heart',
        text: 'Kıtlık uzayınca komşu köyden birkaç yorgun aile bohçalarıyla kasabanın girişinde durdu. Çocuklar fırından gelen ekmek kokusuna bakıyor; büyükler mahcup, "Yalnızca kışı atlatacak sıcak bir köşe ve bir kâse çorba..." diyor.',
        options: [
          {
            id: 'shelter',
            label: 'Sıcak yuva ve sofra kur',
            detail: '2 gün İyilik Şöhreti (refah +5), keyif +8, sadakat +4',
            cost: { bread: 15, wood: 20 },
            effect: { buff: 'goodwill', fun: 8, loyalty: { all: 4 } },
            result: 'Meydanda sıcak çorba kaynadı, aileler misafir edildi; kasabayı dayanışma sevinci sardı.',
          },
          {
            id: 'work',
            label: 'İş ver, emeğiyle kalsınlar',
            detail: '+25 altın, güven +4',
            cost: { food: 20 },
            effect: { gold: 25, trust: 4 },
            result: 'Aileler hasat ve onarım işlerine el attı; iki taraf da yüzü gülerek anlaştı.',
            default: true,
          },
          {
            id: 'sendOn',
            label: 'Yol tarifi verip güneye uğurla',
            detail: 'Bedelsiz · keyif −2',
            effect: { fun: -2 },
            result: 'Ailelere güneydeki büyük pazarın yolu tarif edildi; kasaba sessizce işine döndü.',
          },
        ],
      },
    ],
    // Bölüm 1 seçimi -> Bölüm 2 seçimi -> Dünya İzi kimliği (tüm 3x3 = 9 rota tam)
    routes: {
      share: { shelter: 'refugeeHaven', work: 'refugeeHaven', sendOn: 'granaryKeeper' },
      barter: { shelter: 'refugeeHaven', work: 'granaryKeeper', sendOn: 'granaryKeeper' },
      guard: { shelter: 'refugeeHaven', work: 'prudentSteward', sendOn: 'prudentSteward' },
    },
    fallbackTrace: 'granaryKeeper',
    variants: [
      {
        chapters: [
          {
            title: 'Yeniden Kıtlık Mevsimi · {hearth}',
            text: 'Aradan yıllar geçti; uzak ovada mahsul yeniden seyrelince eski günleri hatırlayan haberci bu kez doğrudan {resident} ile {hearth} kapısını çaldı. "Eski kiler sözünüz hâlâ dillerde; komşu {town} yoluna bir destek kervanı çıkar mı?"',
            options: {
              share: { label: '{hearth} kilerinden cömertçe paylaş', result: '{resident} öncülüğünde arabalar hazırlandı; eski iyilik bir kez daha tazelendi.' },
              barter: { label: 'Adil takasla erzak gönder', result: '{town} ambarından dengeli bir takas kervanı kuzeye uğurlandı.' },
              guard: { label: 'Bu yıl ambarı sıkı tutalım', result: '{resident} komşulara sıcak bir mektup yolladı; {town} kendi stoğunu korudu.' },
            },
          },
          {
            title: 'Ocağa Misafir Gelen Torunlar',
            text: 'Yıllar önce yola düşen komşu ailelerin çocukları büyüyüp bu kez çoluk çocuk {town} meydanına geldi. {elder} kapıda karşılayıp gülümsedi: "Eski sofranın hatırına bir tas sıcak aşa misafir olur musunuz?"',
            options: {
              shelter: { label: 'Eski dostlar için büyük sofra kur', result: '{hearth} önünde kazanlar kaynadı; {elder} ile konuklar gece boyu eski günleri yâd etti.' },
              work: { label: 'Bahçede ve handa el birliği teklif et', result: 'Konuklar birkaç gün {town} işlerine yardım etti; herkesin yüzü güldü.' },
              sendOn: { label: 'Azıklarını verip selamla uğurla', result: 'Yolculara sıcak ekmek ve yol azığı verildi; hayır duayla uğurlandılar.' },
            },
          },
        ],
        finalTitle: 'Yenilenen Bereket Hatırası',
        finalText: '{resident} ve {hearth} halkının gösterdiği özenle kıtlık mevsimi yine gönül rahatlığıyla atlatıldı. Eski şöhret {town} adında bir kez daha pekişti.',
        finalResult: '{town} eski dayanışmasını {hearth} ile yeniledi.',
      },
      {
        chapters: [
          {
            title: 'Kış Rüzgârı ve Yardım Çağrısı',
            text: 'Dağ köylerinde erken don vurunca ulak {youth} adını sorup meydana indi: "{ancestor} zamanında bizi aç bırakmadığınızı unutmadık; bu kış da {town} kilerine güvenebilir miyiz?"',
            options: {
              share: { label: 'Kışlık erzakın bir kısmını paylaş', result: '{youth} ve komşular denkleri sardı; arabalara sıcak ekmek de kondu.' },
              barter: { label: 'Ölçülü değiş tokuşla destek ol', result: 'İki taraf da ölçülü ve adil bir alışverişte uzlaştı.' },
              guard: { label: 'Kendi kış payımızı hesapta tutalım', result: '{town} halkı önce kendi kışlık erzağını güvenceye aldı.' },
            },
          },
          {
            title: 'Eski Ocağın Paylaşılan Ekmeği',
            text: 'Soğuk sabahın ardından birkaç yolcu aile fırın önünde ısındı. {resident} sıcak ekmekleri bölüşüp sordu: "Bu kışı atlatana kadar {hearth} yanında kalacak bir yer açalım mı?"',
            options: {
              shelter: { label: 'Misafir evini aç ve ateş yak', result: 'Akşamları ortak sofrada {ancestor} hikâyeleri anlatıldı; yuva sımsıcak oldu.' },
              work: { label: 'Odun ve tamir işlerinde yer göster', result: 'Yolcular kasabanın kış hazırlığına omuz verdi; gönül rahatlığıyla anlaşıldı.' },
              sendOn: { label: 'Yol harçlığı verip vadiye uğurla', result: 'Vadi hanına sıcak bir selamla yolcu edildiler.' },
            },
          },
        ],
        finalTitle: 'Bir Kış Daha Sağ Salim',
        finalText: '{hearth} sofrasından yükselen sıcaklık bu yılı da iz bırakarak geride bıraktı. {town} meydanında emeği geçen {youth} ve büyükler yan yana tebrik edildi.',
        finalResult: 'Eski dayanışma geleneği {town} sokaklarında yeniden yaşatıldı.',
      },
    ],
  },

  guild: {
    id: 'guild',
    title: 'Rakip Tüccar Loncası',
    icon: 'boat',
    summary: 'Komşu bir tüccar loncası kasabanın rıhtımına ve pazarına ortak olmak ister.',
    requirementText: '2. yıl · Büyük Ticaret Limanı veya Ticaret İskelesi',
    requires: { minYear: 2, anyBuilding: ['harbor', 'tradingPost'] },
    chapterGaps: [5, 7], // 1. -> 2. bölüm 5 gün, 2. -> 3. bölüm 7 gün (toplam 12 gün)
    chapters: [
      {
        title: 'İpek Cübbeli Lonca Temsilcisi',
        icon: 'boat',
        text: 'Komşu şehrin meşhur Tüccar Loncası\'ndan süslü bir temsilci geldi. Rıhtımı süzüp gülümsedi: "Mallarınız pek temiz; gelin pazarımıza ortak olun. İsterseniz tek çatı altında çalışalım, isterseniz kendi bayrağınızla yarışın."',
        options: [
          {
            id: 'partner',
            label: 'Ortaklık masasına otur',
            detail: 'Krallık itibarı +4, güven +2',
            cost: { gold: 45 },
            effect: { reputation: 4, trust: 2 },
            result: 'Lonca ile ilk görüşmeler dostça geçti; rıhtımda yeni ticaret yolları konuşuluyor.',
          },
          {
            id: 'regulate',
            label: 'Gümrük kuralı koy, adil yarışalım',
            detail: 'Güven +4, herkes sadakat +2',
            cost: { gold: 20 },
            effect: { trust: 4, loyalty: { all: 2 } },
            result: 'Rıhtımda açık ve adil ticaret kuralları ilan edildi; tüccarlar saygıyla kabul etti.',
            default: true,
          },
          {
            id: 'independent',
            label: 'Rıhtım kasabanındır, tek başımıza gideriz',
            detail: 'Bedelsiz · herkes sadakat +4, keyif +4',
            effect: { loyalty: { all: 4 }, fun: 4 },
            result: 'Temsilci gülümseyerek şapkasını eğdi; kasabalı kendi rıhtımına sahip çıkmanın gururunu yaşadı.',
          },
        ],
      },
      {
        title: 'Pazar Rekabeti Kızışıyor',
        icon: 'coin',
        text: 'Lonca komşu iskelelerde indirim başlattı; bizim rıhtımda ise kaptanlar kasabanın kumaşını, şerbetini ve pastırmasını övüyor. Tüccarlar senden işaret bekliyor: hangi yöne dümen kıralım?',
        options: [
          {
            id: 'quality',
            label: 'Kasabaya özel zanaat damgası çıkar',
            detail: 'Keyif +6, krallık itibarı +4',
            cost: { gold: 40 },
            effect: { fun: 6, reputation: 4 },
            result: 'Ustalar mallara kasabanın damgasını vurmaya başladı; kalite rekabeti şimdiden kazandı.',
          },
          {
            id: 'fleet',
            label: 'Rıhtımı güçlendir, kendi filomuza güven',
            detail: 'Güven +5, herkes sadakat +3',
            cost: { wood: 35, stone: 20 },
            effect: { trust: 5, loyalty: { all: 3 } },
            result: 'İskele kazıkları yenilendi, rıhtım büyüdü; özgür nehir kaptanları alkışla karşıladı.',
            default: true,
          },
          {
            id: 'pact',
            label: 'Lonca ile adil fiyat sözleşmesi imzala',
            detail: 'Bedelsiz · +25 altın, güven +2',
            effect: { gold: 25, trust: 2 },
            result: 'İki taraf da fiyat kırmaktan vazgeçti; pazara dinginlik ve düzenli kazanç geldi.',
          },
        ],
      },
    ],
    routes: {
      partner: { quality: 'artisanMark', fleet: 'artisanMark', pact: 'guildCharter' },
      regulate: { quality: 'artisanMark', fleet: 'independentPort', pact: 'guildCharter' },
      independent: { quality: 'independentPort', fleet: 'independentPort', pact: 'independentPort' },
    },
    fallbackTrace: 'independentPort',
    variants: [
      {
        chapters: [
          {
            title: 'Lonca Filosunun Dönüşü · {town}',
            text: 'Aradan yıllar geçtikten sonra komşu loncanın yeni başkanı iskeleye demir attı. Rıhtımda {resident} ile sohbet ederken gülümsedi: "{hearth} adıyla anılan bu limanda işler hâlâ tıkırında. Yeni sezon için nasıl bir yol çizelim?"',
            options: {
              partner: { label: 'Yeni sözleşme masasını kur', result: '{resident} lonca heyetiyle uzun sürecek dostça bir ticaret planı hazırladı.' },
              regulate: { label: 'Gümrük düzenini yeniden teyit et', result: '{town} iskelesinde eşit kurallar bir kez daha kayda geçti.' },
              independent: { label: 'Özgür iskele geleneğini sürdür', result: 'Kaptanlar alkışladı; {town} rıhtımı bağımsızlığını neşeyle korudu.' },
            },
          },
          {
            title: 'İskelede Usta Rekabeti',
            text: 'Komşu tezgâhlar yeni kumaş ve şerbetlerle meydana indi. {youth} ile deneyimli kaptanlar sandıkları gösterip sordu: "{town} adını pazarda nasıl öne çıkaralım?"',
            options: {
              quality: { label: '{hearth} mühürlü özel seri çıkar', result: 'Ustaların elinden çıkan seçkin sandıklar rıhtımda yok sattı.' },
              fleet: { label: 'Nehir teknelerini ve depoyu güçlendir', result: 'İskele çalışanları rıhtımı yeniledi; kaptanlar daha büyük yükle döndü.' },
              pact: { label: 'Mevsimlik ortak tarife imzala', result: '{resident} ve lonca elçisi el sıkıştı; pazara bereketli sükûnet geldi.' },
            },
          },
        ],
        finalTitle: 'Rıhtımın Kuşaklardır Süren Adı',
        finalText: '{resident} ve {youth} önderliğindeki iskele esnafı, {town} rıhtımının ününü bir kez daha sağlamlaştırdı. Lonca kaptanları bile limana hürmetle selam veriyor.',
        finalResult: '{town} liman geleneği {hearth} adıyla tazelendi.',
      },
      {
        chapters: [
          {
            title: 'Yeni Nesil Tüccar Heyeti',
            text: 'Eski loncanın genç vekili, zamanında {ancestor} ile yapılan sohbetleri hatırlayarak {town} rıhtımına uğradı. {elder} karşısında saygıyla eğildi: "Yeni kuşaklarla nasıl el sıkışalım?"',
            options: {
              partner: { label: 'Karşılıklı kervan kapılarını aç', result: 'İki kasaba arasında yeni sezon için ortak seferler planlandı.' },
              regulate: { label: 'Adil tartı ve açık defter iste', result: 'Pazar tartısı meydanda kuruldu; herkes hesaptan memnun kaldı.' },
              independent: { label: 'Kendi ustalarımızın yolundan gidelim', result: '{elder} rıhtımın özgür bayrağını gösterdi; gençler gururla başını salladı.' },
            },
          },
          {
            title: 'Pazarın Parlayan Tezgâhı',
            text: 'Güneş batarken iskele fenerleri yandı. {resident} sandıkların başında son kararını bekliyor: "Bu sezon {hearth} tezgâhlarından çıkan hangi izi öne koyalım?"',
            options: {
              quality: { label: 'İnce zanaat damgasıyla seçkin kal', result: 'Zanaatkârların özeni müşteri kalabalığını iskeleye çekti.' },
              fleet: { label: 'İskele halatlarını ve rıhtımı büyüt', result: 'Genişleyen rıhtıma iki yeni tekne aynı anda yanaşabildi.' },
              pact: { label: 'Uzlaşmayla istikrarı seç', result: 'Pazar fiyatlarındaki huzur tüm tüccarların yüzünü güldürdü.' },
            },
          },
        ],
        finalTitle: 'Güvenilir İskelenin Şanı',
        finalText: '{town} iskelesi, {elder} ile {youth} arasında kurulan güven köprüsüyle bir dönemi daha başarıyla tamamladı.',
        finalResult: '{town} rıhtımının ticaret ünü yeni kuşakla pekişti.',
      },
    ],
  },

  decree: {
    id: 'decree',
    title: 'Yeni Kralın Fermanı',
    icon: 'crown',
    summary: 'Tahta yeni çıkan kral kasabadan bağlılık ve saray için nişane ister.',
    requirementText: '2. yıl · Kasaba seviyesi ve üstü',
    requires: { minYear: 2, minTier: 3 },
    chapterGaps: [6, 7], // 1. -> 2. bölüm 6 gün, 2. -> 3. bölüm 7 gün (toplam 13 gün)
    chapters: [
      {
        title: 'Tahta Çıkış Habercisi',
        icon: 'crown',
        text: 'Başkentten borazanlı bir haberci geldi: genç kral tahta çıkmış! İlk iş olarak diyarın gözde kasabalarına ferman yollamış. "Kasabanızın adı sarayda duyuluyor; yeni döneme nasıl selam gönderirsiniz?"',
        options: [
          {
            id: 'tribute',
            label: 'Saray sofrasına özel armağan gönder',
            detail: 'Krallık itibarı +6, keyif +4',
            cost: { gold: 60 },
            effect: { reputation: 6, fun: 4 },
            result: 'Süslü sandıklarla armağanlar başkente yollandı; sarayda kasabanın adı övgüyle anıldı.',
          },
          {
            id: 'ceremony',
            label: 'Meydanda mütevazı bir bağlılık töreni kur',
            detail: 'Krallık itibarı +3, herkes sadakat +4, keyif +6',
            cost: { food: 25 },
            effect: { reputation: 3, loyalty: { all: 4 }, fun: 6 },
            result: 'Meydanda fenerler yandı, türküler söylendi; haberci bu sıcak karşılamayı defterine yazdı.',
            default: true,
          },
          {
            id: 'autonomy',
            label: 'Saygılı mektupla kendi düzenimizi hatırlat',
            detail: 'Bedelsiz · herkes sadakat +6, güven +4, krallık itibarı −2',
            effect: { loyalty: { all: 6 }, trust: 4, reputation: -2 },
            result: 'Zarif ama kararlı bir mektup mühürlendi; kasabalı kendi sözüne sahip çıkılmasından mutlu.',
          },
        ],
      },
      {
        title: 'Sarayın Ticaret Heyeti',
        icon: 'decree',
        text: 'Kralın başkatibi kasabayı ziyarete geldi; defterini açıp mahzeni, iskeleyi ve meydanı gezdi. "Genç kral çalışkan kasabalara kalıcı bir berat vermeye niyetli. Hangi alanda öne çıkmak istersiniz?"',
        options: [
          {
            id: 'royalCellar',
            label: 'Sarayın şarap ve peynir tedarikçisi olalım',
            detail: 'Krallık itibarı +5, keyif +4',
            cost: { gold: 45 },
            effect: { reputation: 5, fun: 4 },
            result: 'Başkatip mahzen ve mandıradan örnekleri tadıp gülümsedi; ferman taslağını hazırladı.',
          },
          {
            id: 'tradePatent',
            label: 'Fermanlı ticaret beratı isteyelim',
            detail: 'Krallık itibarı +3, güven +4',
            cost: { gold: 40 },
            effect: { reputation: 3, trust: 4 },
            result: 'İskele defterleri incelendi; başkatip ticaret beratı için olumlu rapor tuttu.',
            default: true,
          },
          {
            id: 'openGates',
            label: 'Yeni aileler için yerleşim kolaylığı isteyelim',
            detail: 'Bedelsiz · herkes sadakat +4, keyif +4',
            effect: { loyalty: { all: 4 }, fun: 4 },
            result: 'Başkatip kasabanın sıcak atmosferini not aldı; yeni yerleşimciler için kolaylık sözü verdi.',
          },
        ],
      },
    ],
    routes: {
      tribute: { royalCellar: 'royalPurveyor', tradePatent: 'royalPatent', openGates: 'royalPatent' },
      ceremony: { royalCellar: 'royalPurveyor', tradePatent: 'royalPatent', openGates: 'freeCharter' },
      autonomy: { royalCellar: 'royalPurveyor', tradePatent: 'royalPatent', openGates: 'freeCharter' },
    },
    fallbackTrace: 'royalPatent',
    variants: [
      {
        chapters: [
          {
            title: 'Sarayın Yeni Yazmanı · {town}',
            text: 'Aradan yıllar geçti; başkentten bu kez yaşlı {ancestor} zamanındaki eski defterleri elinde tutan genç bir saray yazmanı geldi. Meydanda {resident} ile buluşup gülümsedi: "Saray {town} ile yeni dönem bağını tazelemek ister."',
            options: {
              tribute: { label: '{hearth} adına seçkin armağan sandığı hazırla', result: '{resident} süslü armağanları mühürledi; başkente sıcak selam yollandı.' },
              ceremony: { label: 'Meydanda şenlikli bir selamlama kur', result: 'Fenerler altında şarkılar söylendi; saray heyeti {town} neşesini hayranlıkla izledi.' },
              autonomy: { label: 'Eski haklarımızı nazikçe kayda düş', result: '{resident} ağırbaşlı bir mektup yazdı; kasaba kendi düzenini gururla savundu.' },
            },
          },
          {
            title: 'Eski Beratın Yenilenmesi',
            text: 'Saray heyeti {hearth} önünden geçerken {youth} ve ustalarla konuştu. "Eski mührünüzün üstüne yeni kuşak adına ne ekleyelim?"',
            options: {
              royalCellar: { label: 'Mahzen ve mandıranın yeni mahsulünü sun', result: '{youth} taze şarap ve peynir sundu; başkatip defterine övgüyle yazdı.' },
              tradePatent: { label: 'Ticaret kolaylığı beratını güncelle', result: '{town} iskelesi için geçerli yeni berat imzalandı.' },
              openGates: { label: 'Yeni yerleşen ailelere kolaylık tanı', result: 'Saray elçisi yerleşim kolaylığının süreceğini müjdeledi.' },
            },
          },
        ],
        finalTitle: 'Başkentte Yenilenen Güven',
        finalText: '{town} adı ve {hearth} mirası başkentte yeni kuşak elçilerce bir kez daha saygıyla mühürlendi.',
        finalResult: 'Sarayla kurulan bağ {resident} eliyle tazelendi.',
      },
      {
        chapters: [
          {
            title: 'Gümüş Mühürlü Ferman',
            text: 'Başkentteki kutlamalar vesilesiyle kralın ulakları dört bir yana çıktı. {elder}, fermanı {hearth} duvarına bakarak açtı: "Gençlerimiz adına saraya nasıl bir yanıt verelim?"',
            options: {
              tribute: { label: 'Zanaatkârlarımızdan zarif bir hediye yolla', result: 'Ustaların seçtiği hediyeler saraya ulaştı.' },
              ceremony: { label: 'Bütün sokakları kapsayan sofra ve tören düzenle', result: '{elder} önderliğinde tüm {town} meydanda buluştu.' },
              autonomy: { label: 'Kendi kurallarımıza bağlılık mektubu yolla', result: 'Sakin ve vakur mektup saray yazmanına teslim edildi.' },
            },
          },
          {
            title: 'Yılların Onayı',
            text: 'Elçi dönüş yoluna çıkmadan önce son kez {resident} ve {youth} ile görüştü: "Bu dönemin nişanesini hangi alanda mühürleyelim?"',
            options: {
              royalCellar: { label: 'Sofralık mahsulümüzle öne çıkalım', result: 'Mahzen ve mandıra örnekleri saray heyetini mest etti.' },
              tradePatent: { label: 'Yol ve iskele beratını koruyalım', result: 'Yeni ticaret mührü deftere işlendi.' },
              openGates: { label: 'Kapılarımız yeni ocaklara açık kalsın', result: 'Yerleşim kolaylığı bir kez daha onaylandı.' },
            },
          },
        ],
        finalTitle: 'Nesiller Boyu Süren Berat',
        finalText: '{town} kasabası, {elder} ile {youth} omuz omuza verirken saray nezdindeki itibarını yeniden tazeledi.',
        finalResult: '{town} ve {hearth} sarayla köklü bağını sürdürdü.',
      },
    ],
  },

  generations: {
    id: 'generations',
    title: 'Kuşaklar',
    icon: 'heart',
    summary: 'Kasabanın yeni kuşakları yetişir; kurucuların hatırası yeni ellerle yarına taşınır.',
    requirementText: '2. yıl · 2. kuşak yetişkin veya ocak devri',
    requires: { minYear: 2, minTier: 2, generationEvent: true },
    chapterGaps: [5, 6], // 1. -> 2. bölüm 5 gün, 2. -> 3. bölüm 6 gün (toplam 11 gün)
    chapters: [
      {
        title: 'Yeni Neslin İlk Sözü',
        icon: 'handshake',
        text: 'Meydan çınarının altında akşamüstü tanıdık bir hareketlilik var: bu kasabada büyümüş {youth}, artık {hearth} işlerine omuz verecek yaşa gelmiş. Büyükler gülümseyerek soruyor: "{town} geleneğini bu yeni kuşakla nasıl karşılayalım?"',
        options: [
          {
            id: 'gather',
            label: '{hearth} öncülüğünde sıcak bir mahalle buluşması kur',
            detail: 'Keyif +6, herkes sadakat +4',
            cost: { food: 30 },
            effect: { fun: 6, loyalty: { all: 4 } },
            result: '{hearth} sofrası meydanda açıldı; yeni yetişen gençler büyüklerin duasıyla selamlandı.',
          },
          {
            id: 'apprentice',
            label: 'Gençlere tezgâh ve alet emanet et',
            detail: 'Güven +4, herkes doyum +3',
            cost: { wood: 20 },
            effect: { trust: 4, satisfaction: { all: 3 } },
            result: '{youth} ve akranları yeni aletlerini teslim aldı; işliklerden neşeli sesler yükseldi.',
            default: true,
          },
          {
            id: 'chronicle',
            label: 'İlk ocağın hikâyesini meydanda anlat',
            detail: 'Bedelsiz · krallık itibarı +3, herkes sadakat +2',
            effect: { reputation: 3, loyalty: { all: 2 } },
            result: 'Akşam ateşinin başında eski günler anlatıldı; gençler köklerini gururla dinledi.',
          },
        ],
      },
      {
        title: 'Büyüklerin Emaneti',
        icon: 'memory',
        text: 'Aradan günler geçerken {elder} ve komşular, zamanında {ancestor} tarafından kurulan ocağın hatıra sandığını açtı. Eski defterler, yadigâr çizimleri ve usta notları masada duruyor. "Bu mirası kasabada nasıl yaşatalım?"',
        options: [
          {
            id: 'heirloom',
            label: 'Eski hatıraları meydanda anıp kütüğe yaz',
            detail: 'Krallık itibarı +5, keyif +5',
            cost: { gold: 40 },
            effect: { reputation: 5, fun: 5 },
            result: '{ancestor} ve eski ocakların adları özenle yazıldı; kasabada tatlı bir gurur esintisi dolaştı.',
          },
          {
            id: 'craft',
            label: 'Gençlere usta tezgâhını devret',
            detail: '+30 altın, güven +4',
            cost: { wood: 25 },
            effect: { gold: 30, trust: 4 },
            result: 'Genç eller eski tezgâhta ilk ürünlerini verdi; ustalar gülümseyerek onayladı.',
            default: true,
          },
          {
            id: 'hearth',
            label: '{hearth} kapısını komşu ocaklara aç',
            detail: 'Herkes sadakat +5, keyif +4',
            cost: { food: 25 },
            effect: { loyalty: { all: 5 }, fun: 4 },
            result: 'Komşu aileler aynı sofrada buluştu; eski kırgınlıklar bile o akşam unutuldu.',
          },
        ],
      },
    ],
    routes: {
      gather: { heirloom: 'openRoots', craft: 'openRoots', hearth: 'openRoots' },
      apprentice: { heirloom: 'hearthChronicle', craft: 'craftHeritage', hearth: 'openRoots' },
      chronicle: { heirloom: 'hearthChronicle', craft: 'craftHeritage', hearth: 'hearthChronicle' },
    },
    fallbackTrace: 'hearthChronicle',
    variants: [
      {
        chapters: [
          {
            title: 'Üçüncü Dalganın Ayak Sesleri · {hearth}',
            text: 'Zaman su gibi aktı; şimdi {hearth} çocukları avluda koşarken {youth} büyüklerinin yanına oturuyor. {elder} sakince gülümsedi: "{town} büyüdü, yeni nesle hangi geleneği miras bırakalım?"',
            options: {
              gather: { label: 'Bütün ocakları kapsayan şenlik kur', result: 'Meydan akşamı şarkılarla şenlendi; çocuklar eski hikâyelerle büyüdü.' },
              apprentice: { label: 'Genç ustalara atölye payı ayır', result: '{youth} kendi tezgâhında sorumluluk aldı.' },
              chronicle: { label: 'Ata adlarını yeni kütüğe ekle', result: '{ancestor} adı gençlerin arasında yeniden saygıyla anıldı.' },
            },
          },
          {
            title: 'Eski Sandıktan Çıkan Mektup',
            text: '{hearth} evinin rafında {ancestor} döneminden kalma sararmış bir defter bulundu. {resident} sayfaları okurken sordu: "Bu eski notları nasıl değerlendirelim?"',
            options: {
              heirloom: { label: 'Meydan taşının yanına hatıra defteri koy', result: 'Herkes gelip eski satırları okudu; geçmişle bugün birbirine bağlandı.' },
              craft: { label: 'Defterdeki zanaat tariflerini uygulamaya koy', result: 'Eski tarifler yeniden hayat buldu; tezgâhlar verimlendi.' },
              hearth: { label: 'Tüm ocakları büyük akşam yemeğinde topla', result: '{town} halkı aynı uzun masada gülüşerek buluştu.' },
            },
          },
        ],
        finalTitle: 'Kök Salan Aileler',
        finalText: '{elder} ile {youth} arasında kurulan sıcak köprü {hearth} adını kasabanın kalbine yazdı. {town} artık geleceğe güvenle bakıyor.',
        finalResult: '{town} nesiller arası bağını {hearth} ile pekiştirdi.',
      },
      {
        chapters: [
          {
            title: 'Yuva Kuran Gençler',
            text: '{town} sokaklarında yeni yuvalar kurulurken {resident} ve {youth} meydanda büyüklerle bir araya geldi. "Yeni kurulan aileler için nasıl bir gelenek başlatalım?"',
            options: {
              gather: { label: 'Her yeni yuvaya komşu sofrası götür', result: 'Yeni evin eşiğinde sıcak ekmek ve tuz paylaşıldı.' },
              apprentice: { label: 'Genç ustalara çalışma araçları hediye et', result: 'Yeni ustalar işlerine hevesle sarıldı.' },
              chronicle: { label: 'Aile kütüklerini büyüklerle gözden geçir', result: '{elder} her ocağın hikâyesini sabırla aktardı.' },
            },
          },
          {
            title: 'Akşam Çayında Eski Günler',
            text: 'Hanın önünde akşam rüzgârı eserken {ancestor} hatıraları yeniden açıldı. {elder} fincanını kaldırıp sordu: "Yarınki torunlara bugünden ne bırakalım?"',
            options: {
              heirloom: { label: 'Birlikte hatıra günü düzenle', result: 'Kasaba geçmişini tebessüm ve umutla yâd etti.' },
              craft: { label: 'Atölyelerde çıraklık kapılarını açık tut', result: 'Ustalar yeni neslin yolunu aydınlattı.' },
              hearth: { label: '{hearth} bahçesinde fidan ve sofra kur', result: 'Bahçeye dikilen fidanın etrafında tüm komşular el sıkıştı.' },
            },
          },
        ],
        finalTitle: 'Geleceğe Uzanan Kök',
        finalText: '{ancestor} ile başlayan yol bugün {youth} ellerinde devam ediyor. {town} artık bir hatıralar ve ocaklar yurdu.',
        finalResult: 'Kuşakların emeği {town} topraklarında yaşamaya devam ediyor.',
      },
    ],
  },
};

export const STORY_ARC_TEXT = {
  chapterPrefix: (n, total, arcTitle) => `Bölüm ${n}/${total} · ${arcTitle}`,
  sealLabel: 'Kararı Tarihçeye Mühürle',
  pendingYear: '2. yıldan sonra gelir',
  pendingSoon: 'Yolda',
  runningBody: (n, total) => `Bölüm ${n}/${total} sürüyor`,
  doneMeta: (day, runs = 1) => (runs > 1 ? `Gün ${day} · Kalıcı Dünya İzi (${runs}. kez)` : `Gün ${day} · Kalıcı Dünya İzi`),
  finishedToast: (arcTitle, traceName, effectText) => `${arcTitle} tamamlandı · Dünya İzi: ${traceName} (${effectText})`,
  repeatToast: (arcTitle, hearth) => `${arcTitle} ${hearth} ile yeniden hatırlandı`,
  journalChapter: (arcTitle, n, total, chTitle) => `Hikâye · ${arcTitle} (Bölüm ${n}/${total}): ${chTitle}`,
  journalChosen: (modalTitle, label, auto) => `${modalTitle}: ${label}${auto ? ' (süre doldu)' : ''}`,
  journalFinished: (arcTitle, traceName, effectText) => `Dünya İzi kazanıldı · ${traceName} (${arcTitle}: ${effectText})`,
  journalRepeated: (arcTitle, result) => `${arcTitle} yenilendi · ${result}`,
};
