// Oyunu tarayıcı depolamasına (localStorage) yazar / okur. İki yuva vardır:
//   'main'    : "Kaydet" düğmesi ve her sabah 06:00'daki otomatik kayıt; "Yükle" bunu açar
//   'session' : sayfa kapanırken yazılır; F5 ile oyun tam kaldığı yerden devam eder
// Kayıt düz bir nesnedir: GameState.toJSON() + harita farkları + sürüm + kayıt zamanı.
// Burada oyun kuralı yoktur; neyin kaydedileceğine GameState ve sahne karar verir.
import { CONFIG } from '../config.js';
import { GameState, defaultTownName } from './GameState.js';
import { LEGACY_BUILDING_TYPES } from '../data/buildings.js';
import { lifespanFor } from '../systems/Venerable.js';
import { valleyFor } from '../systems/Valley.js';
import { migrateChemistry } from '../systems/Chemistry.js';
import { legacyTerrainToCoords, savedCoreSize } from '../world/TerrainSnapshot.js';
import { migrateMoodlets } from '../systems/Moodlets.js';
import { migrateWants } from '../systems/Wants.js';
import { migrateEvolution } from '../systems/Evolution.js';
import { rescaleAgeDays } from '../systems/LifeStages.js';
import { lifeSeedOf } from '../utils/lifeSeed.js';
import { AGING } from '../data/lifeStages.js';
import { legacyCalendarOffset } from '../data/seasons.js';
import { engineOn } from '../systems/Engines.js';
import { SAVE_KEYS, SAVE_LIMITS } from '../data/save.js';
import {
  townIdOf,
  shelfKeyOf,
  isShelfKey,
  parseShelfKey,
  inspectRaw,
  pickNewerCandidate,
  expendableSlotsForTown,
  isNewerOrEqualSave,
  sortShelfEntries,
} from './TownShelf.js';

const SLOT_KEYS = {
  main: CONFIG.SAVE_KEY,
  session: CONFIG.SESSION_KEY,
  prev: CONFIG.PREV_KEY,
};

// (48.0) Her yazışta büyük kaydı yeniden çözümlememek için yuva kimliği bellekte tutulur;
// başka sekme depolamayı değiştirirse ya da ham metin değişirse yeniden okunur.
const slotCache = new Map();
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (e) => {
    if (!e.key) {
      slotCache.clear();
      return;
    }
    for (const [slot, key] of Object.entries(SLOT_KEYS)) {
      if (e.key === key) slotCache.delete(slot);
    }
  });
}

/**
 * Eski kayıtları bugünkü veriye uyarlar: kaldırılan yapı türleri (ör. Sokak Lambası) yerini alan
 * türe çevrilir; kurulmuş ya da yarım kalmış lambalar yüklenince Sokak Feneri olarak çalışır.
 */
