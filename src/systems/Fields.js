// (35.4) Büyük Tarla'nın saf hesapları (durum değiştirmez). Kurallar data/fields.js'te, sistem FieldSystem.js'te.
// (35.5) Çok yıllık ekinler (Meyve Bahçesi, Bağ): isPerennial, perennialProgress, nextHarvestIn, yaş satırı.
//   isPerennial(crop)          : ekin (anahtar ya da tanım) çok yıllık mı
//   emptyField(def)            : yeni tarla / bahçenin başlangıç durumu (çok yıllıkta plantedDay, mature, harvestsThisSeason)
//   normalizeField(type, data) : kayıt / oluşturma doğrulaması (tarla olmayan yapıda null; tek yıllıkta çok yıllık alan yazılmaz)
//   canSow(state, field)       : ekim / dikim mevsimi mi (çok yıllıkta yalnız fallow iken)
//   growthSpeed(field, r, s)   : saatlik büyüme hızı çarpanı (çok yıllık gençlikte yağmur bonusu yok; olgun ağaçta yalnız hasat mevsiminde)
//   careRatio(field)           : bakım oranına göre hasat çarpanı (FIELD.minCare .. 1)
//   harvestYield(field)        : tarlanın / bahçenin beklenen / olgun hasat miktarı
//   perennialProgress(f, day)  : çok yıllık büyüme oranı, olgunluk, yaş (yıl) ve kalan gün
//   nextHarvestIn(field, st)   : çok yıllıkta sıradaki hasada kalan yaklaşık gün (olgun / biçiliyorsa 0)
//   fieldStatus(building, st)  : panel ve harita üstü durum metni, ilerleme oranı, yaş satırı ve uyarılar
//   fieldOutputs(def)          : türetme için (Goods, Money, test): yapının üretebildiği mallar
import { BUILDINGS } from '../data/buildings.js';
import { RESOURCES } from '../data/resources.js';
import { FIELD, FIELD_CROPS, DEFAULT_FIELD_CROP, FIELD_TEXT } from '../data/fields.js';
import { CALENDAR, SEASONS, getSeason } from '../data/seasons.js';
import { clamp } from '../utils/math.js';

const lower = (s) => (s ?? '').toLocaleLowerCase('tr');

/** Ekin (anahtar ya da FIELD_CROPS girdisi) çok yıllık mı (Meyve Bahçesi, Bağ). */
export function isPerennial(crop) {
  const spec = typeof crop === 'string' ? FIELD_CROPS[crop] : crop;
  return Boolean(spec?.perennial);
}

/** Yapı türü döngülü tarla ya da çok yıllık bahçe/bağ mı. */
export function isFieldBuilding(type) {
  return Boolean(BUILDINGS[type]?.field);
}

/** Yapının izinli ekin anahtarları. */
export function fieldCropKeys(type) {
  const def = BUILDINGS[type]?.field;
  return def ? (def.crops ?? Object.keys(FIELD_CROPS)) : [];
}

/** Yeni bir tarla / bahçe için boş (nadas / dikime hazır) durum. */
export function emptyField(def = null) {
  const spec = def?.field ?? def;
  const allowed = spec?.crops ?? Object.keys(FIELD_CROPS);
  const next = spec?.defaultCrop && allowed.includes(spec.defaultCrop) ? spec.defaultCrop : allowed[0] ?? DEFAULT_FIELD_CROP;
  const base = {
    crop: null,
    next,
    stage: 'fallow',
    progress: 0,
    tendedToday: false,
    tendedDays: 0,
    grownDays: 0,
    sownDay: null,
    yieldLeft: 0,
  };
  if (isPerennial(next)) {
    base.plantedDay = null;
    base.mature = false;
    base.harvestsThisSeason = 0;
  }
  return base;
}

/**
 * Kayıttan ya da yapıcıdan gelen tarla / bahçe durumunu temizler (tarla olmayan yapıda null).
 * Bozuk / eksik alanlarda güvenli biçimde nadasa düşer; sayıları geçerli aralığa kırpar.
 * Tek yıllık tarlada çok yıllık alanlar (plantedDay, mature, harvestsThisSeason) yazılmaz.
 */
