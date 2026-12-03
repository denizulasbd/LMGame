// (39.0) Kervan Ustaları ve Fazla Mesai verileri ve metinleri.
// Sayılar (fiyat, yorgunluk, sadakat, erteleme süresi) tek yerde tutulur; buradan kolayca ayarlanabilir.
// Saf hesaplar src/systems/Hire.js'te, sistem src/systems/HireSystem.js'te, uyarı kartı src/ui/components/HireCard.js'te.

export const HIRE_SEED_OFFSET = 46; // izole üreteç: hayat tohumu + 46 (45: ForestSystem)

export const HIRE = {
  snoozeHours: 6, // "Bekle" denince aynı iş kümesi için kartın yeniden çıkma süresi (oyun saati)
  overtime: {
    maxWorkers: 3,         // bir çağrıda en çok kaç sabit çalışan seçilir
    workPerWorker: 180,    // bir kişiye düşen kalan iş eşiği (180 -> 1, 181-360 -> 2, 361+ -> 3)
    loyaltyEach: -3,       // normal kademede çağrılan her çalışanın sadakat değişimi
    tiredLimit: 2,         // kasabada bu kadar ya da daha çok kişi zaten fazla mesai yorgunuysa "ağır" kademe
    loyaltyHeavy: -6,      // ağır kademede çağrılan her çalışanın sadakat değişimi
    townGrumble: -1,       // ağır kademede kasabadaki diğer yetişkinlerin sadakat değişimi
    energyAfter: -30,      // fazla mesai bitince enerji değişimi
    funAfter: -15,         // fazla mesai bitince keyif değişimi
    tiredMoodletHours: 24, // "Fazla Mesai Yorgunluğu" ruh halinin süresi (saat)
    capHours: 24,          // güvenlik tavanı: bir iş için en fazla bu kadar oyun saati fazla mesai sürer
    distanceWeight: 0.5,   // seçim puanı: enerji - distanceWeight * karoUzaklığı
  },
  crew: {
    maxWorkers: 3,         // bir çağrıda en çok kaç usta gelir (fazla mesaiyle aynı tavan)
    workPerWorker: 180,    // bir ustaya düşen iş miktarı eşiği
    goldPerWork: {         // kalan iş birimi başına altın bedeli (türe göre)
      build: 0.33,
      chop: 0.35,
      mine: 0.5,
      forage: 0.4,
    },
    minFee: 8,             // tek bir iş için en az ücret (altın)
    speed: 1.0,            // çalışma hızı çarpanı (ortalama sakin tabanı; kişilik / ruh hali yok)
    idBase: -100,          // negatif sabit kimlik tabanı (-100, -101, -102): Entity sayacını ilerletmez
    appearances: [
      { hair: 'hat', hairColor: 'brown', skin: 'tan', shirt: 'mustard', pants: 'brown' },
      { hair: 'short', hairColor: 'black', skin: 'medium', shirt: 'forest', pants: 'denim' },
      { hair: 'bun', hairColor: 'auburn', skin: 'light', shirt: 'teal', pants: 'navy' },
      { hair: 'hat', hairColor: 'gray', skin: 'deep', shirt: 'red', pants: 'brown' },
    ],
  },
};

const CREW_NAME = 'Kervan Ustaları';

export const HIRE_TEXT = {
  crewName: CREW_NAME,
  crewNames: ['Kervan Ustası Hasan', 'Kervan Ustası Meryem', 'Kervan Ustası Dursun', 'Kervan Ustası Cemile'],
  badge: 'İş Gücü',
  title: 'Herkes sabit işinde',
  /** "{N} iş bekliyor ({K} inşaat, {M} toplama) ama boşta çalışacak kimse yok." */
  subtitle({ total, build, harvest }) {
    const parts = [];
    if (build > 0) parts.push(`${build} inşaat`);
    if (harvest > 0) parts.push(`${harvest} toplama`);
    const detail = parts.length ? ` (${parts.join(', ')})` : '';
    return `${total} iş bekliyor${detail} ama boşta çalışacak kimse yok.`;
  },
  overtimeTitle: (n) => `Fazla mesai: ${n} kişi`,
  overtimeHint: 'Yorulurlar, sadakatleri düşer.',
  overtimeHeavy: 'Halk zaten yorgun: bu bir mesai daha ağır olur.',
  overtimeNone: 'Uygun sabit çalışan yok (herkes yorgun ya da hasta).',
  overtimeCallLabel: 'Fazla mesaiye çağrıldı',
  crewTitle: (n, price) => `${CREW_NAME}: ${n} usta · ${price} altın`,
  crewHint: 'Komşu kasabadan gelir, iş bitince döner.',
  crewNoGold: (missing) => `Altın yetmiyor (${missing})`,
  crewNoPath: 'Ustalar yolu bulamıyor',
  wait: 'Bekle',

  // Bildirimler (toast)
  toastOvertime: (names) => `${names} fazla mesaiye çağrıldı.`,
  toastOvertimeHeavy: (names) => `${names} fazla mesaiye çağrıldı; kasabada homurdanma arttı.`,
  toastCrewCalled: (price) => `${CREW_NAME} yola çıktı (−${price} altın).`,
  toastCrewNight: (price) => `${CREW_NAME} tutuldu (−${price} altın); sabah mesaide gelirler.`,
  toastCrewNoGold: (missing) => `Hazine yetmedi: ${CREW_NAME} için ${missing} altın daha gerek.`,
  toastCrewNoPath: `${CREW_NAME} bu işlere giden yolu bulamadı; ücret alınmadı.`,
  toastCrewDone: `${CREW_NAME} işini bitirip yola çıktı.`,
  toastOvertimeNone: 'Fazla mesaiye çağrılabilecek dinç çalışan kalmadı.',

  // Günlük satırları
  journalOvertime: (names, heavy) =>
    heavy
      ? `${names} fazla mesaiye çağrıldı; yorgun düşen kasabada homurdanma yükseldi`
      : `${names} sabit işinden alınıp fazla mesaiye çağrıldı`,
  journalCrew: (n, price) => `${CREW_NAME} çağrıldı (${n} usta, ${price} altın)`,
  journalCrewDone: `${CREW_NAME} işini tamamlayıp komşu kasabaya döndü`,

  // Usta etkinlik etiketleri
  crewWalkIn: 'Kervan Ustası: işe yürüyor',
  crewWalkOut: 'Kervan Ustası: komşu kasabaya dönüyor',
  crewWork: {
    build: 'Kervan Ustası: inşaat yapıyor',
    chop: 'Kervan Ustası: ağaç kesiyor',
    mine: 'Kervan Ustası: taş kırıyor',
    forage: 'Kervan Ustası: böğürtlen topluyor',
  },
};

/** Ad listesini Türkçe bağlaçla birleştirir: "Selin", "Selin ve Levent", "Selin, Levent ve Mert". */
export function formatNameList(names) {
  const list = (names ?? []).filter(Boolean);
  if (list.length <= 1) return list[0] ?? '';
  if (list.length === 2) return `${list[0]} ve ${list[1]}`;
  return `${list.slice(0, -1).join(', ')} ve ${list[list.length - 1]}`;
}
