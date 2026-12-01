// (35.6) Şaraphane mahzeninin SAF hesapları: durum değiştirmez, olay yaymaz, DOM bilmez.
// Kurallar src/data/wine.js ve data/buildings.js -> BUILDINGS.winery.cellar içinde. Rastgelelik yok.
import { BUILDINGS } from '../data/buildings.js';
import { CELLAR_SHARES, CELLAR_DEFAULT_SHARE } from '../data/wine.js';
import { storageLimit } from './Granary.js';

/** Boş mahzen kaydı (casks: her fıçının doldurulduğu gün; counter: rastgelesiz pay sayacı). */
export function emptyCellar(def = BUILDINGS.winery) {
  if (def && !def.cellar) return null;
  return { share: CELLAR_DEFAULT_SHARE, casks: [], counter: 0 };
}

/** Kayıttan gelen mahzen verisini doğrular; şaraphane olmayan yapılarda null, bozuk veride boş mahzen. */
export function normalizeCellar(type, data) {
  const def = BUILDINGS[type];
  if (!def?.cellar) return null;
  const base = emptyCellar(def);
  if (!data || typeof data !== 'object') return base;
  const share = Object.hasOwn(CELLAR_SHARES, data.share) ? data.share : CELLAR_DEFAULT_SHARE;
  const cap = Math.max(0, Math.floor(Number(def.cellar.capacity) || 0));
  const casks = Array.isArray(data.casks)
    ? data.casks
        .map((d) => Number(d))
        .filter((d) => Number.isFinite(d) && d >= 0)
        .map((d) => Math.floor(d))
        .slice(0, cap)
    : [];
  const rawCounter = Number(data.counter);
  const counter = Number.isFinite(rawCounter) && rawCounter >= 0 ? Math.floor(rawCounter) : 0;
  return { share, casks, counter };
}

/**
 * Yeni üretilen şarap mahzene mi girmeli? Tamamen sayaçla, rastgelesiz:
 *   'none' -> hiç, 'all' -> hepsi, 'half' -> her 2 şaraptan biri; mahzen doluysa her zaman hayır.
 */
export function shouldCellar(cellar, capacity = BUILDINGS.winery?.cellar?.capacity ?? 12) {
  if (!cellar || !Array.isArray(cellar.casks)) return false;
  if (cellar.casks.length >= capacity) return false;
  if (cellar.share === 'none') return false;
  if (cellar.share === 'all') return true;
  return (cellar.counter ?? 0) % 2 === 0;
}

/** `day` gününde `ageDays` süresini doldurmuş (yıllanmış) fıçı sayısı. */
export function ripeCasks(cellar, day, ageDays = BUILDINGS.winery?.cellar?.ageDays ?? 8) {
  if (!cellar || !Array.isArray(cellar.casks)) return 0;
  const today = Number(day) || 0;
  return cellar.casks.filter((d) => today - d >= ageDays).length;
}

/** Yapı Bilgi Paneli için mahzen özeti (dolu / kapasite, en yakın olgunlaşma günü, pay, kiler dolu uyarısı). */
export function cellarSummary(building, state) {
  const spec = building?.definition?.cellar ?? BUILDINGS[building?.type]?.cellar;
  const cellar = building?.cellar;
  if (!spec || !cellar) return null;
  const day = state?.time?.day ?? 1;
  const capacity = spec.capacity;
  const ageDays = spec.ageDays;
  const output = spec.output ?? 'agedWine';
  const casks = cellar.casks.map((filledDay) => {
    const age = Math.max(0, day - filledDay);
    const left = Math.max(0, ageDays - age);
    return { day: filledDay, age, left, ratio: Math.min(1, age / ageDays), ripe: age >= ageDays };
  });
  const count = casks.length;
  const ripe = casks.filter((c) => c.ripe).length;
  const nextDays = count > 0 ? Math.min(...casks.map((c) => c.left)) : null;
  const room = state ? Math.max(0, storageLimit(state, output) - (state.resources?.[output] ?? 0)) : 1;
  return {
    count,
    capacity,
    ageDays,
    share: cellar.share,
    full: count >= capacity,
    ripe,
    nextDays,
    waitingForRoom: ripe > 0 && room <= 0,
    casks,
  };
}
