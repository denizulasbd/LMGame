# Yaşayan Kasaba planı (Aşama 42-45 taslağı)

Durum: TAMAMLANDI (2026-12-07); 42.0-45.2 nesiller-45 dalında, kullanıcı main'e alacak. Kod değişikliği yok. Tarih: 2026-12-05. Dayandığı sürüm: main 4360cd1 (Aşama 41.0).

## Neden
Oyuncu gözüyle değerlendirme (kendi oyunum + 60 günlük otopilot + oyuncu günlükleri 5 ve 6):
- Otopilot sabit planla 27. günde Gelişmiş Şehir oluyor; 60. günde 24.352 altın, refah %100, itibar %87. 30. günden sonra amaç ve gerilim yok.
- Bakım gelirin yalnızca %0,5'i; para yalnızca giriyor.
- Seviye koşulları sayı (nüfus, yapı, yükseltme, refah); üretim zincirleri kapı açmıyor. Peynir/süt/şarap "olsa da olur".
- Yapı yükseltmeleri yalnızca odun + taş istiyor; işlenmiş malların alıcısı az.
- Olaylar çok hızlı: 2. günde aşk + ruh ikizi; 60 günde 28 ruh ikizi, 22 doğum; 2 günde 25 günlük kaydı.
- Sakin arzusu "eşiyle handa şerbet" 60 günde 181 kez doğdu, 0 kez gerçekleşti.

## Kullanıcı kararları (2026-12-05)
- Oyunun sonu yok: Sims gibi nesiller boyu, oyuncu istediği kadar kendi köyünü yaşatır.
- Mevsim 7 gün (yıl 28 gün). İlişki ve olay hızı yavaşlar.
- Müzik / ses şimdilik planda yok.
- Her şey birbirine bağlı olsun; para ve kaynak sınırsızlaşmasın. "Chill ama fazla basit değil", denge bozulmasın.
- Başlangıç seçeneği, senaryo, zorluk seçimi yok: oyuncu kendi hikâyesini yazar.
- Yeni bir gösterge sistemi yok (aile standardı gibi): oyuncunun baktığı sistem sayısı artmasın. Bağları mevcut sistemlere kur.

## İlke
Ceza yok, kapı var: kimse ölmez, yapı yıkılmaz; ama büyüme ve kalite üretim zincirlerine bağlıdır. Yeni pencere, yeni sayaç, yeni çip yok; var olan kapılar (seviye koşulları, Yükselt, bakım, göç, ferman, arzular, ekipman) mal ister ve eksik olan var olan yerlerde (Hedefler, Halk ve Krallık > Refah kartı, yapı paneli) söylenir.

## Aşamalar
### 42 Zamanın Ritmi
- 42.0 Takvim: mevsim 4 -> 7 gün (yıl 28). Günle ölçülen sayılar gözden geçirilir (ekin, piyasa yılı, ekipman ömrü, hikâye zinciri boşlukları, kış odunu, festivaller). Eski kayıtlarda mevsim kaymasın diye göç + yeni fikstür.
- 42.1 Duygusal tempo: arkadaşlık / aşk / ruh ikizi arasında gerçek süre; günde sınırlı büyük olay; küçük bildirimler akşam özetinde. Hedef: 60 günde ruh ikizi ~3-6.
- Karar (2026-12-05): yaşlanma 5 günde bir yaş (4 çok hızlı, 7 çok uzun). Bir kuşak (0-18) ~90 gün, ömür (80-90 yaş) ~400-450 gün.
- Dal: zamanin-ritmi-42 (42.0 ve 42.1 aynı dalda; kullanıcı hepsi bitince tek seferde merge edecek).
- 42.0 durumu (2026-12-05): dalda bitti (c4b7324), kapı --quick bende yeşil (53/53 dosya, 1266 kontrol, compat 675/675). Kayıt v43, state.calendar.offset ile eski kayıtta yıl/mevsim korunuyor.
- 42.0 ölçümünden çıkan açık sorular ve önerilerim (42.1 promptuna kondu): kış 7 gün sürünce 2 Kiler'li kasabada odun yetmiyor -> sayı aynı, sonbaharda kış hazırlığı uyarısı + otopilot Kiler; Kışlık Palto 12 -> 14 giyilen gün; çok yıllık ekin hasadı x7/4 (günlük verim korunur); çocukluk 6-8 gün çok kısa -> yaklaşık bir takvim yılı (26-30 gün).

