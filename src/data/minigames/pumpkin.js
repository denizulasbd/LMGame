// (58.0) Güz, kabak yarışı oyunu: oyuncu hakemdir; kabakları tartar, en ağırını seçer. Görünüşe aldanmamalı: iri olan ağır olmayabilir.
export const PUMPKIN = {
  title: 'Kabak Yarışı',
  hint: { touch: 'Kabağa dokunup tart; en ağırını seçince "Bu en ağırı!" de.', keys: '← → ile kabağı tart, Boşluk ile seç.' },
  mouse: 'Kabağa tıklayıp tart; en ağırını seçince "Bu en ağırı!" de.',
  choose: 'Bu en ağırı!',
  scale: 'Tartı',
  seconds: 28,
  liftSeconds: 0.7,
  sag: [4, 30],      // yayın en az / en çok uzaması (piksel)
  notchAfter: 12,    // bu saniyeden sonra (ya da üç tartıdan sonra) en ağır tartının yeri işaretli kalır
  novelty: ['cat', 'hat', 'mouse'],
  novelHint: { cat: 'Bir kedi kabaklardan birini yastık yapmış.', hat: 'Kabaklardan biri hasır şapka takmış.', mouse: 'Masanın altında bir fare dolaşıyor.' },
  tell: {
    good: (w) => `Tartı yanılmadı: Yılın Kabağı ${w.gen}!`,
    lose: (w, best) => `Seçtiğin ${w.gen} kabağı; ${best.name} nazikçe itiraz etti ama alkışa katıldı.`,
    idle: (w) => `Sen tartıyı seyre dalınca jüri kendisi karar verdi: Yılın Kabağı ${w.gen}.`,
  },
  lines: [
    { on: 'start', who: 'any', text: 'Hakem bey, hakem hanım: buyurun tartın!' },
    { on: 'start', who: 'grumpy', text: 'İri olan ağır olacak diye bir şey yok.' },
    { on: 'start', who: 'cheerful', text: 'Bizimki pazar günü bile büyüdü!' },
    { on: 'heavy', who: 'any', text: 'Dikkat, beline vurur!' },
    { on: 'heavy', who: 'any', text: 'Taşırken iki kez dinlendim.' },
    { on: 'heavy', who: 'any', text: 'İçi dolu dolu, belli mi oluyor?' },
    { on: 'mid', who: 'any', text: 'Orta halli ama gönlü büyük.' },
    { on: 'mid', who: 'any', text: 'Sulayan bilir kıymetini.' },
    { on: 'light', who: 'any', text: 'Küçük ama tatlıdır, söyleyeyim.' },
    { on: 'light', who: 'any', text: 'Rahat taşıdım, yalan yok.' },
    { on: 'late', who: 'any', text: 'Hakem düşündükçe kabak olgunlaşıyor.' },
    { on: 'cat', who: 'any', text: 'O kedi kabağın ağırlığına dahil değil!' },
    { on: 'win', who: 'chosen', text: 'Bizim kabak! Bu akşam çorba benden.' },
    { on: 'win', who: 'any', text: 'Alkışlar Yılın Kabağı\'na!' },
    { on: 'right', who: 'any', text: 'Hakemin eli tartı gibiymiş.' },
    { on: 'protest', who: 'best', text: 'Benimki daha ağırdı ama canın sağ olsun.' },
    { on: 'protest', who: 'best', text: 'Bir daha elle bakar mısın? Neyse, kutlarım.' },
  ],
};
