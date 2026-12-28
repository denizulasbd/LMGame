// (53) Hareketleri oynatır: SAF hesap + tek bir ortak saat. Hangi hareketin yapıldığını (c.gesture) sahne sistemi ya da burada var olan
// durumlardan (coşku, düğün, ifade balonu) çıkarır; oyun durumuna hiçbir şey yazılmaz, zar yoktur, kare başına nesne ayrılmaz.
import { GESTURES, JOY_BURST, PARTY_GESTURES, BUBBLE_GESTURES } from '../data/gestures.js';
import { GESTURE_FRAMES, GESTURE_PAD, gestureGrip } from '../art/sprites/gestureFrames.js';
import { CHARACTER_WIDTH } from '../art/sprites/index.js';

/** Hareket saati: duraklatılmamış GERÇEK saniye (oyun hızından bağımsız). TownScene her adımda ilerletir; ezgi de bunu izler. */
export const gestureClock = { t: 0 };
export function advanceGestureClock(dtSeconds) {
  if (dtSeconds > 0) gestureClock.t += dtSeconds;
}

const PHASE = 0.37; // herkes aynı anda kıpırdamasın
const STANDING = { stand: true, gather: true };
const inBurst = (t, id, { period, on }) => (t + id * 1.7) % period < on;

/** Sakinin şu anki hareketi (GESTURES anahtarı) ya da null. kind: BodyLanguage.bodyKind. */
export function gestureOf(c, kind = null) {
  const own = c.gesture;
  if (kind === 'grief' && !GESTURES[own]?.grief) return null; // yas: sevinç, alkış, dans yok ((54.0) sessiz fener anı hariç)
  if (own) {
    const def = GESTURES[own];
    if (!def || (c.waypoints && !def.walk)) return null;
    return own;
  }
  if (c.waypoints || !STANDING[c.pose]) return null;
  const task = c.task;
  const party = task && task.phase === 'perform' ? PARTY_GESTURES[task.activity] : null;
  if (party) return inBurst(gestureClock.t, c.id, party) ? (task.hero || kind === 'joy' ? party.hero : party.guest) : null;
  const byBubble = c.bubble ? BUBBLE_GESTURES[c.bubble.icon] : null;
  if (byBubble) return byBubble;
  if (kind === 'joy' && c.pose === 'stand' && inBurst(gestureClock.t, c.id, JOY_BURST)) return JOY_BURST.gesture;
  return null;
}

/** Hareketin şu anki karesinin sırası. */
export function gestureStep(key, id = 0, t = gestureClock.t) {
  const def = GESTURES[key];
  return Math.floor(t / def.step + (def.sync ? 0 : id * PHASE)) % def.frames.length;
}

/** Kare ve kaydırma: SABİT nesneye yazılır. */
const out = { frame: 'idle0', x: 0, y: 0 };
export function gestureFrame(key, id = 0, t = gestureClock.t) {
  const def = GESTURES[key];
  const i = gestureStep(key, id, t);
  out.frame = def.frames[i];
  out.x = def.x ? def.x[i] : 0;
  out.y = def.y ? def.y[i] : 0;
  return out;
}

const grips = new Map();
/** Elde tutulan şeyin noktası: karakterin ayak noktasına göre { x, y } (önbellekli); karede el yoksa null. */
export function gripOf(frame, facing, child) {
  const key = `${frame}|${facing}|${child ? 'c' : ''}`;
  let g = grips.get(key);
  if (g === undefined) {
    const view = facing === 'up' ? 'back' : facing === 'down' ? 'front' : 'side';
    const p = gestureGrip(frame, view, child);
    if (!p) g = null;
    else {
      const x = facing === 'left' ? CHARACTER_WIDTH - 1 - p.x : p.x;
      g = { x: x - CHARACTER_WIDTH / 2, y: p.y - p.height + 1 };
    }
    grips.set(key, g);
  }
  return g;
}

/** Başın o karede kaç satır indiği (çömelme, oturma): saçtaki çiçek başla birlikte insin. */
export function headDrop(frame) {
  const spec = GESTURE_FRAMES[frame];
  return spec ? spec.crouch ?? (spec.sit ? 2 : spec.squash ? 1 : 0) : 0;
}

export { GESTURE_PAD };
