// (34.4, 36.0) Döngü ve olay güvenliği: bir çizim katmanı, sistem güncellemesi ya da olay dinleyicisi hata fırlatırsa
// oyun döngüsü durmaz. Hata konsola BİR KEZ yazılır (aynı yer + aynı ileti tekrar yazılmaz), son birkaç hata Ayarlar
// panelinde yalnız okuma olarak görünür ve oturumdaki ilk hata oyuncuya bir kez sakin bir bildirimle gösterilir.
// Sayaçlar araçlar içindir (loopErrorStats); oyun durumuna hiçbir şey yazılmaz.
const seen = new Set();
const MAX_DISTINCT = 60; // sınırsız büyümesin
const MAX_RECENT = 8;    // Ayarlar panelinde tutulacak son hata sayısı
let notifier = null;
let notified = false;

export const loopErrorStats = { total: 0, distinct: 0, last: null, recent: [] };

/** (36.0, PERF-03) Oturumdaki ilk döngü / olay hatasında çağrılacak tek seferlik bildirim kancası. */
export function setLoopErrorNotifier(fn) {
  notifier = typeof fn === 'function' ? fn : null;
}

/** Hatayı kaydeder; ilk görüşte konsola yazar ve oturumun ilk hatasını bildirir. */
export function reportLoopError(where, error) {
  loopErrorStats.total++;
  const message = String(error?.message ?? error);
  loopErrorStats.last = { where, message };
  const existing = loopErrorStats.recent.find((r) => r.where === where && r.message === message);
  if (existing) {
    existing.count++;
  } else {
    loopErrorStats.recent.push({ where, message, count: 1 });
    if (loopErrorStats.recent.length > MAX_RECENT) loopErrorStats.recent.shift();
  }
  const key = `${where}|${message}`;
  if (!seen.has(key) && seen.size < MAX_DISTINCT) {
    seen.add(key);
    loopErrorStats.distinct = seen.size;
    console.error(`[LMGame] ${where} hata verdi, o kare atlandı: ${message}`, error?.stack ?? '');
  }
  if (!notified && notifier) {
    notified = true;
    try {
      notifier({ where, message });
    } catch {
      /* bildirim sırasında hata döngüyü kesmesin */
    }
  }
}

/** fn'i çalıştırır; hata fırlatırsa bildirir ve fallback döner (döngü durmaz). */
export function safely(where, fn, fallback = undefined) {
  try {
    return fn();
  } catch (error) {
    reportLoopError(where, error);
    return fallback;
  }
}

/** Test aracı: görülen hata kayıtlarını ve oturum bildirim bayrağını sıfırlar. */
export function resetLoopErrors() {
  seen.clear();
  notified = false;
  loopErrorStats.total = 0;
  loopErrorStats.distinct = 0;
  loopErrorStats.last = null;
  loopErrorStats.recent = [];
}
