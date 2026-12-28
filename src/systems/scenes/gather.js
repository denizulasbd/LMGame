// (53, 54.0'da ayrıldı) Toplanma perdesi: gelenler karşılanır, süsler düzeltilir; çocuklar koşturur (ortak roller, FestivalSceneSystem).
// Yazın çocuklar su kenarında su sıçratır, güzün yaprak yığınına atlar.
import { gestureClock } from '../../rendering/Gestures.js';
import { nearestOf } from '../SceneGeometry.js';
import { T, scatter } from './common.js';

const LEAVES = ['#f0a830', '#d4652a', '#9c3424', '#f6d860'];

export const gather = {
  setUp(sys, run, stage) {
    const { key } = stage.info.act;
    if (key === 'sunGather') {
      const { map } = sys.world;
      const wet = stage.zone.filter((t) => t.gap < 1 && stage.venue.type === 'fountain' || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => map.inBounds(t.x + dx, t.y + dy) && map.get(t.x + dx, t.y + dy) === 'water'));
      if (wet.length > 1) {
        // Bir su kenarına, bir geriye: sıçratıp kaçarlar
        const dry = stage.zone.filter((t) => nearestOf(wet, t.x, t.y).d < 4 && !wet.includes(t));
        stage.kidTiles = (hop) => (hop % 3 && wet.length ? wet : dry.length ? dry : wet);
      }
    }
    if (key === 'harvestGather') {
      const spot = stage.book.pick(stage.zone, (t) => t.gap >= 1.5 && [[1, 0], [-1, 0], [0, 1], [1, 1]].every(([dx, dy]) => stage.has(t.x + dx, t.y + dy)), (t) => Math.abs(t.gap - 3) + (t.y < stage.box.y ? 1.5 : 0));
      if (spot) {
        stage.pile = { x: spot.x, y: spot.y, hitAt: -9 };
        const near = stage.zone.filter((t) => { const d = Math.hypot(t.x - spot.x, t.y - spot.y); return d >= 1.8 && d < 4.5; });
        stage.kidTiles = () => near;
      }
    }
  },

  crowd(sys, c, stage) {
    const decor = sys.state.seasonFestival?.decor?.length ?? 0;
    const done = [...sys.parts.values()].filter((p) => p.role === 'decorate').length;
    return stage.info.t < 0.6 && !c.isChild && done < Math.min(3, Math.max(1, decor)) ? 'decorate' : 'front';
  },

  /** Yaprak yığınına atlama: çocuk sırası gelince yığının üstüne sıçrar, sonra bir sonraki yerine koşar. */
  play(sys, c, part, stage) {
    if (part.role !== 'kids' || !stage.pile) return false;
    const now = gestureClock.t;
    const px = stage.pile.x * T + 8;
    const py = stage.pile.y * T + 11;
    if (part.jumpAt !== undefined) {
      const f = (now - part.jumpAt) / 0.9;
      if (f < 1) {
        const k = Math.min(1, f * 2.2);
        c.x = part.fromX + (px - part.fromX) * k;
        c.y = part.fromY + (py - part.fromY) * k - Math.sin(k * Math.PI) * 9;
        if (k >= 1 && !part.landed) { part.landed = true; stage.pile.hitAt = now; }
        c.pose = 'gather';
        c.facing = 'down';
        c.gesture = k < 1 ? 'cheer' : 'sitlaugh';
        c.activityLabel = 'Yaprak yığınına atlıyor';
        return true;
      }
      if (f < 2.2) { c.gesture = 'sitlaugh'; c.facing = 'down'; return true; }
      part.jumpAt = undefined;
      part.until = -1;
      part.nextJump = now + 2 + (c.id % 3);
      if (stage.jumper === c.id) stage.jumper = null;
    }
    if (part.spot && !c.waypoints && !stage.jumper && now > (part.nextJump ?? 0) && Math.hypot(c.x - px, c.y - py) < 70 && [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].every((k) => sys.world.map.isWalkable(Math.floor((c.x + (px - c.x) * k) / T), Math.floor((c.y + (py - c.y) * k - Math.sin(k * Math.PI) * 9) / T)))) { // (54.1) arada ev köşesi yoksa
      stage.jumper = c.id;
      Object.assign(part, { jumpAt: now, fromX: c.x, fromY: c.y, landed: false });
      return true;
    }
    return false;
  },

  leave(sys, part) {
    if (part.jumpAt !== undefined && sys.stage) sys.stage.jumper = null;
  },

  draw(sys, stage, run, queue) {
    if (stage.pile) queue.addCall(stage.pile.y * T + 12, drawPile, stage.pile);
    if (stage.info.act.key !== 'sunGather') return;
    // Sıçrayan su
    for (const [id, p] of sys.parts) {
      const c = p.role === 'kids' ? sys.world.getCharacter(id) : null;
      if (c?.gesture === 'splash' && !c.waypoints) queue.addCall(c.y + 1, drawSplash, c, stage);
    }
  },
};

function drawPile(renderer, pile) {
  const x = pile.x * T + 8;
  const y = pile.y * T + 14;
  const burst = gestureClock.t - pile.hitAt;
  for (let i = 0; i < 46; i++) {
    const a = scatter(i * 3 + 1);
    const b = scatter(i * 7 + 2);
    const px = (a - 0.5) * 22;
    const py = -b * (1 - Math.abs(px) / 13) * 9;
    renderer.fillRect(Math.round(x + px), Math.round(y + py), 2, 2, LEAVES[i % 4]);
  }
  if (burst < 0.9) for (let i = 0; i < 18; i++) {
    const a = scatter(i * 5 + 3) * Math.PI;
    const r = burst * 26 * (0.5 + scatter(i));
    renderer.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y - 4 - Math.sin(a) * r + burst * burst * 26), 2, 1, LEAVES[i % 4]);
  }
}

function drawSplash(renderer, c, stage) {
  const t = (gestureClock.t * 1.6 + c.id * 0.3) % 1;
  const dir = c.facing === 'left' ? -1 : c.facing === 'right' ? 1 : 0;
  for (let i = 0; i < 8; i++) {
    const spread = (i - 3.5) * 1.6;
    const x = c.x + dir * (5 + t * 9) + spread * (dir ? 0.4 : 1) * (0.4 + t);
    const y = c.y - 4 - Math.sin(t * Math.PI) * (7 + (i % 3) * 2) + t * 5;
    renderer.fillRect(Math.round(x), Math.round(y), i % 3 ? 1 : 2, i % 3 ? 1 : 2, i % 2 ? '#bfe9ff' : '#ffffff');
  }
  void stage;
}
