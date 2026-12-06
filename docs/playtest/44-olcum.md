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
