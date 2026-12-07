// Kayıt / yükleme akışı. Arayüz yalnızca olay yayınlar, işi burada yapılır:
//   'ui:save'    -> oyunu 'main' yuvasına yazar
//   'ui:load'    -> 'main' yuvasındaki kaydı yükler ve sahneyi yeniden kurar
//   'ui:newGame' -> rastgele yeni bir tohumla sıfırdan başlar
// Ayrıca her sabah 06:00'da otomatik kaydeder, sayfa kapanırken / gizlenirken 'session'
// yuvasına yazar (F5 oyunu kaldığı yerden sürdürür). Durum değişince 'save:changed' yayınlar:
//   { exists, label, townName, townTitle, population, savedAt } -> HUD "Yükle" düğmesini ve kayıt bilgisini,
//   başlangıç ekranı "Kaldığın Yerden Devam Et" satırını ("Yeşilvadi Kasabası · Gün 12, 06:00") günceller.
import { CONFIG } from '../config.js';
import { SaveManager } from '../state/SaveManager.js';
import { TOWN_TIERS } from '../data/town.js';
import { SAVE_TEXT } from '../data/save.js';
import { formatTownTitle } from './TownStatus.js';

const pad = (n) => String(n).padStart(2, '0');
let writeWarned = false; // (36.0, SAV-02) depolama yazma hatası oturum başına bir kez bildirilir

