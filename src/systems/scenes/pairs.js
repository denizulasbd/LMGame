// (53, 54.0'da ayrıldı) Eşli dans perdesi: çiftler ortak merkezin çevresinde döner, sonunda vedalaşır.
import { SCENE_RULES as R, SCENE_LABELS } from '../../data/festivalScenes.js';
import { BEAT_SECONDS } from '../../data/gestures.js';
import { getFriendship } from '../Friendship.js';
import { centerOf } from '../StageLayout.js';
import { roleOf, dancePairs } from '../FestivalScene.js';
import { FACE } from './common.js';

const T = 16;

export const waitPair = (sys, part) => (part.pair ? { x: part.pair.block.x + part.side, y: part.pair.block.y } : null);
export const leavePair = (sys, part) => { if (part.pair) part.pair.gone = true; };

export const pairs = {
  setUp(sys, run, stage, { main, here }) {
    setUpPairs(sys, stage, main.filter(here));
  },
  turn: (sys, run, stage, tick) => turnPairs(sys, stage, tick),
  late: (sys, c, stage) => latePair(sys, c, stage),
  leave: leavePair,
  wait: waitPair,

  play(sys, c, part, stage) {
    if (!part.pair) return false;
    playPair(sys, c, part, stage);
    return true;
  },
};

export function danceRole(sys, c, stage) {
  return roleOf(c, { stage: 'pairs' }, { last: stage.last });
}

/** İki kişiyi bir çift yapar (çiçek ya da dans) ve yerini sahneye katar. */
export function join2(sys, stage, a, b, pair) {
  stage.pairs.push(pair);
  [a, b].forEach((c, side) => {
    stage.core.add(`${pair.block.x + side},${pair.block.y}`);
    const old = sys.parts.get(c.id);
    if (old?.spot) stage.book.drop(old.spot.x, old.spot.y);
    sys.parts.set(c.id, { ...(old?.on ? { on: true } : {}), role: 'main', pair, side });
  });
}

export function setUpPairs(sys, stage, main) {
  stage.spin = 0;
  const pairs = dancePairs(sys.state, main);
  for (const { a, b } of pairs) seatPair(sys, stage, a, b);
}

export function seatPair(sys, stage, a, b) {
  const mx = (a.tileX + b.tileX) / 2;
  const my = (a.tileY + b.tileY) / 2;
  const odds = sys.oddsOf(a, b);
  const cost = (t) => (odds.some((s) => Math.hypot(s.x - t.x - 0.5, s.y - t.y - 0.5) < R.oddsTiles) ? R.odds : 0) + Math.hypot(t.x + 0.5 - mx, t.y + 0.5 - my) * 0.12 + Math.abs(t.gap - 1.5) * 1.6 + t.walk * 0.3 + (t.y + 1 < stage.box.y ? 1.5 : 0);
  const { book, zone, back } = stage;
  // Dönmek için 2 x 2; yer kalmadıysa yan yana iki karoda, dönmeden dans ederler; örtülen ve uzak karolar son çare
  const wide = book.pickBlock(zone, 2, 2, cost, 0.6);
  const block = wide ?? book.pickBlock(zone, 2, 1, cost) ?? book.pickBlock(back, 2, 2, cost);
  if (!block) return false;
  join2(sys, stage, a, b, { a: a.id, b: b.id, block, narrow: !wide && stage.has(block.x, block.y), dancing: true, at: stage.pairs.length });
  return true;
}

/** Sonradan gelen ya da yalnız kalan, kenarda eşsiz duran biriyle dans eder. */
export function latePair(sys, c, stage) {
  for (const [id, p] of sys.parts) {
    if (p.pair || p.role !== 'edge') continue;
    const o = sys.world.getCharacter(id);
    if (!o || o === c || !dancePairs(sys.state, [o, c]).length || danceRole(sys, o, stage) !== 'main') continue;
    if (seatPair(sys, stage, o, c)) return sys.parts.get(c.id);
  }
  return null;
}

