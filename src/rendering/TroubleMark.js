// (57.1) Derdi olan sakinin başındaki işaret (altın konuşma balonu) ve dokunma alanı. Yalnızca okur ve çizer.
import { TROUBLE as R } from '../data/troubles.js';

const INK = '#1b1423';
const GOLD = '#ffd23f';
const LIGHT = '#fff3b0';

/** İşaretin dünya koordinatı (alt ucunun ortası). */
function markAt(c, time) {
  const bob = Math.round(Math.sin(time * 4) * 1.5);
  return { x: Math.round(c.x), y: Math.round(c.y) - c.spriteHeight - 3 + bob };
}

export function drawTroubleMark(renderer, troubles, time) {
  const c = troubles?.holding;
  if (!c || !c.visible) return;
  const { x, y } = markAt(c, time);
  const top = y - 13;
  // Balon: koyu kenar, altın içi, küçük kuyruk ve ünlem
  renderer.fillRect(x - 5, top - 1, 11, 13, INK);
  renderer.fillRect(x - 6, top, 13, 11, INK);
  renderer.fillRect(x - 5, top, 11, 11, GOLD);
  renderer.fillRect(x - 5, top, 11, 2, LIGHT);
  renderer.fillRect(x - 2, top + 11, 5, 2, INK);
  renderer.fillRect(x - 1, top + 13, 3, 1, INK);
  renderer.fillRect(x - 1, top + 11, 3, 1, GOLD);
  renderer.fillRect(x - 1, top + 2, 3, 5, INK);
  renderer.fillRect(x - 1, top + 8, 3, 2, INK);
}

/** Tıklama (ekran pikseli) bekleyen sakine ya da işaretine mi geldi? */
export function hitTrouble(troubles, camera, click, time = 0) {
  const c = troubles?.holding;
  if (!c || !c.visible) return false;
  const near = (wx, wy) => Math.hypot((wx - camera.x) * camera.zoom - click.x, (wy - camera.y) * camera.zoom - click.y) <= R.tap;
  const mark = markAt(c, time);
  return near(c.x, c.y - c.spriteHeight / 2) || near(mark.x, mark.y - 7);
}
