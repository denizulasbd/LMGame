# Aşama 44 — Akan Para: ölçüm (43.1 ↔ 44)

Araç: `tools/sim/measure44.sh <etiket>` (koşular) ve `node tools/sim/summary44.mjs <etiket>` (özet). Otopilot `--flow --verbose`.
Koşular: 42 ve 101 × 60 gün, 42 / 7 / 101 × 30 gün, acemi 42 × 30 gün; ek olarak `--spend-hint` ile 42 ve 101 × 60 gün
(ipucuna uyan oyuncu: Harika'yı beklemeden Altın Fermanı ve lüks mal alır; varsayılan otopilot yalnızca Ulu Saat Kulesi'nden sonra harcadığı için
60 günde isteğe bağlı harcaması hep 0 çıkar). Çıktılar `tools/sim/out/44/` (git dışı): `base-*` = 43.1, `fin-*` = 44.

Not: otopilot aynı kodla aynı sonucu verir (s42×60 iki kez koşuldu, birebir aynı), ama koddaki en küçük değişiklik yolu kaydırır
(44'te s42 G29'da bir Şaraphane'yi bir gün erken kurdu; sonrası ayrıştı). Tek koşuya bakıp kesin yargı verilmez.

## 1. Gelir ve gider payları (60 gün)

| | 43.1 s42 | 44 s42 | 43.1 s101 | 44 s101 | 44 ipucu s42 | 44 ipucu s101 |
|---|---|---|---|---|---|---|
| Toplam gelir | 30 219 | 8 217 (Liman yok) | 78 494 | 55 283 | 29 788 | 71 585 |
| Liman otomatik | %38,2 | 0 | %56,4 | %50,1 | %32,2 | %57,6 |
| İhracat sandığı | %33,9 | 0 | %28,4 | %28,1 | %36,7 | %25,4 |
| **Liman + sandık** | **%72,1** | 0 | **%84,8** | **%78,3** | **%68,8** | **%83,1** |
| İç vergi | %7,5 | %26,1 | %3,9 | %5,4 | %7,4 | %4,1 |
| İskele sözleşmesi | %7,7 | %26,6 | %3,0 | %3,7 | %6,6 | %2,9 |
| Tüccar | %8,4 | %32,3 | %6,1 | %9,6 | %13,1 | %7,5 |
| Ferman | %4,1 | %14,7 | %2,1 | %2,9 | %3,9 | %2,3 |
| Krallık Vergisi (gider) | 968 | 902 | 1 031 | 1 071 | 913 | 1 063 |
| Bakım (altın) | 338 | 426 | 548 | 4 156 | 1 488 | 4 257 |
| Parsel | 16 730 | 1 610 | 1 895 | 1 895 | 6 470 | 1 895 |
| Altın Fermanı / lüks / yadigâr | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 | 5 500 / 2 200 / 9 500 | 7 000 / 3 400 / 25 500 |

## 2. Hazine eğrisi (G10 … G60)

| gün | 43.1 s42 | 44 s42 | 43.1 s101 | 44 s101 | 44 ipucu s42 | 44 ipucu s101 |
|---|---|---|---|---|---|---|
| G10 | 90 | 90 | 93 | 93 | 90 | 93 |
| G20 | 311 | 311 | 251 | 251 | 311 | 251 |
| G30 | 485 | 483 | 823 | 999 | 483 | 999 |
| G40 | 625 | 443 | 19 995 | 12 412 | 443 | 4 352 |
| G50 | 7 615 | 3 034 | 46 837 | 29 772 | 2 864 | 3 517 |
| G60 | 10 953 | (G59: 4 260) | 73 690 | 46 806 | 2 577 | 25 725 |

Hazine 0'da geçen gün: her koşuda en çok 2 (eşik 3).

## 3. Kademe günleri, kıtlık, refah, ödenmeyen bakım

| | Köy | Kasaba | Şehir | kıtlık günü | ort. refah | bakım ödenmeyen gün |
|---|---|---|---|---|---|---|
| 43.1 s42 | G7 | G15 | G46 | 1 | %92,2 | 7 (odun 0) |
| 44 s42 | G7 | G15 | yok (60 günde çıkamadı) | 1 | %93,5 | 0 |
| 44 ipucu s42 | G7 | G15 | G50 | 1 | %92,6 | 2 (odun 0) |
| 43.1 s101 | G7 | G13 | G37 | 1 | %91,1 | 0 |
| 44 s101 | G7 | G13 | G38 | 1 | %91,2 | 0 |
| 44 ipucu s101 | G7 | G13 | G37 | 1 | %91,1 | 0 |

Ödenmeyen günlerin nedeni altın değil, **odun stoğunun 0 olması** (Liman ve Belediye'nin mal kısmı). Altın kısmı hiçbir koşuda ödenemez olmadı.

## 4. Liman seferleri (sefer başı gelir)

| | sefer | en düşük | ortalama | en yüksek | satılan mallar (en çok) |
|---|---|---|---|---|---|
| 43.1 s42 | 17 | 145 | 1 282 | 3 072 | yiyecek 3818, ekmek 1875, demir 899 |
| 43.1 s101 | 31 | 282 | 2 147 | 3 050 | ekmek 6614, taş 5340, demir 4700 |
| 44 s101 | 31 | 178 | 1 396 | 1 999 | ekmek 5933, taş 4841, demir 4711 |
| 44 ipucu s42 | 17 | 502 | 1 206 | 2 662 | yiyecek 3039, ekmek 1961, demir 1058 |
| 44 ipucu s101 | 31 | 178 | 1 918 | 3 283 | ekmek 7442, demir 5627, taş 5476 |

**Dalgalanmanın nedeni:** (1) Liman biter bitmez ilk gelen teknenin kasabanın biriken fazla stokunu tek seferde boşaltması (en düşük ve en yüksek seferler hep ilk
sefer ve ilk büyük yük); (2) ihracat sandığının aynı anda 40 birimlik çok mal yüklemesi; (3) tek tekneye 864 birimlik yük (kapasite). Uç değerler: 43.1'de 145 (az
yüklü sefer) ile 3 072 (ilk boşaltma). 44'te satış doygunluğu arkasından yüksek uçları keser (s101'de en yüksek 3 050 → 1 999).

