// (54.1) Uzun sofra: herkes iki sıra karşılıklı durur; bir yaşlı kısa bir söz söyler, hep birlikte kadeh kaldırılır. O yıl vefat eden varsa
// bir an saygıyla susulur. Masaya sığmayanlar kadehi elinde sofranın başında durur.
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { gestureClock } from '../../rendering/Gestures.js';
import { ringOrder } from '../FestivalScene.js';
import { tableStrips } from '../SceneGeometry.js';
import { elderVoice, lostThisYear } from '../FestivalGames.js';
import { T, claim, freeIn } from './common.js';

const R = SCENE_RULES.feast;
const L = SCENE_LABELS.feast;
const within = (t, [a, b]) => t >= a && t < b;

export const feast = {
  crowd: 'stand',

  setUp(sys, run, stage, { ready, main, coming }) {
    const people = main.filter((c) => !c.mood.grief);
    const strips = tableStrips(freeIn(stage), stage.win, stage.box, Math.max(people.length, Math.round(coming * 0.9)));
    stage.lost = lostThisYear(sys.state);
    stage.voice = elderVoice(sys.state, people)?.id ?? null;
    stage.tables = strips;
    stage.seats = strips.flatMap((s) => Array.from({ length: s.n * 2 }, (_, i) => ({ x: s.x + (i >> 1), y: s.y + (i % 2 ? 1 : -1), side: i % 2, table: s })));
    claim(stage, strips.flatMap((s) => Array.from({ length: s.n * 3 }, (_, i) => ({ x: s.x + (i % s.n), y: s.y - 1 + Math.floor(i / s.n) }))));
    const s0 = strips[0];
    const edge = (t) => Math.min(9, ...strips.map((s) => Math.max(s.x - t.x, t.x - s.x - s.n + 1, 0) + Math.max(0, Math.abs(t.y - s.y) - 1)));
    stage.seat = { fits: () => true, cost: (t) => (strips.length ? edge(t) : t.gap) * 1.4, spread: 0.2 };
    stage.focus = s0 ? { x: (s0.x + s0.n / 2) * T, y: s0.y * T + 8 } : null;
    // Söz söyleyen ilk masanın arka sırasının ortasında, yüzü bize dönük; ötekiler dost dosta
    const speaker = people.find((c) => c.id === stage.voice);
    if (speaker && s0) this.sit(sys, stage, speaker, stage.seats.find((s) => s.table === s0 && !s.side && s.x === s0.x + (s0.n >> 1)));
    const { order, left } = ringOrder(sys.state, people, speaker ?? null);
    for (const c of [...order, ...left]) if (c !== speaker) this.sit(sys, stage, c, stage.seats.find((s) => !s.by));
  },

  sit(sys, stage, c, seat) {
    if (!seat) return null;
    seat.by = c.id;
    const part = { role: 'seat', seat, spot: { x: seat.x, y: seat.y }, look: { x: seat.x * T + 8, y: seat.side ? -1e6 : 1e6 } };
    sys.parts.set(c.id, part);
    return part;
  },

  late(sys, c, stage) {
    return this.sit(sys, stage, c, stage.seats?.find((s) => !s.by));
  },

  leave(sys, part) {
    if (part.seat) part.seat.by = null;
  },

  play(sys, c, part, stage) {
    if (part.role !== 'seat' && part.role !== 'stand') return false;
    const { t } = stage.info;
    const speaker = stage.voice === c.id;
    const silent = stage.lost.length > 0 && within(t, R.silence);
    let gesture = 'sip';
    let prop = 'cup';
    let label = part.role === 'seat' ? L.seat : L.stand;
    if (silent) [gesture, prop, label] = ['bow', null, L.silence];
    else if (R.toasts.some((w) => within(t, w))) [gesture, label] = ['toast', L.toast];
    else if (within(t, R.speech)) [gesture, label] = speaker ? ['toast', L.speaker] : [Math.floor(gestureClock.t / 2.4 + c.id * 0.37) % 4 === 0 ? 'clap' : 'hold', L.listen];
    else if (t > SCENE_RULES.pairs.farewell + 0.04) {
      if (c.traits.includes('glutton')) label = L.eat; // obur sofradan ayrılamaz
      else [gesture, prop, label] = ['wave', null, SCENE_LABELS.pairs.bye];
    } else {
      const k = Math.floor(gestureClock.t / 2.4 + c.id * 0.61) % 4;
      [gesture, prop] = k === 1 ? ['laugh', null] : k === 2 ? ['hold', 'bread'] : ['sip', 'cup'];
      if (c.traits.includes('glutton')) [gesture, prop, label] = ['hold', 'bread', L.eat];
    }
    sys.stand(c, part, stage, gesture, label);
    c.prop = c.gesture && gesture !== 'clap' ? prop : null;
    return true;
  },

  tags(sys, c, part, stage) {
    if (stage.voice !== c.id || !c.gesture) return [];
    const { t } = stage.info;
    return within(t, R.speech) ? ['speaker'] : stage.lost.length && within(t, R.silence) ? ['memorial'] : [];
  },

  draw(sys, stage, run, queue, sprites) {
    for (const s of stage.tables ?? []) for (let i = 0; i < s.n; i++) {
      const { sprite } = sprites.prop(`feast${(s.x + i) % 4}`);
      queue.addImage((s.y + 1) * T - 3, sprite, (s.x + i) * T, (s.y + 1) * T - sprite.height + 1);
    }
  },

  lights(sys, stage, out) {
    for (const s of stage.tables ?? []) for (let i = 1; i < s.n; i += 4) out.push({ x: (s.x + i) * T + 8, y: s.y * T + 4, radius: 30, color: SCENE_RULES.lights.color, intensity: 0.32, glow: 0.08 });
  },
};
