# Aşama 58 · Sen de Katıl — oyuncu günlüğü

Gerçek kasaba kaydında (`tools/sim/fixtures/save-v42.json`) `node tools/sim/minigame-log.mjs` ile üretildi. "İyi oyuncu" gördüğüne hemen karşılık verir, "orta" gecikir, "hiç basmayan" yalnızca seyreder; üçü de gerçek fare / dokunma olayı gönderir.
Her oyunda ortak: şenlik kartında **İzle** yanında **Katıl**; basılırsa yarışma başlarken oyun açılır ve kasaba durur; sağ üstte her an **Atla** (Esc de olur); sonuç cümlesi ve iki üç tepki görünür, 5 saniye sonra kendiliğinden kapanır.

## Bahar · Çiçek Yarışı

Yarışan bir sakinin sepetini tutuyorsun. Rüzgârda süzülen çiçekleri sepete alırsın; arı konmuş çiçek bir çiçek götürür. Parmak, fare ya da ← →. 22 saniye.

Görüntüler: [davet · masaüstü](img58/cicek-davet-masaustu.png) · [davet · telefon](img58/cicek-davet-telefon.png) · [oyun · masaüstü](img58/cicek-oyun-masaustu.png) · [oyun · telefon](img58/cicek-oyun-telefon.png) · [sonuc · masaüstü](img58/cicek-sonuc-masaustu.png) · [sonuc · telefon](img58/cicek-sonuc-telefon.png)

### İyi oyuncu

- Davet kartı: Çiçek Şenliği başladı. [İzle] [Katıl]
- Pencere: **Çiçek Yarışı** — Sepeti fareyle sürükle (ya da ← →): çiçekleri topla, arılıdan kaç! _(Rüzgâr yaprak yağdırıyor.)_
- Yardım edilen: Defne · oynayanlar: Su, Çağla, Elif, Defne
- Oyun sırasında sözler: 
  - 0. sn · Defne: "Sepet sende, ben koşuyorum!"
  - 3. sn · Defne: "Tam sepete!"
  - 5. sn · Elif: "Haydi, sepet dolup taşsın!"
  - 7. sn · Defne: "Bir tane daha, harikasın!"
  - 10. sn · Su: "Dikkatli tut, yaprakları ezilmesin."
  - 16. sn · Su: "Az kaldı, sepetim doluyor!"
  - 22. sn · Defne: "Sen tuttun, ben kazandım!"
  - 22. sn · Su: "Güzel sepetti, helal olsun."
  - 22. sn · Çağla: "Çiçek yağmuru gibiydi!"
- Sonuç cümlesi: **Sepet dolup taştı: bu yarış Defne'nin!**
  - Defne: Sen tuttun, ben kazandım!
  - Su: Güzel sepetti, helal olsun.
  - Çağla: Çiçek yağmuru gibiydi!
- Haritada: yarışmanın galibi Defne · bildirim: "Bu yılın Çiçek Yıldızı: Defne!"
- Günlük: "Çiçek yarışında Defne'nin sepetini sen tuttun"
- Yıllık: galip satırı Defne · "Sen de katıldın: çiçek yarışı"
- Anılar (şenlik sonunda): Defne: Çiçek Şenliği'nde Çiçek Yıldızı seçildi | Su: Çiçek Şenliği'nde seninle çiçek yarışını oynadı | Çağla: Çiçek Şenliği'nde seninle çiçek yarışını oynadı
- Ertesi gün sohbet: Defne: "Dün sepeti sen tuttun ya, helal!" — Zeynep: "Duymuştum galiba, dalgınım bugün." — Defne: "İyi misin Zeynep? Pek sessizsin."

### Orta oyuncu

- Davet kartı: Çiçek Şenliği başladı. [İzle] [Katıl]
- Pencere: **Çiçek Yarışı** — Sepeti fareyle sürükle (ya da ← →): çiçekleri topla, arılıdan kaç! _(Rüzgâr yaprak yağdırıyor.)_
- Yardım edilen: Defne · oynayanlar: Su, Çağla, Elif, Defne
- Oyun sırasında sözler: 
  - 0. sn · Defne: "Sepet sende, ben koşuyorum!"
  - 4. sn · Elif: "Üzülme, sıradaki senin!"
  - 7. sn · Defne: "Arı! Arı peşimde!"
  - 10. sn · Defne: "Rüzgâr aldı onu!"
  - 12. sn · Su: "Arıdan da hızlısın!"
  - 15. sn · Defne: "Tam sepete!"
  - 17. sn · Su: "Az kaldı, sepetim doluyor!"
  - 20. sn · Defne: "Bir tane daha, harikasın!"
  - 22. sn · Defne: "Olsun, sepeti tutman bile yetti."
  - 22. sn · Su: "Seneye rövanş, söz!"
