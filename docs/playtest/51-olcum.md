# Aşama 51 — Kararın Bedeli: ölçüm (önce ↔ sonra)

Araç: `tools/sim/measure51.sh <etiket>` ve `node tools/sim/summary51.mjs once sonra` (gün gün: `--daily`). Otopilot `--flow --stock51 --verbose`;
eklenti yalnızca okur, otopilotun davranışı değişmedi. "Önce" = main 7e26b4e, "sonra" = dalın son ayarı (101c46a). Koşu N günün başında bittiği için
son satır N-1. ya da N. gündür. Otopilotta en küçük kod değişikliği yolu kaydırır; tek günlük farklar gürültü sayılmalı.

"Depo dolu" ölçüsü gün sonunda **en az %98 doluluk**tur: ekmek hep yenip yeniden piştiği için tam sınıra pek değmez, ama 1390'lık depoda
1371'in altına da inmiyordu. Yalnızca "tam dolu"ya bakılsaydı ekmek hedefi baştan tutmuş görünürdü.

## Hedefler

| hedef | önce | sonra | sonuç |
| --- | --- | --- | --- |
| iyi yönetim, son 15 gün refah %85-95 | %99 | %87,4 | tuttu |
| ihmalkâr %68-82 | %95,8 | %81,8 | tuttu (üst sınıra çok yakın) |
| zorba %45-65 | %92,7 | %48,8 | tuttu |
| iyi yönetim Köy / Kasaba en çok +1, Şehir en çok +3 gün | G7 / G18 / G42 | G7 / G18 / G41 | tuttu |
| zorba 45. günde en az 20 sakin | 27 | 25 | tuttu |
| zorba kıtlık günü artmaz | 19 | 3 | tuttu |
| odun en çok %50 gün dolu (tohum 101, G53-75) | %76 | %14 | tuttu |
| taş | %100 | %100 | **tutmadı** |
| yün | %100 | %100 | **tutmadı** |
| demir | %100 | %100 | **tutmadı** |
| ekmek | %100 | %100 | **tutmadı** |
| hiçbir mal sıfıra inmez, kıtlık ve üşüme artmaz (101) | kıtlık 1, üşüme 2 gün | kıtlık 1, üşüme 1 gün | tuttu |
| 60. gün hazinesi öncekinin %70-140'ı (101) | 1491 | 1460 (%98) | tuttu |

Tohum 42 doğrulaması: iyi yönetim %98,5 → %88,4 (Şehir +1 gün, üşüme 2 → 4 saat), zorba %87 → %48,5 (nüfus 26 → 23, kıtlık 22 → 3 gün).

## Neden

- **Refah.** Bonuslar geç oyunda refahın hamını 130-200 puana çıkarıyordu; %100'e kırpılınca hiçbir düşüş görünmüyordu. İhmalkâr yönetimde sadakat ortalaması
  0 dolayında olduğundan "halkın gönlü" orada hiç puan düşürmez; %81,8 yumuşayan zirveden ve eksik lüksten gelir.
- **Zorba kasaba.** Eskiden kıtlıkla boğuşan 27 kişilik bir Kasaba'ydı; şimdi göç kesildiği için 25 kişilik bir Köy'de kalıyor, karnı tok. İsyan 23. gün yerine
  21. günde (tohum 42: 21 → 19); ayrılanların üst sınırı değişmedi.
- **Dolu depo.** Şehir'de asıl gider inşaattı. İnşaat bitince (tohum 101, G53 sonrası) taş gideri günde ~126'dan ~8'e düşüyordu:

| tohum 101, "önce", G53-74 (günlük) | depoya giren | harcanan | boşa giden | bütün koşuda en büyük giderler |
| --- | --- | --- | --- | --- |
| odun | 63 | 37 | 121 | inşaat 3587, işlik girdisi 1026, ferman 700, ısınma 648, bakım 128 |
| taş | 8 | 8 | 892 | inşaat 3477, ferman 310, bakım 106 |
| yün | 12 | 12 | 81 | işlik girdisi 685, inşaat 160, ihracat 72, ferman 50 |
| demir | 10 | 10 | 570 | inşaat 486, işlik girdisi 390, ferman 163, bakım 142 |
| ekmek | 43 | 41 | 0 (depo doluyken fırın durur) | sofra 1209, ferman ve ziyafet 780, ihracat 141 |

