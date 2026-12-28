// (54.1) Harman dansı: ortası boş bir halkada herkes ayak vurup el çırpar; sırayla biri ortaya girip kısa gösterisini yapar.
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { gestureClock } from '../../rendering/Gestures.js';
import { arenaSpot, ringGap } from '../SceneGeometry.js';
import { soloOrder } from '../FestivalGames.js';
import { pastOf } from '../FestivalScene.js';
import { T, claim, freeIn, joinGrumpies } from './common.js';

const R = SCENE_RULES.harman;
const L = SCENE_LABELS.harman;

export const harman = {
  crowd: 'stomper',

  setUp(sys, run, stage, { main, coming }) {
    const people = Math.max(main.length, Math.round(coming * 0.6));
    const free = freeIn(stage);
    const core = arenaSpot(stage.zone, free, stage.box, people, R.center) ? R.center : 0;
    const at = arenaSpot(stage.zone, free, stage.box, people, core);
    if (!at) return;
    stage.arena = { x: at.x, y: at.y, px: at.x * T + 8, py: at.y * T + 13 };
    const tiles = [];
    for (let y = -core; y <= core; y++) for (let x = -core; x <= core; x++) tiles.push({ x: at.x + x, y: at.y + y });
    claim(stage, tiles);
    stage.focus = { x: stage.arena.px, y: stage.arena.py };
    stage.seat = { fits: (t) => ringGap(at, t, core) >= 0, cost: (t) => ringGap(at, t, core) * 1.5, inner: ['stomper'], spread: 0 };
    stage.danced = new Map();
  },

  turn(sys, run, stage, tick) {
    if (!stage.arena) return;
    joinGrumpies(sys, stage, (c) => {
      const next = { role: 'stomper' };
      sys.parts.set(c.id, next);
      sys.place(c, next, stage);
      return next.spot ? next : null;
    });
    const solo = stage.solo ? sys.parts.get(stage.solo.id) : null;
    if (stage.solo && !solo) stage.solo = null;
    if (stage.solo?.shown) {
      stage.solo.minutes += tick.gameMinutes;
      if (stage.solo.minutes >= R.showMinutes && gestureClock.t >= stage.solo.shown + R.showSeconds) {
        solo.solo = false;
        stage.solo = null;
      }
    }
    if (stage.solo || stage.info.t < 0.1 || stage.info.t > 0.95) return;
    // Sıradaki: henüz ortaya çıkmamış, yerine varmış en hevesli kişi; geçen yıl ilk çıkan bu yıl ilk çıkmaz
    const people = [...sys.parts].filter(([, p]) => p.role === 'stomper' && p.on && p.there).map(([id]) => sys.world.getCharacter(id));
    if (people.length < 2) return;
    const last = pastOf(sys.state, 'harvest').at(-1)?.lead;
    const order = soloOrder(people).sort((a, b) => (stage.danced.get(a.id) ?? 0) - (stage.danced.get(b.id) ?? 0) || Number(!run.lead && a.id === last) - Number(!run.lead && b.id === last));
    const c = order[0];
    if (!c) return;
    stage.danced.set(c.id, (stage.danced.get(c.id) ?? 0) + 1);
    run.lead ??= c.id;
    stage.solo = { id: c.id, shown: null, minutes: 0 };
    sys.parts.get(c.id).solo = true;
  },

  play(sys, c, part, stage) {
    if (part.role !== 'stomper') return false;
    if (part.solo && stage.solo?.id === c.id) {
      const { arena } = stage;
      c.activityLabel = L.solo;
      c.hurry = 1.8;
      if (!stage.solo.shown) {
        c.gesture = null;
        if (!sys.walk(c, part, { x: arena.px, y: arena.py }, { x: arena.x, y: arena.y })) return true;
        stage.solo.shown = gestureClock.t;
      }
      c.pose = 'gather';
      c.gesture = 'solo';
      // Gösteri sırasında dört yana döner; yüzü çoğunlukla bize dönük
      c.facing = ['down', 'right', 'down', 'left'][Math.floor((gestureClock.t - stage.solo.shown) / 0.6) % 4];
      return true;
    }
    sys.stand(c, part, stage, 'stomp', part.joiner ? SCENE_LABELS.ring.joiner : L.stomp);
    part.there = Boolean(c.gesture);
    return true;
  },

  tags: (sys, c, part, stage) => (stage.solo?.id === c.id && stage.solo.shown ? ['solo'] : []),
};