- 42.1 durumu (2026-12-05): dalda bitti (845e728). Kart/gün ~%44 azaldı, ilk aşk G7-10, ilk düğün G15-18, ruh ikizi 30 günde 2-3, ikilem tekrarı 0, Kasaba +1 gün. Açık kalan notlar: bildirim (toast) yalnız %12-20 azaldı (öneri: dokunma, çoğu oyuncunun kendi işinin geri bildirimi); 30. günde yetişkin nüfus 2-8 az (öneri: göçe dokunma); günlükte günde ~55 satır, atışma ~7/gün ve dostluk dalgalanması yüksek (ileride bakılabilir).

### 43 Bağlı Ekonomi (yeni sistem yok, mevcut kapılar)
- 43.0 Bağ haritası (salt okunur rapor): her mal ve yapı için "kim kullanıyor, yoksa ne kaybedilir". "Olsa da olur" listesi kanıtla çıkar.
- 43.1 Mevcut kapılar mal istesin:
  - Yükselt (Seviye 2 yapılar): odun/taş yanında işlenmiş mal (ör. Taş Ev kumaş, Derin Maden demir, Cam Sera dişli). Kasaba/Şehir'in "yükseltilmiş yapı" koşulu böylece zincire bağlanır.
  - Seviye koşulları: Kasaba sofra 2 ve Şehir sofra 3 + yöresel ihracat zaten var; Kasaba'ya giysi/kumaş akışı gibi tek ek koşul düşünülür (Köy aynı kalır).
  - Göç: "Yeni sakin gelir mi?" listesine sofra / lüks eksiği eklenir (Refah kartında zaten görünüyor).
  - Yükselen Beklenti (40.3) yalnız Şehir'de değil Kasaba'dan itibaren devreye girer.
  - Bakım (40.3): altının yanında mal (odun, taş, demir, kumaş).
  - Kraliyet fermanları: odun/taş yerine kasabanın ürettiği işlenmiş mallar.
  - Arzular: gerçekleşmeyen arzular (handa şerbet) gerçek mal akışına bağlanır ve gerçekleşebilir olur.
- Eksik olan her şey tek yerde: Refah kartındaki "Eksik" satırı ve Hedefler'deki seviye satırları.