/** Dönüş hızı: ezgiyle; gün batarken yavaşlar. Yarısında, yalnız kalanı bir dostu dansa kaldırır. */
export function turnPairs(sys, stage, tick) {
  const { t } = stage.info;
  const slow = stage.info.act.farewell && t > R.pairs.slowFrom ? R.pairs.slow : 1;
  stage.spin += (tick.dtSeconds / (BEAT_SECONDS * R.pairs.turnBeats)) * Math.PI * 2 * slow;
  // Eşi yemeğe, uykuya gidenler ve yeni gelenler kenarda beklemez: birkaç dakikada bir aralarında eşleşirler
  const now = sys.state.totalMinutes;
  if (now >= (stage.matchAt ?? 0)) {
    stage.matchAt = now + R.pairs.rematch;
    const free = [...sys.parts].filter(([, p]) => p.role === 'edge' && p.on).map(([id]) => sys.world.getCharacter(id)).filter((c) => c && danceRole(sys, c, stage) === 'main');
    if (free.length > 1) for (const { a, b } of dancePairs(sys.state, free)) seatPair(sys, stage, a, b);
  }
  if (stage.swapped || t < R.pairs.second) return;
  stage.swapped = true;
  const alone = [...sys.parts].filter(([, p]) => p.role === 'edge' && p.on).map(([id]) => sys.world.getCharacter(id)).filter((c) => c && danceRole(sys, c, stage) === 'main');
  for (const c of alone) {
    const free = [...sys.parts].filter(([, p]) => p.pair?.dancing && !p.pair.gone).map(([id]) => sys.world.getCharacter(id));
    const friends = free.filter((o) => o && !(o.partnerId && sys.parts.get(o.partnerId)?.pair === sys.parts.get(o.id).pair)).map((o) => ({ o, f: getFriendship(sys.state, c, o) })).filter(({ o, f }) => f > 0 && dancePairs(sys.state, [o, c]).length).sort((x, y) => y.f - x.f);
    const host = friends[0]?.o;
    if (!host) continue;
    const pair = sys.parts.get(host.id).pair;
    const other = sys.world.getCharacter(pair.a === host.id ? pair.b : pair.a);
    const spot = sys.parts.get(c.id).spot;
    // Eski eşi, davet edilenin kenardaki yerine geçip el çırpar; davet eden yeni eşiyle aynı yerde döner
    if (other) sys.parts.set(other.id, { role: 'edge', on: true, since: 0, real: 0, spot });
    const side = pair.a === host.id ? 1 : 0;
    if (side) pair.b = c.id;
    else pair.a = c.id;
    sys.parts.set(c.id, { role: 'main', on: true, since: 0, real: 0, pair, side });
    stage.invite = { host: host.id, name: c.name };
    return;
  }
}

export function playPair(sys, c, part, stage) {
  const { pair, side } = part;
  const other = sys.world.getCharacter(side ? pair.a : pair.b);
  const mate = other ? sys.parts.get(other.id) : null;
  if (!other || pair.gone || mate?.pair !== pair) {
    sys.parts.set(c.id, { role: 'edge', on: true, since: 0, real: 0 });
    sys.place(c, sys.parts.get(c.id), stage);
    return;
  }
  const bye = stage.info.act.farewell && stage.info.t >= R.pairs.farewell;
  c.activityLabel = bye ? SCENE_LABELS.pairs.bye : SCENE_LABELS.pairs.pair.replace('{name}', other.name);
  const cx = (pair.block.x + 1) * T;
  const cy = (pair.block.y + (pair.narrow ? 0.5 : 1)) * T;
  const [rx, ry] = R.pairs.radius;
  // Yerine varana dek kendi köşesine yürür; ikisi de varınca ortak merkezin çevresinde döner
  if (!part.held) {
    const tile = { x: pair.block.x + side, y: pair.block.y + (pair.narrow ? 0 : side) };
    c.gesture = null;
    part.held = sys.walk(c, part, centerOf(tile), tile);
    if (!part.held) return;
    pair.from = null;
  }
  c.pose = 'gather';
  if (!mate.held) {
    c.gesture = 'wave';
    c.facing = FACE(other.x - c.x, other.y - c.y);
    return;
  }
  pair.from ??= stage.spin;
  // Yarım turda bir yan yana durup birkaç adım yerinde dans ederler (yüzleri ve elleri görünsün), sonra dönerler
  const turn = bye || pair.narrow ? 0 : (stage.spin - pair.from) / Math.PI + (pair.at % 3) * 0.33;
  const k = Math.floor(turn);
  const f = Math.max(0, (turn - k) * 2 - 1);
  const angle = (k + f * f * (3 - 2 * f)) * Math.PI + (side ? 0 : Math.PI);
  const gx = cx + Math.cos(angle) * rx + (side ? 0.01 : -0.01);
  const gy = cy + 3 + Math.sin(angle) * ry;
  c.x += (gx - c.x) * 0.25;
  c.y += (gy - c.y) * 0.25;
  c.gesture = bye ? 'wave' : 'duet';
  c.facing = bye ? 'down' : FACE((cx - c.x) * 1.2, cy + 3 - c.y);
}
