// (30.2 "Görünen Hikâye") Hikâye kartlarının veri tablosu: hangi olay kaç öncelikli, hangi eşikler, süzgeç kademeleri. Metinler
// systems/StoryCards.js'te saf işlevlerle üretilir (aynı olay yükü aynı metni verir). Bu tablo yalnızca arayüzü etkiler;
// simülasyona hiçbir şey yazmaz. Sayıları buradan ayarla (gün başına 2-8 kart hedefi: tools/sim/tests/30.2-stories.mjs).
import { YEARBOOK_TEXT } from './yearbook.js'; // (52)

export const STORY_TABLE_VERSION = 8; // (32.5) 8: 'club:*' (kuruluş, ürün, sergi; clubPerDay); (32.4) 7: 'university:*' (kabul, mezuniyet, yarım bırakma); (32.3) 6: 'renown:tier' / 'renown:grant'; (30.3) 2: 'pantry:low' (Kiler boşalıyor); (30.6) 3: 'storm:struck' / 'crisis:raidResolved' (hasar kartı), fadeSeconds 20; (32.1) 4: 'crime:caught' / 'crime:unsolved'; (32.2) 5: 'court:*' (karar, sürgün, tanık, sürüncemede)

export const STORY_LIMITS = {
  visible: 2, // aynı anda görünen kart
  queue: 6, // kuyrukta bekleyen kart; fazlası önceliği düşükten atılır
  fadeSeconds: 20, // kart bu kadar GERÇEK saniye sonra solar (fare üstündeyken ya da duraklatılmışken beklemez); (30.6) 12 -> 20, eylemi geçerli olan kart kapatılana dek kalır
  summaryHour: 22, // gün özeti saati
  summaryItems: 3, // gün özetinde en önemli kaç olay
  watchedMax: 3, // "Yakından izle" üst sınırı
  wantMin: 18, // dilek kartı için en düşük puan
  fearMin: 12, // korku kartı için en düşük puan
  specialStartHour: 6, // özel gün sabahı kartı (RiteSystem 06:00'da işaretler)
  storyChars: 220, // "Öyküsünü oku" ile açılan metnin üst sınırı
  crimePerDay: 1, // (32.1) "Yalnızca önemli" süzgecinde günde en çok bu kadar suç kartı (fazlası gün özetine; izlenen sakinin kartı sayılmaz)
  mediumPerDay: 2, // (42.1) "Yalnızca önemli" süzgecinde günde en çok bu kadar öncelik-3 kart (usta işi eser, suç, kulüp kilometre taşı...); fazlası gün özetine. Öncelik 4-5 (aşk, düğün, doğum, vefat, ruh ikizi, ikilem sonucu, kriz) sınırsız
  clubPerDay: 1, // (32.5) "Yalnızca önemli" süzgecinde günde en çok bu kadar kulüp kartı
};

// Olay -> öncelik (5 en önemli). Süzgeç: 'important' öncelik >= 3 olanları gösterir.
export const STORY_PRIORITY = {
  'population:died': 5,
  'rite:started': 5,
  'relationship:married': 4,
  'family:childBorn': 4,
  'trait:evolved': 4,
  'special:morning': 2, // (42.1) 3 -> 2: doğum günü / yıl dönümü akşam özetine kalır (5 günlük yaşta her gün biri vardır)
  'special:forgotten': 2, // (42.1) 3 -> 2
  'want:fulfilled': 2, // (42.1) 3 -> 2: dilek sakin panelinde ve günlükte; büyük dilekler (evlilik, evlat) zaten kendi kartını alır
  'fear:realized': 2, // (42.1) 3 -> 2
  'apprentice:grandmaster': 3,
  'masterwork:created': 2, // (42.1) 3 -> 2: usta işi eser günlükte ve akşam özetinde
  'relationship:partnered': 4, // (42.1) aşk büyük haberdir (2 -> 4: kart olur, günlük sınıra takılmaz)
  'chemistry:kindred': 4, // (42.1) ruh ikizi büyük haberdir (2 -> 4)
  'loyalty:changed': 2,
  'moodlet:mourning': 2,
  'moodlet:consoled': 2,
  'family:grownUp': 2,
  'venerable:became': 2,
  'relationship:quarrel': 1,
  'relationship:reconciled': 1,
  'parcel:bought': 4, // (34.2) kasaba genişledi (önemli kart)
  'pantry:low': 4, // (30.3) kiler bir günden az yeter
  'winter:prep': 4, // (42.1) kışa hazırlık uyarısı (kışa 3-4 gün ve 1 gün kala)
  'storm:struck': 4, // (30.6) fırtına / kurt sonrası hasar kartı
  'crisis:raidResolved': 4, // (30.6) baskının sonucu ((47.2) hasar olmasa da)
  'crisis:raidWarning': 5, // (47.2) ormanda haydut izi: karar bekliyor
  'dilemma:resolved': 4, // (30.4b) orta oyun kararının sonucu (yalnızca yeni kartlar)
  'crime:caught': 3, // (32.1) suçüstü yakalanan küçük suç ("Yalnızca önemli" süzgecinde günde en çok bir suç kartı: crimePerDay)
  'crime:unsolved': 3, // (32.1) kimsenin görmediği kayıp
  'crime:unease': 4, // (47.0) faili meçhul hırsızlık kasabayı tedirgin etti (birkaç günde en çok bir kez)
  'court:verdict': 2, // (32.2) Adalet Sarayı kararı: adil / hafif kısa kart (2); sert ve zalim karar önemli (kartın kendi önceliği 4)
  'court:exiled': 4, // (32.2) sürgün
  'court:revealed': 3, // (32.2) susan tanık konuştu, dava açıldı
  'court:stale': 3, // (32.2) dava sürüncemede kaldı
  'renown:tier': 3, // (32.3) Krallık İtibarı kademe değişti (Şüpheli'ye düşüş ve Gözde'ye çıkış 4)
  'renown:grant': 5, // (32.3) Kraliyet Lütufnamesi (gizli yapı açıldı)
  'university:admitted': 1, // (32.4) Darülfünun'a kabul (kısa)
  'university:graduated': 4, // (32.4) Darülfünun mezuniyeti (önemli)
  'university:dropped': 2, // (32.4) eşiğe ulaşamadan yetişkin oldu
  'club:founded': 3, // (32.5) kulüp kuruldu (ilk üç üye)
  'club:work': 2, // (32.5) kulübün küçük ürünü (tarh, mendil, tablo)
  'club:milestone': 3, // (32.5) ürün kilometre taşı (ilk ürün, son tarh, kış giysisi): 'club:work' kartının önceliği
  'club:exhibition': 4, // (32.5) Kasaba Sergisi (altıncı tablo, bir kez)
  'lineage:gen2Wedding': 3, // (45.1) 2. ve sonraki kuşak düğünü (günlük öncelik-3 sınırına uyar)
  'lineage:handover': 3, // (45.1) ocak devri
  'lineage:newHome': 3, // (45.1) Yeni Yuva
  'lineage:housingPetition': 3, // (45.1) Yeni Konut Talebi
  'heirloom:created': 3, // (45.1) aile yadigârı oluşması
  'heirloom:passed': 3, // (45.1) aile yadigârı devri
  'festival:started': 4, // (54.3) mevsim şenliği / panayır başladı: "İzle" düğmesi (sıradan akşam şenliğinde kart yok)
  'stall:opened': 3, // (54.1) şenlik günü sabahı: tezgâh kuruldu (mevsimde bir)
  'yearbook:ready': 5, // (52) yıl geride kaldı (yılda bir, kuyruktan düşmez; açılana, kapatılana ya da dilek süresi bitene dek bekler)
  'echo:returned': 4, // (57) eski bir kararın dönüşü (günde en çok 1)
  'trouble:waiting': 5, // (57.1) derdi olan sakin seni bekliyor
  'trouble:resolved': 3, // (57.1) kimse dinlemeyince kendi çözdü
  'mahalle:special': 3, // (56) nadir ve özel mahalle sahnesi (günde en çok 1)
  'story:summary': 2,
};

