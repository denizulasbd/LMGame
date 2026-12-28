// (54.0) Horon: omuz omuza sıkı sıralar, hızlı küçük adımlar, hep birlikte çöküp kalkma. Dizilerin yeri ve sırası halayınkiyle aynı
// kurallarla bulunur (ring.js, StageLayout.rowsFor); aralık dar, adım hızlı, eller havada.
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { gestureClock } from '../../rendering/Gestures.js';
import { rowsFor } from '../StageLayout.js';
import { leaderOf, ringOrder } from '../FestivalScene.js';
import { claim, freeIn, joinGrumpies } from './common.js';
import { ring, seatRing, playRing } from './ring.js';

const R = SCENE_RULES.horon;
const STEP = R.step / 16;
const STYLE = { step: STEP, gesture: 'horon', labels: SCENE_LABELS.horon };

export const horon = {
  reserve: true,

  setUp(sys, run, stage, { ready, main, coming }) {
    const people = Math.max(main.length, Math.round(coming * (ready.length ? main.length / ready.length : 0.75)));
    stage.rings = rowsFor(freeIn(stage), stage.win, stage.box, Math.ceil(people * STEP) + 1).map((row) => ({
      row, style: STYLE, members: [], from: null, shift: 0, n: Math.max(1, Math.floor((row.n - 1) / STEP) + 1), max: Math.max(1, Math.floor((row.max - 1) / STEP) + 1),
    }));
    for (const { row } of stage.rings) claim(stage, Array.from({ length: row.max + row.amp * 2 }, (_, i) => ({ x: row.x - row.amp + i, y: row.y })));
    const lead = leaderOf(sys.state, main, 'sun');
    if (lead && !main.some((c) => c.id === run.lead)) run.lead = lead.id;
    const { order, left } = ringOrder(sys.state, main, main.find((c) => c.id === run.lead) ?? lead);
    for (const c of [...order, ...left]) if (!seatRing(sys, c, stage, left.includes(c)) && !seatRing(sys, c, stage, true)) sys.parts.set(c.id, { role: 'edge' });
    for (const [id, p] of sys.parts) if (p.role === 'edge') sys.place(sys.world.getCharacter(id), p, stage);
  },

  turn(sys, run, stage) {
    // Dört vuruşta bir yön değiştiren küçük yan adım: sıra hep birlikte kayar
    const u = gestureClock.t / 0.3;
    const side = Math.floor(u / 8) % 2 ? -1 : 1;
    const f = (u % 8) / 8;
    const shift = (side * Math.sin(f * Math.PI) * R.sway) / 16;
    for (const r of stage.rings) r.shift = shift;
    joinGrumpies(sys, stage, (c) => seatRing(sys, c, stage, true));
  },

  late: (sys, c, stage) => seatRing(sys, c, stage, true),
  leave: ring.leave,
  wait: ring.wait,

  play(sys, c, part, stage, run, tick) {
    if (!part.ring) return false;
    playRing(sys, c, part, stage, tick);
    if (part.held && stage.info.t >= SCENE_RULES.pairs.farewell + 0.04) c.gesture = 'wave';
    return true;
  },
};