- Sonuç cümlesi: **Bu kez Su'nun sepeti ağır bastı; Defne gülerek alkışladı.**
  - Defne: Olsun, sepeti tutman bile yetti.
  - Su: Seneye rövanş, söz!
- Haritada: yarışmanın galibi Su · bildirim: "Bu yılın Çiçek Yıldızı: Su!"
- Günlük: "Çiçek yarışında Defne'nin sepetini sen tuttun"
- Yıllık: galip satırı Su · "Sen de katıldın: çiçek yarışı"
- Anılar (şenlik sonunda): Defne: Çiçek Şenliği'nde sepetini sana tutturup yarıştı | Su: Çiçek Şenliği'nde Çiçek Yıldızı seçildi | Çağla: Çiçek Şenliği'nde seninle çiçek yarışını oynadı
- Ertesi gün sohbet: Defne: "Dün sepeti sen tuttun ya, helal!" — Zeynep: "Duymuştum galiba, dalgınım bugün." — Defne: "İyi misin Zeynep? Pek sessizsin."

### Hiç basmayan

- Davet kartı: Çiçek Şenliği başladı. [İzle] [Katıl]
- Pencere: **Çiçek Yarışı** — Sepeti fareyle sürükle (ya da ← →): çiçekleri topla, arılıdan kaç! _(Rüzgâr yaprak yağdırıyor.)_
- Yardım edilen: Defne · oynayanlar: Su, Çağla, Elif, Defne
- Oyun sırasında sözler: 
  - 0. sn · Defne: "Sepet sende, ben koşuyorum!"
  - 16. sn · Su: "Az kaldı, sepetim doluyor!"
  - 22. sn · Defne: "Olsun, sepeti tutman bile yetti."
  - 22. sn · Su: "Seneye rövanş, söz!"
- Sonuç cümlesi: **Sen çiçeklere dalıp gittin; Su sepetini kendi doldurdu, Defne da gülerek alkışladı.**
  - Defne: Olsun, sepeti tutman bile yetti.
  - Su: Seneye rövanş, söz!
- Haritada: yarışmanın galibi Su · bildirim: "Bu yılın Çiçek Yıldızı: Su!"
- Günlük: "Çiçek yarışında Defne'nin sepetini tuttun; sepet boş kaldı ama yüzler güldü"
- Yıllık: galip satırı Su · "Sen de katıldın: çiçek yarışı"
- Anılar (şenlik sonunda): Defne: Çiçek Şenliği'nde seni de yanında görüp sevindi | Su: Çiçek Şenliği'nde Çiçek Yıldızı seçildi | Çağla: Çiçek Şenliği'nde seni de yanında görüp sevindi
- Ertesi gün sohbet: Defne: "Dün sepeti tuttun, arılara daldın!" — Zeynep: "Duymuştum galiba, dalgınım bugün." — Defne: "İyi misin Zeynep? Pek sessizsin."

## Yaz · Halat Çekme

Bir takımın temposunu tutuyorsun. Halka daireye değdiği an "Asıl!" (ya da Boşluk). On vuruş, yaklaşık 20 saniye.

Görüntüler: [davet · masaüstü](img58/halat-davet-masaustu.png) · [davet · telefon](img58/halat-davet-telefon.png) · [oyun · masaüstü](img58/halat-oyun-masaustu.png) · [oyun · telefon](img58/halat-oyun-telefon.png) · [sonuc · masaüstü](img58/halat-sonuc-masaustu.png) · [sonuc · telefon](img58/halat-sonuc-telefon.png)

### İyi oyuncu

