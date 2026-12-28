// (54.2) Fener alayı: herkes elinde fenerle tek sıra, kasabanın sokaklarında kısa bir tur atıp ateşin başına döner. Turun uzunluğu perdenin
// süresinden gelir (panayırda küçülür); konum her adımda perdenin payından hesaplanır, kayıttan dönünce aynı yerden sürer.
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { leaderOf, ringOrder } from '../FestivalScene.js';
import { paradeLoop, alongLoop } from '../SceneGeometry.js';
import { T, FACE } from './common.js';

const R = SCENE_RULES.parade;
const L = SCENE_LABELS.parade;

export const parade = {
  crowd: 'walker',

  setUp(sys, run, stage, { main }) {
    const { start, end } = stage.info;
    const want = Math.max(R.tiles[0], Math.min(R.tiles[1], Math.round(((end - start) * (R.home - R.gather) * R.pace) / T)));
    const from = stage.zone.filter((t) => t.y >= stage.box.y + stage.box.h)[0] ?? stage.zone[0];
    if (!from) return;
    const key = `${run.s}:${want}:${from.x},${from.y}`;
    if (sys.loop?.key !== key) sys.loop = { key, ...(paradeLoop(sys.world, from, want, stage.box) ?? {}) };
    if (!sys.loop.points) return;
    stage.handLights = true;
    stage.line = [];
    const lead = leaderOf(sys.state, main.filter((c) => !c.mood.grief), 'lights');
    if (lead && !main.some((c) => c.id === run.lead)) run.lead = lead.id;
    const { order, left } = ringOrder(sys.state, main, main.find((c) => c.id === run.lead) ?? lead);
    for (const c of [...order, ...left]) this.late(sys, c, stage);
  },

  late(sys, c, stage) {
    if (!stage.line) return null;
    stage.line.push(c.id);
    const part = { role: 'walker', fixed: true, line: true };
    sys.parts.set(c.id, part);
    return part;
  },

  leave(sys, part) {
    if (part.line) sys.stage.line = sys.stage.line.filter((id) => sys.parts.has(id));
  },

  turn(sys, run, stage) {
    if (!stage.line) return;
    const { t } = stage.info;
    const k = Math.max(0, Math.min(1, (t - R.gather) / (R.home - R.gather)));
    stage.at = k * sys.loop.length;
    stage.gap = Math.max(R.gap[0], Math.min(R.gap[1], (sys.loop.length * 0.94) / Math.max(1, stage.line.length)));
    const p = alongLoop(sys.loop, stage.at - (stage.line.length * stage.gap) / 2);
    stage.focus = p; // kamera alayın ortasını izler
  },

  play(sys, c, part, stage, run, tick) {
    if (part.role !== 'walker') return false;
    if (!part.line || stage.gap === undefined) {
      if (!part.spot) sys.place(c, part, stage);
      sys.stand(c, part, stage, 'lantern', L.wait);
      if (c.gesture) c.prop = 'lantern';
      return true;
    }
    const p = alongLoop(sys.loop, stage.at - stage.line.indexOf(c.id) * stage.gap);
    const { t } = stage.info;
    const moving = t > R.gather && t < R.home;
    c.activityLabel = c.mood.grief ? L.still : moving ? L.walk : L.wait;
    const gap = Math.hypot(p.x - c.x, p.y - c.y);
    if (!part.held) {
      if (gap < 18) {
        c.clearPath();
        part.held = true;
      } else {
        const tile = { x: Math.floor(p.x / T), y: Math.floor(p.y / T) };
        // Yürüyen alaya yetişirken hedef arada bir yenilenir
        if (!part.tile || !c.waypoints || (part.real ?? 0) > (part.repath ?? 0)) { part.tile = tile; part.repath = (part.real ?? 0) + 0.8; }
        c.gesture = 'lampwalk';
        c.prop = 'lantern';
        c.hurry = 2;
        if (sys.walk(c, part, { x: part.tile.x * T + 8, y: part.tile.y * T + 10 }, part.tile) && part.stuck) { c.x = p.x; c.y = p.y; part.held = true; }
        return true;
      }
    }
    const step = Math.max(1.2, tick.simDt * 60);
    const k = gap <= step ? 1 : step / gap;
    c.x += (p.x - c.x) * k;
    c.y += (p.y - c.y) * k;
    c.pose = 'gather';
    c.facing = moving ? FACE(p.dx, p.dy) : 'down';
    c.gesture = moving ? 'lampwalk' : 'lantern';
    c.prop = 'lantern';
    return true;
  },

  tags: (sys, c, part, stage, run) => (part.line && run.lead === c.id ? ['lead'] : []),
};
