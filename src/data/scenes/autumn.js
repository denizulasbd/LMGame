// (54.1) Güz: Büyük Hasat Bayramı / Hasat Bayramı. "Yılın Kabağı", harman dansı, uzun sofra.
// Perdelerin işi: src/systems/scenes/{pumpkin,harman,feast}.js. Alanların anlamı data/festivalScenes.js'te.
import { genitive } from '../../utils/turkish.js';

const GATHER = { key: 'harvestGather', stage: 'gather' };
const PUMPKIN = { key: 'pumpkin', stage: 'pumpkin', contest: true };
const HARMAN = { key: 'harman', stage: 'harman' };
const FEAST = { key: 'feast', stage: 'feast', calm: true, farewell: true };

export const AUTUMN = {
  scenes: {
    harvest: {
      family: 'harvest', big: true, memory: "Büyük Hasat Bayramı'nda",
      acts: [{ ...GATHER, share: 0.12 }, { ...PUMPKIN, share: 0.24 }, { ...HARMAN, share: 0.32 }, { ...FEAST, share: 0.32 }],
    },
    harvestFair: {
      family: 'harvest', big: true, memory: "Hasat Bayramı'nda",
      acts: [{ ...GATHER, share: 0.11 }, { ...PUMPKIN, share: 0.28 }, { ...HARMAN, share: 0.31 }, { ...FEAST, share: 0.3 }],
    },
  },

  rules: {
    // Kabak: masaya dizenler (en az / en çok); place: kabaklar bu paya kadar masaya konur; judge: bilgenin dolaştığı aralık; finish: seçim
    pumpkin: {
      growers: [4, 8], joinUntil: 0.35, place: 0.4, judge: [0.42, 0.72], finish: 0.76, from: 5,
      size: { base: 10, farming: 6, minutes: 0.002, garden: 3, energy: 0.03, harvest: 8, traits: { hardworking: 4, natureLover: 3, ambitious: 1, sleepyhead: -3, glutton: -1 } },
    },
    // Harman: ortadaki gösteri en az bu kadar oyun dakikası ve gerçek saniye sürer
    harman: { showMinutes: 14, showSeconds: 2.4, center: 1 },
    // Sofra: speech bilgenin sözü, silence o yıl vefat edenler için susulan an, toasts hep birlikte kadeh kaldırılan anlar (perdenin payı)
    feast: { speech: [0.24, 0.4], silence: [0.5, 0.6], toasts: [[0.4, 0.5], [0.72, 0.78], [0.86, 0.92]], strip: [2, 12] },
    leaves: { jumpSeconds: 0.9 },
  },

  gestures: {
    harvestGather: { own: ['wave', 'bend', 'hold', 'laugh', 'cheer', 'sip'], front: ['wave', 'sip', 'laugh', 'bend', 'sip'], decorate: ['bend', 'bend', 'wave'], kids: ['cheer', 'laugh'] },
    pumpkin: { own: ['carry', 'duo', 'clap', 'cheer', 'think', 'hold', 'laugh', 'wave'], crowd: ['clap', 'laugh', 'clap', 'think'], grower: ['laugh', 'wave', 'think', 'clap'], referee: ['think'] },
    harman: { own: ['stomp', 'solo', 'cheer'] },
    feast: { own: ['toast', 'sip', 'laugh', 'bow', 'hold', 'wave', 'clap'] },
  },

  labels: {
    harvestGather: { front: 'Elma şırasıyla gelenleri karşılıyor', decorate: 'Hasat sepetini dolduruyor', table: 'Sofranın yerini önceden ayırttı', kids: 'Yaprak yığınına atlıyor' },
    pumpkin: { carry: 'Kabağını masaya taşıyor', heavy: '{name} ile koca kabağı taşıyor', grower: 'Kabağının başında, hiç heyecanlı değil', referee: 'Kabakları tek tek inceliyor', crowd: 'Kabaklara bakıp fikir yürütüyor', star: 'Kabağı yılın kabağı seçildi', cheer: '{name} için alkış tutuyor', table: 'Bu kabaktan kaç tatlı çıkar, hesaplıyor' },
    harman: { stomp: 'Harmanda ayak vurup el çırpıyor', solo: 'Harmanın ortasında hünerini gösteriyor', table: 'Bir yandan yiyip bir yandan tempo tutuyor' },
    feast: { seat: 'Uzun sofrada yan yana', stand: 'Kadehi elinde, sofranın başında', speaker: 'Sofrada kısa bir söz söylüyor', listen: 'Sözü dinliyor', toast: 'Kadeh kaldırıyor', silence: 'Bir an sessizce duruyor', eat: 'Sofradan ayrılamıyor' },
  },

  lines: {
    harvestGather: [
      { who: 'cheerful', text: 'Ambar dolu, yüzler gülüyor!' },
      { who: 'any', text: 'Bu şıradan bir testi daha var mı?' },
      { who: 'grumpy', text: 'Yaprakları ben süpürmem.' },
      { who: 'introvert', text: 'Fıçının arkası pek rahat.' },
      { who: 'glutton', text: 'Sofra kaçta? Hayır, tam kaçta?' },
      { who: 'elder', text: 'Hasat iyi olunca dizim ağrımaz.' },
      { who: 'kid', text: 'Yığına en yüksekten ben atlarım!' },
      { who: 'lover', text: '{name}, saçında yaprak var. Kalsın.' },
      { who: 'sad', text: 'Güz bana biraz erken geldi.' },
    ],
    pumpkin: [
      { who: 'grower', text: 'Her sabah ona günaydın dedim.' },
      { who: 'grower', text: 'Büyük değil, iri kemikli.' },
      { who: 'referee', text: 'Hmm... Bunun duruşu güzel.' },
      { who: 'referee', text: 'Acele yok. Kabak acele sevmez.' },
      { who: 'kid', text: 'İçine girebilir miyim?' },
      { who: 'grumpy', text: 'Benimki daha büyüktü. Yedik.' },
      { who: 'glutton', text: 'Ben tatlısına oy veriyorum.' },
      { who: 'introvert', text: 'Şu küçük kabak bana benziyor.' },
      { who: 'any', text: 'Taşıyana da ödül verilsin!' },
      { who: 'star', text: 'Ona söyledim, gözleri doldu.', after: true },
    ],
    harman: [
      { who: 'solo', text: 'Açılın, ayağım geliyor!' },
      { who: 'solo', text: 'Bunu dedemden öğrendim!' },
      { who: 'any', text: 'Vur ayağını, toprak duysun!' },
      { who: 'grumpy', text: 'Yer sallanıyor. Hoşuma gitmedi değil.' },
      { who: 'elder', text: 'O dönüşü ben icat ettim.' },
      { who: 'kid', text: 'Sıra bende, sıra bende!' },
      { who: 'introvert', text: 'Ortaya çıkmam, tempom sağlam.' },
      { who: 'glutton', text: 'Ne kadar oynarsak o kadar yeriz.' },
      { who: 'cheerful', text: 'Sıradaki kim? Utanmak yok!' },
    ],
    feast: [
      { who: 'speaker', text: 'Bu sofra kimin? Hepimizin.', now: true },
      { who: 'speaker', text: 'Toprak verdi, biz de paylaşalım.', now: true },
      { who: 'memorial', text: 'Aramızda olmayanlara...', now: true },
      { who: 'glutton', text: 'Ben buradan kalkmam artık.' },
      { who: 'kid', text: 'Kadehimde süt var, sayılır mı?' },
      { who: 'grumpy', text: 'Tuzu az. Bir tabak daha ver.' },
      { who: 'introvert', text: 'Yan yana susmak da güzel.' },
      { who: 'lover', text: '{name}, son lokma senin.' },
      { who: 'cheerful', text: 'Şerefe! Bir de şuna şerefe!' },
      { who: 'any', text: 'Kış gelsin, kilerimiz hazır!', after: true },
    ],
  },

  memories: { star: 'kabağı yılın kabağı seçildi', lead: 'harmanın ortasında oynadı', score: 'kabağını masaya kendi taşıdı' },
  star: {
    title: 'Yılın Kabağı', names: 'h', crown: 'wheatCrown', icon: 'harvest',
    journal: (name) => `Yılın Kabağı ${genitive(name)} bahçesinden çıktı; kabak hâlâ masada, kimse kesmeye kıyamıyor`,
    toast: (name) => `Yılın Kabağı ${genitive(name)} bahçesinden!`,
  },
};
