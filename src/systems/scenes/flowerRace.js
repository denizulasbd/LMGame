// (53, 54.0'da ayrıldı) Çiçek yarışı perdesi: çevreden çiçek toplayıp sepete taşıma, birincinin ilanı.
import { SCENE_RULES as R, SCENE_LABELS } from '../../data/festivalScenes.js';
import { yearInfo } from '../Yearbook.js';
import { isOpen } from '../StageLayout.js';
import { racersOf, flowersFor, raceWinner } from '../FestivalScene.js';
import { FACE, announce, playedHero } from './common.js';

const T = 16;

export const flowerRace = {
  crowd: 'crowd', // yarışmayan uygun kişinin rolü

  setUp(sys, run, stage, { main, here }) {
    setUpRace(sys, run, stage, main.filter(here));
  },
  turn: (sys, run, stage) => raceTurn(sys, run, stage),
  late: (sys, c, stage) => lateRacer(sys, c, stage),

  lineup(sys, run, stage) {
    const players = [...sys.parts].filter(([, p]) => p.racer).map(([id]) => id);
    if (!stage.basket || !players.length || (players.length < 2 && stage.info.t < 0.3)) return null;
    return { players };
  },

  play(sys, c, part, stage, run) {
    if (!part.racer) return false;
    playRacer(sys, c, part, stage, run);
    return true;
  },

  draw(sys, stage, run, queue, sprites) {
    if (!stage.basket) return;
    const basket = sprites.decor('flowerBasket');
    queue.addImage(stage.focus.y + 4, basket, stage.focus.x - (basket.width >> 1), stage.focus.y + 5 - basket.height);
    if (run.star) return;
    for (const [id, part] of sys.parts) {
      if (!part.racer) continue;
      const tile = part.pick ?? pickTile(sys, stage, part);
      if (part.step === 'back' || part.step === 'drop') continue;
      const p = sys.world.standPoint(tile.x, tile.y);
      for (let k = 0; k < 3; k++) {
        const prop = sprites.prop(`sprig${(id + k) % 3}`);
        queue.addImage(p.y - 2 + (k % 2) * 3, prop.sprite, p.x - 8 + k * 6, p.y - 5 + (k % 2) * 3);
      }
    }
  },
};

export function setUpRace(sys, run, stage, main) {
  const { box, zone, book } = stage;
  const front = zone.filter((t) => t.gap < 1.2).sort((a, b) => Math.hypot(a.x + 0.5 - box.x - box.w / 2, a.y - box.y - box.h) - Math.hypot(b.x + 0.5 - box.x - box.w / 2, b.y - box.y - box.h))[0] ?? zone[0];
  if (!front) return;
  stage.basket = front;
  for (let dy = 0; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) book.take(front.x + dx, front.y + dy); // sepetin önü yarışçılara açık kalır, görünsün
  stage.focus = { x: front.x * T + 8, y: front.y * T + 8 };
  const [g0, g1] = R.race.pickGap;
  const picks = zone.filter((t) => t.gap >= g0 && t.gap <= g1 && Math.hypot(t.x - front.x, t.y - front.y) <= g1 + 1 && !book.has(t.x, t.y));
  stage.picks = (picks.length ? picks : zone.slice(-12)).sort((a, b) => Math.atan2(a.y - front.y, a.x - front.x) - Math.atan2(b.y - front.y, b.x - front.x) || a.gap - b.gap);
  if (run.star) return;
  const { racers, referee } = racersOf(sys.state, main);
  racers.forEach((c, i) => sys.parts.set(c.id, { role: 'racer', racer: true, lane: i, lanes: racers.length, trip: 0, step: 'out' }));
  if (referee) {
    sys.parts.set(referee.id, { role: 'referee', spot: besideBasket(sys, stage, -1) });
  }
}

/** Yarışa sonradan katılan: ilk yarıda gelen çocuk ya da genç; saha boşsa dinç yetişkin de. */
export function lateRacer(sys, c, stage) {
  const run = sys.state.festivalScene?.run;
  if (!stage.basket || run?.star || stage.info.t > R.race.joinUntil) return null;
  const field = [...sys.parts.values()].filter((p) => p.racer).length;
  const [min, max] = R.race.racers;
  const young = c.isChild || c.isYouth;
  if (field >= (young ? max : min) || !racersOf(sys.state, [c]).racers.includes(c)) return null;
  return { role: 'racer', racer: true, lane: field, lanes: Math.max(min, field + 1), trip: 0, step: 'out' };
}

