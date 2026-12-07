// (43.1) Bağlı Ekonomi: var olan kapılara mal bağlama. Yeni pencere ya da gösterge yok; metinler ve eski değerler burada.
// Saf hesaplar: src/systems/UpgradeCost.js (yükseltme maliyeti), src/systems/LateGame.js, WinterPrep.js, Diet.js.

// Yükseltme maliyetinin 43.1 öncesi hâli. Eski kayıtta, ödenen bedeli (project.paid) yazılmamış sürmekte olan
// bir yükseltme varsa iptal / yıkım iadesi bu eski bedeli kullanır; böylece hiç ödenmemiş demir / yün iade edilmez.
export const LEGACY_UPGRADE_COST = {
  cabin: { wood: 20, stone: 25 },
  lumberHut: { wood: 20, stone: 20 },
  garden: { wood: 25, stone: 30 },
  quarry: { wood: 30, stone: 20 },
};

export const LINK_TEXT = {
  // Kasabanın ilk yükseltmesinde yapı panelindeki tek satır (yün / demir istenmez)
  firstUpgrade: 'İlk yükseltme: yalnızca odun ve taş',
  // Yükselt düğmesinin eksik mal sebebi: "4 demir eksik" ya da "4 demir, 2 yün eksik"
  missing: (parts) => `${parts.join(', ')} eksik`,
  missingPart: (amount, name) => `${amount} ${name}`,
  // Yapı panelinde eksik malın nereden geldiği ("10 yün eksik · Koyun Ağılı yün üretir.")
  sources: { wool: 'Koyun Ağılı yün üretir', iron: 'Demir Madeni demir çıkarır' },
  withSources: (text, sources) => `${text} · ${sources.join(', ')}.`,
};