function migrate(data) {
  // (34.1) v41 -> v42: arazi farkları indeks yerine dünya koordinatıyla (harita genişleyince indeks kayardı). Çekirdek boyutu kayıttan
  // (8. aşamadan eski kayıtta 48x48). GameState.restore aynı dönüşümü bir kez daha (zararsızca) yapar.
  if (data.version < 42) {
    const size = savedCoreSize(data);
    data.terrain = legacyTerrainToCoords(data.terrain, size.width, size.height);
  }
  // (29.1) v35 -> v36: mevcut her ilişkiye (puanı olan çiftler, sevgililer / eşler) kimlik çiftinden ve tohumdan türeyen deterministik
  // kimya ve boş duygusal etiket yapısı bağlanır (rastgelelik tüketmez). Daha eski sürümlerin aşağıdaki göçleri sakin alanlarını
  // değiştirmediği için (kimya yalnızca özellik, huy, çıraklık ve Başusta bilgisine bakar) sıra önemli değildir.
  const bindChemistry = data.version < 36;
  // (29.2) v36 -> v37: her sakine boş ruh hali listesi (moodlets: []), duruma boş ruh hali sayaçları (state.moodlets)
  if (data.version < 37) migrateMoodlets(data);
  // (29.4) v38 -> v39: her sakine sıfır eksenler, boş listeler ve sayaçlar; duruma boş evrim sayaçları (özellikler değişmez, zar çekilmez)
  if (data.version < 39) migrateEvolution(data);
  // (29.6-29.7) v39 -> v40: her sakine sadakat 0, evlilik günü ve özel gün yok; boş tören durumu; isyan sürüyorsa elebaşı yok (zar çekmez)
  if (data.version < 40) {
    if (Array.isArray(data.characters)) {
      for (const c of data.characters) {
        if (c && typeof c === 'object') Object.assign(c, { loyalty: 0, weddingDay: null, specialDay: null });
      }
    }
    data.rites = { pending: [], active: null, names: [], held: 0, condolences: 0, celebrated: 0, forgotten: 0 };
    if (data.trust?.revolt && typeof data.trust.revolt === 'object') data.trust.revolt.leaderId = null;
  }
  // (30.4a, 42.0) Yaş ölçeği: gün cinsinden yaş eski kaydın bir yaşından (v40 ve öncesi 16 gün, v41-v42 4 gün; AGING.legacyDaysPerAge) bugünkü
  // AGING.daysPerAge'e (5) bir kez ölçeklenir (yaş ve yaş içindeki ilerleme korunur, aşağı yuvarlama; kimse evre değiştirmez); kuşak yaşı
  // (ageInDays - agedDays) aynı oranla ölçeklenir. ENGINES.swiftAging kapalıyken değişmez. Zar çekmez.
  if (data.version < 43 && engineOn('swiftAging') && Array.isArray(data.characters)) {
    const from = data.version < 41 ? AGING.legacyDaysPerAge.v40 : AGING.legacyDaysPerAge.v42;
    for (const c of data.characters) {
      if (!c || typeof c !== 'object' || !Number.isFinite(c.ageInDays) || c.ageInDays < 0) continue;
      const days = rescaleAgeDays(c.ageInDays, from);
      const cohort = rescaleAgeDays(Math.max(0, c.ageInDays - (Number.isFinite(c.agedDays) ? Math.max(0, c.agedDays) : 0)), from);
      if (Number.isFinite(c.agedDays)) c.agedDays = Math.max(0, Math.min(days, days - cohort));
      c.ageInDays = days;
    }
  }
  // (42.0) v42 -> v43: mevsim 4 günden 7 güne. Gün sayacı ve gün numarası tutan hiçbir alan değişmez; yıl ve mevsim korunsun diye takvim
  // kayması yazılır (seasons.js -> legacyCalendarOffset: mevsim içindeki gün oransal eşlenir, yıl numarası düşmez). Kayma 0 ise alan yazılmaz.
  if (data.version < 43 && data.time && typeof data.time === 'object') {
    const offset = legacyCalendarOffset(data.time.day);
    if (offset > 0) data.calendar = { offset };
    else delete data.calendar;
  }
  // (29.3) v37 -> v38: her sakine boş arzu / korku listeleri, 50 doyum, boş sonuç kaydı; duruma boş sayaçlar (zar çekmez:
  // listeler yüklemeden sonraki ilk 06:00'da dolar)
  if (data.version < 38) migrateWants(data);
  // (28.4) v34 -> v35: tohumdan deterministik Vadi Karakteri, boş Kasaba Doktrini
  if (data.version < 35) {
    data.valley = valleyFor(data.seed);
    data.doctrine = { chosen: null, day: null };
  }
  // (28.3) v33 -> v34: herkese kimliğinden ve tohumdan türeyen deterministik ömür (80-90 yaş), hiç kimse Saygın Büyük değil; yaşam evresi sayaçlarına vefat alanları
  if (data.version < 34) {
    if (Array.isArray(data.characters)) {
      for (const c of data.characters) {
        if (c && typeof c === 'object') {
          c.isVenerable = false;
          c.lifespan = lifespanFor(lifeSeedOf(data), c.id);
        }
      }
    }
    if (data.lifeStages && typeof data.lifeStages === 'object') {
      Object.assign(data.lifeStages, { venerables: 0, deaths: 0, accidents: 0, lastDeath: null });
    }
  }
  // (28.2) v32 -> v33: sakinlere Başusta alanları (hiçbiri Başusta değil), çıraklık sayaçlarına grandmasters / grandmasterSaved
  if (data.version < 33) {
    if (Array.isArray(data.characters)) {
      for (const c of data.characters) {
        if (c && typeof c === 'object') {
          c.isGrandmaster = false;
          c.grandmasterProfession = null;
          c.grandmasterBatches = 0;
        }
      }
    }
    if (data.apprenticeship && typeof data.apprenticeship === 'object') {
      data.apprenticeship.grandmasters = 0;
      data.apprenticeship.grandmasterSaved = 0;
    }
  }
  // (28.1) v31 -> v32: yangınlara Acil Seferberlik bayrağı, vergiye Vergi Fermanı kilidi (alanlar eksikse güvenle eklenir)
  if (data.version < 32) {
    if (Array.isArray(data.buildings)) {
      for (const b of data.buildings) if (b && typeof b === 'object') b.emergencyMuster = false;
    }
    if (data.tax && typeof data.tax === 'object') data.tax.lockedUntil = 0;
  }
  if (bindChemistry) migrateChemistry(data);
  if (Array.isArray(data.buildings)) {
    for (const b of data.buildings) {
      if (b && LEGACY_BUILDING_TYPES[b.type]) b.type = LEGACY_BUILDING_TYPES[b.type];
    }
  }
  return data;
}

