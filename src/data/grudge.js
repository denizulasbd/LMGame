// (47.1) Atışma Hafızası: sakinler birbirleriyle ne sıklıkta atıştığını unutmaz. Sık atışan çift hemen barışmaz, barışınca da
// ilişki kaldığı yerden değil mesafeli başlar; araları uzun süre sakin geçmeden dost olamazlar. Saf hesaplar systems/Grudge.js'te.
// Hafıza çiftin ilişki kaydındaki isteğe bağlı `feud` alanıdır (son atışmaların dakikaları; eski kayıtta yok = temiz sayfa).
export const GRUDGE = {
  windowDays: 14, // bu kadar günden eski atışma unutulur
  keep: 6, // çift başına en çok bu kadar atışma hatırlanır
  // Gönül alma: son atışmadan sonra en az bu kadar saat geçmeden barışılmaz (kişilik çarpanıyla; iki kişiden geç yatışan belirler)
  coolHours: 16,
  coolPerQuarrel: 0.6, // tekrarlayan her atışma bekleyişi bu oranda uzatır
  coolMaxHours: 96,
  coolTraits: { grumpy: 1.7, ambitious: 1.3, introvert: 1.2, cheerful: 0.5, socialButterfly: 0.7 },
  wantCool: 0.5, // barışmayı gönülden isteyen bekleyişi yarıya indirir
  resetTo: [12, 8, 3, 0], // (0'ın altı yazılmaz: küs sayılıp durmadan yeniden barışırlardı) barışınca puanın en az kaç olacağı: hatırlanan atışma sayısına göre (0, 1, 2, 3+)
  peace: [1, 1, 0.6, 0.35], // barıştan sonraki sakin dönemin (RECONCILE.peaceMinutes) çarpanı
  gain: [1, 0.7, 0.4, 0.2], // birlikte geçen zamanın yakınlaştırması: güven yavaş döner
  loss: [1, 1, 1.4, 1.8], // eski defterler açılır: tekrarlayan atışma daha çok yaralar
  // Dostluğun önündeki engel: huyu suyu uymayan (zıt özellik ya da eksi kimya) ya da sık atışan çift
  friendCalmDays: 8, // son atışmadan bu kadar gün geçmeden Dost olunmaz
  friendMaxRecent: 1, // hatırlanan atışma bundan çoksa Dost olunmaz
  friendAbove: -2, // kimyası bunun üstünde olmayan çift en çok Tanıdık kalır (eş ve aile dışında)
  bestFriendAbove: -1, // kimyası bunun üstünde olmayan çift Dost olabilir ama En İyi Arkadaş olamaz
};

export const GRUDGE_TEXT = {
  again: ' ({n}. kez; araları iyice gerildi)',
  coolingTitle: 'Son {days} günde {n} kez atıştılar; {rest}',
  rests: { cooling: 'öfkeleri henüz soğumadı', distant: 'dost olmaları için aralarının uzun süre sakin geçmesi gerek', healing: 'araları yavaş yavaş düzeliyor' },
};
