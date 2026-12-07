// Mevsimler: 4 mevsim, her biri CONFIG.DAYS_PER_SEASON gün (42.0'dan beri 7; yıl = 28 gün).
// Oyun 1. gün ilkbaharda başlar. Mevsim kaydedilmez, oyun gününden (ve varsa takvim kaymasından, state.calendar) hesaplanır.
//
//   farm        : sebze bahçesi üretim çarpanı (kışın 0 = tarla donar)
//   fishing     : balıkçı iskelesi üretim çarpanı (kışın buzlu suda %75)
//   lumber      : oduncu kulübesi üretim çarpanı (kışın karda %45)
//   pasture     : koyun ağılı üretim çarpanı (10. aşama: ilkbaharda kırkım bereketi, kışın ahırda az yün)
//   coop        : (35.2) tavuk kümesi üretim çarpanı (ilkbaharda bol yumurta, kışın yarıya iner)
//   goats       : (35.2) keçi ağılı üretim çarpanı (kayalıkta otlar, kışa dayanıklı)
//   cattle      : (35.3) inek ahırı üretim çarpanı (ilkbaharda taze otlak, kışın azalır)
//   berries     : böğürtlen çalısının yenilenme ve toplama verimi çarpanı (kışın 0 = donar)
//   growth      : kütük / fidan büyüme çarpanı
//   cold        : kış: ısınma için odun yakılır, dışarıdakiler üşür
//   weather     : hava geçiş ağırlıklarının çarpanı (yazın az, sonbaharda çok yağmur; kışın kar)
//   fireflies   : gece ateşböceği yoğunluğu (0-1)
//   birds       : gündüz kuş sesi
//   butterflies : çiçek tarhında kelebek
//   leisure     : boş zaman tercih çarpanları (kışın nehir kenarı yerine ateş ve han)
//   tint        : gündüz ekrana eklenen hafif mevsim ışığı { r, g, b, a }
import { CONFIG } from '../config.js';

// (30.4a) Takvim: mevsimler, festivaller, evlilik yıl dönümü ve doğum günü kutlaması bu yıla bağlıdır (yılda bir). Sakinlerin yaşlanma
// hızı ayrıdır (data/lifeStages.js -> AGING.daysPerAge).
export const CALENDAR = { daysPerSeason: CONFIG.DAYS_PER_SEASON, daysPerYear: CONFIG.DAYS_PER_SEASON * 4 };

// (42.0) Eski takvim (kayıt sürümü 42 ve öncesi): 4 günlük mevsim, 16 günlük yıl. Yalnızca kayıt göçü (SaveManager) kullanır.
export const LEGACY_CALENDAR = { daysPerSeason: 4 };

// (42.0) Takvim kayması: eski (v42 ve öncesi) kayıt açılınca gün sayacı ve gün numarası tutan hiçbir alan değişmez; oyuncunun yılı ve
// mevsimi korunsun diye takvim, gün sayacının önüne `offset` gün kaydırılır (state.calendar = { offset }). Yeni oyunda kayma 0'dır ve
// kayda yazılmaz. getSeason kaymayı kendisi uygular: oyunun canlı durumu bindCalendar ile bağlanır (Game kurulurken), ötekiler 0 görür.
let calendarSource = null;

/** (42.0) Canlı oyun durumunu takvime bağlar (getSeason kaymayı buradan okur). */
export function bindCalendar(state) {
  calendarSource = state ?? null;
}

/** (42.0) Kayıttan gelen takvim kayması: pozitif tam sayı değilse (bozuk, eksik) 0. */
export function sanitizeCalendarOffset(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n <= 1e6 ? n : 0;
}

/** (42.0) Bağlı oyunun takvim kayması (gün). */
export function calendarOffset() {
  const o = calendarSource?.calendar?.offset;
  return Number.isInteger(o) && o > 0 ? o : 0;
}

/** (42.0) Bir durumun kendi takvim kayması (bağlı olmayan durumlar için: kayıt yükleme, geçici durum). */
export function calendarOffsetOf(state) {
  const o = state?.calendar?.offset;
  return Number.isInteger(o) && o > 0 ? o : 0;
}

/** (42.0) Takvimdeki sıra (0..): 1. gün ve kayma 0 iken 0. Mevsim ve yıl bu sıradan hesaplanır. */
export function calendarIndex(day, offset = calendarOffset()) {
  return Math.max(0, day - 1) + offset;
}

/**
 * (42.0) Eski takvimden (LEGACY_CALENDAR, 4 günlük mevsim) yeni takvime kayma: o günün yılı ve mevsimi aynı kalır, mevsim içindeki gün
 * oransal eşlenir (günün ortası: eski 4 günlük mevsimin 1., 2., 3., 4. günü -> 7 günlük mevsimin 1., 3., 5., 7. günü). Kayma hiçbir
 * zaman eksi olmaz (yıl numarası düşmez).
 */
export function legacyCalendarOffset(day) {
  const oldPer = LEGACY_CALENDAR.daysPerSeason;
  const per = CALENDAR.daysPerSeason;
  const idx = Math.max(0, Math.floor(Number(day) || 1) - 1);
  const year = Math.floor(idx / (oldPer * SEASONS.length));
  const season = Math.floor(idx / oldPer) % SEASONS.length;
  const dayIn = idx % oldPer;
  const mapped = Math.min(per - 1, Math.floor(((dayIn + 0.5) * per) / oldPer));
  return Math.max(0, year * per * SEASONS.length + season * per + mapped - idx);
}