- Davet kartı: Güneş ve Nehir Panayırı başladı. [İzle] [Katıl]
- Pencere: **Halat Çekme** — Halka daireye değince "Asıl!" de (ya da Boşluk). _(Bir keçi çizginin başında merakla bekliyor.)_
- Yardım edilen: Defne · oynayanlar: Defne Su, Nilay, Elif, Defne, Duru, Mira, Can, Su, Aras, Ayşe, Ada, Yaz, Ozan, Elif Naz, Çağla, Jale
- Oyun sırasında sözler: 
  - 0. sn · Aras: "Bu ip bizim tarafa gelecek!"
  - 3. sn · Defne Su: "Tam zamanında!"
  - 5. sn · Defne: "İşte böyle, birlikte!"
  - 7. sn · Jale: "Bu güç sabahki börekten."
  - 8. sn · Ayşe: "Topuklar yere, sırt geriye!"
  - 10. sn · Aras: "Ayağım kayıyor!"
  - 12. sn · Çağla: "Hep beraber: asıl!"
  - 13. sn · Su: "Çek! Çek! Çek!"
  - 20. sn · Defne: "Sen tempoyu tutunca ip uçtu!"
  - 20. sn · Aras: "Yer yumuşakmış, sorun yok."
  - 20. sn · Defne Su: "Kollarım kopacak ama değdi!"
- Sonuç cümlesi: **Tempo saat gibiydi: Defne'nin takımı ipi çekti aldı; Halat Pehlivanı Defne Su!**
  - Defne: Sen tempoyu tutunca ip uçtu!
  - Aras: Yer yumuşakmış, sorun yok.
  - Defne Su: Kollarım kopacak ama değdi!
- Haritada: yarışmanın galibi Defne Su · bildirim: "Bu yılın Halat Pehlivanı: Defne Su!"
- Günlük: "Halat çekmede Defne'nin takımının temposunu sen tuttun"
- Yıllık: galip satırı Defne Su · "Sen de katıldın: halat çekme"
- Anılar (şenlik sonunda): Defne: Güneş ve Nehir Panayırı'nda halatı senin temponla çekti | Defne Su: Güneş ve Nehir Panayırı'nda Halat Pehlivanı seçildi | Nilay: Güneş ve Nehir Panayırı'nda halatı senin temponla çekti
- Ertesi gün sohbet: Defne: "Dün tempoyu sen tuttun ya!" — Zeynep: "Ne asılıştı ama, herkes güldü!"

### Orta oyuncu

- Davet kartı: Güneş ve Nehir Panayırı başladı. [İzle] [Katıl]
- Pencere: **Halat Çekme** — Halka daireye değince "Asıl!" de (ya da Boşluk). _(Bir keçi çizginin başında merakla bekliyor.)_
- Yardım edilen: Defne · oynayanlar: Defne Su, Nilay, Elif, Defne, Duru, Mira, Can, Su, Aras, Ayşe, Ada, Yaz, Ozan, Elif Naz, Çağla, Jale
- Oyun sırasında sözler: 
  - 0. sn · Aras: "Bu ip bizim tarafa gelecek!"
  - 3. sn · Defne: "Bir dakika, ayağım takıldı!"
  - 7. sn · Aras: "Rahat rahat geliyor!"
  - 10. sn · Can: "Ha? Başladık mı?"
  - 13. sn · Su: "Çek! Çek! Çek!"
  - 15. sn · Defne Su: "Tam zamanında!"
  - 20. sn · Defne: "Sen tempoyu tutunca ip uçtu!"
  - 20. sn · Aras: "Yer yumuşakmış, sorun yok."
  - 20. sn · Defne Su: "Kollarım kopacak ama değdi!"
- Sonuç cümlesi: **Son anda bir asılış daha: Defne'nin takımı kazandı; Halat Pehlivanı Defne Su.**
  - Defne: Sen tempoyu tutunca ip uçtu!
  - Aras: Yer yumuşakmış, sorun yok.
  - Defne Su: Kollarım kopacak ama değdi!
- Haritada: yarışmanın galibi Defne Su · bildirim: "Bu yılın Halat Pehlivanı: Defne Su!"
- Günlük: "Halat çekmede Defne'nin takımının temposunu sen tuttun"
- Yıllık: galip satırı Defne Su · "Sen de katıldın: halat çekme"
- Anılar (şenlik sonunda): Defne: Güneş ve Nehir Panayırı'nda halatı senin temponla çekti | Defne Su: Güneş ve Nehir Panayırı'nda Halat Pehlivanı seçildi | Nilay: Güneş ve Nehir Panayırı'nda halatı senin temponla çekti
- Ertesi gün sohbet: Defne: "Dün tempoyu sen tuttun ya!" — Zeynep: "Ne asılıştı ama, herkes güldü!"

