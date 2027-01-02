import { clitic } from '../../utils/turkish.js';

// (58.0) Bahar, çiçek yarışı oyunu: oyuncu bir yarışmacının sepetini tutar; rüzgârda süzülen çiçekleri toplar, arılı çiçekten kaçar.
export const FLOWER = {
  title: 'Çiçek Yarışı',
  hint: { touch: 'Sepeti parmağınla sürükle: çiçekleri topla, arılıdan kaç!', keys: 'Sepeti ← → ile yürüt: çiçekleri topla, arılıdan kaç!' },
  mouse: 'Sepeti fareyle sürükle (ya da ← →): çiçekleri topla, arılıdan kaç!',
  seconds: 22,
  spawnEvery: 1.05,
  fallSeconds: 2.7,
  half: 13,          // sepetin yarı genişliği (piksel)
  easeHalf: 7,       // zorlanan oyuncuda eklenen genişlik
  easeSlow: 0.3,     // zorlanan oyuncuda yavaşlama payı
  speed: 120,        // okla sepetin hızı (piksel/sn)
  beeEvery: 5,       // her beşinci çiçekte bir arı
  beeSeconds: 1.2,   // arı kovalarken sepet tutulamaz
  need: 3,           // rakibin çiçeği: need + flowersFor(rakip)
  goodExtra: 3,      // rakibi bu kadar geçmek: çok iyi
  novelty: ['golden', 'butterfly', 'petals'], // yıla göre küçük yenilik
  novelHint: { golden: 'Altın papatya iki sayılır.', butterfly: 'Bu yıl kelebek de yarışa katıldı.', petals: 'Rüzgâr yaprak yağdırıyor.' },
  tell: {
    good: (h) => `Sepet dolup taştı: bu yarış ${h.gen}!`,
    mid: (h) => `Sepet yeterince doldu: ${h.name} kıl payı öne geçti.`,
    lose: (h, r) => `Bu kez ${r.gen} sepeti ağır bastı; ${h.name} gülerek alkışladı.`,
    idle: (h, r) => `Sen çiçeklere dalıp gittin; ${r.name} sepetini kendi doldurdu, ${clitic(h.name)} gülerek alkışladı.`,
    solo: (h) => `${h.name} sepetini tek başına doldurdu; seyirciler yine de alkışladı.`,
  },
  // Sonradan kasabada: anı (mevsim yerinin ardına eklenir), günlük, Yıllık ve ertesi günün sohbeti. h: yardım edilen kişi.
  after: {
    title: 'çiçek yarışı',
    memory: { helped: 'sepetini sana tutturup yarıştı', mate: 'seninle çiçek yarışını oynadı' },
    journal: (h) => `Çiçek yarışında ${h.gen} sepetini sen tuttun`,
    idle: (h) => `Çiçek yarışında ${h.gen} sepetini tuttun; sepet boş kaldı ama yüzler güldü`,
    talk: { open: ['Dün sepeti sen tuttun ya, helal!'], reply: ['Evet, çiçek yağmuru gibiydi!', 'Sepet neredeyse taşacaktı!'], idle: ['Dün sepeti tuttun, arılara daldın!'],
      mid: { open: ['Dün rüzgâr senin sepete amma takıldı!'], reply: ['Çiçekler bir o yana, bir bu yana uçtu.', 'Sepetin peşinden koşmak bile keyifliydi.'] } },
  },
  lines: [
    { on: 'start', who: 'helped', text: 'Sepet sende, ben koşuyorum!' },
    { on: 'start', who: 'rival', text: 'Bu yıl beni geçemezsin!' },
    { on: 'start', who: 'kid', text: 'Çekilin, papatya geliyor!' },
    { on: 'catch', who: 'helped', text: 'Tam sepete!' },
    { on: 'catch', who: 'helped', text: 'Bir tane daha, harikasın!' },
    { on: 'catch', who: 'cheerful', text: 'Haydi, sepet dolup taşsın!' },
    { on: 'catch', who: 'nature', text: 'Dikkatli tut, yaprakları ezilmesin.' },
    { on: 'catch', who: 'grumpy', text: 'Fena değil... yani, idare eder.' },
    { on: 'catch', who: 'elder', text: 'Biz papatya takardık, o da yeterdi.' },
    { on: 'miss', who: 'helped', text: 'Rüzgâr aldı onu!' },
    { on: 'miss', who: 'sleepyhead', text: 'Ben olsam yetişemezdim zaten.' },
    { on: 'miss', who: 'grumpy', text: 'Yere düşen de çiçek sayılsa...' },
    { on: 'miss', who: 'cheerful', text: 'Üzülme, sıradaki senin!' },
    { on: 'bee', who: 'helped', text: 'Arı! Arı peşimde!' },
    { on: 'bee', who: 'kid', text: 'Arıdan da hızlısın!' },
    { on: 'bee', who: 'any', text: 'Arı da yarışa katılmak istedi galiba!' },
    { on: 'bee', who: 'glutton', text: 'Arı varsa bal da vardır...' },
    { on: 'late', who: 'rival', text: 'Az kaldı, sepetim doluyor!' },
    { on: 'late', who: 'introvert', text: 'Ben içimden bağırıyorum.' },
    { on: 'golden', who: 'helped', text: 'Altın papatya! İki sayılır!' },
    { on: 'win', who: 'helped', text: 'Sen tuttun, ben kazandım!' },
    { on: 'win', who: 'rival', text: 'Güzel sepetti, helal olsun.' },
    { on: 'win', who: 'cheerful', text: 'Çiçek yağmuru gibiydi!' },
    { on: 'lose', who: 'helped', text: 'Olsun, sepeti tutman bile yetti.' },
    { on: 'lose', who: 'rival', text: 'Seneye rövanş, söz!' },
    { on: 'lose', who: 'grumpy', text: 'Demedim mi, bu rüzgârda zor diye.' },
  ],
};
