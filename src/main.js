// Giriş noktası: oyunu kurar ve başlatır. Burada oyun mantığı olmamalı.
//
// Hangi oyunla başlanır:
//   1. Adreste ?seed=12345 varsa o harita tohumuyla yeni bir oyun (aynı haritayı tekrar görmek için; (33.1) sakinler her seferinde farklıdır,
//      ?life= yalnızca araçlar için hayat tohumunu sabitler); (30.1) ama oturum kaydı aynı
//      tohumlu bir oyunsa yeni oyun başlatılmaz, kayıt sürdürülür: adres çubuğundaki ?seed= bağlantısını yeniden açmak (tarayıcıyı
//      kapatıp açmak) eskiden ilerlemeyi Gün 1'e sıfırlıyor ve oturum kaydının üstüne yazıyordu. Tohum adresten silinir, F5 bu oyunu sürdürür
//   2. Aksi halde son oturumun kaydı varsa oyun doğrudan kaldığı yerden sürer (F5)
//   3. Oturum kaydı yoksa başlangıç ekranı açılır: arkada (varsa son kayıttaki, yoksa rastgele) kasaba
//      sessizce yaşar; oyuncu "Kaldığın Yerden Devam Et" ya da "Yeni Kasaba Kur" seçer
import { Game } from './core/Game.js';
import { SaveManager } from './state/SaveManager.js';
import { chooseBootOrder, townIdOf } from './state/TownShelf.js';
import { TownScene } from './scenes/TownScene.js';

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-layer');

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed'), 10);
// (33.1) ?life= hayat tohumunu sabitler (yalnızca araçlar kullanır: testler, otopilot). Adreste yoksa her yeni oyunda rastgele
const lifeParam = Number.parseInt(params.get('life'), 10);

const game = new Game({ canvas, uiRoot });
// (34.1) ?parcels=all bütün harita parsellerini açar (yalnızca araçlar: test, ekran görüntüsü, performans ölçümü)
if (params.get('parcels') === 'all') game.devOpenAllParcels = true;

function startNewGame(seed, lifeSeed = null) {
  game.state.reset(seed, null, lifeSeed); // (33.1) lifeSeed boşsa rastgele: ?seed=42 aynı haritayı açar, insanlar her seferinde farklıdır
}

// (32.7, 36.0) Okunamayan ya da sahnesi kurulamayan kayıt asla silinmez: ham veri önce yedek anahtarına kopyalanır
// (SaveManager.quarantine), sonra yuva temizlenir ve sıradaki geçerli yuva / önceki gün yedeği / yeni oyun açılır.
game.scenes.register('town', new TownScene(game));
let loadWarning = null;
function tryStartSlot(slot, attractMode) {
  const data = SaveManager.read(slot); // bozuk JSON / desteklenmeyen sürüm: okurken yedeklenir
  if (!data) return false;
  let warnings = null;
  try {
    warnings = game.state.restore(data);
    game.start('town', { attract: attractMode });
  } catch (err) {
    console.warn(`${slot} kaydı açılamadı, yedeklenip atlanıyor:`, err);
    SaveManager.quarantine(slot);
    return false;
  }
  if (warnings?.skippedBuildings?.length) loadWarning = `Kayıttaki ${warnings.skippedBuildings.length} yapı tanınmadı ve atlandı.`;
  return true;
}

function boot() {
  let resumedFromSeed = false;
  let resumedFromPrev = false;
  let started = false;
  let startedSlot = null;
  let startedAttract = true;
  if (Number.isFinite(seedParam)) {
    // (30.1) Aynı tohumlu oturum kaydı varsa sürdür; yoksa (ya da başka tohumsa) istenen tohumla yeni oyun
    const saved = SaveManager.read('session');
    const sameLife = !Number.isFinite(lifeParam) || (saved?.lifeSeed ?? saved?.seed) === lifeParam;
    if (saved?.seed === seedParam && sameLife) {
      started = tryStartSlot('session', false);
      resumedFromSeed = started;
      if (started) {
        startedSlot = 'session';
        startedAttract = false;
      }
    }
    if (!started) {
      startNewGame(seedParam, Number.isFinite(lifeParam) ? lifeParam : null);
      game.start('town', { attract: false });
      startedAttract = false;
    }
    window.history.replaceState(null, '', window.location.pathname);
  } else {
    // (48.0) Ana ve oturum kayıtlarından savedAt değeri büyük olan önce açılır; eşitse ya da savedAt yoksa oturum.
    const order = chooseBootOrder(SaveManager.peek('main'), SaveManager.peek('session'));
    for (const { slot, attract } of order) {
      if (tryStartSlot(slot, attract)) {
        started = true;
        startedSlot = slot;
        startedAttract = attract;
        break;
      }
    }
    // (36.0, SAV-03) Son kayıt açılamadıysa bir önceki günün yedeği (lmgame.save.prev) kurtarır
    if (!started && SaveManager.hasBrokenNotice()) {
      started = tryStartSlot('prev', false);
      resumedFromPrev = started;
      if (started) {
        startedSlot = 'prev';
        startedAttract = false;
      }
    }
    if (!started) {
      startNewGame();
      game.start('town', { attract: true });
      startedAttract = true;
    }
    // (48.0) Güncellemeden önce başka kasaba ana/oturum yuvalarında bölünmüşse (ana A, oturum B), diğer yuvadaki kasaba ezilmeden rafa alınır
    if (started && !startedAttract && (startedSlot === 'session' || startedSlot === 'main')) {
      const otherSlot = startedSlot === 'session' ? 'main' : 'session';
      const res = SaveManager.shelveSlotIfOtherTown(otherSlot, townIdOf(game.state), { clearSlot: true });
      if (res.shelved) game.scenes.current?.saves?.announce();
    }
  }

  const hadBroken = SaveManager.takeNotice();
  if (resumedFromPrev) {
    game.events.emit('toast', { text: 'Son kayıt açılamadı; bir önceki günün kaydı açıldı. Bozuk kayıt yedeklendi', tone: 'warn', icon: 'demolish' });
  } else if (hadBroken) {
    game.events.emit('toast', { text: 'Bir kayıt okunamadı ve yedeklendi.', tone: 'warn', icon: 'demolish' });
  }
  if (loadWarning) game.events.emit('toast', { text: loadWarning, tone: 'warn', icon: 'demolish' });
  if (resumedFromSeed) game.events.emit('toast', { text: 'Kayıtlı oyun sürdürülüyor. Baştan başlamak için Ayarlar > Yeni Harita.', tone: 'info', icon: 'sparkle' });

  // Geliştirme sırasında konsoldan erişim için
  window.game = game;
  window.lmgameBoot?.ready(); // (50.2) açılış ekranı kalkar (index.html)
}

// (48.1) Başka sekme etkinse açılışta önce onun son hâlini yazması beklenir (en çok ~300 ms); başka sekme yoksa 0 ms bekleme
if (game.tabLock.hasOtherOwner()) {
  game.tabLock.requestHandoff().then(boot);
} else {
  boot();
}
