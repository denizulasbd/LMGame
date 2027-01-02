// (58.0) Yaz, halat çekme oyunu: oyuncu bir takımın temposunu tutar; halka daireye değince "Asıl!" der.
export const TUG = {
  title: 'Halat Çekme',
  hint: { touch: 'Halka daireye değince "Asıl!" düğmesine dokun.', keys: 'Halka daireye değince Boşluk\'a bas.' },
  mouse: 'Halka daireye değince "Asıl!" de (ya da Boşluk).',
  pull: 'Asıl!',
  seconds: 19.6,
  beats: 10,
  first: 1.6,        // ilk vuruş (sn)
  period: 1.7,       // iki vuruş arası
  lead: 1.25,        // halka vuruştan bu kadar önce görünür
  window: 0.17,      // tam zamanında sayılan pay (sn)
  easeWindow: 0.13,  // zorlanan oyuncuda eklenen pay
  need: 5.5,         // eşit güçte kazanmak için gereken tam vuruş
  powerWeight: 10,   // güç farkının gereken vuruşa etkisi
  needRange: [3, 8],
  goodExtra: 2,
  perBeat: 3.4,      // ipin bir vuruşta kayması (piksel)
  novelty: ['puddle', 'goat', 'drum'],
  novelHint: { puddle: 'Ortada küçük bir çamur birikintisi var; kimse düşmek istemiyor.', goat: 'Bir keçi çizginin başında merakla bekliyor.', drum: 'Bu yıl davul da tempoya katıldı.' },
  mine: 'Senin takım',
  ready: 'Hazır...',
  word: { hit: 'Tam!', early: 'Erken!', late: 'Geç!', none: '...' },
  tell: {
    good: (h, w) => `Tempo saat gibiydi: ${h.gen} takımı ipi çekti aldı; Halat Pehlivanı ${w.name}!`,
    mid: (h, w) => `Son anda bir asılış daha: ${h.gen} takımı kazandı; Halat Pehlivanı ${w.name}.`,
    lose: (h, w) => `İp kaydı gitti; ${h.gen} takımı gülerek yere serildi. Halat Pehlivanı ${w.name}.`,
    idle: (h, w) => `Tempo tutulmayınca takımlar kendi bildiğince asıldı; Halat Pehlivanı ${w.name} oldu.`,
  },
  after: {
    title: 'halat çekme',
    memory: { helped: 'halatı senin temponla çekti', mate: 'halatı senin temponla çekti' },
    journal: (h) => `Halat çekmede ${h.gen} takımının temposunu sen tuttun`,
    idle: (h) => `Halat çekmede ${h.gen} takımına katıldın; tempo tutulmadı, gülüşüldü`,
    talk: { open: ['Dün tempoyu sen tuttun ya!'], reply: ['Meydandan seyretmek bile güzeldi!', 'Ne asılıştı ama, herkes güldü!'], idle: ['Dün tempo tutacaktın, nerde kaldın?'],
      mid: { open: ['Dün halat ne zorlu geçti ya!'], reply: ['İp bir o yana, bir bu yana gitti durdu.', 'Bağırmaktan sesim kısıldı.'] } },
  },
  lines: [
    { on: 'start', who: 'helped', text: 'Tempo sende, biz hazırız!' },
    { on: 'start', who: 'rival', text: 'Bu ip bizim tarafa gelecek!' },
    { on: 'start', who: 'grumpy', adult: true, text: 'Belim ağrıyor, baştan söyleyeyim.' },
    { on: 'hit', who: 'helped', text: 'İşte böyle, birlikte!' },
    { on: 'hit', who: 'mate', text: 'Tam zamanında!' },
    { on: 'hit', who: 'cheerful', text: 'Hep beraber: asıl!' },
    { on: 'hit', who: 'hardworking', text: 'Topuklar yere, sırt geriye!' },
    { on: 'hit', who: 'rival', text: 'Ayağım kayıyor!' },
    { on: 'hit', who: 'glutton', text: 'Bu güç sabahki börekten.' },
    { on: 'off', who: 'helped', text: 'Bir dakika, ayağım takıldı!' },
    { on: 'off', who: 'mate', text: 'Ben çektim, siz neredeydiniz?' },
    { on: 'off', who: 'sleepyhead', text: 'Ha? Başladık mı?' },
    { on: 'off', who: 'grumpy', adult: true, text: 'Dedim ben, belim...' },
    { on: 'off', who: 'rival', text: 'Rahat rahat geliyor!' },
    { on: 'late', who: 'introvert', text: 'Sessizce asılıyorum.' },
    { on: 'late', who: 'kid', text: 'Çek! Çek! Çek!' },
    { on: 'late', who: 'rival', text: 'Son bir güç daha!' },
    { on: 'win', who: 'helped', text: 'Sen tempoyu tutunca ip uçtu!' },
    { on: 'win', who: 'rival', text: 'Yer yumuşakmış, sorun yok.' },
    { on: 'win', who: 'mate', text: 'Kollarım kopacak ama değdi!' },
    { on: 'lose', who: 'helped', text: 'Olsun, düşerken çok güldük.' },
    { on: 'lose', who: 'rival', text: 'Bizim ip tutmamız başkadır!' },
    { on: 'lose', who: 'mate', text: 'Seneye önden antrenman yaparız.' },
  ],
};