const BROKEN_PREFIX = SAVE_KEYS.brokenPrefix;
const MAX_BROKEN = SAVE_LIMITS.maxBroken;
let brokenNotice = false; // (32.7) açılışta "Bir kayıt okunamadı ve yedeklendi." uyarısı için
let titleBrokenReason = null; // (48.0) başlangıç ekranındaki görünür uyarı satırı: 'newerVersion' | 'corrupt' | null

/** Ham metni kayda çevirir (JSON, sürüm, göç). Okunamazsa nedeniyle birlikte hata fırlatır. */
function parseRaw(raw) {
  const data = JSON.parse(raw);
  const supported = data && typeof data === 'object' && data.version >= CONFIG.SAVE_MIN_VERSION && data.version <= CONFIG.SAVE_VERSION;
  if (!supported) throw new Error(`desteklenmeyen kayıt sürümü ${data?.version}`);
  return migrate(data);
}

const storageGet = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

function isQuotaError(err) {
  if (!err) return false;
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 ||
    err.code === 1014 ||
    /quota/i.test(String(err.message ?? ''))
  );
}

/** (48.0) Yuvadaki ham kaydın kimlik / tarih özetini önbellekten (değiştiyse yeniden okuyup) döndürür. Yan etkisizdir. */
function getSlotMeta(slot) {
  const key = SLOT_KEYS[slot];
  if (!key) return null;
  const raw = storageGet(key);
  if (raw === null) {
    slotCache.delete(slot);
    return null;
  }
  const cached = slotCache.get(slot);
  if (cached && cached.raw === raw) return cached;
  const info = inspectRaw(raw);
  const meta = {
    raw,
    ok: info.ok,
    reason: info.reason,
    townId: info.townId,
    savedAt: info.savedAt,
    version: info.version,
  };
  slotCache.set(slot, meta);
  return meta;
}

/** Ham veriden arayüz özeti çıkarır (migrasyon çalıştırmadan). */
function describeParsed(data) {
  if (!data || typeof data !== 'object' || !data.time || !Array.isArray(data.characters)) return null;
  return {
    townId: townIdOf(data),
    seed: data.seed,
    day: data.time.day,
    hour: data.time.hour,
    minute: data.time.minute,
    population: data.characters.length,
    townName: data.townName ?? defaultTownName(data.seed), // eski kayıtlarda ad tohumdan önerilir
    tier: Number.isInteger(data.town?.tier) ? data.town.tier : null, // 10. aşamadan eski kayıtlarda yok
    savedAt: Number.isFinite(data.savedAt) ? data.savedAt : 0,
    version: data.version,
  };
}

