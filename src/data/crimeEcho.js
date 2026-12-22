// (47.0) Suçun Yankısı: Adalet Sarayı olmasa da kayıp mal kasabada konuşulur. Haber kulaktan kulağa yayılır (SocialSystem.createNews),
// kurbanın canı sıkılır, duyanlar kişiliğine göre tedirgin olur, güven biraz erir, kurban aklına yatmayan birinden kuşkulanır; dosya
// aydınlanınca yürekler ferahlar. Saf hesaplar systems/CrimeEcho.js'te, olaylar systems/CrimeEchoSystem.js'te. Şans yok: hepsi kural.
export const CRIME_ECHO = {
  // Suçun ağırlığı: 1 = insanın kesesine uzanan el, 0 = yalnızca haber olur
  weight: { pursePinch: 1, pantryRation: 0.6, innPilfer: 0.4, marketFruit: 0.4, woodpile: 0.4, gardenPick: 0.2, pettyVandal: 0.2 },
  windowDays: 4, // faili bulunmamış suçlar bu kadar gün "taze" sayılır
  uneasyAt: 1, // taze suçların toplam ağırlığı buna ulaşınca haberi duyan tedirgin olur (bir kese hırsızlığı tek başına yeter)
  waveAt: 2, // bunun üstü "suç dalgası": tedirginlik güçlü olur
  robbedHours: 36,
  uneasyHours: 24,
  uneasyMinHours: 8, // kişilik ve bekçi çarpanlarından sonra bundan kısaysa kişi hiç tedirgin olmaz
  guardMul: 0.5, // Gözcü Kulesi'nde nöbetçi varsa tedirginlik yarıya iner
  purseCoins: 25, // kesesi bundan dolu olan kaybedecek şeyi olduğu için daha çok kaygılanır
  purseMul: 1.25,
  traits: { cheerful: 0.5, hardworking: 0.8, introvert: 1.3, ambitious: 1.2 },
  quirks: { philosopher: 0.6, entrepreneur: 1.4 },
  trust: { unsolved: -1.5, spread: -1.5, solved: 1.5 }, // Yönetim Güveni (suçun ağırlığıyla çarpılır)
  suspect: { below: 0, relation: -5, apology: 7 }, // kurban, arası en kötü olandan kuşkulanır (ilişki puanı < below); yanılmışsa gönül alır
  shunRelation: -2, // yakalanan suçluyu duyan her sakin ona biraz mesafe koyar
  townShare: 0.34, // yetişkinlerin bu payı tedirginse kasaba haberi olur (windowDays günde en çok bir kez)
};

// {loot} {who} {whoGen} {victimGen} {act}
export const CRIME_ECHO_TEXT = {
  // "Leyla'dan, … duydu" kalıbına uyan haber cümleleri (faili bilinmeyen suç)
  lostStory: {
    pursePinch: '{victimGen} kesesinden {loot} kaybolduğunu',
    pantryRation: 'kilerden {loot} eksildiğini',
    innPilfer: 'handan {loot} kaybolduğunu',
    marketFruit: 'pazardan {loot} kaybolduğunu',
    woodpile: 'odunlardan {loot} eksildiğini',
    gardenPick: 'bahçeden {loot} kopartıldığını',
    pettyVandal: 'birinin gizlice haylazlık yaptığını',
  },
  caughtStory: '{act} yakalanan {whoGen} hikâyesini',
  victimStory: 'kesesinin nasıl boşaldığını',
  suspect: 'Kesesine {who} mi uzandı diye içine kurt düştü',
  apology: 'Boş yere {ablWho} kuşkulanmış, gidip gönlünü aldı',
  relief: 'Hırsızlığın aslı ortaya çıktı, içi rahatladı',
  town: 'Kasabada tedirginlik var: {n} sakin kapısını iki kez kontrol ediyor',
  card: 'Faili bulunmayan hırsızlık dillerde: {n} sakin tedirgin, işler ağırdan gidiyor. {hint}',
  hintTower: 'Gözcü Kulesi\'ne bekçi koymak yürekleri ferahlatır.',
  hintCourt: 'Adalet Sarayı davaları aydınlatır, güveni toparlar.',
  hintWait: 'Bekçiler gözünü dört açtı; zamanla yatışır.',
};
