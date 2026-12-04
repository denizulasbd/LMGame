// (40.5) Çok Günlü Hikâye Zincirleri ve Kalıcı Dünya İzleri: sayılar, zamanlama, bölümler, rota tablosu ve metinler.
// Saf hesaplar src/systems/StoryArcs.js, durum ve zamanlama src/systems/StoryArcSystem.js içindedir.
// Rastgelelik yoktur: zincir sırası ve rota -> Dünya İzi eşlemesi tamamen kurallıdır.

export const STORY_ARC_SCHEDULE = {
  startYear: 2, // zincirler en erken 2. oyun yılında açılır
  cooldownDays: 4, // bir zincir bitince sonraki zincir en erken bu kadar gün sonra başlar
  totalChapters: 3, // her zincir 3 bölümden oluşur (son bölüm finaldir)
};

// Koşulu tutan ilk tamamlanmamış zincir bu sırayla başlar (aynı anda en çok bir zincir).
export const STORY_ARC_ORDER = ['famine', 'guild', 'decree'];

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
  },
};

export const STORY_ARC_TEXT = {
  chapterPrefix: (n, total, arcTitle) => `Bölüm ${n}/${total} · ${arcTitle}`,
  sealLabel: 'Kararı Tarihçeye Mühürle',
  pendingYear: '2. yıldan sonra gelir',
  pendingSoon: 'Yolda',
  runningBody: (n, total) => `Bölüm ${n}/${total} sürüyor`,
  doneMeta: (day) => `Gün ${day} · Kalıcı Dünya İzi`,
  finishedToast: (arcTitle, traceName, effectText) => `${arcTitle} tamamlandı · Dünya İzi: ${traceName} (${effectText})`,
  journalChapter: (arcTitle, n, total, chTitle) => `Hikâye · ${arcTitle} (Bölüm ${n}/${total}): ${chTitle}`,
  journalChosen: (modalTitle, label, auto) => `${modalTitle}: ${label}${auto ? ' (süre doldu)' : ''}`,
  journalFinished: (arcTitle, traceName, effectText) => `Dünya İzi kazanıldı · ${traceName} (${arcTitle}: ${effectText})`,
};
