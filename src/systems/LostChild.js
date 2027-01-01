// (57) Kayıp Çocuk: kart akşam açılır (dilemmas.js -> hour) ve çocuk bulunana dek haritada görünmez. Çocuk, seferdekilerin kullandığı
// alanla (c.away, kayda girer) saklanır; vakti dolunca BehaviorSystem onu kendisi geri getirir: kayıt nerede açılırsa açılsın çocuk kaybolmaz.
//   herkes arasın : aynı akşam, sahne başlayınca ECHO.lost.found dakikada · bekçiler : ertesi sabah dawn'da · sabahı bekle : dawn'da ormandan kendi döner
//   Hiçbiri olmazsa (yer yok, kasaba karıştı) ertesi sabah latest'te evinin önündedir.
import { ECHO } from '../data/echoes.js';

const L = ECHO.lost;

/** Kasabada şu an aranan bir çocuk var mı? (akşam şenliği o gün kurulmaz) */
export const childLost = (state) => state.characters.some((c) => c.away?.lost);

/** Kararın ertesi sabahı (toplam dakika). */
export const dawnOf = (echo) => echo.d * 1440 + L.dawn * 60;

/** Çocuk gözden kaybolur: ihtiyaçları donar, ertesi sabah en geç geri gelir. exit: vakti dolarsa belireceği karo. */
export function hideChild(state, world, behavior, kid, exit) {
  if (!kid || kid.isChild === false || (kid.away && !kid.away.lost)) return false;
  if (!kid.away) {
    if (kid.task) behavior.endTask(kid);
    behavior.leaveBuilding(kid);
  }
  const day = Math.floor(state.totalMinutes / 1440);
  kid.away = { stage: 'away', until: (day + 1) * 1440 + (L.latest + 0.5) * 60, exit: exit ? { x: exit.x, y: exit.y } : null, lost: true };
  Object.assign(kid, { task: null, visible: false, pose: 'hidden', speech: null, bubble: null, activityLabel: 'Eve dönmedi, aranıyor' });
  kid.clearPath?.();
  return true;
}

/** Çocuk bulundu: verilen karoda belirir (yoksa evinin önünde). */
export function showChild(world, kid, tile = null) {
  if (!kid?.away?.lost) return false;
  const home = world.getBuilding(kid.homeId ?? -1);
  const at = tile ?? (home ? world.getSpots(home)[0] : null) ?? kid.away.exit;
  kid.away = null;
  Object.assign(kid, { visible: true, pose: 'stand', task: null }, at ? world.standPoint(at.x, at.y) : {});
  return true;
}
