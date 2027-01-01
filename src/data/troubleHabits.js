// (57.1) Komşu dertlerinin süren karşılıkları: seçimin anlattığı şey birkaç gün boyunca sakinin gününde gerçekten yaşanır.
// Yürütme systems/TroubleHabitSystem.js; kayıt state.echoes.t.f (küçük bir liste), temizliği systems/TroubleSave.js.
//   days  : kaç gün sürer (d: seçim günü). from: 0 bugün, 1 yarın başlar
//   hours : [en erken, en geç] o saatler arasında bir kez yapılır

export const HABIT = {
  rest: { from: 1, days: 1, hours: [7, 17] }, // "yarın dinlen": ertesi gün işe gitmez
  early: { from: 0, days: 4, supper: [18, 20.5], leave: 17 }, // akşam sofrası; sonraki günlerde iş vaktinde biter
  quiet: { from: 0, days: 3, hours: [21, 29] }, // gece kuşu evin yakınında dolaşmaz (29 = sabah 5)
  walk: { from: 0, days: 3, hours: [21, 23.5] }, // gece yürüyüşü
  job: { from: 0, days: 5, hours: [17, 20.5], times: 2, last: 19 }, // iki akşam işi (last: bu saatten sonra seçilirse yarından başlar)
  trial: { from: 1, days: 4, stage: 2 }, // iki gün bir tezgâh, iki gün öteki
  season: { days: 7 }, // aile ocağında bir mevsim
  tales: { from: 0, days: 4, hours: [18.5, 20.5] },
  garden: { from: 0, days: 4, hours: [9, 12] },
  teach: { from: 0, days: 4, hours: [14, 17] },
  debt: { after: [7, 14], hours: [17, 20.5], hour: 10, grace: 2 }, // (58) ödenmeyen kasa borcu: bir kez hatırlanır; grace: akşam işi için ek gün
  cozy: { days: 5, fun: 0.8, energy: 0.9 }, // düzenlenen evde oturanlar: keyif ve güç biraz yavaş azalır
  session: [50, 80], // bir alışkanlık seferi (oyun dakikası)
  restSession: [60, 90],
  max: 6, // kayıtta aynı anda en çok alışkanlık
};

export const HABIT_KEYS = ['rest', 'early', 'quiet', 'walk', 'job', 'trial', 'season', 'tales', 'garden', 'teach', 'debt'];

// Alışkanlığın kendi anı (kısa kart). {who} {who2} {pick} {craft} {su} {coins} {Kids}; ekli hâller {who:dat}
export const HABIT_TEXT = {
  supper: '{who} sofraya oturdu, sıcak sıcak yedi.',
  walk: '{who} fenerini alıp {su} doğru yürümeye çıktı.',
  jobDone: '{who} iki akşam kasabanın işinde çalıştı; kesesine {coins} akçe girdi.',
  jobHalf: '{who} bir akşam çalışabildi; kesesine {coins} akçe girdi.',
  pick: '{who} iki tezgâhı da denedi; eli {pick} işine yatkınmış, artık orada.',
  stay: 'Bir mevsim doldu: {who} aile ocağında kalmayı seçti.',
  leave: 'Bir mevsim doldu: {who} aile ocağından ayrılıp {pick} çıraklığına geçti.',
  // (58) kasa borcu ikinci kez hatırlanınca: kesesi yeterse öder, yetmezse bir iş ya da hediyeyle gönül alır; borç kapanır
  debtPaid: '{who} sözünü unutmamış: {coins} akçeyi kasaya getirdi. Borç kapandı.',
  debtRest: '{who} borcun kalan {coins} akçesini de kasaya getirdi. Borç kapandı.',
  debtGift: '{who} borç yerine bir tepsi börek getirdi: "Gönül borcu kalmasın." Borç kapandı.',
  debtJob: '{who} borcun yerine akşam kasabanın çitini onardı. "Elimden bu geldi," dedi; borç kapandı.',
};

// (57.1 düzeltme) Anın vakti [saat, saat): akşamın anı akşam, sabahın anı sabah. Cevap bu aralığın son saatinden önce verildiyse aynı gün,
// değilse (ve 'morning' her zaman) ertesi gün. later: ikinci kart ertesi gün bu saatten sonra.
export const MOMENT = { morning: [7, 12], evening: [17, 21], garden: [9, 12], teach: [14, 17] };
export const LATER = { hour: 8, sleepLoss: 12 }; // sleepLoss: yavrunun ağladığı gece evdekilerin enerjisi

export const DEBT_MEMO = { paid: 'Kasaya borcunu ödedi', gift: 'Kasa borcu için gönül aldı', job: 'Kasa borcu için çit onardı' };

export const SU = { river: 'dere kıyısına', road: 'kasaba yoluna' };
