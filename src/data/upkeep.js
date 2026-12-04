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
    harbor: { gold: 5, wood: 1 },
    townHall: { gold: 4, wood: 1 },
    courthouse: { gold: 3, stone: 1 },
    guardTower: { gold: 2, stone: 1 },
    university: { gold: 6, wood: 1, stone: 1 },
    bandstand: { gold: 3, wood: 1 },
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

export const UPKEEP_TEXT = {
  missed: (ownerGen) => `${ownerGen} bakımı ödenemedi; bugün yarı verimle çalışıyor.`,
  restored: (ownerGen) => `${ownerGen} bakımı yeniden ödendi; tam verimle çalışıyor.`,
  tooltipPaid: (parts) => `Günlük bakım: ${parts} (ödendi)`,
  tooltipMissed: (parts, n) => `Günlük bakım: ${parts} (${n} yapı eksik)`,
  buildingPaid: (costText) => `Bakım: ${costText} / gün · ödendi`,
  buildingMissed: (costText) => `Bakım: ${costText} / gün · ödenemedi (bugün yarı etki)`,
};
