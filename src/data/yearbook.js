// (52) Kasaba Yıllığı: sayılar ve metinler. Saf hesaplar src/systems/Yearbook.js'te, olayları dinleyen src/systems/YearbookSystem.js'te.
// Yıl içindeki sayıların çoğu zaten tutulan sayaçların (state.stats, petitions, crisis...) yıl başındaki değerinden farkıdır (COUNTERS);
// yalnızca hiçbir yerde sayılmayanlar (yeni gelen, fırtına, kıtlık ve ayaz günü) yıllığın kendi sayacındadır.
import { genitive } from '../utils/turkish.js';
import { starLine } from './festivalScenes.js'; // (53, 54)

export const YEARBOOK = {
  detailedYears: 12, // ayrıntılı saklanan son yıl sayısı; daha eskiler tek satırlık özete iner
  maxNames: 3, // sayfada adı yazılan en çok kişi (doğan, evlenen, vefat eden için ayrı ayrı)
  maxLines: 6, // sayfadaki kısa satır sınırı
  cardHour: 12, // yılın ilk günü hikâye kartının saati (Yılın Piyasası bildirimi 08:00'dedir; ikisi üst üste binmez)
  cardDays: 7, // kart açılmadan beklerse en çok bu kadar gün durur (dilek seçme süresiyle aynı)
  lineChars: 160, // tek satırlık eski yıl özetinin üst sınırı
};

// "Yılın yüzü" kuralı: sakinin o yılki izlerinin puanı toplanır, en yüksek puanlı seçilir. Eşitlikte kasabaya önce gelen (küçük kimlik).
// Geçen yılın yüzü seçilmez. Kasabadan ayrılan seçilmez; vefat eden ve çocuklar seçilebilir. cap: aynı izin sayıldığı en çok kez.
export const FACE_POINTS = {
  grandmaster: { points: 5, cap: 1, name: 'başusta oldu' },
  graduated: { points: 5, cap: 1, name: 'Darülfünun mezunu' },
  venerable: { points: 4, cap: 1, name: 'Saygın Büyük oldu' },
  grown: { points: 4, cap: 1, name: 'büyüdü' },
  wed: { points: 3, cap: 1, name: 'evlendi' },
  art: { points: 3, cap: 2, name: 'usta işi eser' },
  heirloom: { points: 3, cap: 1, name: 'yadigâr devri' },
  died: { points: 3, cap: 1, name: 'vefat' },
  parent: { points: 2, cap: 2, name: 'evladı oldu' },
  born: { points: 2, cap: 1, name: 'dünyaya geldi' },
  voyage: { points: 2, cap: 2, name: 'keşif seferi' },
  petition: { points: 2, cap: 1, name: 'dilekçesi karşılandı' },
  rescue: { points: 1, cap: 3, name: 'yangın söndürdü' },
};

export const FACE_TEXT = {
  grandmaster: (n) => `${n} çıraklıktan başustalığa yükseldi; şimdi herkes işini ona soruyor.`,
  graduated: (n) => `${n} Darülfünun'u bitirdi, diplomasını önce fırıncıya gösterdi.`,
  venerable: (n) => `${n} Saygın Büyük oldu; çardaktaki en iyi yer artık onun.`,
  grown: (n) => `${n} bu yıl büyüdü; eski pabuçları sıradaki miniği bekliyor.`,
  wed: (n) => `${n} bu yıl evlendi; kasaba düğünün oyun havasını hâlâ mırıldanıyor.`,
  art: (n, k) => (k > 1 ? `${genitive(n)} tezgâhından bu yıl ${k} usta işi eser çıktı; elleri dert görmesin.` : `${genitive(n)} tezgâhından usta işi bir eser çıktı; elleri dert görmesin.`),
  heirloom: (n) => `${n} aile yadigârını yeni sahibine kendi eliyle verdi.`,
  parent: (n, k) => (k > 1 ? `${n} bu yıl ${k} kez beşik salladı; uykusuz ama gururlu.` : `${n} bu yıl kucağına evladını aldı; uykusuz ama gururlu.`),
  born: (n) => `${n} bu yıl dünyaya geldi, gelir gelmez kasabanın gözbebeği oldu.`,
  voyage: (n) => `${n} uzak yollara gidip döndü; hikâyeleri handa hâlâ anlatılıyor.`,
  petition: (n) => `${n} bir dilekçe yazdı, sözü yerini buldu.`,
  rescue: (n) => `Yangında kovayı ilk kapanlardan biri ${n} oldu.`,
  quiet: (n) => `${n} sessizce çalıştı, kimseyi üzmedi; kasabayı böyleleri ayakta tutar.`,
  // Vefat eden sakin saygıyla anılır; arkasından bıraktığı iz varsa eklenir
  gone: (n, age) => `${n} bu yıl${age ? ` ${age} yaşında` : ''} aramızdan ayrıldı; adı iyilikle anılıyor.`,
  goneTrace: {
    grandmaster: 'Ustalığı yetiştirdiklerinde yaşıyor.',
    venerable: 'Öğütleri hâlâ kulaklarda.',
    art: 'Eserleri kasabaya yadigâr kaldı.',
    heirloom: 'Yadigârı emin ellerde.',
    parent: 'Evlatları adını yaşatıyor.',
    wed: 'Düğününün neşesi de unutulmadı.',
  },
};

