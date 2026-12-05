// (25.1) Yaşam evrelerinin saf hesapları: evre, yaş / gün dönüşümü, doğum günü, çekirdek yetişkinler, emeklilik ve
// bilgelerin refah katkısı. Durum değiştirmez, rastgelelik kullanmaz (LifeStageSystem uygular).
import { AGING, ELDER, LIFE_STAGE_KEYS } from '../data/lifeStages.js';
import { CHILDREN } from '../data/family.js';

/** Yaş aldığı günlerin dağıldığı gün sayısı: bir yaşın ilk yarısı (5 günlük yaşta 2; eski 4 günlükte 2, 16 günlükte 8). */
export function birthdaySpread() {
  return Math.max(1, Math.floor(AGING.birthdaySpread * AGING.daysPerAge));
}

/** Kimliğe göre doğum gününün bir yaş içindeki sırası (0..birthdaySpread()-1). */
export function birthdayOffset(id) {
  return ((Number.isFinite(id) ? Math.abs(Math.floor(id)) : 0) * 5) % birthdaySpread();
}

/** Yaş (yıl) -> doğduğundan bu yana geçen oyun günü (doğum günü kimlikten). */
export function daysForAge(age, id) {
  return Math.max(0, Math.floor(age)) * AGING.daysPerAge + birthdayOffset(id);
}

/** Oyun günü -> yaş (yıl). */
export function ageFromDays(ageInDays) {
  return Math.floor(Math.max(0, ageInDays) / AGING.daysPerAge);
}

/**
 * (42.1) Çocuğun bugün kaç gün-yaş ilerleyeceği: büyümeye (growsUpAt) kalan güne bölünerek, çocuk yetişkinlik yaşına (adultAge)
 * tam büyüdüğü gün varır; kartta yaş 5'ten 18'e düzgün artar. Kayıtta ek alan yok: her gün kalan gün ve kalan yaş farkından hesaplanır.
 * Eski kayıttaki (6-8 günlük) çocuk da aynı kuralla kalan günlerine yayılır; büyüme anına (growsUpAt) dokunulmaz. Kalan yoksa 1.
 */
export function childAgeStep(ageInDays, growsUpAt, now) {
  if (!Number.isFinite(growsUpAt) || !Number.isFinite(now)) return 1;
  const daysLeft = Math.max(1, Math.ceil((growsUpAt - now) / 1440));
  const target = CHILDREN.adultAge * AGING.daysPerAge;
  const remaining = target - Math.floor(ageInDays);
  return Math.max(1, Math.ceil(remaining / daysLeft));
}

/** (30.4a) Bir sonraki yaşa kalan gün (1..daysPerAge). */
export function daysToNextAge(ageInDays) {
  const d = AGING.daysPerAge;
  return d - (Math.max(0, Math.floor(ageInDays)) % d);
}

/**
 * (30.4a, 42.0) Kayıt göçü: eski kaydın `from` günlük yaşından bugünkü daysPerAge'e (v40 ve öncesi 16, v41-v42 4 gün; bkz.
 * AGING.legacyDaysPerAge). Yaş ve yaş içindeki ilerleme oranı korunur (aşağı yuvarlama): floor(gün x daysPerAge / from). Zar çekmez.
 */
export function rescaleAgeDays(ageInDays, from = AGING.legacyDaysPerAge.v42) {
  if (!Number.isFinite(ageInDays) || ageInDays < 0) return ageInDays;
  return Math.floor((Math.floor(ageInDays) * AGING.daysPerAge) / from);
}

/**
 * İki sakinin kuşak yaşı farkı (yıl): kasabaya katıldıkları / büyüdükleri andaki yaşlarının farkı. Herkes her gün birlikte
 * yaşlandığı için zamanla değişmez; yaş aldıkları günler bir yaşın ilk yarısına dağıldığından (fark < 0,5 yaş) yuvarlama tam yıl farkını verir.
 */
export function ageGap(a, b) {
  const cohort = (c) => (Number.isFinite(c.ageInDays) ? c.ageInDays - (c.agedDays ?? 0) : (c.age ?? 0) * AGING.daysPerAge);
  return Math.round(Math.abs(cohort(a) - cohort(b)) / AGING.daysPerAge);
}

