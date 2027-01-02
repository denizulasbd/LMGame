// (54.2) Saklambaç: kartopu oynanamıyorsa (kar yok, iki tarafa yetecek kişi ya da yer yok) çocuklar saklanır, biri gözlerini kapayıp sayar,
// sonra tek tek bulur; büyükler gülümseyerek izler. snowball.js çağırır.
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { gestureClock } from '../../rendering/Gestures.js';
import { heroOf } from '../FestivalGames.js';
import { announce, playedHero, scatter } from './common.js';

const R = SCENE_RULES.hide;
const L = SCENE_LABELS.snowball;

export const hide = {
  crowd: () => 'crowd',

  setUp(sys, run, stage, { main, ready, here }) {
    stage.seat = { fits: (t) => t.gap >= 1, cost: (t) => Math.abs(t.gap - 2) * 1.2 };
    stage.hideAt = sys.state.totalMinutes + 4;
    if (run.star) return;
    const young = [...main, ...ready].filter((c, i, all) => here(c) && all.indexOf(c) === i && (c.isChild || c.isYouth) && !c.mood.grief);
    const kids = young.length > 1 ? young : main.filter(here);
    if (kids.length < 2) return;
    const seeker = [...kids].sort((a, b) => (b.age ?? 0) - (a.age ?? 0) || a.id - b.id)[0];
    // Saklanma yerleri: biraz uzakta, yarı örtülü köşeler
    const spots = [...stage.zone, ...stage.back.filter((t) => t.walk < 16)].filter((t) => t.gap >= 3 && !stage.book.has(t.x, t.y)).sort((a, b) => worth(b) - worth(a));
    function worth(t) { return (sys.cover.map.get(`${t.x},${t.y}`) ?? 0) * 4 + Math.min(6, t.gap) * 0.4 + scatter(t.x * 3 + t.y * 11); }
    const hiders = kids.filter((c) => c !== seeker).slice(0, R.hiders[1]);
    stage.hidden = [];
    for (const c of hiders) {
      const spot = spots.find((t) => !stage.hidden.some((h) => Math.hypot(h.spot.x - t.x, h.spot.y - t.y) < 3));
      if (!spot) break;
      stage.book.take(spot.x, spot.y);
      stage.hidden.push({ id: c.id, spot, found: false });
      sys.parts.set(c.id, { role: 'hider', fixed: true, spot });
    }
    sys.parts.set(seeker.id, { role: 'seeker', fixed: true, spot: stage.zone.find((t) => t.gap >= 1 && !stage.book.has(t.x, t.y)) });
  },

  late: () => null,

  /** (58.0) Oyun için saklananlar ve arayan. */
  lineup(sys, run, stage) {
    const seeker = [...sys.parts].find(([, p]) => p.role === 'seeker')?.[0];
    if (!stage.hidden?.length || seeker === undefined) return null;
    const hidden = stage.hidden.map((h) => h.id);
    return { mode: 'hide', players: [seeker, ...hidden], seeker, hidden };
  },

  turn(sys, run, stage) {
    // Çocuklar daha yoldaysa (kayıttan dönüş) toplanınca başlar
    if (!run.star && !stage.hidden && stage.info.t < R.seek[1] && sys.state.totalMinutes >= stage.hideAt) {
      const list = [...sys.parts].filter(([, p]) => p.on && p.role === 'crowd').map(([id]) => sys.world.getCharacter(id));
      this.setUp(sys, run, stage, { main: list, ready: list, here: () => true });
      for (const h of stage.hidden ?? []) sys.parts.get(h.id).on = true;
    }
    if (run.star || !stage.hidden?.length || stage.info.t < R.seek[1]) return;
    // En iyi saklanan (en son bulunan) kahraman olur
    const people = stage.hidden.map((h) => sys.world.getCharacter(h.id)).filter(Boolean);
    const hero = playedHero(sys, run) ?? heroOf(sys.state, 'lights', people, (c) => stage.hidden.findIndex((h) => h.id === c.id));
    if (hero) announce(sys, run, hero, 0);
  },

  play(sys, c, part, stage, run) {
    if (part.role !== 'hider' && part.role !== 'seeker') return false;
    const { t } = stage.info;
    if (part.role === 'hider') {
      const mine = stage.hidden.find((h) => h.id === c.id);
      if (!mine.found && t < R.seek[1] + 0.02) sys.stand(c, part, stage, 'peek', L.hide);
      else sys.stand(c, part, stage, 'laugh', L.crowd);
      return true;
    }
    if (t < R.seek[0]) {
      sys.stand(c, part, stage, 'peek', L.count);
      return true;
    }
    const left = stage.hidden.filter((h) => !h.found);
    c.activityLabel = L.seek;
    c.gesture = null;
    if (!left.length || run.star) {
      sys.stand(c, part, stage, 'cheer', L.seek);
      return true;
    }
    const near = stage.zone.filter((s) => Math.max(Math.abs(s.x - left[0].spot.x), Math.abs(s.y - left[0].spot.y)) <= 2).sort((a, b) => Math.hypot(a.x - left[0].spot.x, a.y - left[0].spot.y) - Math.hypot(b.x - left[0].spot.x, b.y - left[0].spot.y))[1] ?? left[0].spot;
    if (sys.walk(c, part, sys.world.standPoint(near.x, near.y), near)) {
      c.pose = 'gather';
      c.gesture = 'cheer';
      part.sawAt ??= gestureClock.t;
      if (gestureClock.t - part.sawAt > 1) { left[0].found = true; part.sawAt = null; part.goal = null; }
    }
    return true;
  },

  tags: (sys, c, part) => (part.role === 'seeker' ? ['seeker'] : []),
};
