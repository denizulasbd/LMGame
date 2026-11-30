// (34.4) Döngü güvenliği: bir çizim katmanı ya da sistem güncellemesi hata fırlatırsa oyun döngüsü durmaz.
// Hata konsola BİR KEZ yazılır (aynı yer + aynı ileti tekrar yazılmaz), o kare için o katman atlanır.
// Sayaçlar araçlar içindir (loopErrorStats); oyun durumuna hiçbir şey yazılmaz.
const seen = new Set();
const MAX_DISTINCT = 60; // sınırsız büyümesin

export const loopErrorStats = { total: 0, distinct: 0, last: null };

/** Hatayı kaydeder; ilk görüşte konsola yazar. */
export function reportLoopError(where, error) {
  loopErrorStats.total++;
  const message = String(error?.message ?? error);
  loopErrorStats.last = { where, message };
  const key = `${where}|${message}`;
  if (seen.has(key) || seen.size >= MAX_DISTINCT) return;
  seen.add(key);
  loopErrorStats.distinct = seen.size;
  console.error(`[LMGame] ${where} hata verdi, o kare atlandı: ${message}`, error?.stack ?? '');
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

/** Test aracı: görülen hata kayıtlarını sıfırlar. */
export function resetLoopErrors() {
  seen.clear();
  loopErrorStats.total = 0;
  loopErrorStats.distinct = 0;
  loopErrorStats.last = null;
}
