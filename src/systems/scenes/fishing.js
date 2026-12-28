// (54.0) Kıyıda balık yarışı: oltalar kıyıya dizilir, sırayla çekilir. Puan ve sıra zarsızdır (FestivalGames.catchOf).
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { gestureClock } from '../../rendering/Gestures.js';
import { shoreSpots } from '../SceneGeometry.js';
import { anglersOf, catchOf } from '../FestivalGames.js';
import { T, claim, joinable, reach } from './common.js';

const R = SCENE_RULES.fishing;
const L = SCENE_LABELS.fishing;

export const fishing = {
  crowd: 'crowd',

  setUp(sys, run, stage, { ready, here }) {
    const spots = [];
    for (const s of shoreSpots(sys.world, stage.zone)) {
      if (spots.length >= R.rods[1]) break;
      if (!stage.book.has(s.x, s.y) && !spots.some((o) => o.face === s.face && Math.abs(o.y - s.y) < 1)) spots.push(s);
    }
    if (!spots.length) return;
    // Sessiz iştir: içine kapanıklar ve yaşlılar da oltanın başına geçer
    const pool = ready.filter((c) => here(c) && !['sad', 'tired'].includes(sys.roleIn(c, stage)));
    const anglers = anglersOf(pool, spots.length);
    stage.rods = spots.slice(0, Math.max(anglers.length, Math.min(4, spots.length)));
    claim(stage, stage.rods);
    anglers.forEach((c, i) => sys.parts.set(c.id, { role: 'angler', fixed: true, rod: i }));
    const mid = stage.rods.reduce((m, s) => ({ x: m.x + s.x / stage.rods.length, y: m.y + s.y / stage.rods.length }), { x: 0, y: 0 });
    stage.focus = { x: mid.x * T + 8, y: mid.y * T + 8 };
    const at = (t) => Math.min(...stage.rods.map((s) => Math.hypot(t.x - s.x, t.y - s.y)));
    stage.seat = { walk: 0.4, fits: (t) => at(t) >= 1.4, cost: (t) => Math.abs(at(t) - 2) * 1.4 };
    stage.turnAt = sys.state.totalMinutes + R.turnMinutes;
    stage.next = 0;
  },

  late(sys, c, stage) {
    if (!stage.rods || !joinable(stage, 0.5)) return null;
    const taken = new Set([...sys.parts.values()].filter((p) => p.rod !== undefined).map((p) => p.rod));
    const rod = stage.rods.findIndex((_, i) => !taken.has(i));
    return rod < 0 || c.isInjured ? null : { role: 'angler', fixed: true, rod };
  },

  /** Sıradaki olta çeker. */
  turn(sys, run, stage) {
    const now = sys.state.totalMinutes;
    if (!stage.rods || now < stage.turnAt) return;
    stage.turnAt = now + R.turnMinutes;
    const list = [...sys.parts].filter(([, p]) => p.rod !== undefined && p.held).sort((a, b) => a[1].rod - b[1].rod);
    if (!list.length) return;
    const [id, part] = list[stage.next % list.length];
    const k = Math.floor(stage.next++ / list.length);
    const c = sys.world.getCharacter(id);
    part.fish = catchOf(c, k);
    part.pullUntil = gestureClock.t + 1.5;
    (run.fish ??= {})[id] = (run.fish[id] ?? 0) + 1;
  },

  play(sys, c, part, stage) {
    if (part.rod === undefined) return false;
    const spot = stage.rods[part.rod];
    c.activityLabel = L.wait;
    c.gesture = null;
    if (!reach(sys, c, part, sys.world.standPoint(spot.x, spot.y), spot)) return true;
    c.facing = spot.face;
    if (gestureClock.t < (part.pullUntil ?? 0)) {
      c.pose = 'gather';
      c.gesture = 'cheer';
      c.prop = part.fish >= R.big ? 'fishBig' : 'fish';
      c.activityLabel = L.pull;
      return true;
    }
    c.pose = 'fish';
    c.tool = 'rod';
    return true;
  },

  tags: (sys, c, part) => (part.rod !== undefined && part.held ? ['angler'] : []),
};
