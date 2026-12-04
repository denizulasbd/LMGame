// (G) Grafik efektleri: yalnızca görsellik, kayda hiç girmez (tercih bu cihazda, localStorage'da).
// Her efekt ayrı açılıp kapatılır ve gücü 0-100 arası ayarlanır. Hazır ayarlar hepsini birden kurar.
//   light    : gerçek ışık hesabı (gece ortam ışığı, fenerlerin renkli aydınlığı)
//   bloom    : parlak ışıkların etrafa taşan parıltısı
//   shadows  : güneşin saatine göre uzayıp dönen gölgeler
//   water    : suda yansıma, dalgalanma ve pırıltı
//   grading  : günün saatine göre renk ve atmosfer (şafak pembesi, altın saat, gece serinliği)
//   vignette : ekran kenarlarının hafifçe kararması

export const GFX_STORAGE_KEY = 'lmgame.ui.graphics';

export const GFX_EFFECTS = [
  { key: 'light', name: 'Gerçek ışık', hint: 'Gece fenerler, ateşler ve pencereler çevresini renkli ışıkla aydınlatır' },
  { key: 'bloom', name: 'Parıltı (bloom)', hint: 'Parlak ışıkların etrafına yumuşak bir ışıltı taşar' },
  { key: 'shadows', name: 'Güneş gölgeleri', hint: 'Ağaç, yapı ve sakinlerin gölgesi güneşin saatine göre uzar ve döner' },
  { key: 'water', name: 'Su yansımaları', hint: 'Suda kıyıdaki ağaç ve yapıların yansıması, dalgalanma ve pırıltı' },
  { key: 'grading', name: 'Atmosfer ve renk', hint: 'Şafak pembesi, altın saat, gece serinliği: günün saatine göre renk ayarı' },
  { key: 'vignette', name: 'Kenar kararması', hint: 'Ekranın kenarları hafifçe kararır, göz ortaya toplanır' },
];

// Hazır ayarlar: her efekt için [açık, güç 0-100]; quality: parıltı çözünürlüğü ve bulanıklaştırma turu
export const GFX_PRESETS = {
  off: { name: 'Kapalı', hint: 'Bütün efektler kapalı: oyunun klasik görünümü', quality: 'low', effects: { light: [false, 70], bloom: [false, 60], shadows: [false, 60], water: [false, 70], grading: [false, 70], vignette: [false, 40] } },
  low: { name: 'Düşük', hint: 'Hafif efektler; zayıf bilgisayarlar için', quality: 'low', effects: { light: [true, 70], bloom: [false, 60], shadows: [false, 60], water: [true, 60], grading: [true, 60], vignette: [false, 40] } },
  medium: { name: 'Orta', hint: 'Bütün efektler açık, dengeli kalite', quality: 'medium', effects: { light: [true, 70], bloom: [true, 60], shadows: [true, 60], water: [true, 70], grading: [true, 70], vignette: [true, 35] } },
  high: { name: 'Yüksek', hint: 'Bütün efektler açık, en yumuşak parıltı', quality: 'high', effects: { light: [true, 80], bloom: [true, 70], shadows: [true, 70], water: [true, 80], grading: [true, 80], vignette: [true, 40] } },
};
export const GFX_DEFAULT_PRESET = 'medium';
// Yazılımla çizen (ekran kartı kullanmayan) tarayıcıda varsayılan kapalıdır; oyuncu isterse açar
export const GFX_SOFTWARE_PRESET = 'off';
export const GFX_SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i;

// Parıltı kalitesi: çözünürlük bölücüsü ve bulanıklaştırma turu
export const GFX_QUALITY = {
  low: { bloomDiv: 4, blurPasses: 1, lightDiv: 4 },
  medium: { bloomDiv: 4, blurPasses: 2, lightDiv: 2 },
  high: { bloomDiv: 2, blurPasses: 3, lightDiv: 2 },
};

export const GFX_TEXT = {
  section: 'Grafik',
  presetLabel: 'Hazır ayar:',
  custom: 'Özel',
  on: 'Açık',
  off: 'Kapalı',
  amount: 'Güç',
  unsupported: 'Bu tarayıcıda WebGL yok: efektler kullanılamıyor, oyun klasik görünümle çalışır.',
  software: 'Ekran kartı algılanmadı; efektler yavaş çalışabilir.',
  failed: 'Grafik efektleri bir hata yüzünden bu oturumda kapandı; oyun klasik görünümle sürüyor.',
  fps: (fps, ms) => `Kare hızı ≈ ${fps}/sn · efektler ${ms} ms`,
  fpsIdle: (fps) => `Kare hızı ≈ ${fps}/sn`,
};