export class SaveSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {() => Array} captureTerrain sahnenin haritadaki değişiklikleri (karo farkları) verdiği işlev
   * @param {(options?: object) => void} reloadScene sahneyi mevcut GameState'ten yeniden kurar
   */
  constructor(game, { captureTerrain, reloadScene, attract = false }) {
    this.game = game;
    this.state = game.state;
    this.events = game.events;
    this.captureTerrain = captureTerrain;
    this.reloadScene = reloadScene;
    this.attract = attract; // başlangıç ekranının arka plan kasabası: hiçbir şey kaydedilmez
    this.lastPrevDay = null; // (36.0, SAV-03) oyun günü başına bir kez önceki gün yedeği
    this.pendingAutosave = false; // (36.3, SAV-05) 06:00'daki bütün time:hour dinleyicileri bittikten sonra yazılır

    // Arka plandaki tanıtım kasabası oturum kaydı yazmaz (F5 yine başlangıç ekranını açar)
    this.persistSession = () => {
      if (this.attract) return false;
      const ok = this.write('session');
      if (!ok) this.notifyWriteFailed();
      return ok;
    };
    this.onVisibility = () => {
      if (document.visibilityState === 'hidden') this.persistSession();
    };
    window.addEventListener('pagehide', this.persistSession);
    window.addEventListener('beforeunload', this.persistSession);
    document.addEventListener('visibilitychange', this.onVisibility);

    this.unsubscribers = [
      game.events.on('ui:save', () => this.saveManual()),
      game.events.on('ui:load', () => this.loadManual()),
      game.events.on('ui:newGame', () => this.newGame()),
      game.events.on('ui:continueGame', () => this.continueGame()),
      game.events.on('ui:retryBroken', ({ key }) => this.retryBroken(key)),
      game.events.on('ui:downloadBroken', ({ key }) => this.downloadBroken(key)),
      game.events.on('ui:exportSave', () => this.exportSave()),
      game.events.on('ui:importSave', ({ text }) => this.importSave(text)),
      game.events.on('ui:startNewTown', ({ name, seed }) => this.startNewTown(name, seed)),
      game.events.on('time:hour', (hour) => {
        if (hour === CONFIG.AUTOSAVE_HOUR && !this.attract) this.pendingAutosave = true;
      }),
    ];
    this.announce();
  }

  destroy() {
    this.pendingAutosave = false;
    this.unsubscribers.forEach((off) => off());
    window.removeEventListener('pagehide', this.persistSession);
    window.removeEventListener('beforeunload', this.persistSession);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  /** (36.3, SAV-05) 06:00'daki bütün 'time:hour' dinleyicileri ve adım güncellemeleri bittikten sonra otomatik kaydı yazar. */
  flushAutosave() {
    if (!this.pendingAutosave) return false;
    this.pendingAutosave = false;
    if (this.attract) return false;
    this.autosave();
    return true;
  }

  snapshot() {
    return { ...this.state.toJSON(), terrain: this.captureTerrain() };
  }

  /** (36.0, SAV-01) Geri alma için sürüm bilgili derin JSON anlık görüntüsü. */
  liveBackup() {
    return JSON.parse(JSON.stringify({ ...this.snapshot(), version: CONFIG.SAVE_VERSION }));
  }

  write(slot) {
    return SaveManager.write(this.snapshot(), slot);
  }

  /** (36.0, SAV-02; 45.1) Otomatik kayıt ya da oturum kaydı yazılamazsa oturum başına bir kez sakin bir çözüm önerisiyle bildirir. */
  notifyWriteFailed() {
    if (writeWarned) return;
    writeWarned = true;
    this.events.emit('toast', { text: SAVE_TEXT.writeFailed, tone: 'warn', icon: 'demolish' });
  }

  /** (36.0, SAV-03) Oyun günü başına bir kez, otomatik kayıttan önce mevcut kaydı `lmgame.save.prev`'e kopyalar. */
  backupPrevForDay() {
    const day = this.state.time.day;
    if (this.lastPrevDay === day) return false;
    if (SaveManager.copyToPrev('main')) {
      this.lastPrevDay = day;
      return true;
    }
    return false;
  }

  saveManual() {
    if (this.write('main')) {
      this.events.emit('toast', { text: 'Oyun kaydedildi', tone: 'success', icon: 'sparkle' });
    } else {
      this.events.emit('toast', { text: SAVE_TEXT.manualWriteFailed, tone: 'warn', icon: 'demolish' });
    }
    this.announce();
  }

  autosave() {
    // (36.0, SAV-03) Otomatik kayıttan önce günde bir kez önceki kaydı yedekle (yalnız okunabilir / geçerliyse)
    this.backupPrevForDay();
    if (this.write('main')) {
      // (30.1, 45.1) Ana kayıt güvende olduktan sonra oturum kaydı sessizce tazelenir (kota sıkışıksa ana kaydı riske atmaz)
      this.write('session');
      // (42.1) "Otomatik kaydedildi" bildirimi yedi günde bir (mevsim başı); kayıt yine her sabah yazılır
      const day = this.state?.time?.day ?? 0;
      if (this.lastAutoToastDay === undefined || day - this.lastAutoToastDay >= CONFIG.AUTOSAVE_TOAST_GAP_DAYS) {
        this.lastAutoToastDay = day;
        this.events.emit('toast', { text: 'Otomatik kaydedildi', tone: 'info', icon: 'sparkle' });
      }
    } else {
      this.notifyWriteFailed();
    }
    this.announce();
  }

  /**
   * (32.7, 36.0) Kaydı duruma yükler ve sahneyi yeniden kurar. Okunamazsa ya da sahne kurulamazsa kayıt SİLİNMEZ:
   * yüklemeden önceki canlı durum geri gelir, ham veri yedeklenir (slot verilmişse yuva temizlenir) ve sakin bir bildirim çıkar.
   * Dönüş: yüklendiyse { warnings }, yoksa null.
   */
  applySave(data, slot) {
    const prevSnapshot = this.liveBackup();
    const wasAttract = this.attract;
    let reloading = false;
    try {
      const warnings = this.game.state.restore(data);
      reloading = true;
      this.reloadScene();
      return { warnings };
    } catch (err) {
      console.warn(err);
      if (slot) SaveManager.quarantine(slot);
      if (reloading) {
        try {
          this.game.state.restore(prevSnapshot);
          this.reloadScene(wasAttract ? { attract: true } : undefined);
        } catch (rollbackErr) {
          console.error('Önceki duruma dönüş başarısız:', rollbackErr);
        }
      }
      this.events.emit('toast', { text: 'Kayıt açılamadı; yedeklendi, oyun önceki hâliyle sürüyor', tone: 'warn', icon: 'demolish' });
      (this.game.scenes.current?.saves ?? this).announce();
      return null;
    }
  }

  warnSkipped(warnings) {
    const n = warnings?.skippedBuildings?.length ?? 0;
    if (n) this.events.emit('toast', { text: `Kayıttaki ${n} yapı tanınmadı ve atlandı.`, tone: 'warn', icon: 'demolish' });
  }

  loadManual() {
    const data = SaveManager.read('main');
    if (!data) {
      this.events.emit('toast', { text: SaveManager.takeNotice() ? 'Kayıt okunamadı ve yedeklendi.' : 'Yüklenecek kayıt yok', tone: 'warn', icon: 'demolish' });
      this.announce();
      return;
    }
    const done = this.applySave(data, 'main');
    if (!done) return;
    this.events.emit('toast', { text: `Oyun yüklendi: ${this.label(data.time)}`, tone: 'success', icon: 'sparkle' });
    this.warnSkipped(done.warnings);
  }

  /** Başlangıç ekranı: son elle / otomatik kayda dön. */
  continueGame() {
    const data = SaveManager.read('main');
    if (!data) {
      if (SaveManager.takeNotice()) this.events.emit('toast', { text: 'Kayıt okunamadı ve yedeklendi.', tone: 'warn', icon: 'demolish' });
      this.announce();
      return;
    }
    const done = this.applySave(data, 'main');
    if (!done) return;
    this.events.emit('toast', { text: `Hoş geldin! ${this.state.townName} seni bekliyordu.`, tone: 'success', icon: 'heart' });
    this.warnSkipped(done.warnings);
  }

  /**
   * (32.7, 36.0) Yedeklenen kayıt ya da içe aktarılan dosya oyuna alınır: önce yüklenir ve sahne kurulur (başarısızsa önceki
   * canlı durum geri gelir, mevcut ana kayıt ezilmez), sonra mevcut ana kayıt yedeğe kopyalanır, yeni kayıt 'main' ve oturum
   * yuvalarına yazılır. Dönüş: { warnings, data } ya da { failed: true, rolledBack } / null.
   */
  adopt(raw, { backupBroken = false } = {}) {
    let data;
    try {
      data = SaveManager.parseRaw(raw);
    } catch (err) {
      console.warn(err);
      return null;
    }
    const prevSnapshot = this.liveBackup();
    const wasAttract = this.attract;
    let reloading = false;
    try {
      const warnings = this.game.state.restore(data);
      const old = SaveManager.readRaw('main');
      reloading = true;
      this.reloadScene();
      if (old && old !== raw) SaveManager.backupRaw('main', old);
      const curSaves = this.game.scenes.current?.saves ?? this;
      curSaves.write('main');
      curSaves.persistSession();
      curSaves.announce();
      return { warnings, data };
    } catch (err) {
      console.warn(err);
      if (backupBroken) SaveManager.backupRaw('import', raw);
      if (reloading) {
        try {
          this.game.state.restore(prevSnapshot);
          this.reloadScene(wasAttract ? { attract: true } : undefined);
        } catch (rollbackErr) {
          console.error('Önceki duruma dönüş başarısız:', rollbackErr);
        }
        this.events.emit('toast', { text: 'Kayıt açılamadı; yedeklendi, oyun önceki hâliyle sürüyor', tone: 'warn', icon: 'demolish' });
        (this.game.scenes.current?.saves ?? this).announce();
        return { failed: true, rolledBack: true };
      }
      return null;
    }
  }

  /** Ayarlar > Yedeklenen kayıtlar > Yeniden dene: başarılıysa yedek silinir. */
  retryBroken(key) {
    const raw = SaveManager.readBroken(key);
    if (raw === null) return;
    const done = this.adopt(raw);
    if (!done || done.failed) {
      if (!done?.rolledBack) this.events.emit('toast', { text: 'Yedek yine okunamadı; dosya olarak indirip saklayabilirsin.', tone: 'warn', icon: 'demolish' });
      return;
    }
    SaveManager.removeBroken(key);
    (this.game.scenes.current?.saves ?? this).announce();
    this.events.emit('toast', { text: `Yedek yüklendi: ${this.label(done.data.time)}`, tone: 'success', icon: 'sparkle' });
    this.warnSkipped(done.warnings);
  }

  downloadBroken(key) {
    const raw = SaveManager.readBroken(key);
    if (raw === null) return;
    this.events.emit('save:file', { name: `${key.replace('lmgame.save.', 'lmgame-')}.json`, text: raw });
  }

  /** Bütün oyuncular için: ana kayıt ve oturum kaydı tek JSON dosyası olarak indirilir. */
  exportSave() {
    this.persistSession(); // oturum kaydı güncel olsun (başlangıç ekranındaki arka plan kasabası yazmaz)
    const slots = {};
    for (const slot of ['main', 'session']) {
      const raw = SaveManager.readRaw(slot);
      if (raw) slots[slot] = raw;
    }
    if (!Object.keys(slots).length) {
      this.events.emit('toast', { text: 'İndirilecek kayıt yok', tone: 'warn', icon: 'demolish' });
      return;
    }
    const text = JSON.stringify({ lmgameSaveFile: 1, slots });
    this.events.emit('save:file', { name: `lmgame-kayit-${new Date().toISOString().slice(0, 10)}.json`, text });
    this.events.emit('toast', { text: 'Kayıt dosyası hazırlandı', tone: 'success', icon: 'sparkle' });
  }

  /** "Dosyadan yükle": dışa aktarılan dosya (ana + oturum) ya da tek bir ham kayıt. Oturum kaydı öncelikli (en yeni olan). */
  importSave(text) {
    let candidates = [];
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object' && parsed.slots && typeof parsed.slots === 'object') {
        candidates = ['session', 'main'].map((k) => parsed.slots[k]).filter((v) => typeof v === 'string');
      } else candidates = [text];
    } catch {
      candidates = [];
    }
    let rolledBack = false;
    for (const raw of candidates) {
      const done = this.adopt(raw, { backupBroken: true });
      if (done && !done.failed) {
        this.events.emit('toast', { text: `Dosyadan yüklendi: ${this.label(done.data.time)}`, tone: 'success', icon: 'sparkle' });
        this.warnSkipped(done.warnings);
        return;
      }
      if (done?.rolledBack) rolledBack = true;
    }
    if (!rolledBack) this.events.emit('toast', { text: 'Dosya okunamadı; oyun olduğu gibi duruyor.', tone: 'warn', icon: 'demolish' });
  }

  /** Başlangıç ekranı: verilen adla (ve isteğe bağlı tohumla) yeni kasaba. */
  startNewTown(name, seed) {
    SaveManager.clear('session');
    const difficulty = this.game.state.crisis?.difficulty;
    const prefs = this.preferences();
    this.game.state.reset(Number.isFinite(seed) ? seed : undefined, name);
    this.restorePreferences(prefs, false); // başlangıç ekranından yeni kasaba: rehber her zaman açık başlar (arka plandaki eski kayıt kapalı olabilir)
    if (difficulty && this.game.state.crisis) this.game.state.crisis.difficulty = difficulty; // (23. aşama) tehlike sıklığı tercihi yeni kasabaya taşınır
    this.reloadScene();
    this.events.emit('toast', { text: `${this.state.townName} kuruldu. Kolay gelsin!`, tone: 'success', icon: 'sun' });
  }

  newGame() {
    SaveManager.clear('session');
    const difficulty = this.game.state.crisis?.difficulty;
    const prefs = this.preferences();
    this.game.state.reset();
    this.restorePreferences(prefs);
    if (difficulty && this.game.state.crisis) this.game.state.crisis.difficulty = difficulty; // (23. aşama) tercih yeni haritaya taşınır
    this.reloadScene();
    this.events.emit('toast', { text: 'Yeni harita başladı', tone: 'info', icon: 'sun' });
  }

  /** (30.1) Oyuncu tercihleri (karar süresi, rehber açık / kapalı) yeni kasabaya taşınır; rehberin ilerlemesi sıfırlanır. */
  preferences() {
    return { settings: { ...this.game.state.settings }, guideOff: this.game.state.guide?.off === true };
  }

  restorePreferences({ settings, guideOff }, keepGuideOff = true) {
    this.game.state.settings = settings;
    this.game.state.guide = { done: [], off: keepGuideOff && guideOff };
  }

  label(time) {
    return `Gün ${time.day}, ${pad(time.hour)}:${pad(time.minute)}`;
  }

  /** HUD'a kaydın durumunu bildirir. */
  announce() {
    const info = SaveManager.describe('main');
    this.events.emit('save:changed', {
      exists: info !== null,
      label: info ? this.label(info) : null,
      townName: info?.townName ?? null,
      townTitle: info?.tier ? formatTownTitle(info.townName, TOWN_TIERS[info.tier - 1]) : info?.townName ?? null,
      population: info?.population ?? null,
      savedAt: info?.savedAt ?? null,
      broken: SaveManager.listBroken(), // (32.7) yedeklenen kayıtlar: [{ key, slot, ts, size }]
    });
  }
}