export function normalizeField(type, data) {
  const def = BUILDINGS[type]?.field;
  if (!def) return null;
  const out = emptyField(def);
  const perennial = isPerennial(out.next);
  if (!data || typeof data !== 'object') return out;
  const allowed = def.crops ?? Object.keys(FIELD_CROPS);
  if (typeof data.next === 'string' && allowed.includes(data.next) && FIELD_CROPS[data.next]) out.next = data.next;
  const stage = FIELD.stages.includes(data.stage) ? data.stage : 'fallow';
  if (stage === 'fallow') return out;
  const crop = typeof data.crop === 'string' && allowed.includes(data.crop) && FIELD_CROPS[data.crop] ? data.crop : null;
  if (!crop) return out;
  const grownDays = Math.max(0, Math.floor(Number(data.grownDays) || 0));
  const tendedDays = clamp(Math.floor(Number(data.tendedDays) || 0), 0, grownDays);
  const yieldLeft = stage === 'ripe' || stage === 'harvesting' ? Math.max(0, Math.floor(Number(data.yieldLeft) || 0)) : 0;
  if ((stage === 'ripe' || stage === 'harvesting') && yieldLeft <= 0) {
    if (perennial && data.mature) {
      const planted = Number.isFinite(Number(data.plantedDay)) ? Math.max(1, Math.floor(Number(data.plantedDay))) : null;
      out.crop = crop;
      out.stage = 'growing';
      out.progress = 0;
      out.tendedDays = tendedDays;
      out.grownDays = grownDays;
      out.sownDay = planted;
      out.plantedDay = planted;
      out.mature = true;
      out.harvestsThisSeason = Math.max(0, Math.floor(Number(data.harvestsThisSeason) || 0));
      return out;
    }
    return out;
  }
  out.crop = crop;
  out.stage = stage;
  out.progress = stage === 'ripe' ? 1 : clamp(Number(data.progress) || 0, 0, 1);
  out.tendedToday = stage === 'growing' && Boolean(data.tendedToday);
  out.tendedDays = tendedDays;
  out.grownDays = grownDays;
  out.sownDay = stage === 'sowing' ? null : Number.isFinite(Number(data.sownDay)) ? Math.max(1, Math.floor(Number(data.sownDay))) : null;
  out.yieldLeft = yieldLeft;
  if (perennial) {
    const rawPlanted = data.plantedDay ?? data.sownDay;
    out.plantedDay = stage === 'sowing' ? null : Number.isFinite(Number(rawPlanted)) ? Math.max(1, Math.floor(Number(rawPlanted))) : null;
    out.mature = stage === 'sowing' ? false : stage === 'ripe' || stage === 'harvesting' ? true : Boolean(data.mature);
    out.harvestsThisSeason = stage === 'sowing' ? 0 : Math.max(0, Math.floor(Number(data.harvestsThisSeason) || 0));
  }
  return out;
}

/** Şu an yeni ekim / dikim başlatılabilir mi (ekim mevsimi ve geçerli ekin; çok yıllıkta yalnız fallow iken). */
export function canSow(state, field) {
  if (!field || !FIELD_CROPS[field.next]) return false;
  if (isPerennial(field.next) && field.stage !== 'fallow') return false;
  const season = getSeason(state.time.day);
  return FIELD.sowSeasons.includes(season.key);
}

/**
 * Büyüme aşamasında saatlik büyüme hızı çarpanı:
 * - Tek yıllık: kışın 0, bakımlı 1, bakımsız 0,6, yağmurda ×1,25.
 * - Çok yıllık gençlik: kışın 0, bakımlı 1, bakımsız 0,6, yağmur bonusu yok.
 * - Çok yıllık olgun: yalnız hasat mevsiminde ve o mevsim henüz hasat edilmediyse 1 (bakımsızlık hızı değil verimi düşürür).
 */
export function growthSpeed(field, raining, season) {
  if (!field || field.stage !== 'growing') return 0;
  if (!season || season.key === 'winter' || season.cold) return 0;
  const crop = FIELD_CROPS[field.crop];
  if (isPerennial(crop)) {
    if (!field.mature) return field.tendedToday ? 1 : FIELD.untendedSpeed;
    return crop.perennial.harvestSeasons.includes(season.key) && (field.harvestsThisSeason ?? 0) === 0 ? 1 : 0;
  }
  const base = field.tendedToday ? 1 : FIELD.untendedSpeed;
  return base * (raining ? FIELD.rainBonus : 1);
}

/** Bakım oranına göre hasat çarpanı (FIELD.minCare .. 1). */
export function careRatio(field) {
  if (!field) return FIELD.minCare;
  const today = field.stage === 'growing' && field.tendedToday ? 1 : 0;
  const grown = (field.grownDays ?? 0) + today;
  const tended = (field.tendedDays ?? 0) + today;
  if (grown <= 0) return FIELD.minCare;
  return FIELD.minCare + (1 - FIELD.minCare) * Math.min(1, tended / Math.max(1, grown));
}

