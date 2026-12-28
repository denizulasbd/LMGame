// (53) Hareketler: hangi karelerin (art/sprites/gestureFrames.js) hangi sırayla, kaç saniyede ve gövde kaç piksel kayarak oynadığı.
// Oynatan saf kod: src/rendering/Gestures.js. Zaman GERÇEK saniyedir (duraklatınca durur, oyun hızıyla hızlanmaz): 4x'te de aynı
// ritimde kalır, titremez. Dans adımları şenlik ezgisinin vuruşuyla (BEAT_SECONDS) eş zamanlıdır.
export const BEAT_SECONDS = 0.3; // şenlik ezgisinin bir notası (AudioSystem ve halkanın dönüşü de bunu kullanır)

// frames: kare sırası ('idle0' gibi olağan kareler de olur) · step: kare süresi (sn) · y / x: karelerin gövde kaydırması (piksel)
// sync: herkes aynı anda (yoksa herkes kendi evresinde) · walk: yürürken de oynar · prop: elde tutulan (scene seçebilir)
export const GESTURES = {
  cheer: { frames: ['cheer0', 'cheer1'], step: 0.3, y: [0, -2] },
  clap: { frames: ['clap0', 'clap1'], step: 0.3, sync: true },
  sitclap: { frames: ['sitclap0', 'sitclap1'], step: 0.3, sync: true, sit: true },
  wave: { frames: ['wave0', 'wave1', 'wave0', 'wave1', 'wave0', 'idle0'], step: 0.3 },
  dance: { frames: ['dance0', 'dance1', 'dance2', 'dance3'], step: 0.3, y: [0, -1, 0, -1], sync: true },
  halay: { frames: ['halay0', 'halay1', 'halay2', 'halay3'], step: 0.3, y: [0, 0, 0, -1], sync: true },
  lead: { frames: ['lead0', 'lead1', 'lead2', 'lead3'], step: 0.3, y: [0, 0, 0, -1], sync: true, prop: 'mendil' },
  duet: { frames: ['duet0', 'duet1', 'duet2', 'duet3'], step: 0.3, y: [0, -1, 0, -1], sync: true },
  bend: { frames: ['bend0', 'bend1', 'bend1', 'bend0'], step: 0.25 },
  give: { frames: ['give0', 'give1', 'give1', 'give1'], step: 0.3 },
  hold: { frames: ['hold0', 'hold0', 'hold1', 'hold1'], step: 0.45 },
  adorn: { frames: ['adorn0', 'adorn1'], step: 0.4 },
  carry: { frames: ['carry0', 'carry1'], step: 0.16, walk: true, prop: 'basket' },
  laugh: { frames: ['laugh0', 'laugh1'], step: 0.22 },
  sulk: { frames: ['sulk0', 'sulk0', 'sulk0', 'sulk1'], step: 0.35 },
};

// Şenlik dışındaki sevinç anları: coşkulu / hatırlanmış / dileği olmuş sakin arada bir kollarını kaldırır (period saniyede bir, on saniye)
export const JOY_BURST = { gesture: 'cheer', period: 7, on: 1.8 };
// Düğün ve Çağ Kutlaması: kahramanlar sevinir, davetliler alkışlar; alkış arasında kısa molalar
export const PARTY_GESTURES = {
  weddingParty: { hero: 'cheer', guest: 'clap', period: 6, on: 4.2 },
  ageCelebration: { hero: 'cheer', guest: 'clap', period: 6, on: 4.2 },
};
// Başının üstündeki ifade balonunun gövdedeki karşılığı (ayakta dururken)
export const BUBBLE_GESTURES = { sulk: 'sulk', angry: 'sulk', laugh: 'laugh' };
// Perdesiz şenliklerde (öteki mevsimler) köşelere göre hareket (FestivalCorners)
export const CORNER_GESTURES = { dance: 'dance', edge: 'clap', kids: 'cheer', table: 'hold' };