### Hiç basmayan

- Davet kartı: Güneş ve Nehir Panayırı başladı. [İzle] [Katıl]
- Pencere: **Halat Çekme** — Halka daireye değince "Asıl!" de (ya da Boşluk). _(Bir keçi çizginin başında merakla bekliyor.)_
- Yardım edilen: Defne · oynayanlar: Defne Su, Nilay, Elif, Defne, Duru, Mira, Can, Su, Aras, Ayşe, Ada, Yaz, Ozan, Elif Naz, Çağla, Jale
- Oyun sırasında sözler: 
  - 0. sn · Aras: "Bu ip bizim tarafa gelecek!"
  - 3. sn · Defne: "Bir dakika, ayağım takıldı!"
  - 5. sn · Aras: "Rahat rahat geliyor!"
  - 7. sn · Can: "Ha? Başladık mı?"
  - 9. sn · Defne Su: "Ben çektim, siz neredeydiniz?"
  - 13. sn · Çağla: "Çek! Çek! Çek!"
  - 20. sn · Defne: "Olsun, düşerken çok güldük."
  - 20. sn · Aras: "Bizim ip tutmamız başkadır!"
  - 20. sn · Defne Su: "Seneye önden antrenman yaparız."
- Sonuç cümlesi: **Tempo tutulmayınca takımlar kendi bildiğince asıldı; Halat Pehlivanı Aras oldu.**
  - Defne: Olsun, düşerken çok güldük.
  - Aras: Bizim ip tutmamız başkadır!
  - Defne Su: Seneye önden antrenman yaparız.
- Haritada: yarışmanın galibi Aras · bildirim: "Bu yılın Halat Pehlivanı: Aras!"
- Günlük: "Halat çekmede Defne'nin takımına katıldın; tempo tutulmadı, gülüşüldü"
- Yıllık: galip satırı Aras · "Sen de katıldın: halat çekme"
- Anılar (şenlik sonunda): Defne: Güneş ve Nehir Panayırı'nda seni de yanında görüp sevindi | Defne Su: Güneş ve Nehir Panayırı'nda seni de yanında görüp sevindi | Nilay: Güneş ve Nehir Panayırı'nda seni de yanında görüp sevindi
- Ertesi gün sohbet: Defne: "Dün tempo tutacaktın, nerde kaldın?" — Zeynep: "Seneye bir daha dene, bekleriz!"

## Güz · Kabak Yarışı

Hakemsin. Kabağa dokunup yaylı tartıya alırsın (yayın uzaması ve sahibinin hâli ağırlığı belli eder), en ağırını "Bu en ağırı!" ile seçersin. En çok 28 saniye.

Görüntüler: [davet · masaüstü](img58/kabak-davet-masaustu.png) · [davet · telefon](img58/kabak-davet-telefon.png) · [oyun · masaüstü](img58/kabak-oyun-masaustu.png) · [oyun · telefon](img58/kabak-oyun-telefon.png) · [sonuc · masaüstü](img58/kabak-sonuc-masaustu.png) · [sonuc · telefon](img58/kabak-sonuc-telefon.png)

### İyi oyuncu

- Davet kartı: Büyük Hasat Bayramı başladı. [İzle] [Katıl]
- Pencere: **Kabak Yarışı** — Kabağa tıklayıp tart; en ağırını seçince "Bu en ağırı!" de. _(Kabaklardan biri hasır şapka takmış.)_
- Yardım edilen: Ayşe · oynayanlar: Yağmur, Nehir, Duru, Ayşe
- Oyun sırasında sözler: 
  - 0. sn · Duru: "Bizimki pazar günü bile büyüdü!"
  - 2. sn · Duru: "Taşırken iki kez dinlendim."
  - 4. sn · Ayşe: "Rahat taşıdım, yalan yok."
  - 7. sn · Yağmur: "İçi dolu dolu, belli mi oluyor?"
  - 8. sn · Yağmur: "Bizim kabak! Bu akşam çorba benden."
  - 8. sn · Ayşe: "Hakemin eli tartı gibiymiş."