/** Sepetin yanındaki karo (dx: -1 hakem, 1 yıldız). */
export function besideBasket(sys, stage, dx) {
  const { x, y } = stage.basket;
  return [[dx, 0], [dx, 1], [0, 1], [-dx, 1]].map(([a, b]) => ({ x: x + a, y: y + b })).find((t) => isOpen(sys.world, t.x, t.y)) ?? stage.basket;
}

export function pickTile(sys, stage, part) {
  const n = stage.picks.length;
  const year = yearInfo(sys.state).year;
  return stage.picks[Math.floor(((part.lane + 0.5) / part.lanes) * n + part.trip * 7 + year * 3) % n];
}

export function playRacer(sys, c, part, stage, run) {
  const now = sys.state.totalMinutes;
  const L = SCENE_LABELS.race;
  c.hurry = R.race.speed;
  c.gesture = null;
  if (part.step === 'out') {
    c.activityLabel = L.racer;
    part.pick ??= pickTile(sys, stage, part);
    if (!sys.walk(c, part, sys.world.standPoint(part.pick.x, part.pick.y), part.pick)) return;
    part.step = 'pick';
    part.until = now + R.race.pickMinutes;
  }
  if (part.step === 'pick') {
    c.activityLabel = L.pick;
    c.pose = 'gather';
    c.gesture = 'bend';
    if (now < part.until) return;
    part.step = 'back';
    part.home = stage.zone.filter((t) => Math.max(Math.abs(t.x - stage.basket.x), Math.abs(t.y - stage.basket.y)) === 1)[part.lane % 5] ?? stage.basket;
  }
  if (part.step === 'back') {
    c.activityLabel = L.carry;
    c.gesture = 'carry';
    c.prop = 'basket';
    if (!sys.walk(c, part, sys.world.standPoint(part.home.x, part.home.y), part.home)) return;
    part.step = 'drop';
    part.until = now + R.race.dropMinutes;
    run.race[c.id] = (run.race[c.id] ?? 0) + flowersFor(c);
  }
  c.activityLabel = L.drop;
  c.pose = 'gather';
  c.gesture = 'bend';
  c.facing = FACE(stage.focus.x - c.x, stage.focus.y - c.y);
  if (now >= part.until) Object.assign(part, { step: 'out', trip: part.trip + 1, pick: null });
}

/** Sahada yarışçı azsa (şenliğe yeni gelinirken) seyircilerden uygun biri katılır. */
export function fillRace(sys, stage) {
  if (!stage.basket || stage.info.t > R.race.joinUntil) return;
  for (const [id, part] of [...sys.parts]) {
    if (part.role !== 'crowd' || !part.on) continue;
    const racer = lateRacer(sys, sys.world.getCharacter(id), stage);
    if (!racer) continue;
    if (part.spot) stage.book.drop(part.spot.x, part.spot.y);
    sys.parts.set(id, { ...racer, on: true });
  }
}

/** (58.0) Oyunda belirlenen galip: sepetindeki çiçek oyundaki sayıdır, ötekiler onu geçmez. { c, n } ya da null. */
function playedRace(sys, run) {
  const c = playedHero(sys, run);
  if (!c) return null;
  const n = Math.max(1, run.play.n ?? run.race[c.id] ?? flowersFor(c));
  for (const id of Object.keys(run.race)) run.race[id] = Math.min(run.race[id], n - 1);
  run.race[c.id] = n;
  return { c, n };
}

/** Yarış biter: birinci ilan edilir, yarışçılar seyircilere katılır, herkes yıldıza döner. */
export function raceTurn(sys, run, stage) {
  if (!run.star && stage.info.t >= R.race.finish) {
    const win = playedRace(sys, run) ?? raceWinner(sys.state, run.race, sys.world.characters);
    if (win) {
      announce(sys, run, win.c, win.n);
    }
  }
  if (!run.star) fillRace(sys, stage);
  if (!run.star || stage.crowned) return;
  stage.crowned = true;
  for (const [id, part] of [...sys.parts]) {
    if (!part.racer && id !== run.star.id) continue;
    const c = sys.world.getCharacter(id);
    if (!c) continue;
    if (part.spot) stage.book.drop(part.spot.x, part.spot.y);
    const next = { role: 'crowd', on: part.on, since: 0, real: 0 };
    sys.parts.set(id, next);
    if (id === run.star.id) {
      // Yıldız sepetin önüne, herkesin göreceği yere geçer
      next.spot = besideBasket(sys, stage, 1);
      next.look = { x: c.x, y: 1e6 };
    } else sys.place(c, next, stage);
  }
}
