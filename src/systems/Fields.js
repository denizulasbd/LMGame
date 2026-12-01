// (35.4) Büyük Tarla'nın saf hesapları (durum değiştirmez). Kurallar data/fields.js'te, sistem FieldSystem.js'te.
//   emptyField(def)            : yeni tarlanın başlangıç durumu (nadas, varsayılan ekin)
//   normalizeField(type, data) : kayıt / oluşturma doğrulaması (tarla olmayan yapıda null)
//   canSow(state, field)       : ekim mevsimi mi ve geçerli sıradaki ekin var mı
//   growthSpeed(field, r, s)   : saatlik büyüme hızı çarpanı (bakım, yağmur, kış)
//   careRatio(field)           : bakım oranına göre hasat çarpanı (FIELD.minCare .. 1)
//   harvestYield(field)        : tarlanın beklenen / olgun hasat miktarı
//   fieldStatus(building, st)  : panel ve harita üstü durum metni, ilerleme oranı ve uyarılar
//   fieldOutputs(def)          : türetme için (Goods, Money, test): tarlanın üretebildiği mallar
import { BUILDINGS } from '../data/buildings.js';
import { RESOURCES } from '../data/resources.js';
import { FIELD, FIELD_CROPS, DEFAULT_FIELD_CROP, FIELD_TEXT } from '../data/fields.js';
import { getSeason } from '../data/seasons.js';
import { clamp } from '../utils/math.js';

const lower = (s) => (s ?? '').toLocaleLowerCase('tr');

/** Yapı türü döngülü tarla mı (Büyük Tarla). */
export function isFieldBuilding(type) {
  return Boolean(BUILDINGS[type]?.field);
}

/** Tarlanın izinli ekin anahtarları. */
export function fieldCropKeys(type) {
  const def = BUILDINGS[type]?.field;
  return def ? (def.crops ?? Object.keys(FIELD_CROPS)) : [];
}

/** Yeni bir tarla için boş (nadas) durum. */
export function emptyField(def = null) {
  const spec = def?.field ?? def;
  const allowed = spec?.crops ?? Object.keys(FIELD_CROPS);
  const next = spec?.defaultCrop && allowed.includes(spec.defaultCrop) ? spec.defaultCrop : allowed[0] ?? DEFAULT_FIELD_CROP;
  return {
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
}

/**
 * Kayıttan ya da yapıcıdan gelen tarla durumunu temizler (tarla olmayan yapıda null).
 * Bozuk / eksik alanlarda güvenli biçimde nadasa düşer; sayıları geçerli aralığa kırpar.
 */
export function normalizeField(type, data) {
  const def = BUILDINGS[type]?.field;
  if (!def) return null;
  const out = emptyField(def);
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
  if ((stage === 'ripe' || stage === 'harvesting') && yieldLeft <= 0) return out;
  out.crop = crop;
  out.stage = stage;
  out.progress = stage === 'ripe' ? 1 : clamp(Number(data.progress) || 0, 0, 1);
  out.tendedToday = stage === 'growing' && Boolean(data.tendedToday);
  out.tendedDays = tendedDays;
  out.grownDays = grownDays;
  out.sownDay = stage === 'sowing' ? null : Number.isFinite(Number(data.sownDay)) ? Math.max(1, Math.floor(Number(data.sownDay))) : null;
  out.yieldLeft = yieldLeft;
  return out;
}

/** Şu an yeni ekim başlatılabilir mi (ekim mevsimi ve geçerli sıradaki ekin). */
export function canSow(state, field) {
  if (!field || !FIELD_CROPS[field.next]) return false;
  const season = getSeason(state.time.day);
  return FIELD.sowSeasons.includes(season.key);
}

/** Büyüme aşamasında saatlik büyüme hızı çarpanı (kışın 0, bakımlı 1, bakımsız 0,6, yağmurda ×1,25). */
export function growthSpeed(field, raining, season) {
  if (!field || field.stage !== 'growing') return 0;
  if (!season || season.key === 'winter' || season.cold) return 0;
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

/** Tarladaki ekili ekinin tam hasat miktarı (yield × careRatio, yuvarlı). */
export function harvestYield(field) {
  const crop = FIELD_CROPS[field?.crop];
  if (!crop) return 0;
  return Math.max(1, Math.round(crop.yield * careRatio(field)));
}

/** Kışın ilk gününe kaç gün kaldı (kışın 0). */
export function daysUntilWinter(day) {
  const s = getSeason(day);
  if (s.key === 'winter') return 0;
  const seasonsLeft = 3 - s.index; // spring=3, summer=2, autumn=1
  return (s.daysInSeason - s.dayOfSeason + 1) + (seasonsLeft - 1) * s.daysInSeason;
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

/**
 * Panel ve harita üstü ayrıntı için saf özet:
 * { line, short, ratio, showBar, warnings: string[] }
 */
export function fieldStatus(building, state) {
  const f = building?.field;
  if (!f) return null;
  const season = getSeason(state.time.day);
  const winter = season.key === 'winter';
  const nextCrop = FIELD_CROPS[f.next];
  const curCrop = FIELD_CROPS[f.crop];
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

  return { line, short, ratio, showBar, warnings };
}

/** Türetme için (Goods, Money, test): tarla yapısının üretebildiği benzersiz mal anahtarları. */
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