- Büyüyen bakım tohum 101'de 4403 taş, 5228 demir ve 2392 odun harcadı (önce 106 / 142 / 128). Odunu çözdü; taş ve demirde boşa giden azaldı
  (892 → 649, 570 → 406) ama Taş Ocağı ve Demir Madeni dolu depoya da çalıştığından açık birkaç saatte kapanıyor. Yün ve ekmek kamu yapılarının
  bakımında hiç yok; ferman ve dilekçe büyümesi onlara yetmiyor.

## Ayar turları

1. Yalnızca eğri (yarım kaldı): bonuslar yumuşak eğriyi de doldurdu, ihmalkâr %93 dolayında.
2. Zirve ihtiyaçlara bağlandı: iyi %90,8 · ihmalkâr %83,8 · zorba %49,4 ama nüfus 19 (isyan G16); bakım ×6: odun %62; 60. gün hazinesi %144.
3. Son: zirve biraz daha zor, ilk kırgınlıklar daha hafif, ferman oranı küçüldü, bakım ×15 ama yalnızca deponun yarısının üstündeki fazladan.

## Düzeltme turu

İki kural eklendi: bonuslar refahı ihtiyaç ortalamasının en çok 15 puan üstüne çıkarır; deposu dolan ocak, maden, oduncu ve koyun ağılı dinlenir.
Ölçülen kod 11dab42 (sonrasında `src/` değişmedi). İlk koşuda hedefler tuttu, ayar turu yapılmadı.

| hedef | önce | 51 | düzeltme sonrası | sonuç |
| --- | --- | --- | --- | --- |
| iyi yönetim %82-93 | %99 | %87,4 | %87,4 | tuttu |
| ihmalkâr %65-82 | %95,8 | %81,8 | %81,8 | tuttu (sınıra çok yakın) |
| zorba %40-62 (tohum 7) | %92,7 | %48,8 | %48,8 | tuttu |
| iyi yönetim Köy G8 / Kasaba G19 / Şehir G45'ten geç değil | 7 / 18 / 42 | 7 / 18 / 41 | 7 / 18 / 41 | tuttu |
| zorba 45. günde en az 20 sakin (tohum 7 / 42) | 27 / 26 | 25 / 23 | 25 / 23 | tuttu |
| 101, G53-75: odunda günlük boşa giden en az %80 azalır | 121 | 3,6 | 0 | tuttu (−%100) |
| taş | 892 | 649 | 18 | tuttu (−%98) |
| yün | 81 | 95 | 11 | tuttu (−%86) |
| demir | 570 | 406 | 4 | tuttu (−%99) |
| 101 kıtlık / üşüme günü artmaz, mal sıfıra inmez | 1 / 2 | 1 / 1 | 1 / 1 | tuttu |
| 101, 60. gün hazinesi 1040-2090 | 1491 | 1460 | 1315 | tuttu |

Tohum 7 koşuları 51 ile aynı, tohum 42 zorba 0,1 puan farkla çıktı: o kasabalarda ihtiyaç ortalaması %80 dolayında kaldığından 15 puanlık pay sonucu değiştirmiyor, dört malın
deposu da (45 günde) dinlenmeyi başlatacak kadar dolmuyor. Payın etkisi halk gerçekten zordayken görünür (save-v42, ihtiyaçlar elle çarpılarak):

Tohum 101'de bekçi bir kez uyarı yazdı (G71 11:00, bağda 3/2 çalışan): bağbozumunun geçici ek eli hasatla kapanınca o an çalışan üçüncü kişi
fazla göründü; oyun eskiden beri böyle, bu turda değişmedi.

| ihtiyaç ortalaması | %90 | %80 | %70 | %60 | %50 | %40 |
| --- | --- | --- | --- | --- | --- | --- |
| önce (main) | 100 | 100 | 100 | 100 | 100 | 100 |
| 51 | 90,9 | 85,6 | 85,6 | 85,6 | 85,6 | 85,6 |
| düzeltme sonrası | 90,9 | 85,6 | 80,6 | 65,6 | 55,6 | 45,6 |

