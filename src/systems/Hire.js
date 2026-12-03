// (39.0) Kervan Ustaları ve Fazla Mesai: saf, durum değiştirmeyen hesaplar.
// Sayılar src/data/hire.js'te, sistem src/systems/HireSystem.js'te.
import { HIRE } from '../data/hire.js';
import { clamp } from '../utils/math.js';
import { hasMoodlet } from './Moodlets.js';

/** Çalışabilecek serbest yetişkin: çocuk / emekli / seferde / yeni gelen / rolü / hasta değil ve workplaceId boş. */
export function isFreeAdult(c) {
  if (!c || c.isChild || c.retired || c.away || c.newcomer || c.role || c.illness || c.emigrating) return false;
  return c.workplaceId === null || c.workplaceId === undefined;
}

/** Sabit iş yerine atanmış yetişkin sakin. */
export function isPinnedAdult(c) {
  if (!c || c.isChild || c.retired || c.away || c.newcomer || c.role || c.emigrating) return false;
  return c.workplaceId !== null && c.workplaceId !== undefined;
}

/** Boşta çalışabilecek serbest yetişkinlerin listesi. */
export function freeAdults(state) {
  return (state?.characters ?? []).filter(isFreeAdult);
}

/** Sabit işinde çalışan yetişkinlerin listesi. */
export function pinnedAdults(state) {
  return (state?.characters ?? []).filter(isPinnedAdult);
}

/** Uyarı koşulu: serbest yetişkin SIFIR ve kasabada en az bir sabit yetişkin var. */
export function needsHireOffer(state) {
  return freeAdults(state).length === 0 && pinnedAdults(state).length > 0;
}

/**
 * Açık işler: geçerli (isValid), kimse çalışmıyor (assignees boş), job.crew yok, job.overtimeIds boş/yok.
 * @param {object} state
 * @param {(job: object) => boolean} [isValid]
 */
export function openJobs(state, isValid = null) {
  return (state?.jobs ?? []).filter((j) => {
    if (!j) return false;
    if (isValid && !isValid(j)) return false;
    if (j.assignees?.length > 0) return false;
    if (j.crew) return false;
    if (j.overtimeIds?.length > 0) return false;
    return true;
  });
}

/** Kalan toplam iş miktarı (work - progress). */
export function workloadOf(jobs) {
  let total = 0;
  for (const j of jobs ?? []) total += Math.max(0, (j?.work ?? 0) - (j?.progress ?? 0));
  return total;
}

/** İş yüküne göre kaç kişi / usta gerekir: clamp(ceil(totalWork / workPerWorker), 1, maxWorkers). */
export function crewSize(totalWork) {
  const work = Math.max(1, Number(totalWork) || 0);
  return clamp(Math.ceil(work / HIRE.overtime.workPerWorker), 1, HIRE.overtime.maxWorkers);
}

/** Tek bir iş için Kervan Ustaları bedeli: max(minFee, ceil(kalanİş * goldPerWork[tür])). */
export function jobPrice(job) {
  const rem = Math.max(0, (job?.work ?? 0) - (job?.progress ?? 0));
  const rate = HIRE.crew.goldPerWork[job?.type] ?? HIRE.crew.goldPerWork.build;
  return Math.max(HIRE.crew.minFee, Math.ceil(rem * rate));
}

/** Verilen işlerin toplam Kervan Ustaları bedeli. */
export function priceOf(jobs) {
  let total = 0;
  for (const j of jobs ?? []) total += jobPrice(j);
  return total;
}

/** Kasabada şu an 'overtime' ruh hali taşıyan sakin sayısı ve ağır kademe durumu. */
export function overtimeRisk(state) {
  let count = 0;
  for (const c of state?.characters ?? []) {
    if (c && !c.role && hasMoodlet(c, 'overtime')) count++;
  }
  return { heavy: count >= HIRE.overtime.tiredLimit, count };
}

/** Bu sakin şu an fazla mesaiye çağrılmaya uygun mu? */
export function isOvertimeEligible(c) {
  if (!isPinnedAdult(c)) return false;
  if (c.illness || c.isInjured) return false;
  if (c.sentence?.exile) return false;
  if (hasMoodlet(c, 'exhausted') || hasMoodlet(c, 'overtime')) return false;
  return true;
}

/**
 * Sabit yetişkinlerden fazla mesai için en uygun n kişiyi seçer.
 * Puan: enerji - HIRE.overtime.distanceWeight * en yakın işe karo uzaklığı (yüksek olan önde).
 */
export function pickOvertime(state, _world, n, jobs) {
  const limit = Math.max(0, Math.floor(n) || 0);
  if (limit === 0) return [];
  const list = jobs ?? [];
  const minDist = (c) => {
    if (list.length === 0) return 0;
    let best = Infinity;
    for (const j of list) {
      const d = Math.hypot((c.tileX ?? 0) - (j.x ?? 0), (c.tileY ?? 0) - (j.y ?? 0));
      if (d < best) best = d;
    }
    return Number.isFinite(best) ? best : 0;
  };
  const score = (c) => (c.needs?.energy ?? 50) - HIRE.overtime.distanceWeight * minDist(c);
  return (state?.characters ?? [])
    .filter(isOvertimeEligible)
    .map((c) => ({ c, s: score(c) }))
    .sort((a, b) => b.s - a.s || a.c.id - b.c.id)
    .slice(0, limit)
    .map((e) => e.c);
}

/** Açık işlerin tür özeti: { total, build, harvest }. */
export function countJobKinds(jobs) {
  let build = 0;
  let harvest = 0;
  for (const j of jobs ?? []) {
    if (j.type === 'build') build++;
    else harvest++;
  }
  return { total: build + harvest, build, harvest };
}

/**
 * Kayıttan yüklenen bir işin isteğe bağlı 39.0 alanlarını (crew, overtimeIds, overtimeSince) temizler.
 * Bozuk / geçersiz değerler sessizce silinir; eski kayıtlarda alan yoksa iş olduğu gibi kalır.
 */
export function sanitizeJobHireFields(job, characterIds) {
  if (!job || typeof job !== 'object') return job;
  if ('crew' in job) {
    const c = job.crew;
    const valid =
      c &&
      typeof c === 'object' &&
      !Array.isArray(c) &&
      Number.isInteger(c.n) &&
      c.n >= 1 &&
      c.n <= HIRE.crew.maxWorkers &&
      Number.isFinite(c.price) &&
      c.price >= 0;
    if (valid) job.crew = { n: c.n, price: Math.round(c.price) };
    else delete job.crew;
  }
  if ('overtimeIds' in job) {
    if (Array.isArray(job.overtimeIds)) {
      const clean = [...new Set(job.overtimeIds.filter((id) => Number.isInteger(id) && id > 0 && (!characterIds || characterIds.has(id))))];
      if (clean.length > 0) job.overtimeIds = clean;
      else delete job.overtimeIds;
    } else {
      delete job.overtimeIds;
    }
  }
  if ('overtimeSince' in job) {
    if (job.overtimeIds?.length && Number.isFinite(job.overtimeSince) && job.overtimeSince >= 0) {
      job.overtimeSince = Math.round(job.overtimeSince);
    } else {
      delete job.overtimeSince;
    }
  }
  return job;
}
