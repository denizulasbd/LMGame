// (40.3) Kasaba/Şehir kamu yapıları günlük bakım gideri.
// Yalnızca Kasaba (minTier: 3) ve Gelişmiş Şehir (4) kademesinde, tamamlanmış ve hasarsız yapılar
// her sabah (UPKEEP.hour) bakım öder. Ödenemezse hiçbir şey yıkılmaz; yapı çalışmaya devam eder,
// yalnızca o gün tek bir asıl etkisi yarıya iner (unpaidFactor: 0.5).
// Saf hesaplar src/systems/Upkeep.js'te, sabah ödemesi src/systems/UpkeepSystem.js'tedir.

export const UPKEEP = {
  minTier: 3,        // Kasaba ve üstü (Mezra = 1, Köy = 2 iken kapalı)
  hour: 8,           // sabah 08:00 (belediye sabah dengesi 07:00 sonrası)
  unpaidFactor: 0.5, // ödenmeyen yapının o günkü etki çarpanı
  // Ödeme sırası sabit: gelir kaynağı Liman ilk sırada, borç sarmalını önler.
  order: ['harbor', 'townHall', 'courthouse', 'guardTower', 'university', 'bandstand'],
  costs: {
    // (43.1) Kasaba yapılarına biraz daha altın ve demir; geç yapılara işlenmiş mal (kumaş, fıçı şerbeti).
    // Ödenmezse eskisi gibi yalnızca o gün yarı verim; yıkım ve ceza yok.
    harbor: { gold: 8, wood: 1, iron: 1 },
    townHall: { gold: 6, wood: 1, iron: 1 },
    courthouse: { gold: 4, stone: 1, cloth: 1 },
    guardTower: { gold: 4, stone: 1, iron: 1 },
    university: { gold: 8, wood: 1, stone: 1, cloth: 1 },
    bandstand: { gold: 4, wood: 1, sherbet: 1 },
  },
  effects: {
    harbor: 'Tekne yükleme kapasitesi',
    townHall: 'Kasaba iş ve inşaat hızı katkısı',
    courthouse: 'Adil kararların Yönetim Güveni katkısı',
    guardTower: 'Yönetim Güveni saatlik katkısı',
    university: 'Ders ve öğrenme hızı',
    bandstand: 'Akşam Konseri keyif ve sosyallik katkısı',
  },
};

// (44) Bakımın ALTIN kısmı kasabayla büyür (mal kısmı 43.1'deki gibi sabit): altın = taban altın × kademe çarpanı × (1 + ek sakin × perResident).
//   tier           : kademe çarpanı (Kasaba = 1; Gelişmiş Şehir daha pahalı)
//   basePopulation : bu sakin sayısına kadar ek yok (Kasaba'nın nüfus koşulu); üstündeki her sakin için perResident eklenir
//   maxFactor      : toplam çarpanın üst sınırı
// Ödenemezse eskisi gibi: yıkım yok, yalnızca o gün yarı verim.
export const UPKEEP_SCALE = {
  tier: { 3: 1.25, 4: 2.5 },
  basePopulation: 20,
  perResident: 0.05,
  maxFactor: 10,
};

export const UPKEEP_TEXT = {
  missed: (ownerGen) => `${ownerGen} bakımı ödenemedi; bugün yarı verimle çalışıyor.`,
  restored: (ownerGen) => `${ownerGen} bakımı yeniden ödendi; tam verimle çalışıyor.`,
  tooltipPaid: (parts) => `Günlük bakım: ${parts} (ödendi)`,
  tooltipMissed: (parts, n) => `Günlük bakım: ${parts} (${n} yapı eksik)`,
  buildingPaid: (costText) => `Bakım: ${costText} / gün · ödendi`,
  buildingMissed: (costText) => `Bakım: ${costText} / gün · ödenemedi (bugün yarı etki)`,
};