## Bütün koşular

### Tohum 7, iyi yönetim (benevolent) (45 gün)

| ölçü | önce → 51 → düzeltme sonrası |
| --- | --- |
| son 15 gün refah (ekrandaki) | %99 → %87,4 → %87,4 |
| bütün koşu refah | %92 → %85,2 → %85,2 |
| refahın %100 göründüğü saat (son 15 gün) | %83,6 → %0 → %0 |
| son 15 gün sadakat ort. / Kırgın | 88,3 / %0 → 88,6 / %0 → 88,6 / %0 |
| son 15 gün güven | %100 → %100 → %100 |
| son nüfus (en çok) | 43 (43) → 45 (45) → 45 (45) |
| Köy / Kasaba / Şehir | G7 / G18 / G42 → G7 / G18 / G41 → G7 / G18 / G41 |
| kıtlık günü | 1 (G2) → 1 (G2) → 1 (G2) |
| üşüme günü (saat) | 0 (0) → 0 (0) → 0 (0) |
| isyan / terk eden | 0 / 0 → 0 / 0 → 0 / 0 |
| hazine (G15 G30 G45 G60 G75) | 52 357 → 52 357 → 52 357 |
| bakımı ödenmeyen gün | 0 → 0 → 0 |

Mallar, G31-45:

| mal | gün sonu en az %98 dolu | gün sonu tam dolu | tavanda saat | en düşük stok | günlük üretim | günlük tüketim | günlük boşa giden |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Odun | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 17 → 17 → 17 | 146,1 → 140,5 → 140,5 | 140,5 → 141,6 → 141,6 | 0 → 0 → 0 |
| Taş | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 67 → 181 → 181 | 76 → 78,5 → 78,5 | 90,5 → 91,9 → 91,9 | 0 → 0 → 0 |
| Yün | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 166 → 166 → 166 | 36,2 → 33,4 → 33,4 | 25,6 → 26,3 → 26,3 | 0 → 0 → 0 |
| Demir | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 336 → 336 → 336 | 38,1 → 39,6 → 39,6 | 16,2 → 26,1 → 26,1 | 0 → 0 → 0 |
| Ekmek | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 317 → 317 → 317 | 77,9 → 76,4 → 76,4 | 38,9 → 38,2 → 38,2 | 0 → 0 → 0 |
| Yiyecek | %79 → %86 → %86 | %43 → %43 → %43 | %37 → %39 → %39 | 819 → 819 → 819 | 162,9 → 166,7 → 166,7 | 137,8 → 134,5 → 134,5 | 192,9 → 209,3 → 209,3 |

### Tohum 7, ihmalkâr (careless) (45 gün)

| ölçü | önce → 51 → düzeltme sonrası |
| --- | --- |
| son 15 gün refah (ekrandaki) | %95,8 → %81,8 → %81,8 |
| bütün koşu refah | %90,8 → %82,7 → %82,7 |
| refahın %100 göründüğü saat (son 15 gün) | %30,3 → %0 → %0 |
| son 15 gün sadakat ort. / Kırgın | 0,3 / %0 → -0,2 / %0 → -0,2 / %0 |
| son 15 gün güven | %100 → %100 → %100 |
| son nüfus (en çok) | 55 (55) → 56 (56) → 56 (56) |
| Köy / Kasaba / Şehir | G7 / G19 / G34 → G7 / G19 / G35 → G7 / G19 / G35 |
| kıtlık günü | 1 (G2) → 1 (G2) → 1 (G2) |
| üşüme günü (saat) | 0 (0) → 0 (0) → 0 (0) |
| isyan / terk eden | 0 / 0 → 0 / 0 → 0 / 0 |
| hazine (G15 G30 G45 G60 G75) | 132 441 → 132 489 → 132 489 |
| bakımı ödenmeyen gün | 0 → 0 → 0 |

Mallar, G31-45:

| mal | gün sonu en az %98 dolu | gün sonu tam dolu | tavanda saat | en düşük stok | günlük üretim | günlük tüketim | günlük boşa giden |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Odun | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 15 → 27 → 27 | 144,8 → 119,9 → 119,9 | 121,4 → 120,8 → 120,8 | 0 → 0 → 0 |
| Taş | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 16 → 15 → 15 | 110 → 95,6 → 95,6 | 86,4 → 90,9 → 90,9 | 0 → 0 → 0 |
| Yün | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 189 → 171 → 171 | 67,9 → 74,4 → 74,4 | 32,5 → 33,9 → 33,9 | 0 → 0 → 0 |
| Demir | %7 → %0 → %0 | %7 → %0 → %0 | %6 → %0 → %0 | 371 → 381 → 381 | 58,4 → 69,4 → 69,4 | 21,5 → 56,8 → 56,8 | 6,6 → 0 → 0 |
| Ekmek | %43 → %86 → %86 | %0 → %0 → %0 | %7 → %16 → %16 | 558 → 724 → 724 | 81,7 → 69,9 → 69,9 | 35,6 → 26,1 → 26,1 | 0 → 0 → 0 |
| Yiyecek | %57 → %71 → %71 | %43 → %50 → %50 | %34 → %44 → %44 | 383 → 225 → 225 | 212,9 → 204,7 → 204,7 | 157,6 → 149,5 → 149,5 | 212,1 → 341,5 → 341,5 |

### Tohum 7, zorba (tyrant) (45 gün)

| ölçü | önce → 51 → düzeltme sonrası |
| --- | --- |
| son 15 gün refah (ekrandaki) | %92,7 → %48,8 → %48,8 |
| bütün koşu refah | %84,9 → %61,3 → %61,3 |
| refahın %100 göründüğü saat (son 15 gün) | %21,7 → %0 → %0 |
| son 15 gün sadakat ort. / Kırgın | -98,9 / %100 → -98,4 / %100 → -98,4 / %100 |
| son 15 gün güven | %1 → %0,8 → %0,8 |
| son nüfus (en çok) | 27 (31) → 25 (30) → 25 (30) |
| Köy / Kasaba / Şehir | G7 / G22 / G- → G7 / G- / G- → G7 / G- / G- |
| kıtlık günü | 19 (G1 G2 G4 G27 G28 G29 G30 G31 G32 G33 G34 G35 G36 G37 G38 G39 G40 G41 G42) → 3 (G1 G2 G4) → 3 (G1 G2 G4) |
| üşüme günü (saat) | 4 (57) → 0 (0) → 0 (0) |
| isyan / terk eden | 1 / 4 → 1 / 4 → 1 / 4 |
| hazine (G15 G30 G45 G60 G75) | 209 0 196 → 201 14 1808 → 201 14 1808 |
| bakımı ödenmeyen gün | 0 → 0 → 0 |

Mallar, G31-45:

| mal | gün sonu en az %98 dolu | gün sonu tam dolu | tavanda saat | en düşük stok | günlük üretim | günlük tüketim | günlük boşa giden |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Odun | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 3 → 39 → 39 | 144,9 → 73,1 → 73,1 | 123,6 → 68,1 → 68,1 | 0 → 0 → 0 |
| Taş | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 2 → 43 → 43 | 10,5 → 51,3 → 51,3 | 10,7 → 39,8 → 39,8 | 0 → 0 → 0 |
| Yün | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 0 → 33 → 33 | 2,4 → 21,5 → 21,5 | 1,5 → 21,3 → 21,3 | 0 → 0 → 0 |
| Demir | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 94 → 129 → 129 | 7 → 16,1 → 16,1 | 4,2 → 3,6 → 3,6 | 0 → 0 → 0 |
| Ekmek | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 0 → 193 → 193 | 0 → 68,4 → 68,4 | 0 → 23,3 → 23,3 | 0 → 0 → 0 |
| Yiyecek | %0 → %67 → %67 | %0 → %13 → %13 | %0 → %21 → %21 | 0 → 483 → 483 | 129,3 → 145,2 → 145,2 | 112,9 → 113,1 → 113,1 | 0 → 69,5 → 69,5 |

### Tohum 42, iyi yönetim (düzeltme sonrası koşulmadı) (45 gün)

