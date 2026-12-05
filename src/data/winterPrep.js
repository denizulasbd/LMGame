// (42.1) Kışa hazırlık uyarısı: sonbaharda kış girmeden önce tek satır. Hesap src/systems/WinterPrep.js'te (saf), uyarıyı
// HeatingSystem sabah 08:00'de yayınlar; satır sol alt hikâye kartı ve Kasaba Günlüğü olarak görünür (yeni pencere yok).
// Kış sayıları (ısınma, depo, Kiler kapasitesi) 42.0'daki gibi AYNI kalır: kışa hazırlanmak oyuncunun işidir; uyarı yalnızca haber verir.
import { DISCONTENT } from './loyalty.js';
import { WOODPILE } from './townDecor.js';
import { BUILDINGS } from './buildings.js';

export const WINTER_PREP = {
  // Uyarılar: kışa 3-4 gün kala bir kez, kışa 1 gün kala bir kez (kış başına)
  stages: [
    { id: 1, minDays: 3, maxDays: 4 },
    { id: 2, minDays: 1, maxDays: 1 },
  ],
  hour: 8, // uyarı saati (sabah)
  foodPerPersonPerDay: DISCONTENT.famine.dailyPerPerson, // kişi başı günlük yiyecek (HUD "≈ N gün yeter" ile aynı tahmin)
  round: 10, // "yaklaşık": en yakın 10'a yuvarlanır
  siloMinTier: 2, // (43.1) Ürün Silosu önerisi Köy ve üstünde (silo requiresTier: 2)
};

export const WINTER_PREP_TEXT = {
  // days: kışın uzunluğu; people, homes: bugünkü nüfus ve dolu evler; wood, food: gereken (yaklaşık);
  // woodLimit, foodLimit: deponun şu an alabildiği; advice: depo yetmiyorsa öneri cümleleri (WinterPrep.winterAdvice)
  line: ({ toWinter, days, people, homes, wood, food, woodLimit, foodLimit, advice }) =>
    `${toWinter <= 1 ? 'Kış yarın başlıyor' : `Kışa ${toWinter} gün var`} (≈${days} gün sürer): ${people} sakin ve ${homes} ev için ≈${wood} odun, ≈${food} yiyecek gerekir; depo en çok ${woodLimit} odun, ${foodLimit} yiyecek alır.${advice.length ? ` ${advice.join(' ')}` : ' Depo yeter, şimdiden doldur.'}`,
  // (43.1) Depo yetmiyorsa öneriler (var olan yapılara): odun için Kiler / Odun Yığını, yiyecek için Kiler / (Köy ve üstünde) Ürün Silosu
  woodShort: `Odun yetmiyor: bir Kiler ya da Odun Yığını kur (oduna +${WOODPILE.capacity} depo; yakındaki evler kışın %${Math.round((1 - WOODPILE.heatingFactor) * 100)} daha az odun yakar).`,
  foodShort: 'Yiyecek yetmiyor: bir Kiler daha kur ya da şimdiden stokla.',
  foodShortSilo: `Yiyecek yetmiyor: bir Kiler daha kur ya da Ürün Silosu kur (+${BUILDINGS.silo.granary.capacity} yiyecek deposu, kışın çürümeyi önler).`,
};