// Sayfanın ilk cümlesi: koşulu tutan en ağır konu; art arda iki yıl aynı konu seçilmez, başka konu yoksa öteki kalıp. c: yılın sayıları.
export const OPENINGS = [
  { key: 'tier', when: (y) => y.tier, text: [(y, t) => `${t.town} bu yıl boy attı: artık ${t.tier}.`, (y, t) => `Tabelayı değiştirdik; burası artık ${t.tier}.`] },
  { key: 'hard', when: (y) => (y.c.fam ?? 0) >= 2 || (y.c.cold ?? 0) >= 2 || (y.c.burn ?? 0) + (y.c.raid ?? 0) - (y.c.rep ?? 0) >= 3, text: [() => 'Kolay bir yıl değildi ama kimse kimsenin elini bırakmadı.', () => 'Bu yıl bizi biraz yordu; çorbayı paylaşınca geçti.'] },
  { key: 'births', when: (y) => (y.c.born ?? 0) >= 3, text: [(y) => `Yılın sesi bebek ağlamasıydı: ${y.c.born} yeni minik.`, (y) => `Beşikler boş durmadı; ${y.c.born} bebek geldi.`] },
  { key: 'weddings', when: (y) => (y.c.wed ?? 0) >= 2, text: [(y) => `Davulcu bu yıl hiç dinlenemedi: ${y.c.wed} düğün oldu.`, (y) => `${y.c.wed} düğün, bitmeyen pilav; bu yıl böyle geçti.`] },
  { key: 'arrivals', when: (y) => (y.c.in ?? 0) >= 4, text: [(y) => `Kapımız bu yıl çok çalındı: ${y.c.in} yeni komşu.`, (y) => `${y.c.in} yeni komşu geldi; selamlaşmak bile vakit alıyor.`] },
  { key: 'builders', when: (y) => (y.c.built ?? 0) >= 8, text: [() => 'Çekiç sesi bu yıl hiç eksik olmadı.', () => 'Bir yandan yaşadık, bir yandan kurduk.'] },
  { key: 'art', when: (y) => (y.c.art ?? 0) >= 2, text: [() => 'Ustaların eli bu yıl pek açıktı.', () => 'Vitrine sığmayan bir yıldı.'] },
  { key: 'calm', when: () => true, text: [() => 'Sakin bir yıldı; çay da sohbet de demini aldı.', () => 'Büyük olay olmadı; en güzeli de buydu.'] },
];

// İkinci cümle (varsa): yılın gölgesi ya da öteki yüzü. Son cümle: refahın yıl içindeki gidişi. Tek ve çift yılda öteki kalıp.
export const MIDDLES = [
  { key: 'died', when: (y) => (y.c.died ?? 0) > 0, text: [(y) => (y.c.died === 1 ? 'Bir sakinimizi uğurladık; yeri hep belli.' : `${y.c.died} sakinimizi uğurladık; yerleri hep belli.`), () => 'Aramızdan ayrılanları sevgiyle andık.'] },
  { key: 'famine', when: (y) => (y.c.fam ?? 0) > 0, text: [() => 'Kilerin dibini gördüğümüz günler oldu.', () => 'Çorbaya biraz fazla su kattığımız günler oldu.'] },
  { key: 'raid', when: (y) => (y.c.rep ?? 0) > 0, text: [() => 'Haydutlar geldi, bekçileri görünce geldikleri yoldan döndü.', () => 'Haydutlara yine geldikleri yolu gösterdik.'] },
  { key: 'fire', when: (y) => (y.c.fire ?? 0) > 0, text: [() => 'Yangın çıktı, kovalar elden ele dolaştı.', () => 'Ateşle biraz fazla yakınlaştık ama kovalarımız hazırdı.'] },
  { key: 'wedding', when: (y) => y.c.wed === 1, text: [() => 'Bir düğün de sığdırdık araya.', () => 'Bir çiftimiz evlendi, hepimiz oynadık.'] },
];
export const ENDINGS = {
  delta: 5, // refahın yıl başı / yıl sonu farkı bu puanı geçerse "iyileşti" / "yoruldu"
  up: ['Yıl sonunda yüzler, yıl başındakinden daha çok gülüyordu.', 'Kasaba yılı başladığından daha neşeli kapattı.'],
  down: ['Yıl sonunda biraz yorgunduk; yeni yıl iyi gelir.', 'Yılı biraz buruk kapattık, yenisine umutla baktık.'],
  high: ['Kasabanın keyfi yıl boyu yerindeydi.', 'Şikâyet eden pek çıkmadı, ona da çay ısmarladık.'],
  low: ['Gönül almak yeni yılın işi olsun.', 'Yapılacak çok iş, sarılacak çok komşu var.'],
  highAt: 70,
};