- Sonuç cümlesi: **Tartı yanılmadı: Yılın Kabağı Yağmur'un!**
  - Yağmur: Bizim kabak! Bu akşam çorba benden.
  - Ayşe: Hakemin eli tartı gibiymiş.
- Haritada: yarışmanın galibi Yağmur · bildirim: "Yılın Kabağı Yağmur'un bahçesinden!"
- Günlük: "Kabak yarışında hakem sendin; seçtiğin kabak Yağmur'un kabağı"
- Yıllık: galip satırı Yağmur · "Sen de katıldın: kabak yarışı"
- Anılar (şenlik sonunda): Yağmur: Büyük Hasat Bayramı'nda kabağı yılın kabağı seçildi | Duru: Büyük Hasat Bayramı'nda kabağını senin tartına koydu | Ayşe: Büyük Hasat Bayramı'nda kabağını senin tartına koydu
- Ertesi gün sohbet: Yağmur: "Dün hakemliğin dillere destan!" — Zeynep: "Öyle mi... bugün pek tadım yok." — Yağmur: "Bir şey mi oldu Zeynep, anlat hele."

### Orta oyuncu

- Davet kartı: Büyük Hasat Bayramı başladı. [İzle] [Katıl]
- Pencere: **Kabak Yarışı** — Kabağa tıklayıp tart; en ağırını seçince "Bu en ağırı!" de. _(Kabaklardan biri hasır şapka takmış.)_
- Yardım edilen: Ayşe · oynayanlar: Yağmur, Nehir, Duru, Ayşe
- Oyun sırasında sözler: 
  - 0. sn · Duru: "Bizimki pazar günü bile büyüdü!"
  - 5. sn · Duru: "Taşırken iki kez dinlendim."
  - 9. sn · Yağmur: "İçi dolu dolu, belli mi oluyor?"
  - 12. sn · Yağmur: "Bizim kabak! Bu akşam çorba benden."
  - 12. sn · Duru: "Hakemin eli tartı gibiymiş."
- Sonuç cümlesi: **Tartı yanılmadı: Yılın Kabağı Yağmur'un!**
  - Yağmur: Bizim kabak! Bu akşam çorba benden.
  - Duru: Hakemin eli tartı gibiymiş.
- Haritada: yarışmanın galibi Yağmur · bildirim: "Yılın Kabağı Yağmur'un bahçesinden!"
- Günlük: "Kabak yarışında hakem sendin; seçtiğin kabak Yağmur'un kabağı"
- Yıllık: galip satırı Yağmur · "Sen de katıldın: kabak yarışı"
- Anılar (şenlik sonunda): Yağmur: Büyük Hasat Bayramı'nda kabağı yılın kabağı seçildi | Duru: Büyük Hasat Bayramı'nda kabağını senin tartına koydu | Ayşe: Büyük Hasat Bayramı'nda kabağını senin tartına koydu
- Ertesi gün sohbet: Yağmur: "Dün hakemliğin dillere destan!" — Zeynep: "Öyle mi... bugün pek tadım yok." — Yağmur: "Bir şey mi oldu Zeynep, anlat hele."

### Hiç basmayan

- Davet kartı: Büyük Hasat Bayramı başladı. [İzle] [Katıl]
- Pencere: **Kabak Yarışı** — Kabağa tıklayıp tart; en ağırını seçince "Bu en ağırı!" de. _(Kabaklardan biri hasır şapka takmış.)_
- Yardım edilen: Ayşe · oynayanlar: Yağmur, Nehir, Duru, Ayşe
- Oyun sırasında sözler: 
  - 0. sn · Duru: "Bizimki pazar günü bile büyüdü!"
  - 18. sn · Ayşe: "Hakem düşündükçe kabak olgunlaşıyor."
  - 28. sn · Yağmur: "Bizim kabak! Bu akşam çorba benden."
  - 28. sn · Nehir: "Alkışlar Yılın Kabağı'na!"
- Sonuç cümlesi: **Sen tartıyı seyre dalınca jüri kendisi karar verdi: Yılın Kabağı Yağmur'un.**
  - Yağmur: Bizim kabak! Bu akşam çorba benden.
  - Nehir: Alkışlar Yılın Kabağı'na!
