// (28.4) Geç Oyun Beklentisi: kasaba Gelişmiş Şehir (4. seviye) olunca ya da Altın Çağ'a girince sakinlerin hayat standardı yükselir.
//   decay       : Keyif ve Sosyallik ihtiyaçlarının doğal azalma hızı çarpanı (+%30: lükse alışanlar çabuk sıkılır)
//   perMissing  : eksik her lüks kalemi için refahtan düşen puan (en çok luxuries.length * perMissing)
//   luxuries    : sürekli akışı beklenen kalemler (SystemLateGame.luxuryChecks):
//                 sherbet = Fıçı Şerbeti (kilerde ya da bir handa), cloth = Kumaş / Dayanıklı Giysi, hotMeal = handa sıcak yemek
export const LATE_GAME = {
  minTier: 4,
  decay: 1.3,
  perMissing: 6,
  luxuries: {
    sherbet: { name: 'Fıçı Şerbeti', hint: 'Şerbethane çalıştır, handa fıçı bulunsun' },
    cloth: { name: 'Kumaş / Kıyafet', hint: 'Dokuma Tezgâhı çalıştır, kumaş stoğu ya da Dayanıklı Giysi olsun' },
    hotMeal: { name: 'Handa sıcak yemek', hint: 'Handa pişmiş yemek bulunsun (kilerde yiyecek, aşçı)' },
  },
  // (40.3) Yükselen Beklenti: Gelişmiş Şehir / Altın Çağ'da sofra çeşidi veya Han/Giysi akışı aksarsa
  // kalıcı refah bonuslarının toplam katkısı geçici olarak bu çarpanla azalır (geçici ziyafetlere dokunmaz).
  expectation: {
    minDiet: 3,
    dietFactor: 0.75,
    flowFactor: 0.75,
    minMultiplier: 0.5,
    dietLabel: 'Sofra',
    flowLabel: 'Han/Giysi',
  },
  // (43.1) Kasaba'da (kademe 3) hafif Yükselen Beklenti: yalnızca Han/Giysi akışı aranır (sofra Kasaba koşulunda zaten var)
  // ve yalnızca kalıcı refah bonuslarının çarpanı kısılır; -6'lık eksik lüks puanı Şehir'de kalır.
  // Şehir'den yumuşak (0,9 > 0,75) ve alt sınırı yüksek (0,8 > 0,5).
  townExpectation: {
    tier: 3,
    flowFactor: 0.9,
    minMultiplier: 0.8,
  },
};

// (43.1) Kasaba'da eksik olanın tek cümlelik söylenişi: Refah kartı (Halk ve Krallık) "Han/Giysi akışı aksıyor" satırının altında görünür
export const LATE_GAME_TEXT = {
  townHint: {
    cloth: 'Kasaban büyüdü, sakinler artık giysi bekliyor: Dokuma Tezgâhı kur.',
    hotMeal: 'Kasaban büyüdü, sakinler handa sıcak yemek bekliyor: Kasaba Hanı\'nda yiyecek ve aşçı bulunsun.',
  },
};
export const LATE_GAME_KEYS = Object.keys(LATE_GAME.luxuries);