const list = (names, n) => (names?.length ? `: ${names.join(', ')}${n > names.length ? '...' : ''}` : '');
// Kısa satırlar: yalnızca olanlar yazılır, sırayla ilk YEARBOOK.maxLines tanesi. Boş metin satır olmaz.
export const LINES = [
  { icon: 'heart', text: (y) => join([y.c.born && `${y.c.born} bebek doğdu${list(y.names?.b, y.c.born)}`]) },
  { icon: 'ring', text: (y) => join([y.c.wed && `${y.c.wed} çift evlendi${list(y.names?.w, y.c.wed)}`]) },
  { icon: 'blossom', text: (y) => starLine(y.names) }, // (53, 54) şenliklerin galipleri
  { icon: 'sparkle', text: (y) => (y.names?.o?.length ? `Sen de katıldın: ${y.names.o.join(', ')}` : '') }, // (58.0)
  { icon: 'map', text: (y) => join((y.names?.e ?? []).slice(-2)) }, // (57) kararlar ve günler sonraki dönüşleri
  { icon: 'candle', text: (y) => join([y.c.died && `${y.c.died} sakinimizi uğurladık${list(y.names?.d, y.c.died)}`]) },
  { icon: 'people', text: (y) => join([y.c.in && `${y.c.in} yeni komşu geldi`, y.c.left && `${y.c.left} kişi ayrıldı`]) },
  { icon: 'hammer', text: (y) => join([y.c.built && `${y.c.built} yapı ve süs tamamlandı`, y.c.art && `${y.c.art} usta işi eser çıktı`]) },
  { icon: 'scroll', text: (y) => join([y.c.ok && `${y.c.ok} dilekçe karşılandı`, y.c.no && `${y.c.no} dilekçe reddedildi`, y.c.exp && `${y.c.exp} dilekçe yanıtsız kaldı`]) },
  { icon: 'shield', text: (y) => join([y.c.fire && `${y.c.fire} yangın`, y.c.raid && `${y.c.raid} baskın`, y.c.storm && `${y.c.storm} fırtına`, y.c.fam && `${y.c.fam} kıtlık günü`, y.c.cold && `${y.c.cold} ayaz günü`], ' atlatıldı') },
];
function join(parts, tail = '') {
  const on = parts.filter(Boolean);
  return on.length ? `${on.join(' · ')}${tail}` : '';
}

export const YEARBOOK_TEXT = {
  tab: 'Yıllık',
  title: (town, y) => `${town} · ${y}. Yıl`,
  card: (y) => `${y}. Yıl geride kaldı. Yıllığa bak.`,
  cardAction: 'Yıllığı aç',
  journal: (y) => `${y}. Yıl geride kaldı; Kasaba Yıllığı'na yeni bir sayfa eklendi`,
  partial: (day) => `Bu yıl kayıtlar yılın ortasında tutulmaya başlandı (Gün ${day}); öncesi burada yazmaz.`,
  days: (a, b) => `Gün ${a} – Gün ${b}`,
  face: 'Yılın yüzü',
  faceRule: (list, total) => `${total} iz puanı: ${list}`,
  population: 'Nüfus',
  welfare: 'Refah',
  popRange: (a, b) => (a === b ? `${b} sakin` : `${a} → ${b} sakin`),
  welfareRange: (hi, lo) => (hi[0] === lo[0] ? `yıl boyu %${hi[0]}` : `en yüksek %${hi[0]} (Gün ${hi[1]}) · en düşük %${lo[0]} (Gün ${lo[1]})`),
  prev: 'Önceki yıl',
  next: 'Sonraki yıl',
  current: (y) => `${y}. Yıl sürüyor`,
  currentEmpty: 'Bu yılın sayfası daha yazılmadı; yıl bitince burada olacak.',
  daysLeft: (n) => `Yeni yıla ${n} gün var.`,
  oldNote: 'Çok eski yıllar yıllığın arka sayfalarında tek satırla durur.',
  // Tek satırlık eski yıl özeti
  old: (y) => [
    `nüfus ${y.cp?.[0] ?? y.pop[0]} → ${y.pop[1]}`,
    y.c.born && `${y.c.born} doğum`,
    y.c.wed && `${y.c.wed} düğün`,
    y.c.died && `${y.c.died} vefat`,
    y.face && `yılın yüzü ${y.face.n}`,
  ].filter(Boolean).join(' · '),
};
