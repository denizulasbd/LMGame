// (48.1) İki sekme koruması: aynı anda yalnızca tek sekme oynar ve kaydeder (en son açılan ya da
// "Burada sürdür" diyen). Eski sekme durur, hiçbir yuvaya yazmaz ve ekranda uyarı gösterir.
// Devir sırasında BroadcastChannel ile eski sekmenin son hâlini oturum yuvasına yazması beklenir
// (en çok ~300 ms). Başka sekme yoksa 0 ms bekleme; BroadcastChannel yoksa storage olayı ile yine çalışır.
import { SAVE_KEYS, SAVE_LIMITS } from '../data/save.js';
import { SaveManager } from '../state/SaveManager.js';
import { chooseBootOrder, townIdOf } from '../state/TownShelf.js';

function makeTabId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export class TabLock {
  constructor(game) {
    this.game = game;
    this.tabId = makeTabId();
    this.owned = false;
    this.superseded = false;
    this.handoffFlushing = false;
    this.resuming = false;
    this.closing = false; // (49.0) pagehide'dan sonra true: sayfa bfcache'ten dönmedikçe sahiplik yeniden alınmaz
    this.lastKnownSavedAt = 0;
    this.heartbeatTimer = null;
    this.pendingFlushWaiters = new Map();
    this.channel = null;

    if (typeof BroadcastChannel === 'function') {
      try {
        this.channel = new BroadcastChannel(SAVE_KEYS.tabChannel);
        this.channel.onmessage = (event) => this.onChannelMessage(event?.data);
      } catch {
        this.channel = null;
      }
    }

    this.onStorage = (e) => {
      if (e.key !== SAVE_KEYS.tabOwner) return;
      if (!this.owned || this.superseded) return;
      const next = this.parseOwner(e.newValue);
      if (next && next.id !== this.tabId) this.yieldToOther();
    };

    this.onVisibility = () => {
      const saves = this.game.scenes.current?.saves;
      if (document.visibilityState === 'hidden') {
        if (this.canWrite() && saves && !saves.attract) {
          saves.persistSession();
          this.noteSaved();
        }
        return;
      }
      if (document.visibilityState === 'visible' && this.owned && !this.superseded) {
        const owner = this.readOwner();
        if (owner && owner.id !== this.tabId) {
          this.yieldToOther();
        } else {
          this.writeLease();
        }
      }
    };

    this.onPageHide = () => {
      this.closing = true; // (49.0) ardından gelen visibilitychange (hidden) canWrite() ile sahipliği geri almasın
      if (!this.owned || this.superseded) return;
      const saves = this.game.scenes.current?.saves;
      if (saves && !saves.attract) {
        saves.persistSession();
        this.noteSaved();
      }
      this.release();
    };

    // (48.3) beforeunload yalnızca kaydeder, sahipliği bırakmaz (gezinme iptal olabilir ya da 204/indirme dönebilir);
    // sahiplik yalnızca pagehide'da bırakılır.
    this.onBeforeUnload = () => {
      if (!this.owned || this.superseded) return;
      const saves = this.game.scenes.current?.saves;
      if (saves && !saves.attract) {
        saves.persistSession();
        this.noteSaved();
      }
    };

    // bfcache (geri/ileri tuşu) dönüşü: başka sekme sahipse ya da kayıt ilerlediyse eski sekme üstüne yazmaz
    this.onPageShow = (event) => {
      if (!event?.persisted) return;
      this.closing = false;
      const scene = this.game.scenes.current;
      if (!scene || scene.attract) return;
      if (this.superseded || this.hasOtherOwner()) {
        this.yieldToOther();
        return;
      }
      const newestTs = this.latestStoredSavedAt();
      if (newestTs > this.lastKnownSavedAt) {
        this.reloadLatestAndClaim();
      } else {
        this.claim();
      }
    };

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('storage', this.onStorage);
      window.addEventListener('pagehide', this.onPageHide);
      window.addEventListener('beforeunload', this.onBeforeUnload);
      window.addEventListener('pageshow', this.onPageShow);
    }
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', this.onVisibility);
    }

    this.game.events.on('ui:resumeTabHere', () => {
      this.takeOverAndResume();
    });
  }

  parseOwner(raw) {
    if (!raw) return null;
    try {
      const obj = JSON.parse(raw);
      if (obj && typeof obj.id === 'string' && Number.isFinite(obj.ts)) return obj;
    } catch {
      /* bozuk değer yok sayılır */
    }
    return null;
  }

  readOwner() {
    try {
      const obj = this.parseOwner(localStorage.getItem(SAVE_KEYS.tabOwner));
      if (!obj) return null;
      if (Date.now() - obj.ts > SAVE_LIMITS.tabStaleMs) return null;
      return obj;
    } catch {
      return null;
    }
  }

  /** Başka bir etkin sekme sahipliği elinde tutuyor mu? (Yoksa açılış 0 ms gecikmesiz devam eder.) */
  hasOtherOwner() {
    const owner = this.readOwner();
    return Boolean(owner && owner.id !== this.tabId);
  }

  /**
   * Bu sekme şu an kayıt yuvalarına yazabilir mi?
   * (48.3) Etkin kasabadaysa, başka sekmeye devredilmediyse ve başka sahibi yoksa sahipliği kendiliğinden geri alır.
   */
  canWrite() {
    if (this.handoffFlushing) return true;
    if (this.superseded) return false;
    if (this.owned) return true;
    if (this.closing) return false; // (49.0) kapanan sayfa son hâlini pagehide'da yazdı
    const scene = this.game.scenes.current;
    if (scene && !scene.attract && !this.hasOtherOwner()) {
      this.claim();
      return true;
    }
    return false;
  }

  noteSaved(ts = Date.now()) {
    if (ts > this.lastKnownSavedAt) this.lastKnownSavedAt = ts;
  }

  latestStoredSavedAt() {
    const mainTs = SaveManager.peek('main')?.savedAt ?? 0;
    const sessionTs = SaveManager.peek('session')?.savedAt ?? 0;
    return Math.max(mainTs, sessionTs);
  }

  writeLease() {
    try {
      localStorage.setItem(SAVE_KEYS.tabOwner, JSON.stringify({ id: this.tabId, ts: Date.now() }));
    } catch {
      /* depolama erişilemez / kota doluysa sekme çalışmayı sürdürür */
    }
  }

  /** Etkin kasabaya girince sahipliği alır. Başlangıç ekranı bunu çağırmaz. */
  claim() {
    this.owned = true;
    this.superseded = false;
    this.writeLease();
    this.noteSaved(this.latestStoredSavedAt());
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      if (!this.owned || this.superseded) return;
      const owner = this.readOwner();
      if (owner && owner.id !== this.tabId) {
        this.yieldToOther();
        return;
      }
      this.writeLease();
    }, SAVE_LIMITS.tabHeartbeatMs);
    this.game.events.emit('tab:superseded', { active: false });
    this.post({ type: 'claimed', from: this.tabId });
  }

  /** Sahipliği bırakır (kapanış ya da başlangıç ekranına dönüş); başka sekmenin kilidine dokunmaz. */
  release() {
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
    this.owned = false;
    try {
      const owner = this.parseOwner(localStorage.getItem(SAVE_KEYS.tabOwner));
      if (owner && owner.id === this.tabId) localStorage.removeItem(SAVE_KEYS.tabOwner);
    } catch {
      /* depolama erişilemez */
    }
  }

  /** Başka sekme devreye girdi: bu sekme durur, yazmaz ve ekranda uyarı gösterir. */
  yieldToOther() {
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
    this.owned = false;
    this.superseded = true;
    this.game.loop.stop();
    this.game.events.emit('tab:superseded', { active: true });
  }

  post(msg) {
    if (!this.channel) return;
    try {
      this.channel.postMessage(msg);
    } catch {
      /* kanal kapalıysa yok sayılır */
    }
  }

  /**
   * Yeni sekme kaydı okumadan önce eski sekmeden son hâlini yazmasını ister.
   * BroadcastChannel yoksa hemen döner; yanıt gelmezse en çok ~300 ms bekler.
   * (Tarayıcıda BroadcastChannel iletisi localStorage eşitlemesinden birkaç ms önce ulaşabilir;
   * bu yüzden yazılan savedAt depolamada görünene dek aynı süre içinde beklenir.)
   */
  requestHandoff(timeoutMs = SAVE_LIMITS.handoffTimeoutMs) {
    if (!this.channel || !this.hasOtherOwner()) return Promise.resolve(false);
    const reqId = `${this.tabId}:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`;
    return new Promise((resolve) => {
      let done = false;
      let expectedSavedAt = 0;
      let pollTimer = null;
      const cleanup = () => {
        clearTimeout(timer);
        clearInterval(pollTimer);
        this.pendingFlushWaiters.delete(reqId);
        if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
          window.removeEventListener('storage', onSyncStorage);
        }
      };
      const finish = (flushed) => {
        if (done) return;
        done = true;
        cleanup();
        resolve(flushed);
      };
      const isSynced = () => (SaveManager.peek('session')?.savedAt ?? 0) >= expectedSavedAt;
      const onSyncStorage = () => {
        if (expectedSavedAt > 0 && isSynced()) finish(true);
      };
      const timer = setTimeout(() => finish(false), timeoutMs);
      this.pendingFlushWaiters.set(reqId, (msg) => {
        if (!msg?.ok || !msg?.savedAt) {
          finish(Boolean(msg?.ok));
          return;
        }
        expectedSavedAt = msg.savedAt;
        if (isSynced()) {
          finish(true);
          return;
        }
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
          window.addEventListener('storage', onSyncStorage);
        }
        pollTimer = setInterval(() => {
          if (isSynced()) finish(true);
        }, 10);
      });
      try {
        this.channel.postMessage({ type: 'takeover', from: this.tabId, reqId });
      } catch {
        finish(false);
      }
    });
  }

  onChannelMessage(msg) {
    if (!msg || typeof msg !== 'object' || msg.from === this.tabId) return;
    if (msg.type === 'flushed' && msg.reqId) {
      this.pendingFlushWaiters.get(msg.reqId)?.(msg);
      return;
    }
    if (msg.type === 'takeover') {
      if (this.owned && !this.superseded) {
        // Eski sekme durmadan hemen önce son hâlini oturum kaydına yazar
        this.handoffFlushing = true;
        let ok = false;
        let savedAt = 0;
        try {
          const saves = this.game.scenes.current?.saves;
          if (saves && !saves.attract) {
            ok = saves.write('session');
            if (ok) {
              savedAt = SaveManager.peek('session')?.savedAt || Date.now();
              this.noteSaved(savedAt);
            }
          }
        } finally {
          this.handoffFlushing = false;
        }
        this.yieldToOther();
        this.post({ type: 'flushed', from: this.tabId, to: msg.from, reqId: msg.reqId, ok, savedAt });
      }
      return;
    }
    if (msg.type === 'claimed') {
      if (this.owned && !this.superseded) this.yieldToOther();
    }
  }

  /** En yeni kaydı (oturum / ana) açıp bu sekmeyi etkin kılar. */
  reloadLatestAndClaim() {
    const order = chooseBootOrder(SaveManager.peek('main'), SaveManager.peek('session'));
    let loadedSlot = null;
    for (const { slot } of order) {
      const data = SaveManager.read(slot);
      if (!data) continue;
      try {
        this.game.state.restore(data);
        this.game.scenes.switchTo('town', { attract: false });
        loadedSlot = slot;
        break;
      } catch (err) {
        console.warn(`${slot} kaydı devralınamadı:`, err);
        SaveManager.quarantine(slot);
      }
    }
    if (loadedSlot) {
      const otherSlot = loadedSlot === 'session' ? 'main' : 'session';
      const res = SaveManager.shelveSlotIfOtherTown(otherSlot, townIdOf(this.game.state), { clearSlot: true });
      if (res.shelved) this.game.scenes.current?.saves?.announce();
    } else {
      this.claim();
    }
    this.game.loop.start();
  }

  /** "Burada sürdür" düğmesi: öteki sekmeden son hâli alır, en yeni kaydı açar ve bu sekmeyi etkin yapar. */
  async takeOverAndResume() {
    if (this.resuming) return;
    this.resuming = true;
    try {
      await this.requestHandoff();
      this.reloadLatestAndClaim();
    } finally {
      this.resuming = false;
    }
  }
}
