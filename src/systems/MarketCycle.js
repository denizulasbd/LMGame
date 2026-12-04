// (40.2) Yıllık Piyasa Dalgalanması için saf hesaplar (durum değiştirmez).
// Sayılar ve metinler src/data/marketCycle.js'te; yıl başı duyurusu src/systems/MarketCycleSystem.js'tedir.
import { MARKET_CYCLE, MARKET_CYCLES, MARKET_CYCLE_TEXT } from '../data/marketCycle.js';
import { getSeason } from '../data/seasons.js';

/** Oyun durumundaki güncel oyun yılı (1..). */
export function yearOf(state) {
  return getSeason(state?.time?.day ?? 1).year;
}

/**
 * Verilen yılın piyasa dönemi (1. yıl -> null; 2+ -> (yıl - 2) mod 3 sırasıyla).
 * Rastgelelik kullanılmaz.
 */
export function cycleOfYear(year) {
  if (typeof year !== 'number' || !Number.isFinite(year)) return null;
  const y = Math.floor(year);
  if (y < MARKET_CYCLE.startYear) return null;
  const index = (y - MARKET_CYCLE.startYear) % MARKET_CYCLES.length;
  return MARKET_CYCLES[index] ?? null;
}

/**
 * Verilen dönem nesnesinde bir malın çarpanı.
 * Çakışma kuralı: bir mal birden fazla grupta geçerse listedeki ilk eşleşen grubun çarpanı uygulanır.
 */
export function multiplierInCycle(cycle, resource) {
  if (!cycle || !resource) return 1;
  for (const group of cycle.groups) {
    if (group.resources.includes(resource)) return group.multiplier;
  }
  return 1;
}

/**
 * Oyun durumu (veya yıl sayısı) ve mal anahtarı için yıllık piyasa çarpanı (1 = olağan).
 */
export function cycleMultiplier(stateOrYear, resource) {
  const year = typeof stateOrYear === 'number' ? stateOrYear : yearOf(stateOrYear);
  return multiplierInCycle(cycleOfYear(year), resource);
}

/**
 * Arayüz özeti (Liman, Ticaret İskelesi ve Mallar penceresi için tek satır + ipucu).
 * @returns {{ active: boolean, year: number, key: string|null, name: string|null, line: string, tip: string }}
 */
export function cycleSummary(state) {
  const year = yearOf(state);
  const cycle = cycleOfYear(year);
  if (!cycle) {
    return {
      active: false,
      year,
      key: null,
      name: null,
      line: MARKET_CYCLE_TEXT.calmLine,
      tip: MARKET_CYCLE_TEXT.calmTip,
    };
  }
  const tipLines = [
    ...cycle.groups.map((g) => MARKET_CYCLE_TEXT.tipRow(g.label, g.multiplier)),
    MARKET_CYCLE_TEXT.tipCalm,
  ];
  return {
    active: true,
    year,
    key: cycle.key,
    name: cycle.name,
    line: MARKET_CYCLE_TEXT.headerLine(cycle),
    tip: tipLines.join('\n'),
  };
}

/** Yıl başı duyurusu için tek satırlık metin. */
export function cycleAnnouncement(cycle) {
  return cycle ? MARKET_CYCLE_TEXT.announce(cycle) : '';
}

/**
 * Kayıttan gelen marketCycle alanını temizler.
 * Alan yoksa (eski kayıt) veya bozuksa announcedYear = currentYear atanır ki yüklemede yeniden
 * duyuru yapılmasın; 1. yılda henüz duyurulacak dönem olmadığından null döner.
 */
export function sanitizeMarketCycle(raw, currentYear = 1) {
  const safeYear = Number.isFinite(currentYear) && currentYear >= 1 ? Math.floor(currentYear) : 1;
  const year =
    raw && typeof raw === 'object' && typeof raw.announcedYear === 'number' && Number.isInteger(raw.announcedYear) && raw.announcedYear >= 1
      ? raw.announcedYear
      : safeYear;
  return year >= MARKET_CYCLE.startYear ? { announcedYear: year } : null;
}