- Haritada: yarışmanın galibi Yağmur · bildirim: "Yılın Kabağı Yağmur'un bahçesinden!"
- Günlük: "Kabak yarışında hakemliği seyre daldın; jüri Yağmur'un kabağını seçti"
- Yıllık: galip satırı Yağmur · "Sen de katıldın: kabak yarışı"
- Anılar (şenlik sonunda): Yağmur: Büyük Hasat Bayramı'nda kabağı yılın kabağı seçildi | Duru: Büyük Hasat Bayramı'nda seni de yanında görüp sevindi | Ayşe: Büyük Hasat Bayramı'nda seni de yanında görüp sevindi
- Ertesi gün sohbet: Yağmur: "Dün hakemdin, tartıya baktın kaldın!" — Zeynep: "Öyle mi... bugün pek tadım yok." — Yağmur: "Bir şey mi oldu Zeynep, anlat hele."

## Kış · Kartopu

Siperin arkasından başını çıkarana kartopu atarsın; uykucu geç eğilir, çocuk çabuk saklanır. Kardan adamın şapkası iki sayılır. 20 saniye.

Görüntüler: [davet · masaüstü](img58/kartopu-davet-masaustu.png) · [davet · telefon](img58/kartopu-davet-telefon.png) · [oyun · masaüstü](img58/kartopu-oyun-masaustu.png) · [oyun · telefon](img58/kartopu-oyun-telefon.png) · [sonuc · masaüstü](img58/kartopu-sonuc-masaustu.png) · [sonuc · telefon](img58/kartopu-sonuc-telefon.png)

### İyi oyuncu

- Davet kartı: Işıklar Gecesi ve Kardan Adam Şöleni başladı. [İzle] [Katıl]
- Pencere: **Kartopu** — Başını çıkarana tıkla: kartopu at! Kardan adamın şapkası iki sayılır. _(Siperlere bayrak dikildi.)_
- Yardım edilen: Nilay · oynayanlar: Su, Duru, Yağmur, Yaz, Emre, Ayşe, Elif Naz, Çağla, Elif, Mert, Masal, Ege, Nilay, Defne
- Oyun sırasında sözler: 
  - 0. sn · Su: "Siperimiz sağlam, gelin bakalım!"
  - 0. sn · Duru: "Kardan adamın şapkası uçtu!"
  - 3. sn · Yağmur: "Tamam tamam, isabet!"
  - 4. sn · Nilay: "Güzel atış!"
  - 6. sn · Su: "Ensemden kar girdi!"
  - 11. sn · Nilay: "Ay! Geri geldi!"
  - 15. sn · Su: "Son toplar!"
  - 20. sn · Nilay: "Usta kolu senmişsin!"
  - 20. sn · Su: "Sıcak bir çorba borçlandım."
- Sonuç cümlesi: **Kartopları tam isabet: Kartopu Ustası Nilay!**
  - Nilay: Usta kolu senmişsin!
  - Su: Sıcak bir çorba borçlandım.
- Haritada: yarışmanın galibi Nilay · bildirim: "Bu yılın Kartopu Ustası: Nilay!"
- Günlük: "Kartopunda Nilay ile aynı siperden attın"
- Yıllık: galip satırı Nilay · "Sen de katıldın: kartopu"
- Anılar (şenlik sonunda): Nilay: Işıklar Gecesi'nde Kartopu Ustası seçildi | Çağla: Işıklar Gecesi'nde siperde seninle kartopu oynadı | Elif: Işıklar Gecesi'nde siperde seninle kartopu oynadı
- Ertesi gün sohbet: Nilay: "Dün siperden atışların efsaneydi!" — Zeynep: "Kardan adam bile şaşırdı!"

### Orta oyuncu

- Davet kartı: Işıklar Gecesi ve Kardan Adam Şöleni başladı. [İzle] [Katıl]
- Pencere: **Kartopu** — Başını çıkarana tıkla: kartopu at! Kardan adamın şapkası iki sayılır. _(Siperlere bayrak dikildi.)_
- Yardım edilen: Nilay · oynayanlar: Su, Duru, Yağmur, Yaz, Emre, Ayşe, Elif Naz, Çağla, Elif, Mert, Masal, Ege, Nilay, Defne
- Oyun sırasında sözler: 
  - 0. sn · Su: "Siperimiz sağlam, gelin bakalım!"
  - 3. sn · Yağmur: "Tamam tamam, isabet!"
  - 5. sn · Nilay: "Güzel atış!"
  - 8. sn · Yağmur: "Iskaladın!"
  - 10. sn · Nilay: "Biraz yana, biraz yana!"
  - 15. sn · Su: "Son toplar!"
  - 16. sn · Nilay: "Ay! Geri geldi!"
  - 20. sn · Nilay: "Olsun, en çok biz güldük."
  - 20. sn · Su: "Seneye de beklerim!"
