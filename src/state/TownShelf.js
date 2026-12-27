// (48.0) Kasaba Defteri saf hesapları: kasaba kimliği, raf anahtarı, açılış sırası,
// kota kurtarma seçimi ve sınır denetimi. Depolamaya ya da DOM'a dokunmaz.
import { CONFIG } from '../config.js';
import { SAVE_KEYS, SAVE_LIMITS } from '../data/save.js';
import { lifeSeedOf } from '../utils/lifeSeed.js';

/** Kasabanın kararlı kimliği: harita tohumu + hayat tohumu. Kasaba adı değişebilir, kimlikte kullanılmaz. */
export function townIdOf(record) {
  if (!record || typeof record !== 'object') return null;
  const seed = Number(record.seed);
  if (!Number.isFinite(seed)) return null;
  return `${seed}-${lifeSeedOf(record)}`;
}

/** Verilen kasaba kimliğinin raf anahtarı (`lmgame.save.town.<tohum>-<hayatTohumu>`). */
export function shelfKeyOf(townId) {
  return `${SAVE_KEYS.shelfPrefix}${townId}`;
}

/** Anahtar geçerli bir raf anahtarı mı? */
export function isShelfKey(key) {
  return typeof key === 'string' && key.startsWith(SAVE_KEYS.shelfPrefix) && key.length > SAVE_KEYS.shelfPrefix.length;
}

/** Raf anahtarından kasaba kimliğini çıkarır. */
export function parseShelfKey(key) {
  return isShelfKey(key) ? key.slice(SAVE_KEYS.shelfPrefix.length) : null;
}

/**
 * Ham kayıt metnini yan etkisiz inceler (göç ya da karantina çalıştırmaz).
 * Dönüş: { ok, reason: null|'corrupt'|'unsupported'|'newerVersion', townId, savedAt, version, data }
 */
export function inspectRaw(raw) {
  if (typeof raw !== 'string' || !raw) {
    return { ok: false, reason: 'corrupt', townId: null, savedAt: 0, version: null, data: null };
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'corrupt', townId: null, savedAt: 0, version: null, data: null };
  }
  if (!data || typeof data !== 'object') {
    return { ok: false, reason: 'corrupt', townId: null, savedAt: 0, version: null, data: null };
  }
  const version = data.version;
  if (typeof version !== 'number' || !Number.isFinite(version)) {
    return { ok: false, reason: 'corrupt', townId: null, savedAt: 0, version: null, data: null };
  }
  if (version > CONFIG.SAVE_VERSION) {
    return { ok: false, reason: 'newerVersion', townId: townIdOf(data), savedAt: Number(data.savedAt) || 0, version, data };
  }
  if (version < CONFIG.SAVE_MIN_VERSION) {
    return { ok: false, reason: 'unsupported', townId: townIdOf(data), savedAt: Number(data.savedAt) || 0, version, data };
  }
  const townId = townIdOf(data);
  if (!townId) {
    return { ok: false, reason: 'corrupt', townId: null, savedAt: 0, version, data: null };
  }
  const savedAt = Number.isFinite(data.savedAt) ? data.savedAt : 0;
  return { ok: true, reason: null, townId, savedAt, version, data };
}

/**
 * Aday kayıtlar içinden en yeni olanı seçer (savedAt büyük olan kazanır;
 * eşitse ya da savedAt yoksa listede önce gelen kazanır).
 */
export function pickNewerCandidate(candidates) {
  let best = null;
  for (const item of candidates) {
    if (!item || typeof item.raw !== 'string') continue;
    const ts = Number.isFinite(item.savedAt) ? item.savedAt : 0;
    if (!best || ts > best.savedAt) best = { ...item, savedAt: ts };
  }
  return best;
}

/**
 * Açılışta hangi yuvanın önce deneneceğini seçer:
 * ana ve oturum ikisi de okunabilirse savedAt değeri büyük olan önce açılır;
 * eşitse ya da savedAt yoksa bugünkü gibi oturum önce açılır.
 */
