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
import { townIdOf, shelfKeyOf, inspectRaw, isAtTownLimit, chooseBootOrder, sortShelfEntries } from '../state/TownShelf.js';
import { TOWN_TIERS } from '../data/town.js';
import { SAVE_LIMITS, SAVE_TEXT } from '../data/save.js';
import { formatTownTitle } from './TownStatus.js';

const MAIN_SLOT_LIST_KEY = 'slot:main';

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

    // (48.1) Arka plandaki tanıtım kasabası ve devre dışı bırakılmış eski sekme oturum kaydı yazmaz
    this.persistSession = () => {
      if (this.attract || !this.canWrite()) return false;
      const ok = this.write('session');
      if (!ok) this.notifyWriteFailed();
      return ok;
    };

    this.unsubscribers = [
      game.events.on('ui:save', () => this.saveManual()),
      game.events.on('ui:load', () => this.loadManual()),
      game.events.on('ui:newGame', () => this.newGame()),
      game.events.on('ui:continueGame', () => this.continueGame()),
      game.events.on('ui:retryBroken', ({ key }) => this.retryBroken(key)),
      game.events.on('ui:downloadBroken', ({ key }) => this.downloadBroken(key)),
      game.events.on('ui:downloadUnreadableSlot', ({ slot }) => this.downloadUnreadableSlot(slot)),
      game.events.on('ui:exportSave', () => this.exportSave()),
      game.events.on('ui:importSave', ({ text }) => this.importSave(text)),
      game.events.on('ui:startNewTown', ({ name, seed }) => this.startNewTown(name, seed)),
      game.events.on('ui:openShelfTown', ({ key }) => this.openShelfTown(key)),
      game.events.on('ui:downloadShelfTown', ({ key }) => this.downloadShelfTown(key)),
      game.events.on('ui:deleteShelfTown', ({ key }) => this.deleteShelfTown(key)),
      game.events.on('time:hour', (hour) => {
        if (hour === CONFIG.AUTOSAVE_HOUR && !this.attract) this.pendingAutosave = true;
      }),
    ];
    this.announce();
  }

  destroy() {
    this.pendingAutosave = false;
    this.unsubscribers.forEach((off) => off());
  }

  /** (48.1) Bu sekme kayıt yuvasına yazmaya yetkili mi? */
  canWrite() {
    return !this.game.tabLock || this.game.tabLock.canWrite();
  }

  /** (36.3, SAV-05) 06:00'daki bütün 'time:hour' dinleyicileri ve adım güncellemeleri bittikten sonra otomatik kaydı yazar. */
  flushAutosave() {
    if (!this.pendingAutosave) return false;
    this.pendingAutosave = false;
    if (this.attract || !this.canWrite()) return false;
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
    if (!this.canWrite()) return false;
    const ok = SaveManager.write(this.snapshot(), slot);
    if (ok) this.game.tabLock?.noteSaved();
    return ok;
  }

  /** (36.0, SAV-02; 45.1) Otomatik kayıt ya da oturum kaydı yazılamazsa oturum başına bir kez sakin bir çözüm önerisiyle bildirir. */
  notifyWriteFailed() {
    if (writeWarned) return;
    writeWarned = true;
    this.events.emit('toast', { text: SAVE_TEXT.writeFailed, tone: 'warn', icon: 'demolish' });
  }

  /** (36.0, SAV-03; 48.0) Oyun günü başına bir kez, otomatik kayıttan önce yalnızca aynı kasabanın mevcut kaydını `lmgame.save.prev`'e kopyalar. */
  backupPrevForDay() {
    const day = this.state.time.day;
    if (this.lastPrevDay === day) return false;
    if (SaveManager.copyToPrev('main', townIdOf(this.state))) {
      this.lastPrevDay = day;
      return true;
    }
    return false;
  }

  saveManual() {
    if (!this.canWrite()) return false;
    if (this.write('main')) {
      this.events.emit('toast', { text: 'Oyun kaydedildi', tone: 'success', icon: 'sparkle' });
    } else {
      this.events.emit('toast', { text: SAVE_TEXT.manualWriteFailed, tone: 'warn', icon: 'demolish' });
    }
    this.announce();
  }

  autosave() {
    if (!this.canWrite()) return false;
    // (36.0, SAV-03) Otomatik kayıttan önce günde bir kez önceki kaydı yedekle (yalnız okunabilir / geçerliyse ve aynı kasabaysa)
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
      SaveManager.clearTitleBrokenNotice();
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

  /** Başlangıç ekranı: son elle / otomatik kayda dön (başka sekme açıksa önce onun son hâlini alır). */
  continueGame() {
    if (this.attract && this.game.tabLock?.hasOtherOwner()) {
      this.game.tabLock.requestHandoff().then(() => this.continueGameNow());
      return;
    }
    this.continueGameNow();
  }

  continueGameNow() {
    const order = chooseBootOrder(SaveManager.peek('main'), SaveManager.peek('session'));
    let data = null;
    let chosenSlot = 'main';
    for (const { slot } of order) {
      data = SaveManager.read(slot);
      if (data) {
        chosenSlot = slot;
        break;
      }
    }
    if (!data) {
      if (SaveManager.takeNotice()) this.events.emit('toast', { text: 'Kayıt okunamadı ve yedeklendi.', tone: 'warn', icon: 'demolish' });
      this.announce();
      return;
    }
    const done = this.applySave(data, chosenSlot);
    if (!done) return;
    this.events.emit('toast', { text: `Hoş geldin! ${this.state.townName} seni bekliyordu.`, tone: 'success', icon: 'heart' });
    this.warnSkipped(done.warnings);
  }

  /**
   * (32.7, 36.0, 48.0, 48.3) Yedeklenen kayıt ya da içe aktarılan dosya oyuna alınır:
   * - Önce aynı kasabanın raf / oturum / ana (ya da yaşayan) daha yeni kaydı yedeğe yazılıp doğrulanır;
   *   yedek yazılamazsa yükleme yapılmaz ve hiçbir kayıt değişmez.
   * - Oyundayken başka bir kasaba yükleniyorsa önce yaşayan kasabanın o anki hâli ana kayda yazılır
   *   (yazılamazsa yükleme yapılmaz); böylece son ilerleme rafa eksiksiz geçer.
   * - Raftaki aynı kimlikli kopya ancak ana kayıt doğrulandıktan sonra silinir.
   */
  adopt(raw, { backupBroken = false, protectBrokenKey = null } = {}) {
    let data;
    try {
      data = SaveManager.parseRaw(raw);
    } catch (err) {
      console.warn(err);
      return null;
    }
    const targetTownId = townIdOf(data);
    const liveTownId = !this.attract ? townIdOf(this.state) : null;
    const sameLiveTown = Boolean(liveTownId && liveTownId === targetTownId);

    // 1) Aynı kasabanın daha yeni kaydını ÖNCE yedeğe yaz ve doğrula (yaşayan kasaba aynıysa canlı hâli de dahil)
    let liveRawForBackup = null;
    if (sameLiveTown) {
      try {
        liveRawForBackup = JSON.stringify({ ...this.snapshot(), version: CONFIG.SAVE_VERSION, savedAt: Date.now() });
      } catch {
        liveRawForBackup = null;
      }
    }
    const preBackup = SaveManager.backupNewerSameTown(targetTownId, data, raw, {
      protectKey: protectBrokenKey,
      extraLiveRaw: liveRawForBackup,
    });
    if (!preBackup.ok) {
      this.events.emit('toast', { text: SAVE_TEXT.adoptBackupFailed, tone: 'warn', icon: 'demolish' });
      this.announce();
      return { failed: true, rolledBack: true };
    }

    // 2) Oyundayken başka bir kasaba yükleniyorsa önce yaşayan kasabanın o anki hâlini ana kayda yaz
    if (!this.attract && !sameLiveTown && !this.write('main')) {
      if (preBackup.backedUpKey) SaveManager.removeBroken(preBackup.backedUpKey);
      this.events.emit('toast', { text: SAVE_TEXT.shelfQuotaSwitchFailed, tone: 'warn', icon: 'demolish' });
      this.announce();
      return { failed: true, rolledBack: true };
    }

    const prevSnapshot = this.liveBackup();
    const wasAttract = this.attract;
    let reloading = false;
    try {
      const warnings = this.game.state.restore(data);
      reloading = true;
      this.reloadScene();
      const curSaves = this.game.scenes.current?.saves ?? this;
      const wrote = curSaves.write('main');
      if (!wrote || !SaveManager.verifySlotTown('main', targetTownId)) {
        try {
          this.game.state.restore(prevSnapshot);
          this.reloadScene(wasAttract ? { attract: true } : undefined);
        } catch (rollbackErr) {
          console.error('Önceki duruma dönüş başarısız:', rollbackErr);
        }
        if (preBackup.backedUpKey) SaveManager.removeBroken(preBackup.backedUpKey);
        this.events.emit('toast', { text: SAVE_TEXT.shelfQuotaSwitchFailed, tone: 'warn', icon: 'demolish' });
        (this.game.scenes.current?.saves ?? this).announce();
        return { failed: true, rolledBack: true };
      }
      if (targetTownId) {
        SaveManager.removeShelf(shelfKeyOf(targetTownId));
      }
      SaveManager.clearTitleBrokenNotice();
      curSaves.persistSession();
      curSaves.announce();
      return { warnings, data };
    } catch (err) {
      console.warn(err);
      if (preBackup.backedUpKey) SaveManager.removeBroken(preBackup.backedUpKey);
      if (backupBroken) SaveManager.backupRaw('import', raw, { protectKey: protectBrokenKey });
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

  /**
   * (48.0) Raftaki kasabaya geçiş: yaşayan kasaba kaydedilir, seçilen kasaba açılır; ana kayda yazıldığı doğrulanınca
   * raftaki kopyası silinir. Açılamazsa ya da kota nedeniyle ana kayda yazılamazsa önceki kasaba geri gelir ve raf kaydı yerinde kalır.
   */
  openShelfTown(key) {
    if (this.attract && this.game.tabLock?.hasOtherOwner()) {
      this.game.tabLock.requestHandoff().then(() => this.openShelfTownNow(key));
      return true;
    }
    return this.openShelfTownNow(key);
  }

  openShelfTownNow(key) {
    const isMainSlot = key === MAIN_SLOT_LIST_KEY;
    const raw = isMainSlot ? SaveManager.readRaw('main') : SaveManager.readShelfRaw(key);
    if (raw === null) return false;
    let data;
    try {
      data = SaveManager.parseRaw(raw);
    } catch (err) {
      console.warn('Raftaki kasaba okunamadı:', err);
      const text = inspectRaw(raw).reason === 'newerVersion' ? SAVE_TEXT.newerVersionWarning : SAVE_TEXT.shelfOpenFailed;
      this.events.emit('toast', { text, tone: 'warn', icon: 'demolish' });
      return false;
    }
    const targetTownId = townIdOf(data);
    let liveShelvedKey = null;
    if (!this.attract) {
      if (isMainSlot) {
        // Ana kayıttaki başka kasabaya geçerken yaşayan yeni kasabanın o anki hâli doğrudan rafa yazılıp doğrulanır
        const res = SaveManager.writeSnapshotToShelf(this.snapshot());
        if (!res.ok) {
          this.events.emit('toast', { text: SAVE_TEXT.shelfQuotaSwitchFailed, tone: 'warn', icon: 'demolish' });
          return false;
        }
        liveShelvedKey = res.key;
      } else if (!this.write('main')) {
        // Yaşayan kasabanın son hâli önce ana kayda güvenceye alınır (başarısızsa geçiş yapılmaz)
        this.events.emit('toast', { text: SAVE_TEXT.shelfQuotaSwitchFailed, tone: 'warn', icon: 'demolish' });
        return false;
      }
    }
    const prevSnapshot = this.liveBackup();
    const wasAttract = this.attract;
    const rollback = (toastText) => {
      if (liveShelvedKey) SaveManager.removeShelf(liveShelvedKey);
      try {
        this.game.state.restore(prevSnapshot);
        this.reloadScene(wasAttract ? { attract: true } : undefined);
      } catch (rollbackErr) {
        console.error('Önceki duruma dönüş başarısız:', rollbackErr);
      }
      this.events.emit('toast', { text: toastText, tone: 'warn', icon: 'demolish' });
      (this.game.scenes.current?.saves ?? this).announce();
    };

    let reloading = false;
    try {
      const warnings = this.game.state.restore(data);
      reloading = true;
      this.reloadScene();
      const curSaves = this.game.scenes.current?.saves ?? this;
      const wrote = curSaves.write('main');
      if (!wrote || !SaveManager.verifySlotTown('main', targetTownId)) {
        rollback(SAVE_TEXT.shelfQuotaSwitchFailed);
        return false;
      }
      // Ana kayda yazıldığı doğrulandı: şimdi raftaki kopya güvenle silinir
      if (!isMainSlot) SaveManager.removeShelf(key);
      const prevMeta = SaveManager.peek('prev');
      if (prevMeta?.ok && prevMeta.townId && prevMeta.townId !== targetTownId) {
        SaveManager.clear('prev');
      }
      SaveManager.clearTitleBrokenNotice();
      curSaves.persistSession();
      curSaves.announce();
      this.events.emit('toast', { text: `Hoş geldin! ${this.state.townName} seni bekliyordu.`, tone: 'success', icon: 'heart' });
      curSaves.warnSkipped(warnings);
      return true;
    } catch (err) {
      console.warn('Raftaki kasaba açılamadı:', err);
      if (reloading) {
        rollback(SAVE_TEXT.shelfOpenFailed);
      } else {
        if (liveShelvedKey) SaveManager.removeShelf(liveShelvedKey);
        this.events.emit('toast', { text: SAVE_TEXT.shelfOpenFailed, tone: 'warn', icon: 'demolish' });
        this.announce();
      }
      return false;
    }
  }

  /** (48.0, 48.3) Raftaki ya da ana kayıttaki pasif kasabayı ham JSON dosyası olarak indirir. */
  downloadShelfTown(key) {
    const raw = key === MAIN_SLOT_LIST_KEY ? SaveManager.readRaw('main') : SaveManager.readShelfRaw(key);
    if (raw === null) return;
    const info = inspectRaw(raw);
    const slug = String(info.data?.townName ?? 'kasaba')
      .toLocaleLowerCase('tr')
      .replace(/[^a-z0-9çğıöşü]+/gi, '-')
      .replace(/^-|-$/g, '') || 'kasaba';
    this.events.emit('save:file', { name: `lmgame-${slug}-${new Date().toISOString().slice(0, 10)}.json`, text: raw });
    this.events.emit('toast', { text: SAVE_TEXT.shelfDownloaded, tone: 'success', icon: 'sparkle' });
  }

  /** (48.0) Raftaki kasabayı siler (etkin kasaba rafta değildir). */
  deleteShelfTown(key) {
    if (SaveManager.readShelfRaw(key) === null) return false;
    SaveManager.removeShelf(key);
    this.events.emit('toast', { text: SAVE_TEXT.shelfDeleted, tone: 'info', icon: 'sparkle' });
    this.announce();
    return true;
  }

  /** Ayarlar / Başlangıç > Yedeklenen kayıtlar > Yeniden dene: başarılıysa yedek silinir (yükleme bitmeden 3 yedek sınırında silinmez). */
  retryBroken(key) {
    if (this.attract && this.game.tabLock?.hasOtherOwner()) {
      this.game.tabLock.requestHandoff().then(() => this.retryBrokenNow(key));
      return;
    }
    this.retryBrokenNow(key);
  }

  retryBrokenNow(key) {
    const raw = SaveManager.readBroken(key);
    if (raw === null) return;
    const done = this.adopt(raw, { protectBrokenKey: key });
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

  /** (48.3) Yedeğe taşınamamış okunamayan yuva kaydının ham metnini dosya olarak indirir. */
  downloadUnreadableSlot(slot) {
    const raw = SaveManager.readRaw(slot);
    if (raw === null) return;
    this.events.emit('save:file', { name: `lmgame-${slot}-${new Date().toISOString().slice(0, 10)}.json`, text: raw });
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
    if (this.attract && this.game.tabLock?.hasOtherOwner()) {
      this.game.tabLock.requestHandoff().then(() => this.importSaveNow(text));
      return;
    }
    this.importSaveNow(text);
  }

  importSaveNow(text) {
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

  /** (48.0) Başlangıç ekranı: verilen adla (ve isteğe bağlı tohumla) yeni kasaba. Mevcut kasaba rafa alınmadan başlamaz. */
  startNewTown(name, seed) {
    if (this.attract && this.game.tabLock?.hasOtherOwner()) {
      this.game.tabLock.requestHandoff().then(() => this.startNewTownNow(name, seed));
      return true;
    }
    return this.startNewTownNow(name, seed);
  }

  startNewTownNow(name, seed) {
    if (isAtTownLimit(SaveManager.storedTownIds())) {
      this.events.emit('toast', { text: SAVE_TEXT.townLimitReached, tone: 'warn', icon: 'demolish' });
      return false;
    }
    const shelved = SaveManager.shelveAllSlotTowns({ clearSlots: true });
    if (!shelved.ok) {
      this.events.emit('toast', { text: SAVE_TEXT.shelfWriteFailed, tone: 'warn', icon: 'demolish' });
      return false;
    }
    SaveManager.clearTitleBrokenNotice();
    const difficulty = this.game.state.crisis?.difficulty;
    const prefs = this.preferences();
    this.game.state.reset(Number.isFinite(seed) ? seed : undefined, name);
    this.restorePreferences(prefs, false); // başlangıç ekranından yeni kasaba: rehber her zaman açık başlar (arka plandaki eski kayıt kapalı olabilir)
    if (difficulty && this.game.state.crisis) this.game.state.crisis.difficulty = difficulty; // (23. aşama) tehlike sıklığı tercihi yeni kasabaya taşınır
    this.reloadScene();
    this.events.emit('toast', { text: `${this.state.townName} kuruldu. Kolay gelsin!`, tone: 'success', icon: 'sun' });
    return true;
  }

  /**
   * (48.0) Oyun içinden "Yeni Harita": önce yaşayan kasabanın o anki hâli ana kayda yazılır, sonra yeni kasaba başlar.
   * Ana kayıt yeni kasabanın ilk kaydına kadar yerinde kalır ("Yükle" ile dönülebilir; yeni kasaba ilk kez kaydedince eski kasaba rafa geçer).
   */
  newGame() {
    const ids = SaveManager.storedTownIds();
    if (!this.attract) {
      const liveId = townIdOf(this.state);
      if (liveId) ids.push(liveId);
    }
    if (isAtTownLimit(ids)) {
      this.events.emit('toast', { text: SAVE_TEXT.townLimitReached, tone: 'warn', icon: 'demolish' });
      return false;
    }
    if (!this.attract) {
      if (!this.write('main')) {
        this.events.emit('toast', { text: SAVE_TEXT.shelfWriteFailed, tone: 'warn', icon: 'demolish' });
        return false;
      }
      const liveId = townIdOf(this.state);
      const sessGuard = SaveManager.shelveSlotIfOtherTown('session', liveId, { clearSlot: true });
      if (!sessGuard.ok) {
        this.events.emit('toast', { text: SAVE_TEXT.shelfWriteFailed, tone: 'warn', icon: 'demolish' });
        return false;
      }
    }
    SaveManager.clear('session');
    const difficulty = this.game.state.crisis?.difficulty;
    const prefs = this.preferences();
    this.game.state.reset();
    this.restorePreferences(prefs);
    if (difficulty && this.game.state.crisis) this.game.state.crisis.difficulty = difficulty; // (23. aşama) tercih yeni haritaya taşınır
    this.reloadScene();
    this.events.emit('toast', { text: 'Yeni harita başladı', tone: 'info', icon: 'sun' });
    return true;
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

  /** HUD'a, başlangıç ekranına ve Ayarlar'a kaydın ve Kasaba Defteri'nin durumunu bildirir. */
  announce() {
    const info = SaveManager.describe('main');
    const excludeTownId = this.attract ? info?.townId ?? null : townIdOf(this.state);
    const rawShelf = SaveManager.listShelf({ excludeTownId });
    // (48.3) "Yeni Harita" sonrası ana kayıtta duran önceki kasaba yaşayan kasabadan farklıysa listede tek kez görünür
    if (!this.attract && info && info.townId && info.townId !== excludeTownId && !rawShelf.some((item) => item.townId === info.townId)) {
      rawShelf.push({ key: MAIN_SLOT_LIST_KEY, source: 'main', ...info, unreadable: false, reason: null });
    }
    const shelf = sortShelfEntries(rawShelf).map((item) => ({
      ...item,
      townTitle: item.tier ? formatTownTitle(item.townName, TOWN_TIERS[item.tier - 1]) : item.townName,
    }));
    const brokenReason = SaveManager.getTitleBrokenReason();
    const brokenWarning = brokenReason
      ? {
          reason: brokenReason,
          text: brokenReason === 'newerVersion' ? SAVE_TEXT.newerVersionWarning : SAVE_TEXT.titleBrokenWarning,
        }
      : null;
    this.events.emit('save:changed', {
      exists: info !== null,
      label: info ? this.label(info) : null,
      townName: info?.townName ?? null,
      townTitle: info?.tier ? formatTownTitle(info.townName, TOWN_TIERS[info.tier - 1]) : info?.townName ?? null,
      population: info?.population ?? null,
      savedAt: info?.savedAt ?? null,
      broken: SaveManager.listBroken(), // (32.7) yedeklenen kayıtlar: [{ key, slot, ts, size }]
      unreadableSlots: SaveManager.listUnreadableSlots(), // (48.3) yedeği yazılamayıp yuvada kalan okunamayan kayıtlar
      shelf, // (48.0) raftaki kasabalar
      brokenWarning, // (48.0) başlangıç ekranı görünür bozuk kayıt uyarısı
      maxTowns: SAVE_LIMITS.maxTowns,
    });
  }
}
