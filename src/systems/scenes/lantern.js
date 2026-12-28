// (54.0) Gün batımında fener anı: herkes elinde küçük fenerle suya (nehir, havuz) döner, bir süre sessizce durur; sonra fenerlerin birkaçı
// suya bırakılır. Yaslı sakin de katılabilir (solemn).
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { gestureClock } from '../../rendering/Gestures.js';
import { nearestOf } from '../SceneGeometry.js';
import { T } from './common.js';

const R = SCENE_RULES.lantern;
const L = SCENE_LABELS.lantern;

export const lantern = {
  crowd: 'lantern',

  setUp(sys, run, stage) {
    const { map } = sys.world;
    const { win, box } = stage;
    let water = [];
    if (stage.venue.type === 'fountain') for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) water.push({ x: box.x + x, y: box.y + y });
    else for (let y = win.y0 - 1; y <= win.y1 + 1; y++) for (let x = win.x0 - 2; x <= win.x1 + 2; x++) if (map.inBounds(x, y) && map.get(x, y) === 'water') water.push({ x, y });
    if (!water.length) water = [{ x: box.x + (box.w - 1) / 2, y: box.y + (box.h - 1) / 2 }]; // ne nehir ne havuz: ateşin / hanın önünde
    stage.water = water;
    const d = new Map();
    const dist = (t) => { const k = `${t.x},${t.y}`; if (!d.has(k)) d.set(k, nearestOf(water, t.x, t.y).d); return d.get(k); };
    stage.seat = { fits: () => true, cost: (t) => dist(t) * 1.5 + t.walk * 0.05, spread: 0.25 };
    stage.quiet = (t) => t > R.quiet[0] && t < R.quiet[1];
    stage.handLights = true;
    const mid = nearestOf(water, box.x + box.w / 2, box.y + box.h / 2);
    stage.focus = { x: mid.x * T + 8, y: mid.y * T + 8 };
  },

  play(sys, c, part, stage) {
    if (part.role !== 'lantern') return false;
    if (part.spot && part.lookAt !== part.spot) {
      const w = nearestOf(stage.water, part.spot.x, part.spot.y);
      part.look = { x: w.x * T + 8, y: w.y * T + 10 };
      part.lookAt = part.spot;
    }
    sys.stand(c, part, stage, 'lantern', c.mood.grief ? L.still : L.lantern);
    if (c.gesture) c.prop = 'lantern';
    return true;
  },

  draw(sys, stage, run, queue, sprites) {
    if (!stage.water || stage.info.t < R.float) return;
    // Suya bırakılan fenerler: seyircilere en yakın su karolarında, ağır ağır salınır
    stage.floats ??= [...stage.water].sort((a, b) => Math.hypot(a.x * T - stage.focus.x, a.y * T - stage.focus.y) - Math.hypot(b.x * T - stage.focus.x, b.y * T - stage.focus.y)).filter((_, i, all) => i % Math.max(1, Math.floor(all.length / 14)) === 0).slice(0, R.floats);
    const shown = Math.ceil(((stage.info.t - R.float) / 0.3) * stage.floats.length);
    const { sprite } = sprites.prop('floatLantern');
    stage.floats.slice(0, shown).forEach((w, i) => {
      const x = w.x * T + 8 + Math.sin(gestureClock.t * 0.5 + i * 2) * 3;
      const y = w.y * T + 9 + Math.sin(gestureClock.t * 0.9 + i) * 1.2;
      queue.addImage(stage.venue.type === 'fountain' ? stage.venue.y + stage.venue.height + 0.1 : y, sprite, Math.round(x) - 3, Math.round(y) - 5);
    });
  },

  lights(sys, stage, out) {
    if (!stage.floats || stage.info.t < R.float) return;
    stage.floats.forEach((w, i) => { if (i % 2 === 0) out.push({ x: w.x * T + 8, y: w.y * T + 6, radius: 20, color: SCENE_RULES.lights.hand.color, intensity: 0.45, glow: 0.2 }); });
  },
};