export function chooseBootOrder(mainInfo, sessionInfo) {
  const mainTs = mainInfo?.ok && Number.isFinite(mainInfo.savedAt) ? mainInfo.savedAt : 0;
  const sessionTs = sessionInfo?.ok && Number.isFinite(sessionInfo.savedAt) ? sessionInfo.savedAt : 0;
  if (mainInfo?.ok && sessionInfo?.ok && mainTs > sessionTs) {
    return [
      { slot: 'main', attract: false },
      { slot: 'session', attract: false },
    ];
  }
  return [
    { slot: 'session', attract: false },
    { slot: 'main', attract: true },
  ];
}

/**
 * Rafa yazarken kota dolarsa silinebilecek daha eski / yedek aynı kasaba yuvalarını döndürür.
 * Başka bir kasabaya ya da en yeni tek kopyaya ASLA dokunmaz.
 */
export function expendableSlotsForTown(targetTownId, { main, session, prev }) {
  if (!targetTownId) return [];
  const out = [];
  const mainHas = main?.ok && main.townId === targetTownId;
  const sessionHas = session?.ok && session.townId === targetTownId;
  const prevHas = prev?.ok && prev.townId === targetTownId;
  // Oturum, ana kayıttan daha eski ya da ona eşit kopyaysa (ana kayıt yerindeyken) temizlenebilir
  if (sessionHas && mainHas && main.savedAt >= session.savedAt) {
    out.push('session');
  }
  // Önceki gün yedeği aynı kasabanın daha eski kopyasıysa ve daha yeni bir kopya duruyorsa temizlenebilir
  if (prevHas && ((mainHas && main.savedAt >= prev.savedAt) || (sessionHas && session.savedAt >= prev.savedAt))) {
    out.push('prev');
  }
  return out;
}

/** Benzersiz geçerli kasaba kimliği sayısı. */
export function countDistinctTowns(townIds) {
  const set = new Set();
  for (const id of townIds) if (id) set.add(id);
  return set.size;
}

/** Yeni kasaba sınırı (varsayılan 4) dolu mu? */
export function isAtTownLimit(townIds, maxTowns = SAVE_LIMITS.maxTowns) {
  return countDistinctTowns(townIds) >= maxTowns;
}

/**
 * (48.3) Mevcut aynı kasaba kaydı, yüklenmekte olan dosyadan daha yeni (ya da en az aynı ilerlemede) mi?
 * Eski bir dosya yüklenirken daha yeni ilerlemenin kaybolmaması için kullanılır.
 */
export function isNewerOrEqualSave(existingData, incomingData) {
  if (!existingData || !incomingData) return false;
  const exDay = Number.isFinite(existingData.time?.day) ? existingData.time.day : 0;
  const inDay = Number.isFinite(incomingData.time?.day) ? incomingData.time.day : 0;
  if (exDay !== inDay) return exDay > inDay;
  const exMin = Number.isFinite(existingData.totalMinutes) ? existingData.totalMinutes : 0;
  const inMin = Number.isFinite(incomingData.totalMinutes) ? incomingData.totalMinutes : 0;
  if (exMin !== inMin) return exMin > inMin;
  const exTs = Number.isFinite(existingData.savedAt) ? existingData.savedAt : 0;
  const inTs = Number.isFinite(incomingData.savedAt) ? incomingData.savedAt : 0;
  return exTs >= inTs;
}

/** Raf listesini en son kaydedilenden eskiye sıralar. */
export function sortShelfEntries(entries) {
  return entries.slice().sort((a, b) => {
    const dt = (b.savedAt || 0) - (a.savedAt || 0);
    if (dt !== 0) return dt;
    const dd = (b.day || 0) - (a.day || 0);
    if (dd !== 0) return dd;
    return String(a.townName ?? '').localeCompare(String(b.townName ?? ''), 'tr');
  });
}