- Sonuç cümlesi: **Su daha çok isabet ettirdi; Nilay kar içinde gülüyor.**
  - Nilay: Olsun, en çok biz güldük.
  - Su: Seneye de beklerim!
- Haritada: yarışmanın galibi Su · bildirim: "Bu yılın Kartopu Ustası: Su!"
- Günlük: "Kartopunda Nilay ile aynı siperden attın"
- Yıllık: galip satırı Su · "Sen de katıldın: kartopu"
- Anılar (şenlik sonunda): Nilay: Işıklar Gecesi'nde siperde seninle kartopu oynadı | Çağla: Işıklar Gecesi'nde siperde seninle kartopu oynadı | Elif: Işıklar Gecesi'nde siperde seninle kartopu oynadı
- Ertesi gün sohbet: Nilay: "Dün siperden atışların efsaneydi!" — Zeynep: "Kardan adam bile şaşırdı!"

### Hiç basmayan

- Davet kartı: Işıklar Gecesi ve Kardan Adam Şöleni başladı. [İzle] [Katıl]
- Pencere: **Kartopu** — Başını çıkarana tıkla: kartopu at! Kardan adamın şapkası iki sayılır. _(Siperlere bayrak dikildi.)_
- Yardım edilen: Nilay · oynayanlar: Su, Duru, Yağmur, Yaz, Emre, Ayşe, Elif Naz, Çağla, Elif, Mert, Masal, Ege, Nilay, Defne
- Oyun sırasında sözler: 
  - 0. sn · Su: "Siperimiz sağlam, gelin bakalım!"
  - 6. sn · Nilay: "Ay! Geri geldi!"
  - 15. sn · Su: "Son toplar!"
  - 20. sn · Nilay: "Olsun, en çok biz güldük."
  - 20. sn · Su: "Seneye de beklerim!"
- Sonuç cümlesi: **Siperde kalakaldın; Nilay gülerek silkelendi, Kartopu Ustası Su oldu.**
  - Nilay: Olsun, en çok biz güldük.
  - Su: Seneye de beklerim!
- Haritada: yarışmanın galibi Su · bildirim: "Bu yılın Kartopu Ustası: Su!"
- Günlük: "Kartopunda Nilay'ın siperinde oturdun; topu o attı, sen güldün"
- Yıllık: galip satırı Su · "Sen de katıldın: kartopu"
- Anılar (şenlik sonunda): Nilay: Işıklar Gecesi'nde seni de yanında görüp sevindi | Çağla: Işıklar Gecesi'nde seni de yanında görüp sevindi | Elif: Işıklar Gecesi'nde seni de yanında görüp sevindi
- Ertesi gün sohbet: Nilay: "Dün siperde üşümüşsün, gördüm!" — Zeynep: "Seneye bir daha dene, bekleriz!"

## Kış · Saklambaç (yer yoksa)

O yıl kartopu oynanamıyorsa arayanla birlikte saklananları bulursun; kıpırdayan köşeye dokunursun. 22 saniye. (Bu kayıtta kartopu her zaman sığdığı için saklambaç, kural sınamasındaki gibi yaz panayırı kış sayılarak, yani kar yokken üretildi; davet kartındaki panayır adı bundandır.)

### İyi oyuncu

- Davet kartı: Güneş ve Nehir Panayırı başladı. [İzle] [Katıl]
- Pencere: **Saklambaç** — Saklananları ara: kıpırdayan bir köşeye tıkla.
- Arayan: Osman · saklananlar: Jale, Su, Çağla, Merve
- Oyun sırasında sözler: 
  - 0. sn · Osman: "Gözlerimi kapadım, sıra sende!"
  - 3. sn · Çağla: "Ayağım uyuştu burada."
  - 5. sn · Jale: "Yine de güzel saklanmıştım."
  - 7. sn · Merve: "Tüh, buldun beni!"
  - 8. sn · Merve: "En son beni buldun, o da sayılır!"
  - 8. sn · Osman: "Bir daha oynayalım mı?"
