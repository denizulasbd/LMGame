# Aşama 52 ölçümü: dilekler kapalı ve açık

Koşu: `tools/sim/measure52.sh f1` (tohum 101 × 90 gün; tohum 7 × 60 gün, `--profile careless`). `*`: çıktığı an yapılabilir. Hazine sütununda koşu 90 günden kısaysa G60 boştur, son değer geçerlidir. "Kıtlık günü" ölçüm tanımıdır (gün dönümünde kişi başı 3 yiyecekten az); yıllık sayfası oyunun kendi tanımını (kiler bir günden az yeter) kullanır, bu yüzden sayfada daha büyük olabilir.
Ölçümden sonra yalnızca "Yılın yüzü" cümlesinin seçimi değişti (sayılara dokunmaz).

### s101

| ölçü | dilek kapalı | dilek açık |
| --- | --- | --- |
| son 15 gün refah | 87.6 | 88.2 |
| bütün koşu refah | 84.9 | 85.3 |
| son 15 gün gönül (sadakat) | 13.6 | 30.2 |
| son 15 gün güven | 100 | 100 |
| kıtlık günü | 1 (G5) | 1 (G5) |
| üşüme günü (saat) | 1 (10) | 1 (10) |
| son nüfus | 47 | 48 |
| hazine G30 / G60 / son | 515 / 1315 / 1679 | 518 / 1579 / 1879 |
| Köy / Kasaba / Şehir | 7 / 12 / 34 | 7 / 12 / 34 |
| kayıt boyutu, yıllıksız, yıllık (bayt) | 594900, 591710, 3178 (%0.5) | 594006, 590539, 3455 (%0.6) |

Verilen mallar: {"iron":190,"stone":620,"cloth":620}
kapalı G29 00:00 offered 2 ploughs 190*, warmWinter 7, heard 3*
kapalı G57 00:00 offered 3 fountain 620*, wedding 1, caravan 695*
kapalı G85 00:00 offered 4 banners 620*, heard 3*, ploughs 620*
açık G29 00:00 offered 2 ploughs 190*, warmWinter 7, heard 3*
açık G29 08:00 chosen 2 ploughs 190
açık G29 09:00 given 2 iron 190
açık G29 09:00 done 2 ploughs 
açık G29 19:00 party   
açık G57 00:00 offered 3 fountain 620*, wedding 1*, caravan 695*
açık G57 08:00 chosen 3 fountain 620
açık G57 09:00 given 3 stone 620
açık G57 09:00 done 3 fountain 
açık G57 19:00 party   
açık G85 00:00 offered 4 banners 620*, heard 3*, woodpile 625*
açık G85 08:00 chosen 4 banners 620
açık G85 09:00 given 4 cloth 620
açık G85 09:00 done 4 banners 
açık G85 19:00 party   

### s7

| ölçü | dilek kapalı | dilek açık |
| --- | --- | --- |
| son 15 gün refah | 82.3 | 81.3 |
| bütün koşu refah | 82.6 | 82.5 |
| son 15 gün gönül (sadakat) | -1.1 | 1.1 |
| son 15 gün güven | 100 | 100 |
| kıtlık günü | 1 (G2) | 1 (G2) |
| üşüme günü (saat) | 0 (0) | 0 (0) |
| son nüfus | 58 | 59 |
| hazine G30 / G60 / son | 489 /  / 1778 | 495 /  / 1515 |
| Köy / Kasaba / Şehir | 7 / 19 / 35 | 7 / 19 / 36 |
| kayıt boyutu, yıllıksız, yıllık (bayt) | 662343, 660112, 2219 (%0.3) | 648536, 646399, 2125 (%0.3) |

Verilen mallar: {"iron":180,"bread":580}
kapalı G29 00:00 offered 2 ploughs 180*, heard 3*, wedding 1*
kapalı G57 00:00 offered 3 scarves 470*, warmWinter 7*, caravan 580*
açık G29 00:00 offered 2 ploughs 180*, heard 3*, wedding 1*
açık G29 08:00 chosen 2 ploughs 180
açık G29 14:00 given 2 iron 180
açık G29 14:00 done 2 ploughs 
açık G29 19:00 party   
açık G57 00:00 offered 3 caravan 580*, heard 3*, scarves 455*
açık G57 08:00 chosen 3 caravan 580
açık G57 09:00 given 3 bread 580
açık G57 09:00 done 3 caravan 
açık G57 19:00 party   