// ---------------------------------------------------------------------------
// Gerçek ışık: gün boyu ortam ışığı (çarpan; 1 = gündüz). [saat, r, g, b]
// ---------------------------------------------------------------------------
export const AMBIENT_KEYS = [
  [0.0, 0.4, 0.44, 0.72],
  [4.5, 0.4, 0.44, 0.72],
  [5.5, 0.5, 0.45, 0.7],
  [6.5, 0.98, 0.78, 0.76],
  [8.0, 1.02, 0.98, 0.92],
  [9.5, 1, 1, 1],
  [16.5, 1, 1, 1],
  [17.5, 1.03, 0.96, 0.86],
  [18.5, 1.0, 0.84, 0.72],
  [19.5, 0.62, 0.46, 0.66],
  [21.0, 0.4, 0.44, 0.72],
  [24.0, 0.4, 0.44, 0.72],
];
export const LIGHT = {
  gain: 1.15, // ışık haritasının yüzeyi aydınlatma çarpanı (güç %100'de)
  airGlow: 0.12, // havadaki ışık (yüzeyden bağımsız eklenen renk)
  overcastDim: 0.16, // tam bulutta ortam ışığı bu kadar azalır
  rainDim: 0.12,
  overcastTint: [0.86, 0.9, 1.0], // bulutlu gün serin griye çalar
  seasonTintGain: 1.4, // mevsim renginin (data/seasons tint) ortam ışığına etkisi
  wetGain: 0.35, // yağmurda ışıklar ıslak zeminde daha geniş parlar
};

// ---------------------------------------------------------------------------
// Atmosfer ve renk: [saat, doygunluk, karşıtlık, sıcaklık (-1 serin .. 1 sıcak), sis]
// ---------------------------------------------------------------------------
export const GRADE_KEYS = [
  [0.0, 0.78, 1.04, -0.55, 0.0],
  [4.5, 0.78, 1.04, -0.55, 0.0],
  [5.5, 0.85, 1.0, -0.2, 0.1],
  [6.5, 0.98, 0.98, 0.55, 0.14],
  [8.0, 1.05, 1.02, 0.2, 0.05],
  [9.5, 1.08, 1.04, 0.0, 0.0],
  [16.5, 1.08, 1.04, 0.05, 0.0],
  [17.5, 1.06, 1.04, 0.3, 0.0],
  [18.5, 1.05, 1.04, 0.45, 0.03],
  [19.5, 0.95, 1.04, 0.1, 0.06],
  [21.0, 0.78, 1.04, -0.55, 0.0],
  [24.0, 0.78, 1.04, -0.55, 0.0],
];
export const GRADE = {
  warmth: [0.07, 0.015, -0.08], // sıcaklık 1'de r, g, b kayması
  hazeColor: [1.0, 0.86, 0.84], // sabah sisinin rengi
  overcastDesat: 0.18,
};

// ---------------------------------------------------------------------------
// Parıltı (bloom)
// ---------------------------------------------------------------------------
export const BLOOM = {
  thresholdDay: 0.93, // gündüz yalnızca çok parlak benekler parlar (karda göz kamaşmasın)
  thresholdNight: 0.5,
  knee: 0.25,
  gain: 1.5, // güç %100'de
  dayFactor: 0.3, // gündüz parıltının gücü
};

// ---------------------------------------------------------------------------
// Güneş gölgeleri
// ---------------------------------------------------------------------------
export const SHADOWS = {
  sunrise: 6.0,
  sunset: 19.6,
  minLength: 0.28, // öğlen gölge boyu (yükseklik başına)
  maxLength: 1.5, // gün doğumu / batımı
  north: 0.42, // gölgenin kuzeye (ekranda yukarı) yatıklığı
  fadeIn: 0.07, // güneş ufuktayken gölgeler yavaşça belirir (günün oranı)
  alpha: 0.5, // güç %100'de en koyu gölge
  color: '#1c1430',
  cloudFade: 0.75, // tam bulutta gölge bu oranda silikleşir
  baseInset: 2, // gölgenin dayandığı taban: görselin alt kenarından bu kadar yukarısı
  flatSlack: 2, // yapı görseli taban alanından en çok bu kadar yüksekse düz sayılır (tarla, döşeme) ve gölge düşürmez
};

// ---------------------------------------------------------------------------
// Su
// ---------------------------------------------------------------------------
export const WATER = {
  reflect: 0.7, // yansımanın gücü (güç %100'de)
  tint: [0.2, 0.42, 0.72], // yansımanın büründüğü su rengi
  tintMix: 0.4,
  ripple: 1.4, // dalga genliği (oyun pikseli)
  rippleFreq: 0.55,
  rippleSpeed: 2.2,
  sparkle: 0.55, // gündüz güneş pırıltısı
  sparkleDensity: 0.012,
  lightReflect: 0.6, // gece ışıkların suda parlaması
};

// ---------------------------------------------------------------------------
// Kenar kararması
// ---------------------------------------------------------------------------
export const VIGNETTE = { inner: 0.55, outer: 1.15, strength: 0.38 };