/** Yaşa ve çocukluğa göre evre. Evreler geri dönmez: kazanılmış bilge unvanı ve yetişkinlik korunur. */
export function stageFor({ isChild, age, lifeStage }) {
  if (isChild) return 'child';
  if (lifeStage === 'elder' || age >= AGING.elderAt) return 'elder';
  if (lifeStage === 'adult' || age >= AGING.youthUntil) return 'adult';
  return 'youth';
}

export function isLifeStage(value) {
  return LIFE_STAGE_KEYS.includes(value);
}

/** Kasabalı mı (gezgin tüccar gibi ziyaretçiler yaşlanmaz)? */
export function isResident(c) {
  return Boolean(c) && !c.role;
}

/**
 * Çalışabilir çekirdek sakinler: çocuk, bilge ve ziyaretçi olmayan (gönüllü bilgeler sayılmaz). (27.1) Keşif seferindeki
 * (c.away) ve köyü terk etmekte olan (c.emigrating) sakinler fiilen kasabada çalışmadığı için sayılmaz.
 */
export function coreWorkers(state) {
  return state.characters.filter((c) => isResident(c) && !c.isChild && c.lifeStage !== 'elder' && !c.emigrating && !c.away);
}

/**
 * Hangi bilgeler emekli: çekirdek sakin sayısı minCoreAdults'un altındaysa eksik kadar bilge (kimlik sırasıyla)
 * gönüllü çalışır, ötekiler emeklidir. Dönüş: { retired: Set<id>, volunteers: Set<id> }.
 */
export function retirementPlan(state) {
  const elders = state.characters.filter((c) => isResident(c) && !c.isChild && c.lifeStage === 'elder' && !c.emigrating).sort((a, b) => a.id - b.id);
  const missing = Math.max(0, ELDER.minCoreAdults - coreWorkers(state).length);
  const volunteers = new Set(elders.slice(0, missing).map((c) => c.id));
  const retired = new Set(elders.filter((c) => !volunteers.has(c.id)).map((c) => c.id));
  return { retired, volunteers };
}

/** Emekli bilgelerin kasaba refahına katkısı (puan). Bilge yoksa 0. */
export function elderWelfare(state) {
  let n = 0;
  for (const c of state.characters) if (c.retired && c.lifeStage === 'elder') n += 1;
  return Math.min(ELDER.welfare.max, n * ELDER.welfare.perElder);
}

/** Evre sayıları { child, youth, adult, elder }. */
export function stageCounts(state) {
  const out = Object.fromEntries(LIFE_STAGE_KEYS.map((k) => [k, 0]));
  for (const c of state.characters) if (isResident(c) && out[c.lifeStage] !== undefined) out[c.lifeStage] += 1;
  return out;
}

/** Kayıttaki yaşam evresi sayaçları: bilgelerin verdiği nasihat dakikası, unvanı alan bilgeler, son günlük cümlesi. */
export function emptyLifeStages() {
  return { adviceMinutes: 0, elders: 0, adults: 0, lastElderLine: null, venerables: 0, deaths: 0, accidents: 0, lastDeath: null }; // (28.3) Saygın Büyük, vefat ve kaza sayaçları
}

export function restoreLifeStages(data) {
  const out = emptyLifeStages();
  if (!data || typeof data !== 'object') return out;
  out.adviceMinutes = Number.isFinite(Number(data.adviceMinutes)) ? Math.max(0, Number(data.adviceMinutes)) : 0;
  out.elders = Math.max(0, Math.floor(Number(data.elders) || 0));
  out.adults = Math.max(0, Math.floor(Number(data.adults) || 0));
  out.lastElderLine = typeof data.lastElderLine === 'string' ? data.lastElderLine : null;
  for (const k of ['venerables', 'deaths', 'accidents']) out[k] = Math.max(0, Math.floor(Number(data[k]) || 0));
  const d = data.lastDeath;
  out.lastDeath = d && typeof d === 'object' && typeof d.name === 'string' && Number.isFinite(d.day) ? { name: d.name, age: Math.max(0, Math.floor(Number(d.age) || 0)), day: d.day, cause: typeof d.cause === 'string' ? d.cause : 'age' } : null;
  return out;
}

/** Nüfus kotasına (yatak, göç, doğum sınırı) sayılan sakin sayısı: Saygın Büyükler sayılmaz. */
export function activePopulation(state) {
  let n = 0;
  for (const c of state.characters) if (!c.isVenerable) n += 1;
  return n;
}