/** Tarladaki / bahçedeki ekili ekinin tam hasat miktarı (yield × careRatio × ek çarpan, yuvarlı). */
export function harvestYield(field, multiplier = 1) {
  const crop = FIELD_CROPS[field?.crop];
  if (!crop) return 0;
  return Math.max(1, Math.round(crop.yield * careRatio(field) * multiplier));
}

/** Kışın ilk gününe kaç gün kaldı (kışın 0). */
export function daysUntilWinter(day) {
  const s = getSeason(day);
  if (s.key === 'winter') return 0;
  const seasonsLeft = 3 - s.index; // spring=3, summer=2, autumn=1
  return (s.daysInSeason - s.dayOfSeason + 1) + (seasonsLeft - 1) * s.daysInSeason;
}

/** Çok yıllık ekinin olgunlaşma ilerlemesi ve yaşı: { mature, ratio, pct, years, remainingDays } (tek yıllıkta null). */
export function perennialProgress(field, day = 1) {
  const crop = FIELD_CROPS[field?.crop ?? field?.next];
  if (!crop?.perennial) return null;
  const mature = Boolean(field.mature);
  const ratio = mature ? 1 : field.stage === 'growing' ? clamp(field.progress ?? 0, 0, 1) : 0;
  const years = field.plantedDay != null ? Math.floor(Math.max(0, day - field.plantedDay) / CALENDAR.daysPerYear) + 1 : 0;
  const remainingDays = mature ? 0 : Math.max(0, Math.ceil((1 - ratio) * crop.perennial.matureDays));
  return { mature, ratio, pct: Math.round(ratio * 100), years, remainingDays };
}

/** Çok yıllık ekinin sıradaki hasat mevsimi anahtarı ('summer' | 'autumn' ...). */
function nextHarvestSeasonKey(crop, season) {
  const list = crop.perennial.harvestSeasons;
  for (let off = 1; off <= SEASONS.length; off++) {
    const key = SEASONS[(season.index + off) % SEASONS.length].key;
    if (list.includes(key)) return key;
  }
  return list[0];
}

/** Çok yıllık ekinin sıradaki olgun hasada (ripe) kalan yaklaşık oyun günü (olgun/hasattaysa 0, dikilmemişse null). */
export function nextHarvestIn(field, state) {
  const crop = FIELD_CROPS[field?.crop ?? field?.next];
  if (!crop?.perennial) return null;
  if (field.stage === 'ripe' || field.stage === 'harvesting') return 0;
  if (field.stage !== 'growing') return null;
  const { matureDays, harvestSeasons, regrowDays } = crop.perennial;
  const startDay = state.time.day;
  let d = startDay;
  let mature = Boolean(field.mature);
  let growLeft = mature ? 0 : (1 - clamp(field.progress ?? 0, 0, 1)) * matureDays;
  let harvested = mature ? (field.harvestsThisSeason ?? 0) > 0 : false;
  let regrowLeft = null;
  if (mature) {
    const s0 = getSeason(d);
    if (harvestSeasons.includes(s0.key) && !harvested) {
      regrowLeft = (1 - clamp(field.progress ?? 0, 0, 1)) * regrowDays;
      if (regrowLeft <= 1e-9) return 0;
    }
  }
  const maxDay = startDay + CALENDAR.daysPerYear * 3;
  while (d < maxDay) {
    const s = getSeason(d);
    if (!mature) {
      if (s.key !== 'winter') {
        growLeft -= 1;
        if (growLeft <= 1e-9) {
          mature = true;
          harvested = false;
          if (harvestSeasons.includes(s.key)) {
            regrowLeft = regrowDays;
            if (regrowLeft <= 1e-9) return Math.max(1, d - startDay + 1);
          }
        }
      }
    } else if (s.key === 'winter') {
      regrowLeft = null;
      harvested = false;
    } else if (harvestSeasons.includes(s.key) && !harvested) {
      if (regrowLeft === null) {
        regrowLeft = regrowDays;
        if (regrowLeft <= 1e-9) return Math.max(0, d - startDay);
      }
      regrowLeft -= 1;
      if (regrowLeft <= 1e-9) return Math.max(1, d - startDay + 1);
    } else {
      regrowLeft = null;
    }
    d += 1;
    const nextSeason = getSeason(d);
    if (nextSeason.dayOfSeason === 1) {
      harvested = false;
      if (mature && harvestSeasons.includes(nextSeason.key)) {
        regrowLeft = regrowDays;
        if (regrowLeft <= 1e-9) return Math.max(1, d - startDay);
      } else {
        regrowLeft = null;
      }
    }
  }
  return null;
}