## 5. İsteğe bağlı büyük harcama

| | Altın Fermanı | lüks mal | yadigâr | Kasaba sonrası "yapılabilir" gün |
|---|---|---|---|---|
| 44 varsayılan (hepsi) | 0 | 0 | 0 | s42 17/44 (ilk G42); s101 31/47 (ilk G29) |
| 44 ipucu s42 | 5 | 5 | 3 | 17/45 (ilk G43) |
| 44 ipucu s101 | 7 | 8 | 5 | 31/47 (ilk G29) |

Her tohum Kasaba'dan sonra en az bir isteğe bağlı büyük harcama yapabildi (en erken G29 / G42-43).

## 6. Bakım payı (altın kısmı; parantez içi bakım + Krallık Vergisi)

| kademe | 43.1 s42 | 43.1 s101 | 44 s101 | 44 ipucu s42 | 44 ipucu s101 |
|---|---|---|---|---|---|
| Kasaba | %1,3 (%5,9) | %1,0 (%4,0) | %3,1 (%6,8) | %2,4 (%6,0) | %3,1 (%7,3) |
| Şehir | %1,0 (%2,8) | %0,6 (%1,5) | %8,7 (%10,1) | %8,9 (%10,8) | %6,4 (%7,4) |

(44 s42'de Liman olmadığı için Kasaba geliri küçük: %5,5, bakım+Krallık Vergisi %16,6.)

## 7. Kabul eşikleri

| ölçüt | sonuç |
|---|---|
| Köy en çok +1 gün | tamam (hepsi G7) |
| Kasaba en çok +2 gün | tamam (G15 / G13 aynı) |
| **Şehir en çok +3 gün** | s101: +1 ve +0 tamam. **s42: aşıldı** (44 varsayılan 60 günde çıkamadı; ipucu +4; ara sürüm +5) |
| Kıtlık günü artmamalı | tamam (1 / 1) |
| Ortalama refah en çok −2 | tamam (+1,3 / +0,1) |
| Hazine 0'da en çok 3 gün | tamam (2) |
| Ödenmeyen bakım ≤ 2 gün | tamam (0 / 0 / 2 / 0) |
| G60 hazine belirgin düşük | s101: 73 690 → 46 806 (ipucu: 25 725); s42: ipucu 2 577 (43.1: 10 953) |
| Kasaba sonrası bir büyük harcama | tamam (ipucu koşularında yapıldı) |

## 8. Hedefler ve durum

| hedef | sonuç | not |
|---|---|---|
| Liman + sandık ≲ %25 | **tutmadı** (%69-83) | İskele'nin mevcut doygunluk kuralı (taban 0,55) Liman gelirini en çok ~%30-45 kesebilir; Liman diğer gelirlerin 10-20 katı |
| Kasaba bakım %5-8 | **tutmadı** (%2,4-3,1; Liman'sız koşuda %5,5) | Liman açılınca gelir ~20 kat sıçrıyor; kademeye + nüfusa bağlı saf fonksiyonla sabit pay tutturulamaz |
| Şehir bakım %8-12 | tamam (%6,4-8,9) | |
| Şehir zorunlu toplam %20-25 | **tutmadı** (%7-11) | bakım + Krallık Vergisi |
| Çeşitli satıcı > tek mal satıcısı | tamam (`44-money` 1d) | |
| Ödenmeyen gün ≤ 2 | tamam | altın değil odun yüzünden |

Doygunluk için denenen alternatifler (43.1'in sefer kayıtlarını farklı tabanlarla yeniden oynatma; tahmin): taban 0,40 → Liman geliri eskisinin ~%43-46'sı, pay %53-71.
Bu sayı değiştirilmedi; karar kullanıcıda.

---

# Aşama 44 düzeltme — Liman günlük hacmi (43.1 / 44 / 44-düzeltme)

Koşular: 42 / 7 / 101 × 60 gün, aynı tohumlar × 30 gün, acemi 42 × 30, `--spend-hint` ile 42 ve 101 × 60 (`measure44.sh fix5`; `tools/sim/out/44/` git dışı).
43.1 sütunu aynı araçla 43.1 koduna (`bagli-ekonomi-43`, 2f1c742) yeniden koşuldu; 44 sütunu yukarıdaki ilk 44 ölçümüdür (tohum 7 × 60 o zaman koşulmamıştı: "-").

## Seçilen sayılar (ölçümle)

Tekne 4 saatte bir (değişmedi), **tekne başına 10 birim** (864'ten), **günlük sınır 30 birim**; Büyük Sefer gününde sınır ×2,5 (75), sefer teknesi 25 birim.
Tekne, sandık ve Büyük Sefer aynı sayacı kullanır (`state.trade.volume`). Pazar tabanı 0,55 aynı.

| deneme | tekne / günlük sınır | Şehir günlük net (s7 / s101) | Liman+sandık payı | not |
|---|---|---|---|---|
| 43.1 / 44 (sınırsız) | 864 / yok | 2 136 / 2 770 | %79 / %85 | |
| 120 / 240 | günde ~1 tekne | 806 / 879 | %57 / %59 | sınır neredeyse hiç bağlamadı (tekne günde bir kez geliyor) |
| 14 / 40 | | 398 / 348 | %30 / %30 | |
| **10 / 30 (seçilen)** | | **399 / 372** | **%25 / %25** | Liman daha da kısılınca net düşmüyor: kalanı tüccar, iç vergi, sözleşme |

## Hedef tablosu

| ölçüt | 43.1 s42 / s7 / s101 | 44 s42 / s101 | **44-düzeltme s42 / s7 / s101** | hedef |
|---|---|---|---|---|
| Şehir günlük net gelir (gelir − bakım − Krallık Vergisi) | 1 143 / 2 136 / 2 770 | Liman'sız / - | **428 / 399 / 372** (ipucu: 424 / 382) | 150-300 → **üstünde** |
| G60 hazine (ipucusuz) | 10 953 / 24 906 / 73 690 | - / 46 806 | **8 298 / 1 286 / 1 663** | 3 000-10 000 → s42 tamam, s7 ve s101 **altında** |
| G60 hazine (ipuculu) | - | 2 577 / 25 725 | 2 722 / - / 1 646 | |
| Liman + sandık payı | %72 / %79 / %85 | %0 / %78 | **%21 / %25 / %25** | ≤ %50 tamam |
| Şehir zorunlu gider payı (bakım + Krallık Vergisi / gelir) | %2,8 / %2,2 / %1,5 | - / %10 | **%31 / %40 / %39** | %15-25 → **üstünde** |
| Köy günü | G7 / G7 / G7 | G7 / G7 | G7 / G7 / G7 | +1 tamam |
| Kasaba günü | G15 / G14 / G13 | G15 / G13 | G15 / G14 / G13 | +2 tamam |
| Şehir günü | G46 / G32 / G37 | yok / G38 | **G45 / G32 / G36** | +3 tamam |
| kıtlık günü | 1 / 2 / 1 | 1 / 1 | 1 / 2 / 1 | tamam |
| ortalama refah | %92,2 / %91,7 / %91,1 | %93,5 / %91,2 | %92,1 / %92,1 / %91,3 | tamam |
| hazine 0'da en uzun | 2 / 2 / 2 | 2 / 2 | 2 / 2 / 2 | ≤ 3 tamam |
| bakım ödenmeyen gün | 7 / 1 / 0 | 0 / 0 | 0 / 0 / 0 | ≤ 2 tamam |
| ilk yöresel ihracat 150 günü | 42 / 33 / 38 | - | **36 / 33 / 37** | 43.1'e göre +3 tamam |
| `--spend-hint`: büyük harcama (Altın Fermanı + lüks + yadigâr + Büyük Sefer) | - | 13 (42) / 20 (101) | 7 (42) / 8 (101) | ≥ 2 tamam |

Kısa 30 günlük koşular (kıtlık / çökme yok): s42 Liman yok, s7 Liman+sandık %12, s101 %2,5; acemi 42: Köy G15, kıtlık 7 gün (44 ile aynı).

## Tohum 42 Şehir gecikmesi: otopilot kaynaklıydı

44'te s42 60 günde Şehir'e çıkamadı. Neden: Liman hiç kurulmadı (`harbor 0`), "son tutan koşul" `upgraded` (8 yükseltilmiş yapı).
Otopilot Kasaba'da Liman'ı beklerken **başka her yapıyı ve (4'ten sonra) yükseltmeyi durduruyor**; Liman 120 odun ister, tek Kereste Atölyesi'yle odun ısınma ve bakım odununa gidiyor (G16-G54 arası 20-120) ve hiç 130'a çıkmıyor: kilitlenme. Oyun kuralı değişmedi (43.1 ile aynı yapı ve bedeller).
Düzeltme (yalnızca otopilot, `--no-harbor-wood` ile eski davranış): Kasaba'dan 6 gün sonra Liman hâlâ yoksa ve odun bedele yetmiyorsa bir Kereste Atölyesi daha (en çok 3). Sonuç: s42 Şehir G45 (43.1: G46). Oyuna dokunulmadı.

## Açık sorular (kullanıcı kararı)

1. **Şehir günlük net 150-300 ve G60 hazine 3 000+ aynı anda tutmuyor:** Liman payı %25'e inince kalan gelir (tüccar %33-37, iç vergi %18, sözleşme %14) günlük ~600 altın tutuyor; bakım ~240 olunca net ~400. Liman'ı daha da kısmak net'i az düşürür (14/40 → 10/30'da yalnız ~20-30 altın) ama Liman'ı anlamsız yapar.
2. **Şehir zorunlu gider payı %31-40** (hedef %15-25): Liman gelirinin düşmesiyle pay *arttı*; ipucuna göre "%15'in altındaysa Şehir bakım çarpanını artır" kuralı burada ters yönde: bakım ölçeği (3,1) 44'te Liman'lı gelire göre ayarlanmıştı. Çarpanı düşürmek payı hedefe indirir ama net'i ~500'e çıkarır; artırmak net'i 300'e indirir ama payı %50'ye çıkarır. İkisi birden tutmaz.
3. s7 ve s101'de G60 hazinesi (1,3-1,7 bin) harcamadan: gelir 18-22 bin, gider 16-20 bin (bakım 5-7 bin, olay 1,3-3,6 bin, inşaat/usta 2,2 bin, parsel 1,5-2,8 bin, Büyük Sefer 1,2-2,2 bin).

---

# Aşama 44 son ayar — Şehir bakımı ve Büyük Sefer (43.1 / 44-düzeltme / 44 son ayar)

Koşular: 42 / 7 / 101 × 60 gün, `--spend-hint` 42 × 60, acemi 42 × 30 (`tools/sim/measure44-final.sh`; çıktılar `tools/sim/out/44/`, git dışı).
43.1 ve 44-düzeltme sütunları yukarıdaki ölçümlerden alındı (aynı araç, aynı tohumlar). İki koşu 59. günde bitti; "G60" yerine son kayıtlı gün (G59) yazıldı.

## Seçilen sayılar

- **Şehir bakım çarpanı: 3,1 → 2,6** (`data/upkeep.js` `UPKEEP_SCALE.tier[4]`). Kasaba çarpanı (1), nüfus eki (+%7) ve en çok x10 aynı; bakımdaki mal kalemleri aynı.
- **Büyük Sefer bedeli: 250 → 230** (`data/trade.js` `EXPORT.grandVoyage.price`). Günlük sınır (75), sefer teknesi (25), `valueBonus` (1,1), bekleme (2 gün) aynı.
  Sefer yükü kasabanın stokuna göre 255-440 altın eder (ortalama ~370); 160 bedelle getiri / bedel 2,1-2,2 çıktı (çok kârlı), 230 ile 1,5-1,6. Otopilotun 1,3 kapısı en düşük seferleri (< 299) eler.
- Otopilot (`autopilot.mjs`): Büyük Sefer yalnızca `grandVoyageForecast(state).ratio >= 1,3` ise ilan edilir (yük planı `HarborSystem.loadPlan`, `dock` ile aynı hesabı kullanır); `--spend-hint` oyuncusu Harika'yı beklemeden sefer de çağırır; stok yetmediği için atlanan kontroller loga yazılır.

## Hedef tablosu (s42 / s7 / s101)

| ölçüt | 43.1 | 44-düzeltme | **44 son ayar** | hedef |
|---|---|---|---|---|
| Şehir günlük net (gelir − bakım − Krallık Vergisi) | 1 143 / 2 136 / 2 770 | 428 / 399 / 372 | **452 / 393 / 398** (ipucu s42: 474) | 300-450 → s42 ve ipucu 2-24 **üstünde** |
| Şehir zorunlu gider payı (bakım + Krallık Vergisi / gelir) | %2,8 / %2,2 / %1,5 | %31 / %40 / %39 | **%27,0 / %39,7 / %33,8** | %25-33 → s42 tamam, s101 +0,8, s7 **üstünde** |
| G60 hazine (ipucusuz; s42 ve s7 G59) | 10 953 / 24 906 / 73 690 | 8 298 / 1 286 / 1 663 | **9 093 / 1 673 / 1 776** | 2 500-10 000 → s42 tamam, s7 ve s101 **altında** |
| G60 hazine (ipuculu, s42) | - | 2 722 | 1 664 (G59) | |
| Büyük Sefer getiri / bedel | - (bedel 250, getiri ~250: ~1,0) | ~1,0 | **1,62 (s7, 6 sefer) / 1,75 (s101, 2 sefer) / 1,57 (ipucu s42, 11 sefer); 19 seferin ortalaması 1,60** | 1,4-1,7 → tamam (s101 yalnız 2 sefer) |
| `--spend-hint` büyük harcama (Altın Fermanı + lüks + yadigâr + Büyük Sefer) | - | 7 (s42) | **19** (2 + 5 + 1 + 11) | ≥ 2 tamam |
| Liman + sandık payı | %72 / %79 / %85 | %21 / %25 / %25 | **%21,1 / %23,9 / %21,8** | ≤ %50 tamam |
| Köy / Kasaba / Şehir günü | G7 G15 G46 / G7 G14 G32 / G7 G13 G37 | G7 G15 G45 / G7 G14 G32 / G7 G13 G36 | **G7 G15 G45 / G7 G14 G32 / G7 G13 G36** | +1 / +2 / +3 tamam |
| kıtlık günü | 1 / 2 / 1 | 1 / 2 / 1 | **1 / 2 / 1** | tamam |
| ortalama refah | %92,2 / %91,7 / %91,1 | %92,1 / %92,1 / %91,3 | **%92,1 / %92,4 / %91,3** | s42 0,1 puan altında (gürültü), diğerleri iyi |
| hazine 0'da en uzun | 2 / 2 / 2 | 2 / 2 / 2 | **2 / 2 / 2** | ≤ 3 tamam |
| bakım ödenmeyen gün | 7 / 1 / 0 | 0 / 0 / 0 | **0 / 0 / 0** (ipucu 0) | ≤ 2 tamam |
| ilk yöresel ihracat 150 günü | 42 / 33 / 38 | 36 / 33 / 37 | **36 / 33 / 37** | +3 tamam |
| acemi 42 × 30: Köy günü / kıtlık günü | - | G15 / 7 | **G15 / 7** | aynı, tamam |

Diğer Şehir sayıları (son ayar): günlük gelir 620 / 651 / 602, zorunlu gider 168 / 259 / 203; Kasaba günlük net 163 / 109 / 89.

## Denenen ara değerler (aynı üç tohum, 60 gün)

| çarpan / sefer bedeli | Şehir net | zorunlu pay | G60 hazine | sefer getiri / bedel |
|---|---|---|---|---|
| 2,6 / 160 | 452 / 397 / 409 | %27 / %39,4 / %33,2 | 9 093 / 1 395 / 1 704 | s7 2,17 · s101 2,09 · ipucu 2,10 (fazla kârlı) |
| 2,5 / 230 | 458 / 401 / 355 | %26,2 / %38,4 / %38,7 | 9 173 / 1 456 / 1 218 | 1,61 / 1,51 / ipucu 1,57 |
| **2,6 / 230 (seçilen)** | 452 / 393 / 398 | %27,0 / %39,7 / %33,8 | 9 093 / 1 673 / 1 776 | 1,62 / 1,75 / ipucu 1,57 |

0,1'lik çarpan farkı, otopilotun yolunu kaydırmanın yaratacağı gürültünün (s101'de pay %33 ↔ %39) altında kalıyor; aralığın içinde hiçbir değer üç hedefi birden tutturmuyor.

## Neden hedefler birlikte tutmuyor (durduruldu, başka sayıya dokunulmadı)

- s7 ve s101'de Şehir günlük geliri ~600-650; Şehir bakımı (çarpan ×2,6, ayrıca nüfus eki: 54-56 sakinle ×2,6 × 3,4 ≈ ×8,8 / 10) tek başına ~150-215 altın, Krallık Vergisi ~45; gelirin %34-40'ı. Nüfus eki (+%7 / kişi) çarpandan çok daha büyük etki yapıyor, o ise değiştirilmeyecekti.
- s7 / s101'de G60 hazine 1,7 bin: gelir 17-21 bin, gider 15,7-19,4 bin (bakım 4,4-6,6 bin, olay 1,6-3,8 bin, inşaat/usta 2,2-2,3 bin, parsel 1,5-3,3 bin, yadigâr 1,5 bin, Büyük Sefer 0,5-1,4 bin, lüks 0,6 bin). Harika bitince otopilot kalan hazineyi yadigâr / lüks / sefere harcıyor.
- Tahmin (ölçülmedi): Şehir çarpanı ~2,1 olsaydı s7 payı ~%33'e ve G60 hazinesi ~2,5-3 bine inerdi; ama s42 Şehir net'i ~480'e çıkardı (şimdiden 452) ve çarpan 2,5-2,7 aralığının dışında kalırdı.