// (54.1) Yerini şenlik kartına bırakmayan acil kartlar (karar ya da kriz bekliyor); hepsi böyleyse şenlik kartı üçüncü kart olur
export const STORY_URGENT = ['crisis:raidWarning', 'crisis:raidResolved', 'storm:struck', 'pantry:low'];

export const STORY_FILTERS = {
  all: { name: 'Hepsi', min: 0, hint: 'Her olay bir kart olur' },
  important: { name: 'Yalnızca önemli', min: 3, hint: 'Öncelik 3 ve üstü kart olur; ötekiler gün özetine girer' },
  off: { name: 'Kapalı', min: Infinity, hint: 'Hikâye kartı çıkmaz (izlenenler dahil)' },
};
export const STORY_DEFAULT_FILTER = 'important';

/** Kartın eylem düğmesi etiketleri. */
export const STORY_ACTIONS = {
  story: 'Öyküsünü oku',
  condolence: 'Taziye Sofrası Kur',
  gift: 'Armağan Gönder',
  case: 'Dava dosyası', // (32.2)
  letter: 'Lütufnameyi oku', // (32.3)
  raid: 'Karar ver', // (47.2)
  security: 'Ayrıntı', // (47.2)
  yearbook: YEARBOOK_TEXT.cardAction, // (52)
  watch: 'İzle', // (54.3) kamera sahneye, hız 1x
  stall: 'Tezgâha bak', // (54.1)
};

export const STORY_TEXT = {
  festival: (name) => `${name} başladı.`, // (54.3)
  watching: 'İzleniyor; kamerayı oynatırsan bırakır',
  mapHint: 'Bir sakine tıkla, bağlarını gör.', // Duygu Katmanı açıkken
  go: 'Git',
  summaryLead: 'Bugün kasabada:',
  watchedTip: 'Yakından izlenen sakin',
};

// (42.1) Küçük sosyal haberler kart olmaz: Kasaba Günlüğü'ne yazılır ve akşam bir özet kartında sayılır ("Bugün kasabada: 3 yeni
// dostluk, 1 atışma, 2 barışma"). Kart olmayan dilekler (gönlüne göre birini buldu) ve özet satırlarının adları:
export const STORY_SMALL_WANTS = ['find_love', 'make_friend', 'reconcile', 'chat_kindred'];
export const STORY_TALLY_ORDER = ['friend', 'bestFriend', 'wantLove', 'quarrel', 'reconcile'];
export const STORY_TALLY_TEXT = {
  friend: (n) => `${n} yeni dostluk`,
  bestFriend: (n) => `${n} yakın arkadaşlık`,
  wantLove: (n) => `${n} gönül bulma`,
  quarrel: (n) => `${n} atışma`,
  reconcile: (n) => `${n} barışma`,
};
// Özet satırında ayrıca sayılan olaylar (kart olmayan ötekiler özetin sonuna kendi cümleleriyle eklenir)
export const STORY_TALLIED_EVENTS = ['relationship:quarrel', 'relationship:reconciled', 'want:fulfilled'];