export const SEASONS = [
  {
    key: 'spring',
    name: 'İlkbahar',
    icon: 'spring',
    farm: 1,
    fishing: 1,
    lumber: 1,
    pasture: 1.25, // kırkım mevsimi
    coop: 1.2,
    goats: 1.15,
    cattle: 1.1,
    berries: 1,
    growth: 1.3,
    weather: { rainy: 1.1 },
    fireflies: 0.55,
    birds: true,
    butterflies: true,
    leisure: { flowers: 1.5 },
    tint: { r: 255, g: 235, b: 245, a: 0.03 },
    arrival: 'İlkbahar geldi: doğa uyanıyor, bahçeler yeniden yeşeriyor.',
  },
  {
    key: 'summer',
    name: 'Yaz',
    icon: 'summer',
    farm: 1,
    fishing: 1,
    lumber: 1,
    pasture: 1,
    coop: 1,
    goats: 1,
    cattle: 1,
    berries: 1,
    growth: 1,
    weather: { rainy: 0.5, cloudy: 0.8 },
    fireflies: 1,
    birds: true,
    butterflies: true,
    leisure: { river: 1.5 },
    tint: { r: 255, g: 200, b: 120, a: 0.07 },
    arrival: 'Yaz geldi: güneş parlak, geceler ateşböcekleriyle dolu.',
  },
  {
    key: 'autumn',
    name: 'Sonbahar',
    icon: 'autumn',
    farm: 1.35,
    fishing: 1,
    lumber: 1,
    pasture: 1,
    coop: 0.9,
    goats: 1,
    cattle: 1,
    berries: 1.35,
    growth: 0.8,
    weather: { rainy: 1.4, cloudy: 1.2 },
    fireflies: 0.25,
    birds: true,
    butterflies: true,
    leisure: {},
    tint: { r: 255, g: 175, b: 90, a: 0.06 },
    arrival: 'Sonbahar geldi: hasat zamanı! Kış için yiyecek ve odun biriktir.',
  },
  {
    key: 'winter',
    name: 'Kış',
    icon: 'winter',
    farm: 0,
    fishing: 0.75, // buzlu suda balık az
    lumber: 0.45, // karda ağaç kesmek zor
    pasture: 0.6, // koyunlar ahırda, samanla beslenir
    coop: 0.5,
    goats: 0.8,
    cattle: 0.7,
    berries: 0,
    growth: 0,
    cold: true,
    weather: { rainy: 1.3, cloudy: 1.2 },
    fireflies: 0,
    birds: false,
    butterflies: false,
    leisure: { river: 0.3, flowers: 0, stroll: 0.5, campfire: 2.5, inn: 2 },
    tint: { r: 190, g: 210, b: 240, a: 0.09 },
    arrival: 'Kış geldi! Tarlalar dondu; evler ısınmak için odun yakacak.',
  },
];

/** Oyun gününün mevsimi: { ...mevsim, index, dayOfSeason (1..), year (1..) }. (42.0) offset verilmezse bağlı oyunun takvim kayması. */
export function getSeason(day, offset = calendarOffset()) {
  const perSeason = CONFIG.DAYS_PER_SEASON;
  const dayIndex = calendarIndex(day, offset);
  const seasonIndex = Math.floor(dayIndex / perSeason) % SEASONS.length;
  return {
    ...SEASONS[seasonIndex],
    index: seasonIndex,
    dayOfSeason: (dayIndex % perSeason) + 1,
    daysInSeason: perSeason,
    year: Math.floor(dayIndex / (perSeason * SEASONS.length)) + 1,
  };
}

/** (42.0) Bir durumun bugünkü mevsimi (o durumun kendi takvim kaymasıyla). */
export function seasonOf(state) {
  return getSeason(state?.time?.day ?? 1, calendarOffsetOf(state));
}

// Kış ısınması: dakika yerine gün başına odun; her kaynak yandığı sürece yakar
export const HEATING = {
  homePerDay: 4,        // içinde sakin yaşayan her kulübe
  campfirePerDay: 3,    // yanan kamp ateşi (yalnızca yandığı saatlerde)
  innPerDay: 4,         // açık (ışıkları yanan) han
  warmRadius: 44,       // kamp ateşinin ısıttığı yarıçap (dünya pikseli)
  warmHours: 2,         // ısınan sakinin "İçi Isındı" bonusu süresi (oyun saati)
  winterGloom: 1.2,     // kışın dışarıdaki herkesin (içi ısınmış olsa da) keyif azalma çarpanı
  coldEnergy: 1.45,     // üşüyen sakinin enerji azalma çarpanı
  coldFun: 1.75,        // ve keyif azalma çarpanı
  // Odun bitince (ocaklar sönük) evde ya da dışarıda herkes donar:
  freezingFun: 8,       // keyif azalma çarpanı
  freezingEnergy: 2.6,  // enerji azalma çarpanı (soğuk evde iyi dinlenilmez)
  freezingHunger: 1.5,  // açlık azalma çarpanı (titreyen beden çabuk acıkır)
  freezingSocial: 1.6,  // sosyallik azalma çarpanı (herkes kendi köşesine büzülür)
  freezingRecovery: 0.35,// uyku ve eğlencenin keyif/enerji kazancı çarpanı (soğukta tam dinlenilmez)
  relightWood: 4,       // sönen ocakları yeniden yakmak için stokta gereken odun
};

// Gezgin tüccarın sonbahara özel teklifleri data/trade.js'te (seasons alanı)