/** Çalışan sakinin etkinlik metni (aşamaya göre sowLabel / tendLabel / harvestLabel). */
export function fieldWorkLabel(field) {
  if (!field) return null;
  const crop = FIELD_CROPS[field.crop ?? field.next];
  if (!crop) return null;
  if (field.stage === 'fallow' || field.stage === 'sowing') return crop.sowLabel;
  if (field.stage === 'growing') return crop.tendLabel;
  if (field.stage === 'ripe' || field.stage === 'harvesting') return crop.harvestLabel;
  return null;
}

/** Çok yıllık ekin (Meyve Bahçesi / Bağ) için saf panel ve harita özeti. */
function perennialFieldStatus(building, state, crop) {
  const f = building.field;
  const p = crop.perennial;
  const season = getSeason(state.time.day);
  const winter = season.key === 'winter';
  const productName = lower(RESOURCES[crop.resource]?.name ?? p.fruitName);
  const pct = Math.round(clamp(f.progress ?? 0, 0, 1) * 100);
  const info = perennialProgress(f, state.time.day);
  const ageLine = info.years > 0 ? FIELD_TEXT.perennialAge(p.matureNoun, info.years) : null;
  const warnings = [];

  if (building.processStatus === FIELD_TEXT.idleFull) warnings.push(FIELD_TEXT.idleFull);
  const toWinter = daysUntilWinter(state.time.day);
  if (toWinter > 0 && toWinter <= FIELD.warnDays && (f.stage === 'ripe' || f.stage === 'harvesting')) {
    warnings.push(FIELD_TEXT.perennialWarnWinter(toWinter, productName));
  }

  let line = '';
  let short = '';
  let ratio = 0;
  let showBar = false;

  if (f.stage === 'fallow') {
    if (winter) {
      line = FIELD_TEXT.perennialIdleWinterFallow;
      short = FIELD_TEXT.perennialShortFallow(p.plantNoun, true);
    } else if (!canSow(state, f)) {
      line = FIELD_TEXT.perennialIdleOffSeason;
      short = FIELD_TEXT.perennialIdleOffSeason;
    } else {
      line = FIELD_TEXT.perennialFallowReady(p.plantNoun);
      short = FIELD_TEXT.perennialShortFallow(p.plantNoun, false);
    }
  } else if (f.stage === 'sowing') {
    line = FIELD_TEXT.perennialSowing(p.plantNoun, pct);
    short = FIELD_TEXT.perennialShortSowing(p.plantNoun, pct);
    ratio = clamp(f.progress, 0, 1);
    showBar = true;
  } else if (f.stage === 'growing') {
    if (!f.mature) {
      if (winter) {
        line = FIELD_TEXT.perennialIdleWinterYoung;
        short = FIELD_TEXT.perennialIdleWinterYoung;
      } else {
        const days = nextHarvestIn(f, state);
        line = FIELD_TEXT.perennialGrowingYoung(p.youngNoun, info.pct, days);
        short = FIELD_TEXT.perennialShortYoung(p.youngNoun, info.pct);
      }
      ratio = info.ratio;
      showBar = true;
    } else if (winter) {
      line = FIELD_TEXT.perennialIdleWinterMature(p.matureNoun);
      short = FIELD_TEXT.perennialIdleWinterMature(p.matureNoun);
    } else if (p.harvestSeasons.includes(season.key) && (f.harvestsThisSeason ?? 0) === 0 && p.regrowDays > 0) {
      const days = nextHarvestIn(f, state);
      line = FIELD_TEXT.perennialMatureForming(p.matureNoun, productName, pct, days);
      short = FIELD_TEXT.perennialShortMatureForm(p.fruitName, pct);
      ratio = clamp(f.progress, 0, 1);
      showBar = true;
    } else {
      const nextKey = nextHarvestSeasonKey(crop, season);
      const seasonWord = FIELD_TEXT.seasonIn[nextKey] ?? nextKey;
      line = FIELD_TEXT.perennialMatureWaiting(p.matureNoun, seasonWord);
      short = FIELD_TEXT.perennialShortMatureWait(p.matureNoun, seasonWord);
    }
  } else if (f.stage === 'ripe') {
    line = winter ? FIELD_TEXT.perennialIdleWinterRipe(productName) : FIELD_TEXT.perennialRipe(p.fruitName, f.yieldLeft, productName);
    short = winter ? FIELD_TEXT.perennialIdleWinterRipe(productName) : FIELD_TEXT.perennialShortRipe(p.fruitName, f.yieldLeft);
    ratio = 1;
    showBar = true;
  } else if (f.stage === 'harvesting') {
    line = winter ? FIELD_TEXT.perennialIdleWinterRipe(productName) : FIELD_TEXT.perennialHarvesting(p.fruitName, f.yieldLeft);
    short = winter ? FIELD_TEXT.perennialIdleWinterRipe(productName) : FIELD_TEXT.perennialShortHarvesting(p.fruitName, f.yieldLeft);
    ratio = clamp(f.progress, 0, 1);
    showBar = true;
  }

  return { line, short, ratio, showBar, warnings, ageLine, perennial: true };
}

