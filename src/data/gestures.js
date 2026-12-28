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
  // (54.0) yaz, güz ve kış şenlikleri. grief: yaslı sakin de yapabilir (sessiz fener anı)
  grip: { frames: ['pull0', 'pull0', 'pull0', 'pull1'], step: 0.4 },
  pull: { frames: ['pull0', 'pull1', 'pull1', 'pull0'], step: 0.22, sync: true },
  strain: { frames: ['pull1', 'pull1', 'pull2', 'pull1'], step: 0.12, x: [0, 0, 1, 0] },
  tumble: { frames: ['fall0', 'fall0', 'fall1', 'fall2', 'fall1', 'fall1'], step: 0.28, y: [-1, 0, 1, 1, 1, 1] },
  sitlaugh: { frames: ['fall1', 'fall2', 'fall1', 'fall1'], step: 0.28, y: [1, 1, 1, 1] },
  throw: { frames: ['throw0', 'throw0', 'throw1', 'throw1'], step: 0.18 },
  windup: { frames: ['throw0'], step: 0.3 },
  toss: { frames: ['throw1'], step: 0.3 },
  brush: { frames: ['brush0', 'brush1'], step: 0.18 },
  toast: { frames: ['toast0', 'toast1', 'toast1', 'toast1', 'toast1', 'toast0'], step: 0.3, sync: true },
  sip: { frames: ['toast0', 'toast0', 'hold1', 'hold1'], step: 0.5 },
  roll: { frames: ['roll0', 'roll1'], step: 0.16, walk: true },
  lantern: { frames: ['lantern0', 'lantern0', 'lantern0', 'lantern1'], step: 0.8, grief: true },
  lampwalk: { frames: ['lampwalk0', 'lampwalk1'], step: 0.24, walk: true, grief: true },
  stomp: { frames: ['stomp0', 'stomp1', 'stomp2', 'stomp1'], step: 0.3, y: [-1, 0, -1, 0], sync: true },
  squat: { frames: ['squat0', 'squat1', 'squat0', 'squat1'], step: 0.3, y: [0, -1, 0, -1], sync: true },
  solo: { frames: ['dance0', 'dance2', 'squat0', 'squat1', 'squat0', 'squat1', 'cheer1', 'cheer0'], step: 0.3, y: [0, 0, 0, -1, 0, -1, -3, 0], sync: true },
  duo: { frames: ['duo0', 'duo1'], step: 0.16, walk: true },
  // Horon: hızlı küçük adımlar, eller havada iki adım, hep birlikte çöküş ve kalkış
  horon: {
    frames: ['horon0', 'horon1', 'horon0', 'horon2', 'horon0', 'horon1', 'horon0', 'horon2', 'horonUp0', 'horonUp1', 'horonUp0', 'horonUp1', 'horonSq', 'horonSq', 'horonUp1', 'horonUp0'],
    step: 0.15, y: [0, -1, 0, -1, 0, -1, 0, -1, -1, -2, -1, -2, 0, 0, -3, -1], sync: true,
  },
  sway: { frames: ['sway0', 'sway0', 'sway1', 'sway2', 'sway2', 'sway1'], step: 0.45, x: [-1, -1, 0, 1, 1, 0], sync: true },
  snugR: { frames: ['snugR0', 'snugR0', 'snugR0', 'snugR1'], step: 0.7, sync: true },
  snugL: { frames: ['snugL0', 'snugL0', 'snugL0', 'snugL1'], step: 0.7, sync: true },
  bow: { frames: ['bow0'], step: 1, sync: true, grief: true },
  think: { frames: ['think0', 'think0', 'think1', 'think0'], step: 0.5 },
  fan: { frames: ['fan0', 'fan1'], step: 0.2, prop: 'fan' },
  splash: { frames: ['splash0', 'splash1', 'splash1', 'splash0'], step: 0.25 },
  peek: { frames: ['peek0', 'peek0', 'peek1'], step: 0.5 },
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
// Perdesi olmayan şenliklerde köşelere göre hareket (FestivalCorners)
export const CORNER_GESTURES = { dance: 'dance', edge: 'clap', kids: 'cheer', table: 'hold' };
