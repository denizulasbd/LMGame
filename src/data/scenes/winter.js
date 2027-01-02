// (54.2) Kış: Işıklar Gecesi ve Kardan Adam Şöleni / Kış Dönümü Ateşi. Kardan adam, kartopu, fener alayı, ateş başında dostluk halkası.
// Perdelerin işi: src/systems/scenes/{snowman,snowball,parade,fireside}.js. Alanların anlamı data/festivalScenes.js'te.
const SNOWMAN = { key: 'snowman', stage: 'snowman', calm: true };
const SNOWBALL = { key: 'snowball', stage: 'snowball', contest: true };
const PARADE = { key: 'parade', stage: 'parade', calm: true, solemn: true };
const FIRESIDE = { key: 'fireside', stage: 'fireside', calm: true, farewell: true };

export const WINTER = {
  scenes: {
    lights: {
      family: 'lights', big: true, memory: "Işıklar Gecesi'nde",
      acts: [{ ...SNOWMAN, share: 0.22 }, { ...SNOWBALL, share: 0.18 }, { ...PARADE, share: 0.24 }, { ...FIRESIDE, share: 0.36 }],
    },
    lightsFair: {
      family: 'lights', big: true, memory: "Kış Dönümü Ateşi'nde",
      acts: [{ ...SNOWMAN, share: 0.22 }, { ...SNOWBALL, share: 0.24 }, { ...PARADE, share: 0.22 }, { ...FIRESIDE, share: 0.32 }],
    },
  },

  rules: {
    // Kardan adam: üç top; start: yuvarlanmaya başladığı, by: en geç yerine konduğu pay; hat: havuç ve şapka
    snowman: { start: [0.06, 0.26, 0.48], by: [0.46, 0.66, 0.84], hat: 0.9, rollers: 2, from: [4, 9], speed: 0.8 },
    // Kartopu: side takımdaki en çok kişi, apart siperlerin ortadan uzaklığı (karo); throwSeconds: iki atış arası, flight: topun havada kalışı
    snowball: { side: [2, 7], apart: [2, 5], rows: 4, joinUntil: 0.35, ready: 0.16, finish: 0.76, throwSeconds: 2.1, flight: 0.5, hitSeconds: 1.1, missEvery: 3, elderFrom: 0.5, skill: { base: 1, child: 3, youth: 2, energy: 0.03, traits: { cheerful: 1, socialButterfly: 1, ambitious: 2, sleepyhead: -2 } } },
    hide: { hiders: [1, 8], count: 0.2, seek: [0.25, 0.75] },
    // Fener alayı: gather toplanma, home: ateş başına dönüş (perdenin payı); pace: oyun dakikasında piksel; gap iki kişinin arası
    parade: { gather: 0.2, home: 0.95, pace: 12, gap: [9, 15], tiles: [18, 90] },
    fireside: { tale: [0.3, 0.82], listeners: 6, lean: 3, near: 1.6 },
  },

  gestures: {
    snowman: { own: ['roll', 'bend', 'clap', 'adorn', 'cheer', 'laugh', 'duo'], front: ['bend', 'clap', 'bend', 'laugh'] },
    snowball: { own: ['throw', 'windup', 'toss', 'brush', 'bend', 'laugh', 'clap', 'cheer', 'peek'], crowd: ['cheer', 'laugh', 'clap'], referee: ['wave', 'clap'] },
    parade: { own: ['lantern', 'lampwalk'] },
    fireside: { own: ['sway', 'snugL', 'snugR', 'wave', 'clap'] },
  },

  labels: {
    snowman: { roll: 'Kar topunu yuvarlıyor, top ondan büyük', wait: 'Topunu dikmek için sırasını bekliyor', hat: 'Kardan adama havuç ve şapka takıyor', front: 'Kardan adama kar yetiştiriyor', done: 'Kardan adamı gururla seyrediyor' },
    snowball: { throw: 'Siperin arkasından kartopu atıyor', hit: 'Kartopu yedi, üstünü silkeliyor', crowd: 'Kartopu savaşını güvenli yerden izliyor', referee: 'Kartopunda hakemlik yapıyor', oops: 'Hakem ama eli kartopuna kaydı', star: 'Kartopu Ustası seçildi', cheer: '{name} için tezahürat yapıyor', table: 'Kartopunu değil çorbayı seçti', peace: '{name} ile el sıkışıyor', hide: 'Saklandı, nefesini tutuyor', seek: 'Saklananları arıyor', count: 'Gözlerini kapamış sayıyor' },
    parade: { walk: 'Fener alayında yürüyor', wait: 'Fener alayı için sıraya giriyor', still: 'Feneriyle alayda sessizce yürüyor' },
    fireside: { sway: 'Ateşin başında omuz omuza sallanıyor', pair: '{name} ile ateşin başında', teller: 'Ateşin başında masal anlatıyor', listen: 'Masalı ağzı açık dinliyor' },
  },

  lines: {
    snowman: [
      { who: 'roller', text: 'Yol verin, göbek geliyor!' },
      { who: 'kid', text: 'Adı Kartopu Bey olsun!' },
      { who: 'elder', text: 'Boynunu sıkı sarın, üşür.' },
      { who: 'grumpy', text: 'Kardan adam bile benden neşeli.' },
      { who: 'glutton', text: 'Havucu ben yemedim. Isırdım.' },
      { who: 'introvert', text: 'Sessiz adam, iyi anlaşırız.' },
      { who: 'cheerful', text: 'Şapkası da oldu mu, tamamdır!' },
      { who: 'lover', text: '{name}, ellerin buz gibi.' },
      { who: 'any', text: 'Biraz yamuk ama tıpkı bizim gibi.', after: true },
    ],
    snowball: [
      { who: 'thrower', text: 'Bu senin için, sıcacık!' },
      { who: 'thrower', text: 'Siper alın, yağıyor!' },
      { who: 'hit', text: 'Ense! Enseme kaçtı!' },
      { who: 'referee', text: 'Elim kaydı. Hakem masumdur.', now: true },
      { who: 'kid', text: 'Bin tane daha yaparım!' },
      { who: 'grumpy', text: 'Bana atanı gördüm. Yazdım.' },
      { who: 'glutton', text: 'Tadı da fena değilmiş.' },
      { who: 'introvert', text: 'Buraya kadar gelmez, değil mi?' },
      { who: 'peace', text: 'Kartopu bitti. Küslük de bitsin mi?', now: true },
      { who: 'star', text: 'Kolum yoruldu, gururum yorulmadı.', after: true },
    ],
    hide: [
      { who: 'seeker', text: 'Yirmi! Önüm arkam sağım solum!' },
      { who: 'kid', text: 'Beni kimse bulamaz. Hapşu!' },
      { who: 'elder', text: 'Ben görmedim. Ağacın arkasını hiç.' },
      { who: 'any', text: 'Şu ağaç kıkırdıyor sanki.' },
      { who: 'cheerful', text: 'Büyükler de oynasa ya!' },
      { who: 'grumpy', text: 'Saklanmak benim işim aslında.' },
    ],
    parade: [
      { who: 'lead', text: 'Beni izleyin, rüzgârı ben tutarım.' },
      { who: 'kid', text: 'Fenerim en parlağı!' },
      { who: 'elder', text: 'Bu yolu gözüm kapalı bilirim.' },
      { who: 'lover', text: '{name}, ışığın önümü aydınlatıyor.' },
      { who: 'introvert', text: 'Tek sıra. Ne güzel düzen.' },
      { who: 'grumpy', text: 'Ayağım üşüdü. Yürüyelim bari.' },
      { who: 'mourner', text: 'Bu tur onun için.' },
      { who: 'any', text: 'Pencerelere el sallayın!' },
    ],
    fireside: [
      { who: 'teller', text: 'Bir varmış, bir yokmuş...', now: true },
      { who: 'teller', text: 'Kar o gece çatıları aşmış...', now: true },
      { who: 'teller', text: 'Derken kapı üç kere çalmış...', now: true },
      { who: 'kid', text: 'Sonra? Sonra ne olmuş?' },
      { who: 'lover', text: '{name}, biraz daha sokul.' },
      { who: 'grumpy', text: 'Bu masalı biliyorum. Anlat yine de.' },
      { who: 'introvert', text: 'Ateşin sesi yetiyor bana.' },
      { who: 'glutton', text: 'Közde kestane kimin?' },
      { who: 'cheerful', text: 'Omuz omuza, kışa inat!' },
      { who: 'any', text: 'Seneye bu ateşin başında yine!', after: true },
    ],
  },

  memories: { star: 'Kartopu Ustası seçildi', hidden: 'saklambaçta en iyi saklanan oldu', lead: 'fener alayının önünde yürüdü', score: 'kartopu savaşında {n} isabet kaydetti' },
  star: {
    title: 'Kartopu Ustası', names: 'k', crown: 'snowCrown', icon: 'snowman',
    // n: isabet sayısı; 0 ise kartopu yerine saklambaç oynanmıştır
    journal: (name, n) => (n === 0 ? `Saklambaçta en iyi saklanan ${name} oldu; saklandığı yeri hâlâ söylemiyor` : `Kartopu savaşının en isabetli kolu ${name} çıktı; bu yılın Kartopu Ustası o`),
    toast: (name, n) => (n === 0 ? `Saklambacın galibi: ${name}!` : `Bu yılın Kartopu Ustası: ${name}!`),
  },
};