/**
 * Panel ve harita üstü ayrıntı için saf özet:
 * { line, short, ratio, showBar, warnings: string[], ageLine, perennial }
 */
export function fieldStatus(building, state) {
  const f = building?.field;
  if (!f) return null;
  const nextCrop = FIELD_CROPS[f.next];
  const curCrop = FIELD_CROPS[f.crop];
  if (isPerennial(curCrop ?? nextCrop)) return perennialFieldStatus(building, state, curCrop ?? nextCrop);

  const season = getSeason(state.time.day);
  const winter = season.key === 'winter';
  const productName = curCrop ? lower(RESOURCES[curCrop.resource]?.name ?? curCrop.name) : '';
  const pct = Math.round(clamp(f.progress ?? 0, 0, 1) * 100);
  const warnings = [];

  if (building.processStatus === FIELD_TEXT.idleFull) warnings.push(FIELD_TEXT.idleFull);
  const toWinter = daysUntilWinter(state.time.day);
  if (toWinter > 0 && toWinter <= FIELD.warnDays && f.stage !== 'fallow') {
    warnings.push(f.stage === 'ripe' || f.stage === 'harvesting' ? FIELD_TEXT.warnWinterHarvest(toWinter) : FIELD_TEXT.warnWinterGrow(toWinter));
  }

  let line = '';
  let short = '';
  let ratio = 0;
  let showBar = false;

  if (f.stage === 'fallow') {
    if (winter) {
      line = FIELD_TEXT.idleWinter;
      short = FIELD_TEXT.shortFallow(nextCrop.name, true);
    } else if (!canSow(state, f)) {
      line = FIELD_TEXT.idleOffSeason;
      short = FIELD_TEXT.idleOffSeason;
    } else {
      line = FIELD_TEXT.statusFallowReady(nextCrop.name);
      short = FIELD_TEXT.shortFallow(nextCrop.name, false);
    }
  } else if (f.stage === 'sowing') {
    line = FIELD_TEXT.statusSowing(curCrop.name, pct);
    short = FIELD_TEXT.shortSowing(curCrop.name, pct);
    ratio = clamp(f.progress, 0, 1);
    showBar = true;
  } else if (f.stage === 'growing') {
    const est = harvestYield(f);
    line = FIELD_TEXT.statusGrowing(curCrop.name, pct, f.tendedToday, est, productName);
    short = FIELD_TEXT.shortGrowing(curCrop.name, pct, f.tendedToday);
    ratio = clamp(f.progress, 0, 1);
    showBar = true;
  } else if (f.stage === 'ripe') {
    line = winter ? FIELD_TEXT.idleWinterSnow : FIELD_TEXT.statusRipe(curCrop.name, f.yieldLeft, productName);
    short = winter ? FIELD_TEXT.idleWinterSnow : FIELD_TEXT.shortRipe(curCrop.name, f.yieldLeft);
    ratio = 1;
    showBar = true;
  } else if (f.stage === 'harvesting') {
    line = winter ? FIELD_TEXT.idleWinterSnow : FIELD_TEXT.statusHarvesting(curCrop.name, f.yieldLeft, productName);
    short = winter ? FIELD_TEXT.idleWinterSnow : FIELD_TEXT.shortHarvesting(curCrop.name, f.yieldLeft);
    ratio = clamp(f.progress, 0, 1);
    showBar = true;
  }

  return { line, short, ratio, showBar, warnings, ageLine: null, perennial: false };
}

/** Türetme için (Goods, Money, test): tarla / bahçe yapısının üretebildiği benzersiz mal anahtarları. */
export function fieldOutputs(def) {
  const crops = def?.field?.crops;
  if (!Array.isArray(crops)) return [];
  const out = new Set();
  for (const key of crops) {
    const r = FIELD_CROPS[key]?.resource;
    if (r) out.add(r);
  }
  return [...out];
}