export const SaveManager = {
  parseRaw,

  /** (48.0) Yuvanın kimlik ve tarih özeti (yan etkisiz, karantina yapmaz). */
  peek(slot = 'main') {
    return getSlotMeta(slot);
  },

  /**
   * (48.0) Verilen kasabanın en yeni kaydını (oturum / ana / mevcut raf arasında) rafa yazar ve
   * geri okuyup doğrular. Doğrulanmadan true dönmez. Kota dolarsa yalnızca aynı kasabanın daha eski
   * oturum / önceki gün kopyasını silip yeniden dener; başka kasabaya ve broken.* yedeklerine dokunmaz.
   */
  shelveTown(townId) {
    if (!townId) return { ok: false, reason: 'invalid' };
    const shelfKey = shelfKeyOf(townId);
    const mainMeta = getSlotMeta('main');
    const sessionMeta = getSlotMeta('session');
    const shelfRaw = storageGet(shelfKey);
    const shelfInfo = shelfRaw ? inspectRaw(shelfRaw) : null;

    const candidates = [];
    if (sessionMeta?.ok && sessionMeta.townId === townId) {
      candidates.push({ source: 'session', raw: sessionMeta.raw, savedAt: sessionMeta.savedAt });
    }
    if (mainMeta?.ok && mainMeta.townId === townId) {
      candidates.push({ source: 'main', raw: mainMeta.raw, savedAt: mainMeta.savedAt });
    }
    if (shelfInfo?.ok && shelfInfo.townId === townId) {
      candidates.push({ source: 'shelf', raw: shelfRaw, savedAt: shelfInfo.savedAt });
    }
    const best = pickNewerCandidate(candidates);
    if (!best) return { ok: false, reason: 'missing' };
    if (shelfRaw === best.raw) return { ok: true, key: shelfKey, raw: best.raw };

    const writeAndVerify = () => {
      localStorage.setItem(shelfKey, best.raw);
      return storageGet(shelfKey) === best.raw;
    };

    try {
      if (writeAndVerify()) return { ok: true, key: shelfKey, raw: best.raw };
      return { ok: false, reason: 'verify' };
    } catch (err) {
      if (!isQuotaError(err)) {
        console.warn('Kasaba rafa yazılamadı:', err);
        return { ok: false, reason: 'error' };
      }
      const expendable = expendableSlotsForTown(townId, {
        main: mainMeta,
        session: sessionMeta,
        prev: getSlotMeta('prev'),
      });
      for (const slot of expendable) {
        this.clear(slot);
        try {
          if (writeAndVerify()) return { ok: true, key: shelfKey, raw: best.raw };
        } catch (retryErr) {
          if (!isQuotaError(retryErr)) {
            console.warn('Kasaba rafa yazılamadı:', retryErr);
            return { ok: false, reason: 'error' };
          }
        }
      }
      console.warn('Kasaba rafa yazılamadı (depolama dolu):', err);
      return { ok: false, reason: 'quota' };
    }
  },

  /**
   * (48.0, 48.3) Tek merkezli üstüne yazma koruması:
   * - Yuvada okunamayan (bozuk ya da daha yeni sürüm) bir kayıt varsa önce yedeği yazılıp doğrulanır;
   *   yedek yazılamazsa üstüne yazmaya izin verilmez.
   * - Yuvada BAŞKA bir kasabanın geçerli kaydı varsa önce o kasabanın en yeni kaydı rafa yazılır ve doğrulanır.
   */
  ensureSlotSafeForTown(slot, targetTownId) {
    if (slot !== 'main' && slot !== 'session') return { ok: true };
    const meta = getSlotMeta(slot);
    if (!meta) return { ok: true };
    if (!meta.ok) {
      const key = this.quarantine(slot, { clear: false });
      if (!key) return { ok: false, reason: 'quota' };
      return { ok: true, quarantined: key };
    }
    if (!meta.townId || meta.townId === targetTownId) return { ok: true };
    const res = this.shelveTown(meta.townId);
    if (!res.ok) return { ok: false, reason: res.reason };
    return { ok: true, shelved: meta.townId };
  },

  /** (48.0) Yuvada etkin kasabadan başka bir kasaba varsa rafa alır; doğrulanınca isteğe bağlı yuvayı temizler. */
  shelveSlotIfOtherTown(slot, activeTownId, { clearSlot = false } = {}) {
    const res = this.ensureSlotSafeForTown(slot, activeTownId);
    if (res.ok && res.shelved && clearSlot) this.clear(slot);
    return res;
  },

  /** (48.0, 48.3) Yeni kasaba başlamadan önce ana ve oturum yuvalarındaki bütün kasabaları rafa, okunamayanları yedeğe alıp doğrular. */
  shelveAllSlotTowns({ clearSlots = false } = {}) {
    const townIds = new Set();
    const unreadableSlots = [];
    for (const slot of ['session', 'main']) {
      const meta = getSlotMeta(slot);
      if (!meta) continue;
      if (meta.ok && meta.townId) townIds.add(meta.townId);
      else if (!meta.ok) unreadableSlots.push(slot);
    }
    for (const slot of unreadableSlots) {
      const key = this.quarantine(slot, { clear: false });
      if (!key) return { ok: false, reason: 'quota' };
    }
    for (const id of townIds) {
      const res = this.shelveTown(id);
      if (!res.ok) return res;
    }
    if (clearSlots && (townIds.size > 0 || unreadableSlots.length > 0)) {
      this.clear('session');
      this.clear('main');
    }
    return { ok: true, shelved: [...townIds] };
  },

  /** (48.0) Yuvada beklenen kasabanın geçerli bir kaydının gerçekten yazıldığını geri okuyup doğrular. */
  verifySlotTown(slot, expectedTownId) {
    const key = SLOT_KEYS[slot];
    if (!key || !expectedTownId) return false;
    const raw = storageGet(key);
    if (!raw) return false;
    const info = inspectRaw(raw);
    return info.ok && info.townId === expectedTownId;
  },

  /**
   * @param {object} snapshot GameState.toJSON() çıktısı + terrain
   * (45.1, 48.0) Ana ya da oturum yuvasına başka bir kasabanın üstüne yazılacaksa önce o kasaba
   * rafa yazılıp doğrulanır. Ana kayıt kota hatasına takılırsa sırayla önce oturum kaydını ('session'),
   * sonra önceki gün yedeğini ('prev') temizleyip yeniden dener (başka bir kasabanın kaydına, raftaki
   * kasabalara, el kayıt yuvalarına ve lmgame.save.broken.* yedeklerine ASLA dokunmaz).
   */
  write(snapshot, slot = 'main') {
    const key = SLOT_KEYS[slot];
    if (!key) return false;
    const targetTownId = townIdOf(snapshot);
    if (slot === 'main' || slot === 'session') {
      const guard = this.ensureSlotSafeForTown(slot, targetTownId);
      if (!guard.ok) return false;
    }
    const savedAt = Date.now();
    let json;
    try {
      json = JSON.stringify({ ...snapshot, version: CONFIG.SAVE_VERSION, savedAt });
    } catch (err) {
      console.warn('Kayıt başarısız:', err);
      return false;
    }
    const recordCache = () => {
      slotCache.set(slot, {
        raw: json,
        ok: true,
        reason: null,
        townId: targetTownId,
        savedAt,
        version: CONFIG.SAVE_VERSION,
      });
    };
    try {
      localStorage.setItem(key, json);
      recordCache();
      return true;
    } catch (err) {
      if (slot === 'main' && isQuotaError(err)) {
        for (const expendable of ['session', 'prev']) {
          if (storageGet(SLOT_KEYS[expendable]) === null) continue;
          const expMeta = getSlotMeta(expendable);
          // Başka bir kasabanın geçerli kaydıysa kota açmak için silme
          if (expMeta?.ok && expMeta.townId && targetTownId && expMeta.townId !== targetTownId) continue;
          this.clear(expendable);
          try {
            localStorage.setItem(key, json);
            recordCache();
            return true;
          } catch (retryErr) {
            if (!isQuotaError(retryErr)) {
              console.warn('Kayıt başarısız:', retryErr);
              return false;
            }
          }
        }
      }
      console.warn('Kayıt başarısız:', err);
      return false;
    }
  },

  /** Yuvadaki ham metin ya da null (yok / depolama erişilemez). */
  readRaw(slot = 'main') {
    return storageGet(SLOT_KEYS[slot]);
  },

  /**
   * (32.7) Yuvadaki kayıt ya da null (yok, bozuk ya da desteklenmeyen sürümden). Okunamayan kayıt SİLİNMEZ:
   * ham metin önce yedek anahtarına kopyalanır, yalnızca yedek yazıldıysa yuva temizlenir.
   */
  read(slot = 'main') {
    const raw = storageGet(SLOT_KEYS[slot]);
    if (!raw) return null;
    try {
      return parseRaw(raw);
    } catch (err) {
      console.warn(`${slot} kaydı okunamadı:`, err);
      this.quarantine(slot);
      return null;
    }
  },

  /**
   * (32.7) Yuvanın ham verisini `lmgame.save.broken.<yuva>.<zaman damgası>` anahtarına kopyalar (en çok 3 yedek, en eskisi
   * silinir), sonra yuvayı temizler. Yedek yazılamazsa yuva olduğu gibi kalır. Dönüş: yedek anahtarı ya da null.
   */
  quarantine(slot = 'main', { clear = true } = {}) {
    const raw = storageGet(SLOT_KEYS[slot]);
    if (raw === null) return null;
    const reason = inspectRaw(raw).reason === 'newerVersion' ? 'newerVersion' : 'corrupt';
    brokenNotice = true;
    titleBrokenReason = reason;
    const key = this.backupRaw(slot, raw);
    if (key === null) return null;
    if (clear) this.clear(slot);
    return key;
  },

  /**
   * Ham metni yedek anahtarına yazar, geri okuyup doğrular ve sınırı uygular.
   * (48.3) protectKey verilmişse (ör. "Yeniden dene" ile yüklenmekte olan yedek), sınır temizliğinde silinmez.
   * Dönüş: doğrulanmış anahtar ya da null.
   */
  backupRaw(slot, raw, { protectKey = null } = {}) {
    try {
      let ts = Date.now();
      while (localStorage.getItem(`${BROKEN_PREFIX}${slot}.${ts}`) !== null) ts += 1;
      const key = `${BROKEN_PREFIX}${slot}.${ts}`;
      localStorage.setItem(key, raw);
      if (storageGet(key) !== raw) {
        this.removeBroken(key);
        return null;
      }
      const all = this.listBroken(); // eskiden yeniye
      let excess = Math.max(0, all.length - MAX_BROKEN);
      for (const old of all) {
        if (excess <= 0) break;
        if (old.key === key || (protectKey && old.key === protectKey)) continue;
        this.removeBroken(old.key);
        excess -= 1;
      }
      return key;
    } catch (err) {
      console.warn('Yedek yazılamadı:', err);
      return null;
    }
  },

  /**
   * (48.3) "Dosyadan yükle" ve "Yeniden dene" öncesinde, aynı kasabanın raf / oturum / ana yuvasında
   * duran daha yeni (ya da en az aynı ilerlemedeki farklı) kaydını ÖNCE yedeğe yazıp doğrular.
   * Yedek yazılamazsa { ok: false } döner ve hiçbir kayıt değiştirilmez.
   */
  backupNewerSameTown(targetTownId, incomingData, incomingRaw, { protectKey = null, extraLiveRaw = null } = {}) {
    if (!targetTownId || !incomingData) return { ok: true, backedUpKey: null };
    const candidates = [];
    const checkCandidate = (source, raw) => {
      if (!raw || raw === incomingRaw) return;
      const info = inspectRaw(raw);
      if (!info.ok || info.townId !== targetTownId || !info.data) return;
      if (isNewerOrEqualSave(info.data, incomingData)) {
        candidates.push({ source, raw, savedAt: info.savedAt, day: info.data.time?.day ?? 0 });
      }
    };
    checkCandidate('shelf', this.readShelfRaw(shelfKeyOf(targetTownId)));
    checkCandidate('session', storageGet(SLOT_KEYS.session));
    checkCandidate('main', storageGet(SLOT_KEYS.main));
    if (extraLiveRaw) checkCandidate('main', extraLiveRaw);
    if (candidates.length === 0) return { ok: true, backedUpKey: null };
    // En yüksek gün, sonra en yüksek savedAt kazanır
    candidates.sort((a, b) => (b.day - a.day) || (b.savedAt - a.savedAt));
    const best = candidates[0];
    const key = this.backupRaw(best.source, best.raw, { protectKey });
    if (!key) return { ok: false, reason: 'backupFailed' };
    return { ok: true, backedUpKey: key, source: best.source };
  },

  /** Yedekler, eskiden yeniye: [{ key, slot, ts, size }]. */
  listBroken() {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(BROKEN_PREFIX)) continue;
        const [slot, ts] = key.slice(BROKEN_PREFIX.length).split('.');
        out.push({ key, slot, ts: Number(ts) || 0, size: (localStorage.getItem(key) ?? '').length });
      }
    } catch {
      /* depolama erişilemez */
    }
    return out.sort((a, b) => a.ts - b.ts || a.key.localeCompare(b.key));
  },

  readBroken(key) {
    return key?.startsWith(BROKEN_PREFIX) ? storageGet(key) : null;
  },

  removeBroken(key) {
    try {
      if (key?.startsWith(BROKEN_PREFIX)) localStorage.removeItem(key);
    } catch {
      /* depolama erişilemez */
    }
  },

  /** (48.3) Canlı bir kasaba anlık görüntüsünü doğrudan kendi raf anahtarına yazar ve geri okuyup doğrular. */
  writeSnapshotToShelf(snapshot) {
    const id = townIdOf(snapshot);
    if (!id) return { ok: false, reason: 'invalid' };
    const key = shelfKeyOf(id);
    let json;
    try {
      json = JSON.stringify({ ...snapshot, version: CONFIG.SAVE_VERSION, savedAt: Date.now() });
    } catch (err) {
      console.warn('Kasaba rafa yazılamadı:', err);
      return { ok: false, reason: 'error' };
    }
    try {
      localStorage.setItem(key, json);
      if (storageGet(key) === json) return { ok: true, key, townId: id };
      return { ok: false, reason: 'verify' };
    } catch (err) {
      console.warn('Kasaba rafa yazılamadı:', err);
      return { ok: false, reason: isQuotaError(err) ? 'quota' : 'error' };
    }
  },

  /** (48.0, 48.3) Raftaki kasabaların özeti (en son kaydedilen başta). Okunamayan / daha yeni sürüm kayıtlar sessizce düşmez. */
  listShelf({ excludeTownId = null } = {}) {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!isShelfKey(key)) continue;
        const raw = localStorage.getItem(key);
        const info = inspectRaw(raw);
        if (info.ok && info.data) {
          const desc = describeParsed(info.data);
          if (!desc) continue;
          if (excludeTownId && desc.townId === excludeTownId) continue;
          out.push({ key, ...desc, unreadable: false, reason: null });
          continue;
        }
        // Okunamayan ya da daha yeni sürüm raf kaydı: listeden düşmez, adı (okunabiliyorsa) ve nedeni ile görünür
        const townId = info.townId ?? parseShelfKey(key);
        if (excludeTownId && townId === excludeTownId) continue;
        const seed = Number.isFinite(Number(info.data?.seed)) ? Number(info.data.seed) : null;
        const townName = info.data?.townName ?? (seed !== null ? defaultTownName(seed) : 'Bilinmeyen kasaba');
        out.push({
          key,
          townId,
          seed,
          day: Number.isFinite(info.data?.time?.day) ? info.data.time.day : null,
          hour: null,
          minute: null,
          population: Array.isArray(info.data?.characters) ? info.data.characters.length : null,
          townName,
          tier: Number.isInteger(info.data?.town?.tier) ? info.data.town.tier : null,
          savedAt: Number.isFinite(info.savedAt) ? info.savedAt : 0,
          version: info.version,
          unreadable: true,
          reason: info.reason ?? 'corrupt',
        });
      }
    } catch {
      /* depolama erişilemez */
    }
    return sortShelfEntries(out);
  },

  readShelfRaw(key) {
    return isShelfKey(key) ? storageGet(key) : null;
  },

  removeShelf(key) {
    try {
      if (isShelfKey(key)) localStorage.removeItem(key);
    } catch {
      /* depolama erişilemez */
    }
  },

  /** (48.0, 48.3) Depolamadaki (raf + ana + oturum) bütün benzersiz kasaba kimlikleri (okunamayan raf kayıtları dahil). */
  storedTownIds() {
    const ids = new Set();
    for (const slot of ['main', 'session']) {
      const meta = getSlotMeta(slot);
      if (!meta) continue;
      if (meta.ok && meta.townId) ids.add(meta.townId);
      else if (!meta.ok) ids.add(meta.townId || `unreadable:${slot}`);
    }
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!isShelfKey(key)) continue;
        const info = inspectRaw(localStorage.getItem(key));
        const id = info.townId || parseShelfKey(key);
        if (id) ids.add(id);
      }
    } catch {
      /* depolama erişilemez */
    }
    return [...ids];
  },

  /** Yeni bir yedek oluştuysa true döner (uyarıyı sıfırlamadan). */
  hasBrokenNotice() {
    return brokenNotice;
  },

  /** Yeni bir yedek oluştuysa true döner ve uyarıyı sıfırlar. */
  takeNotice() {
    const had = brokenNotice;
    brokenNotice = false;
    return had;
  },

  /** (48.3) Yedeğe taşınamayıp doğrudan yuvada kalmış okunamayan kayıtlar: [{ slot, reason, size }]. */
  listUnreadableSlots() {
    const out = [];
    for (const slot of ['main', 'session']) {
      const meta = getSlotMeta(slot);
      if (!meta || meta.ok) continue;
      out.push({ slot, reason: meta.reason, size: meta.raw.length });
    }
    return out;
  },

  /** (48.0, 48.3) Başlangıç ekranında gösterilecek bozuk kayıt nedeni ('newerVersion' | 'corrupt' | null). */
  getTitleBrokenReason() {
    if (titleBrokenReason) return titleBrokenReason;
    const unread = this.listUnreadableSlots();
    if (unread.length === 0) return null;
    return unread.some((u) => u.reason === 'newerVersion') ? 'newerVersion' : 'corrupt';
  },

  /** (48.0) Oyuncu oyuna girince başlangıç ekranındaki bozuk kayıt uyarısını temizler. */
  clearTitleBrokenNotice() {
    titleBrokenReason = null;
  },

  /**
   * (36.0, SAV-03; 48.0) Yuvadaki mevcut kayıt okunabilir, geçerli ve (verilmişse) aynı kasabaya aitse
   * `lmgame.save.prev` anahtarına kopyalar. Okunamazsa ya da başka kasabaysa yuvaya dokunmaz ve false döner.
   */
  copyToPrev(slot = 'main', expectedTownId = null) {
    const raw = storageGet(SLOT_KEYS[slot]);
    if (!raw) return false;
    try {
      const data = parseRaw(raw);
      if (expectedTownId && townIdOf(data) !== expectedTownId) return false;
      new GameState().restore(data);
    } catch {
      return false;
    }
    try {
      localStorage.setItem(CONFIG.PREV_KEY, raw);
      slotCache.delete('prev');
      return true;
    } catch (err) {
      console.warn('Önceki gün yedeği yazılamadı:', err);
      return false;
    }
  },

  exists(slot = 'main') {
    return this.read(slot) !== null;
  },

  /** Arayüzde göstermek için kısa özet: { day, hour, minute, population, townName, tier, savedAt, townId } ya da null. */
  describe(slot = 'main') {
    const data = this.read(slot);
    if (!data) return null;
    return describeParsed(data);
  },

  clear(slot = 'main') {
    slotCache.delete(slot);
    try {
      localStorage.removeItem(SLOT_KEYS[slot]);
    } catch {
      /* depolama erişilemez */
    }
  },
};