- 43.0 durumu (2026-12-05): bagli-ekonomi-43 dalında (zamanin-ritmi-42'den açıldı) rapor docs/design/43.0-bag-haritasi.md. Bulgular: keten/şerbetçiotu/kumaş/şerbet 30 günde 0; et hep yeniyor, pastırma 0; demirin %64'ü depoda, Sağlam Alet hiç kırılmıyor; altının %88'i iç vergi + Liman + ferman ödülü, bakım %1,1; şerbet arzusu şerbet yokken doğuyor.
- 43.1 kararları (kullanıcı seçimi bana bıraktı): raporun 7 YAP maddesi (Yükselt'e Mezra'da üretilebilen demir/yün, Yükselen Beklenti Kasaba'da hafif kademe, bakımda demir/kumaş ve biraz daha altın, Alet/Çanta ömrü 14 gün, işlenmiş mal fermanları requires ile, Kasap varken et en son yenir, şerbet arzusu gerçek şerbete bağlı) + kış uyarısı Odun Yığını / Ürün Silosu önersin. Liman altın hızı 44'e, Kasaba+ göçte 2 besin grubu 43.1 ölçümünden sonra karar. Kasaba'ya yeni seviye koşulu yok.

- 43.1 durumu (2026-12-05): kodlandı (3ea56d3), --quick yeşil; Köy +2/+5 gecikti (ilk yükseltme demir/yün istiyor), tohum 101'de kıtlık 1->4. Kararım: kasabanın İLK yükseltmesi zincir malı istemez (Köy aynı kalır), diğerleri aynen; tohum 101 kıtlığı teşhis; eski kayıtta ömrü aşmış ekipman toplu kırılmasın; ödeme kaydı olmayan eski yapı yıkımında yün/demir iadesi olmasın; Kasap-erken ve Şerbethane ölçüm koşuları; sonra --full. Bakım payı ve Liman 44'e; göçte 2 besin grubu 44'te. Karşılanamayan arzular (have_child, chat_kindred, go_expedition, be_heard, reconcile, craft_masterwork) 45'e not.

- 43.1 düzeltme bitti (2f1c742), --full yeşil. Kararlarım: yıkımda yün/demir iadesi yok (yeni alan eklenmez), acemi kıtlık 6->7 gürültü, Kasaba+ göçte 2 besin grubu YAPILMAYACAK (Yükselen Beklenti ve refah zaten bağlıyor). 43 kapandı.

### 44 Akan Para
- Bakım kasaba büyüdükçe artar: Kasaba günlerinde gelirin %5-8'i, Şehir'de %8-12'si; Krallık Vergisi ile zorunlu gider Şehir'de ~%20-25.
- Liman: İskele'nin pazar doygunluğu Liman satışlarına da uygulanır (tek pazar), gelir dalgası yumuşar.
- İsteğe bağlı harcamalar (Altın Fermanları, lüks mallar, ithalat, Kervan Ustaları) geç oyunda görünür.
- Ölçüm 60 gün (2 tohum) + 3x30; dal akan-para-44 (bagli-ekonomi-43'ten).
- Hazine 60 günde belli bir bantta dolaşır (bant 43 sonrası ölçümle konur).
- Biriken para için mevcut yerler: ferman, ithalat, kasaba projeleri, düğün/ziyafet.

- 44 durumu (2026-12-06): akan-para-44 (e8348c9), --full yeşil. Liman tek başına para basıyor (tekne 4 saatte bir, 864 birim; s101 G60 hazine 43.1'de 73.690, 44'te 46.806). Kararlar (kullanıcı Liman hacim sınırını istedi): Liman günlük taşıma hacmi sınırlanır (sıklık + kapasite), pazar tabanı 0,55 kalır; hedefler yüzde yerine tutar: Şehir'de günlük net ~150-300 altın, G60 hazine ~3.000-10.000; Liman payı hedefi %25 -> %50; Kasaba bakım yüzdesi hedefi kalkar, Şehir zorunlu gider %15-25; odun bakımı kalır; "Hazinen doldu" en az 400 altın kabul; 42/7/101 x 60 ölçüm, s42 Şehir gecikmesi teşhis.
- 44 düzeltme (5bde00d), --full yeşil: Liman tekne 10 birim, günde 30 (Büyük Sefer günü 75), state.trade.volume isteğe bağlı alan (v43). Liman payı %21-25, Şehir net ~400, zorunlu gider %31-40, G60 hazine 8,3k / 1,3k / 1,7k; s42 gecikmesi otopilottu (düzeltildi). Kararlarım: net ~400 kabul (hedef 150-300 tahminimdi; tüccar/vergi kısılmaz, fazlayı 45'in kalıcı harcamaları emer); Şehir bakım çarpanı 3,1 -> ~2,5-2,7 (zorunlu pay %25-33, G60 hazine her tohumda >= 2.500); Büyük Sefer başa baş olmasın (ortalama getiri bedelin ~1,4-1,7 katı, bedeli düşürerek; otopilot yalnız kârlıysa çağırır). Yeni bantlar: Şehir net 300-450, zorunlu %25-33, G60 hazine 2.500-10.000.
- 44 son ayar (fd64864), --full yeşil: Şehir bakım çarpanı 2,6, Büyük Sefer bedeli 230 (getiri/bedel ~1,6), otopilot seferi yalnız kârlıysa çağırır. Şehir net 393-452, zorunlu pay %27-40, G60 hazine 9,1k / 1,7k / 1,8k. Kararım: olduğu gibi kabul, 44 KAPANDI. Gerekçe: güvenlik eşiklerinin hepsi tuttu (hazine en çok 2 gün 0, ödenmeyen bakım 0, ipuculu oyuncu 19 büyük harcama); düşük hazine büyük kasabada otopilotun inşaat/parsel harcaması; nüfus eki toplam x10 tavanına ~60 sakinde değip duruyor, sonsuz büyümede bakım gelirden hızlı büyümez. Uzun vade 45.0'da 150 günle ölçülecek.

### 45 Nesiller (sonsuz oyunun kalbi)
- 45.0 (salt okunur, 43.0 gibi): dal nesiller-45 (akan-para-44'ten); 2 tohum x 150 gün ölçüm (kullanıcı onayı); nesil zaman çizelgesi, var olan aile/yadigâr/çıraklık/hikâye sistemlerinin gerçekten çalışıp çalışmadığı, oyuncunun bunları nerede gördüğü, uzun vadede para ve bakım, arzular, günlük/kart tekrarı, kayıt boyutu; mevcut yerlere bağlanan YAP/YAPMA önerileri. 45.1 bu rapora göre.
- 45.0 bitti (nesiller-45, 46e8280; rapor docs/design/45.0-nesil-haritasi.md). Bulgular: kuşaklar arkada çalışıyor ama görünmüyor (soy/yadigâr kartı yok, Yaşam Öyküsü ve Tarihçe G92 sonrası sessiz); ölen/sürgün ebeveyn parents'tan siliniyor, yüklemede parentIds de yaşayanlara indiriliyor (kardeş evliliği engeli kalkabilir; doğruladım); Yeni Yuva 0 (ev yok), yadigâr Altın Çağ kilidinde; 6 bozuk arzu kuralı + have_child yuva kilidi; günlük 62-68 satır/gün, atışma geç oyunda 13-14/gün; hikâye zincirleri G73'te bitiyor; para G60-147 1,5-2,2k bandında dengede; kayıt G147'de 0,84-1,0 MB, 3 kopya ~3,1 MB (+ el yuvaları), kota dolunca yeni kayıt yazılamaz (kayıp riski). Kararlarım: 45.1 = 6 madde ama sıra kayıt koruması önce; Yeni Yuva + yadigâr Kasaba'da açılır (ölçüm şartıyla); geçmişe bağlı ikilemler, 4. zincir Kuşaklar, meslek geleneği, ocak adına kalıcı eser 45.2'ye. Sıkıştırma (gzip) yalnız boyut hedefi tutmazsa ve kullanıcı onayıyla.
- 45.1 bitti (nesiller-45, 43cb838), kapı dilimli yeşil + --full: kayıt G147 1.015 -> 679 KB, 5 kopya 3,36 MB, kota koruması; ölü ebeveyn bağı korunuyor + ata çipi; ocak/Yaşam Öyküsü/Tarihçe kuşak bölümleri; soy/yadigâr kartları, Yeni Yuva/yadigâr Kasaba'da (Konut Talebi 7); arzular onarıldı (en düşük %12,5); günlük 68 -> 37 satır, geç atışma 13,6 -> 9/gün. Kararlarım: günlük 37 ve üç zor arzu (usta işi, beceri, barışma) kabul (hırs arzuları seyrek olmalı); barışma küslük kendiliğinden bitince de gerçekleşmiş sayılsın; have_child 13 bekleyen çift doğal, dokunma; atışma temel olasılığı tek ayarla ~6/gün hedefi 45.2'de; otopilot konut dilekçesinde kulübe kursun; s42 erken kıtlık (G3-5) 45.2 ölçümünde izlenir. 45.2 (aynı dal): Kuşaklar hikâye zinciri + zincirler G73'te tükenmesin, geçmişe bağlı ikilemler ve kart tekrar aralığı, meslek geleneği, ocak adına kalıcı eser (geç oyun para hedefi).
- 45.2 bitti (nesiller-45, aa884a0), --quick ve --full dilimli yeşil: Kuşaklar zinciri + 56 günde varyantla tekrar, 7 geçmişe bağlı ikilem (tekrar en çok 3), meslek geleneği %50-52, Ocak Çeşmesi (2.500 altın + 40 taş + 15 kumaş, x1,5), reconcile %97, Yeni Yuva 6-8. Kararlarım: atışma kişi başı ölçülür (0,112/kişi/gün, %27 az) kabul; kayıt +%14 nüfus artışından (kişi başı küçüldü) kabul, çok uzun oyunlarda sıkıştırma ileride düşünülebilir; otopilot erken bahçe sırasına dokunulmaz. Gözle denetim: main (4360cd1) dalın atası, main'de dala girmemiş commit 0 (çakışmasız birleşir), 42/43/44 dalları nesiller-45 içinde, SAVE_VERSION 43, v42 fikstürü var. PLAN TAMAM.
- Mevcut Aile Kütüğü, ocak, yadigâr, çıraklık üstüne: soy ağacı görünümü, meslek geleneği, miras.
- Kasabanın kuşakları: nesil değişince Tarihçe'ye bölüm; yeni kuşağın beklentisi bir basamak yükselir (mevcut Yükselen Beklenti üzerinden).
- Geçmişe bağlanan olaylar (sürgün edilen döner, affedilen usta olur); olay kartlarının tekrarı azalır.

## Denge güvencesi
Her aşamada otopilot 3 tohum x 30 gün: seviye günleri, refah bandı, hazine bandı, kıtlık günü önceden konan hedeflerle karşılaştırılır. Kayıt: compat yeşil, yeni alanlar isteğe bağlı.