| ölçü | önce → 51 → düzeltme sonrası |
| --- | --- |
| son 15 gün refah (ekrandaki) | %98,5 → %88,4 → - |
| bütün koşu refah | %91,2 → %85,7 → - |
| refahın %100 göründüğü saat (son 15 gün) | %67,2 → %0,8 → - |
| son 15 gün sadakat ort. / Kırgın | 92,3 / %0 → 88,5 / %0 → - |
| son 15 gün güven | %100 → %99,7 → - |
| son nüfus (en çok) | 40 (40) → 42 (42) → - |
| Köy / Kasaba / Şehir | G7 / G20 / G43 → G7 / G20 / G44 → - |
| kıtlık günü | 1 (G4) → 1 (G4) → - |
| üşüme günü (saat) | 1 (2) → 2 (4) → - |
| isyan / terk eden | 0 / 0 → 0 / 0 → - |
| hazine (G15 G30 G45 G60 G75) | 140 302 → 140 379 → - |
| bakımı ödenmeyen gün | 0 → 0 → - |

Mallar, G31-45:

| mal | gün sonu en az %98 dolu | gün sonu tam dolu | tavanda saat | en düşük stok | günlük üretim | günlük tüketim | günlük boşa giden |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Odun | %0 → %0 → - | %0 → %0 → - | %0 → %0 → - | 26 → 14 → - | 83,6 → 81,9 → - | 85,4 → 80,2 → - | 0 → 0 → - |
| Taş | %0 → %0 → - | %0 → %0 → - | %0 → %0 → - | 23 → 30 → - | 47,1 → 50,6 → - | 55,1 → 50,5 → - | 0 → 0 → - |
| Yün | %0 → %0 → - | %0 → %0 → - | %0 → %0 → - | 213 → 147 → - | 41,9 → 48,5 → - | 17,8 → 16,5 → - | 0 → 0 → - |
| Demir | %21 → %7 → - | %14 → %7 → - | %12 → %7 → - | 435 → 417 → - | 33,6 → 44,4 → - | 9,4 → 18,9 → - | 3,9 → 2,3 → - |
| Ekmek | %64 → %71 → - | %0 → %7 → - | %10 → %17 → - | 757 → 712 → - | 63,9 → 68,4 → - | 42,9 → 39,4 → - | 0 → 0 → - |
| Yiyecek | %86 → %79 → - | %57 → %64 → - | %46 → %46 → - | 694 → 594 → - | 176,4 → 175,3 → - | 136,1 → 136,1 → - | 184,3 → 178,8 → - |

### Tohum 42, zorba (45 gün)

| ölçü | önce → 51 → düzeltme sonrası |
| --- | --- |
| son 15 gün refah (ekrandaki) | %87 → %48,5 → %48,4 |
| bütün koşu refah | %82,5 → %60,6 → %60,6 |
| refahın %100 göründüğü saat (son 15 gün) | %1,1 → %0 → %0 |
| son 15 gün sadakat ort. / Kırgın | -98,9 / %100 → -98,5 / %100 → -98,5 / %100 |
| son 15 gün güven | %1 → %0,5 → %0,5 |
| son nüfus (en çok) | 26 (27) → 23 (27) → 23 (27) |
| Köy / Kasaba / Şehir | G9 / G40 / G- → G9 / G- / G- → G9 / G- / G- |
| kıtlık günü | 22 (G4 G5 G7 G25 G26 G27 G28 G29 G30 G31 G32 G33 G34 G35 G36 G37 G38 G39 G40 G41 G43 G44) → 3 (G4 G5 G7) → 3 (G4 G5 G7) |
| üşüme günü (saat) | 6 (54) → 0 (0) → 0 (0) |
| isyan / terk eden | 1 / 5 → 1 / 4 → 1 / 4 |
| hazine (G15 G30 G45 G60 G75) | 214 0 0 → 215 159 1111 → 215 159 1111 |
| bakımı ödenmeyen gün | 0 → 0 → 0 |

Mallar, G31-45:

| mal | gün sonu en az %98 dolu | gün sonu tam dolu | tavanda saat | en düşük stok | günlük üretim | günlük tüketim | günlük boşa giden |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Odun | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 0 → 13 → 13 | 112,5 → 53 → 53 | 99,9 → 50,3 → 50,3 | 0 → 0 → 0 |
| Taş | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 12 → 43 → 43 | 9,9 → 38,6 → 38,6 | 10,1 → 35,7 → 35,7 | 0 → 0 → 0 |
| Yün | %0 → %0 → %0 | %0 → %0 → %0 | %0 → %0 → %0 | 1 → 82 → 82 | 0 → 24,9 → 24,9 | 4,7 → 12,8 → 12,8 | 0 → 0 → 0 |
| Demir | %0 → %7 → %7 | %0 → %7 → %7 | %0 → %2 → %2 | 174 → 308 → 308 | 9,7 → 27,2 → 27,2 | 5,7 → 6,2 → 6,2 | 0 → 0,3 → 0,3 |
| Ekmek | %0 → %13 → %13 | %0 → %0 → %0 | %0 → %2 → %2 | 0 → 323 → 323 | 0 → 61,2 → 61,2 | 0 → 23,9 → 23,9 | 0 → 0 → 0 |
| Yiyecek | %0 → %33 → %33 | %0 → %27 → %27 | %0 → %21 → %21 | 0 → 144 → 144 | 136,4 → 138,1 → 138,1 | 126,9 → 88,1 → 88,1 | 0 → 58,5 → 58,5 |

### Tohum 101, profilsiz (75 gün)

| ölçü | önce → 51 → düzeltme sonrası |
| --- | --- |
| son 15 gün refah (ekrandaki) | %100 → %86,9 → %87,3 |
| bütün koşu refah | %93,9 → %84,3 → %84,4 |
| refahın %100 göründüğü saat (son 15 gün) | %100 → %1,7 → %1,7 |
| son 15 gün sadakat ort. / Kırgın | 11,7 / %0 → 10,4 / %0 → 11 / %0 |
| son 15 gün güven | %100 → %100 → %100 |
| son nüfus (en çok) | 45 (49) → 48 (50) → 48 (51) |
| Köy / Kasaba / Şehir | G7 / G12 / G34 → G7 / G12 / G34 → G7 / G12 / G34 |
| kıtlık günü | 1 (G5) → 1 (G5) → 1 (G5) |
| üşüme günü (saat) | 2 (13) → 1 (10) → 1 (10) |
| isyan / terk eden | - / 0 → - / 0 → - / 0 |
| hazine (G15 G30 G45 G60 G75) | 155 477 989 1491 → 155 515 740 1460 → 155 515 1252 1315 |
| bakımı ödenmeyen gün | 0 → 0 → 0 |

Mallar, G53-75:

| mal | gün sonu en az %98 dolu | gün sonu tam dolu | tavanda saat | en düşük stok | günlük üretim | günlük tüketim | günlük boşa giden |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Odun | %76 → %14 → %48 | %71 → %10 → %29 | %61 → %6 → %21 | 835 → 721 → 826 | 63 → 168,4 → 174,8 | 37 → 138,4 → 153,5 | 121 → 3,6 → 0 |
| Taş | %100 → %100 → %100 | %100 → %100 → %100 | %94 → %85 → %84 | 1240 → 1240 → 1240 | 7,8 → 135,2 → 134,8 | 7,8 → 135,2 → 134,8 | 892 → 649,1 → 18 |
| Yün | %100 → %100 → %33 | %90 → %90 → %14 | %89 → %87 → %16 | 1238 → 1233 → 1143 | 12,2 → 13 → 11,6 | 12,2 → 12 → 11,6 | 80,9 → 95,1 → 11 |
| Demir | %100 → %100 → %100 | %100 → %100 → %43 | %94 → %82 → %42 | 1240 → 1240 → 1231 | 9,9 → 141 → 141,8 | 9,9 → 141 → 142 | 570,5 → 406,2 → 4,2 |
| Ekmek | %100 → %100 → %100 | %10 → %10 → %5 | %19 → %18 → %16 | 1371 → 1375 → 1369 | 43,1 → 43,4 → 45 | 41 → 41,9 → 42,9 | 0 → 0 → 0 |
| Yiyecek | %100 → %100 → %100 | %62 → %95 → %48 | %65 → %81 → %50 | 1389 → 1389 → 1381 | 137,5 → 132,8 → 132,7 | 132,4 → 127,5 → 127,4 | 407,9 → 426,5 → 351 |
