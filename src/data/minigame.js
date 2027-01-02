// (58.0) Sen de Katıl: bütün şenlik oyunlarının ortak sayıları ve sözleri. Her oyunun kendi sayıları ve sözleri data/minigames/<ad>.js'te.
// Yeni bir oyun eklemek: data/minigames/<ad>.js (veri) + ui/minigames/<ad>.js (oyun), ui/minigames/index.js'e bir satır ve aşağıya aile adı.

export const MINIGAME = {
  loyalty: 2,             // birlikte oynayanların sadakatine eklenen (küçük, sıcak)
  yearTitles: 6,          // Yıllık'ta "Sen de katıldın" satırında en çok oyun
  step: 1 / 120,          // oyun adımı (sn): hamle hangi kare hızında verilirse verilsin sonuç aynı
  maxSeconds: 30,         // oyunun en uzun süresi
  tellSeconds: 5,         // bitince tek cümlelik anlatım
  settleSeconds: 0.7,     // sekme ya da ekran döndükten sonra kısa bekleme
  inviteSeenSeconds: 0.3, // davet çizildikten sonra bu kadar süre "ekranda" sayılır (yavaş karede tek çizime birkaç adım düşer)
  inviteSeconds: 5.5,     // davet en az bu kadar gerçek saniye basılabilsin; yetmiyorsa (pratikte 4x'te panayır) toplanma uzar
  inviteHoldSeconds: 3,   // uzatmanın üst sınırı (gerçek saniye)
  openAt: 0.04,           // yarışma perdesinin bu payında oyun açılır
  openBy: 0.5,            // yarışmacılar hâlâ yerinde değilse bu paya kadar beklenir
  view: { w: 200, h: 168 },
  bubbleSeconds: 2.3,
  reactGap: 1.6,          // iki söz arası en az
};

/** Şenlik ailesi (data/festivalScenes.js) -> oyun. Yazılı olmayan ailede davet çıkmaz. */
export const MINIGAME_GAMES = { blossom: 'flower', sun: 'tug', harvest: 'pumpkin', lights: 'snowball' };

export const MINIGAME_TEXT = {
  quietMemory: 'seni de yanında görüp sevindi', // oyuncu hiç basmadıysa (anı, mevsim yerinin ardına)
  join: 'Katıl',
  joined: 'Yerin hazır ✓',
  skip: 'Atla',
  close: 'Kapat',
  paused: 'Bir an...',
  missed: 'Yarışma bu kez kurulamadı; bir dahaki şenliğe!',
};

// (58.1) Oyundan sonraki sohbet: hiç basılmayan oyunun karşılıkları ve keyfi olmayan dinleyicinin o oyuna bağlı sakin cevabı.
export const PLAYED_TALK = {
  idle: ['Olsun, yanımızda olman yetti.', 'Seneye bir daha dene, bekleriz!'],
  low: ['Yorgunum ama {title} aklımda.', 'Halim yok ama {title} güzeldi.', 'Dünkü {title} hâlâ içimi ısıtıyor.'],
};

// Kısa sesler: [başlangıç Hz, bitiş Hz, dalga, süre (sn), ses]
export const MINIGAME_SFX = {
  tap: [420, 420, 'triangle', 0.06, 0.05],
  catch: [620, 920, 'triangle', 0.1, 0.07],
  good: [520, 780, 'triangle', 0.14, 0.07],
  off: [260, 190, 'sine', 0.14, 0.05],
  bee: [180, 140, 'sawtooth', 0.35, 0.04],
  throw: [500, 220, 'sine', 0.16, 0.04],
  hit: [240, 120, 'square', 0.09, 0.04],
  thud: [150, 90, 'sine', 0.18, 0.08],
};
