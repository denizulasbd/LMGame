// (54.0) Yaz: Güneş ve Nehir Panayırı (kıyıda, çeşmede ya da Altın Çağ'da "Yaz Güneşi Şenliği"). Halat çekme, horon, gün batımında fener anı.
// Perdelerin işi: src/systems/scenes/{fishing,tug,lantern,horon}.js. Alanların anlamı data/festivalScenes.js'te.
const GATHER = { key: 'sunGather', stage: 'gather' };
const TUG = { key: 'tug', stage: 'tug', contest: true };
const LANTERN = { key: 'lantern', stage: 'lantern', calm: true, solemn: true };
const HORON = { key: 'horon', stage: 'horon', farewell: true };

export const SUMMER = {
  scenes: {
    // Su kıyısında (15:00 - gece yarısı): beş perde; fener anı 18:50 - 20:20 arası, tam gün batımında
    sunShore: {
      family: 'sun', big: true, memory: "Güneş ve Nehir Panayırı'nda",
      acts: [{ ...GATHER, share: 0.11 }, { key: 'fishing', stage: 'fishing', share: 0.12 }, { ...TUG, share: 0.2 }, { ...LANTERN, share: 0.17 }, { ...HORON, share: 0.4 }],
    },
    // Aynı şenlik kıyıda yer yoksa meydanda: balık yarışı yok
    sun: {
      family: 'sun', big: true, memory: "Güneş ve Nehir Panayırı'nda",
      acts: [{ ...GATHER, share: 0.14 }, { ...TUG, share: 0.26 }, { ...LANTERN, share: 0.18 }, { ...HORON, share: 0.42 }],
    },
    // Panayır (18:00 - 22:00)
    sunFair: {
      family: 'sun', big: true, memory: "Yaz Güneşi Şenliği'nde",
      acts: [{ ...GATHER, share: 0.12 }, { ...TUG, share: 0.28 }, { ...LANTERN, share: 0.2 }, { ...HORON, share: 0.4 }],
    },
  },

  rules: {
    // Halat: side takımdaki en çok kişi, step iki kişinin arası (piksel), gap ortadaki boşluk; ready: çekişme, finish: sonuç (perdenin payı)
    tug: {
      side: [1, 8], step: 13, gap: 12, joinUntil: 0.3, ready: 0.26, arrive: 0.8, finish: 0.72, swing: [10, 4], fallSeconds: 2.6, drag: 14,
      // Güç: yaş, enerji, keyif, huy ve bedenle yapılan meslekler (kademe başına)
      power: { base: 10, child: -6, youth: 1, elder: -5, energy: 0.06, fun: 0.02, traits: { hardworking: 3, ambitious: 2, natureLover: 1, sleepyhead: -3, glutton: 2 }, skills: { woodcutting: 2, masonry: 2, mining: 2, building: 1.5, farming: 1, husbandry: 1 } },
    },
    // Balık: turnMinutes'te bir sıradaki olta çeker
    fishing: { rods: [2, 8], turnMinutes: 5, base: 2, skill: 3, traits: { natureLover: 2, introvert: 2, hardworking: 1, cheerful: 0, sleepyhead: 1 }, big: 7 },
    lantern: { quiet: [0.25, 0.85], float: 0.45, floats: 7, near: 5 },
    horon: { step: 12, sway: 4, leadText: true },
  },

  gestures: {
    sunGather: { own: ['wave', 'fan', 'laugh', 'bend', 'cheer', 'splash'], front: ['fan', 'wave', 'laugh', 'fan', 'wave'], decorate: ['bend', 'wave', 'bend'], kids: ['splash', 'splash', 'cheer'] },
    fishing: { own: ['clap', 'cheer', 'fan', 'wave'], crowd: ['clap', 'fan', 'clap', 'wave'] },
    tug: { own: ['pull', 'strain', 'grip', 'clap', 'cheer', 'laugh', 'tumble', 'sitlaugh'], crowd: ['cheer', 'clap', 'cheer'], referee: ['wave', 'clap'] },
    lantern: { own: ['lantern'] },
    horon: { own: ['horon', 'wave'] },
  },

  labels: {
    sunGather: { front: 'Yelpazesini sallayıp gelenleri karşılıyor', decorate: 'Flamaları geriyor', table: 'Karpuzun başından ayrılmıyor', kids: 'Suyu sıçratıp kaçıyor' },
    fishing: { wait: 'Oltasını atmış, sırasını bekliyor', pull: 'Olta çekiyor!', crowd: 'Balık yarışını izliyor', table: 'Balıklar kızarsın diye bekliyor' },
    tug: { ready: 'İpin başında, avuçlarını ovuşturuyor', pull: 'İpe bütün gücüyle asılıyor', down: 'Yerde, gülmekten kalkamıyor', won: 'İpi kazandı, zıplıyor', crowd: 'Halat çekmeyi bağıra çağıra izliyor', referee: 'Halatın hakemi', star: 'Halat Pehlivanı seçildi, pazılarını gösteriyor', cheer: '{name} için tezahürat yapıyor', table: 'Halata bakıp karpuz yiyor' },
    lantern: { lantern: 'Elinde feneriyle suya bakıyor', still: 'Feneriyle suya bakıyor, birini düşünüyor' },
    horon: { ring: 'Omuz omuza horon tepiyor', lead: 'Horonun komutunu veriyor', table: 'Horona bakıp atıştırıyor' },
  },

  // Sözler: who = söyleyenin huyu / o anki rolü (bkz. data/festivalScenes.js)
  lines: {
    sunGather: [
      { who: 'cheerful', text: 'Güneş bugün bizim için açmış!' },
      { who: 'any', text: 'Yelpazeni ödünç alsam?' },
      { who: 'grumpy', text: 'Sıcak. Kalabalık. Bir de sıcak.' },
      { who: 'introvert', text: 'Gölge olan taraf benim.' },
      { who: 'glutton', text: 'Karpuzu kim kesiyor?' },
      { who: 'elder', text: 'Biz bu suda yüzerdik, sazanlar şahit.' },
      { who: 'kid', text: 'Islandın! Islandın!' },
      { who: 'lover', text: '{name}, güneş yüzüne vurmuş.' },
      { who: 'sad', text: 'Biraz su sesi iyi gelir belki.' },
    ],
    fishing: [
      { who: 'angler', text: 'Şşşt... Geliyor.' },
      { who: 'angler', text: 'Bu bot değil, vallahi balık!' },
      { who: 'elder', text: 'Balık acele edeni sevmez.' },
      { who: 'kid', text: 'Benimki kaçtı ama kocamandı!' },
      { who: 'glutton', text: 'Tavayı ısıtayım mı?' },
      { who: 'grumpy', text: 'Balık da benden kaçıyor.' },
      { who: 'introvert', text: 'İşte benim sporum.' },
      { who: 'any', text: 'Şu kadar vardı, inan şu kadar!' },
    ],
    tug: [
      { who: 'puller', text: 'Asıl! Asıl! Bırakma!' },
      { who: 'puller', text: 'Topuklar yere, çocuklar!' },
      { who: 'kid', text: 'Çek çek çek çek!' },
      { who: 'elder', text: 'İp eski ama ben daha eskiyim.' },
      { who: 'grumpy', text: 'İki taraf da bağırmadan çekemiyor.' },
      { who: 'cheerful', text: 'Kim kazanırsa ona sarılacağım!' },
      { who: 'introvert', text: 'İçimden çekiyorum, sayılır mı?' },
      { who: 'glutton', text: 'Kaybeden karpuzu taşısın.' },
      { who: 'down', text: 'Yer de serinmiş, kalkmıyorum!', after: true },
      { who: 'star', text: 'Bütün sır kahvaltıda.', after: true },
    ],
    lantern: [
      { who: 'elder', text: 'Su, ışığı hiç unutmaz.' },
      { who: 'lover', text: '{name}, bizimkiler yan yana.' },
      { who: 'kid', text: 'Fenerim uyumasın diye üflemedim.' },
      { who: 'introvert', text: 'Keşke hep böyle sessiz olsa.' },
      { who: 'grumpy', text: '...Güzelmiş.' },
      { who: 'mourner', text: 'Bu ışık senin için.' },
      { who: 'any', text: 'Bir dilek tuttum, söylemem.', after: true },
      { who: 'cheerful', text: 'Hadi, şimdi horon!', after: true },
    ],
    horon: [
      { who: 'lead', text: 'Alaşağı! Hep birlikte!' },
      { who: 'lead', text: 'Kalk yukarı, dik dur!' },
      { who: 'any', text: 'Dizlerim benden hızlı!' },
      { who: 'grumpy', text: 'Yavaş tepin, toz oldu.' },
      { who: 'elder', text: 'Ben çöksem kalkamam, siz çökün.' },
      { who: 'kid', text: 'Daha hızlı! Daha hızlı!' },
      { who: 'introvert', text: 'Bu sıraya kimse sığmaz zaten.' },
      { who: 'glutton', text: 'Karpuz midemde horon tepiyor.' },
      { who: 'cheerful', text: 'Omuz ver omuz!' },
      { who: 'any', text: 'Yarın kimse merdiven çıkamaz.', after: true },
    ],
  },

  memories: { star: 'Halat Pehlivanı seçildi', lead: 'horonun başını çekti', score: 'halat çekerken yere devrilip güldü', fish: 'oltayla {n} balık tuttu' },
  star: {
    title: 'Halat Pehlivanı', names: 't', crown: 'sunCrown', icon: 'sunfair',
    journal: (name) => `Halat çekmede ip ${name} tarafında kaldı; bu yılın Halat Pehlivanı o`,
    toast: (name) => `Bu yılın Halat Pehlivanı: ${name}!`,
  },
};