- Sonuç cümlesi: **Herkesi buldun; en zor bulunan Merve oldu, alkış ona!**
  - Merve: En son beni buldun, o da sayılır!
  - Osman: Bir daha oynayalım mı?
- Haritada: yarışmanın galibi Merve · bildirim: "Saklambacın galibi: Merve!"
- Günlük: "Saklambaçta Osman ile saklananları aradın"
- Yıllık: galip satırı Merve · "Sen de katıldın: saklambaç"
- Anılar (şenlik sonunda): Osman: Işıklar Gecesi'nde saklananları seninle aradı | Jale: Işıklar Gecesi'nde saklambaçta senden saklandı | Su: Işıklar Gecesi'nde saklambaçta senden saklandı
- Ertesi gün sohbet: Osman: "Dün saklananları nasıl da aradın!" — Zeynep: "Fıçının arkası iyi yermiş!"

### Orta oyuncu

- Davet kartı: Güneş ve Nehir Panayırı başladı. [İzle] [Katıl]
- Pencere: **Saklambaç** — Saklananları ara: kıpırdayan bir köşeye tıkla.
- Arayan: Osman · saklananlar: Jale, Su, Çağla, Merve
- Oyun sırasında sözler: 
  - 0. sn · Osman: "Gözlerimi kapadım, sıra sende!"
  - 3. sn · Çağla: "Ayağım uyuştu burada."
  - 7. sn · Jale: "Şşş... beni görmediniz."
  - 11. sn · Çağla: "Yine de güzel saklanmıştım."
  - 15. sn · Merve: "Orada kedi bile yok."
  - 18. sn · Merve: "Tüh, buldun beni!"
  - 19. sn · Merve: "En son beni buldun, o da sayılır!"
  - 19. sn · Osman: "Bir daha oynayalım mı?"
- Sonuç cümlesi: **Herkesi buldun; en zor bulunan Merve oldu, alkış ona!**
  - Merve: En son beni buldun, o da sayılır!
  - Osman: Bir daha oynayalım mı?
- Haritada: yarışmanın galibi Merve · bildirim: "Saklambacın galibi: Merve!"
- Günlük: "Saklambaçta Osman ile saklananları aradın"
- Yıllık: galip satırı Merve · "Sen de katıldın: saklambaç"
- Anılar (şenlik sonunda): Osman: Işıklar Gecesi'nde saklananları seninle aradı | Jale: Işıklar Gecesi'nde saklambaçta senden saklandı | Su: Işıklar Gecesi'nde saklambaçta senden saklandı
- Ertesi gün sohbet: Osman: "Dün saklananları nasıl da aradın!" — Zeynep: "Fıçının arkası iyi yermiş!"

### Hiç basmayan

- Davet kartı: Güneş ve Nehir Panayırı başladı. [İzle] [Katıl]
- Pencere: **Saklambaç** — Saklananları ara: kıpırdayan bir köşeye tıkla.
- Arayan: Osman · saklananlar: Jale, Su, Çağla, Merve
- Oyun sırasında sözler: 
  - 0. sn · Osman: "Gözlerimi kapadım, sıra sende!"
  - 3. sn · Jale: "Ayağım uyuştu burada."
  - 7. sn · Merve: "Şşş... beni görmediniz."
  - 22. sn · Merve: "Bulunamayan kazanır!"
  - 22. sn · Osman: "Bir daha oynayalım mı?"
- Sonuç cümlesi: **Saklananlar beklemekten sıkılıp güle güle çıktı; en sabırlısı Merve alkışlandı.**
  - Merve: Bulunamayan kazanır!
  - Osman: Bir daha oynayalım mı?
- Haritada: yarışmanın galibi Merve · bildirim: "Saklambacın galibi: Merve!"
- Günlük: "Saklambaçta Osman ile aramaya çıktın ama kimseyi ürkütmedin"
- Yıllık: galip satırı Merve · "Sen de katıldın: saklambaç"
- Anılar (şenlik sonunda): Osman: Işıklar Gecesi'nde seni de yanında görüp sevindi | Jale: Işıklar Gecesi'nde seni de yanında görüp sevindi | Su: Işıklar Gecesi'nde seni de yanında görüp sevindi
- Ertesi gün sohbet: Osman: "Dün aramayı unuttun, bekledik!" — Zeynep: "Seneye bir daha dene, bekleriz!"

