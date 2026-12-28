// (53, 54.0'da ayrıldı) Çiçek verme perdesi (gifts) ve panayırın son perdesi (finale: çiçeğini veren eşiyle dansa geçer).
import { SCENE_RULES as R, SCENE_LABELS, SCENE_ROLES, GESTURE_SLOT_SECONDS } from '../../data/festivalScenes.js';
import { gestureClock } from '../../rendering/Gestures.js';
import { dative, ablative } from '../../utils/turkish.js';
import { getFriendship } from '../Friendship.js';
import { atOdds, giftPairs, refusesPeace, dancePairs } from '../FestivalScene.js';
import { danceRole, join2, latePair, turnPairs, playPair, waitPair, leavePair } from './pairs.js';

export const gifts = {
  crowd: 'solo',

  setUp(sys, run, stage, { ready, here }) {
    setUpGifts(sys, run, stage, ready.filter(here));
  },
  late: (sys, c, stage) => lateGift(sys, c, stage),
  leave: leavePair,
  wait: waitPair,

  play(sys, c, part, stage, run) {
    if (part.pair) {
      if (part.pair.dancing) playPair(sys, c, part, stage);
      else playGift(sys, c, part, stage, run);
      return true;
    }
    if (part.role !== 'solo') return false;
    playSolo(sys, c, part, stage, run);
    return true;
  },
};

export const finale = { ...gifts, turn: (sys, run, stage, tick) => turnPairs(sys, stage, tick) };

export function setUpGifts(sys, run, stage, ready) {
  stage.spin = 0;
  const finale = stage.info.act.stage === 'finale';
  const did = new Set(run.gave.map(([id]) => id));
  // Son perdede çiçekten sonra dans var: birlikte dans edebilecekler eşleşsin
  for (const { a, b, peace } of giftPairs(sys.state, ready, did, finale ? (c) => danceRole(sys, c, stage) === 'main' : null)) seatGift(sys, run, stage, a, b, peace);
}

/** Herkesin bir çiçeği vardır: kayıttan dönünce çiçeğini vermiş olanlar yalnızca gülüşür. */
export function seatGift(sys, run, stage, a, b, peace) {
  const gave = (c) => run.gave.some(([id]) => id === c.id);
  const shy = [a, b].some((c) => SCENE_ROLES.edge.some((t) => c.traits.includes(t))); // içine kapanık kalabalığın ortasında vermez
  const dance = stage.info.act.stage === 'finale' && [a, b].every((c) => danceRole(sys, c, stage) === 'main') && (Boolean(a.isChild) === Boolean(b.isChild) || dancePairs(sys.state, [a, b]).length > 0);
  const mx = (a.tileX + b.tileX) / 2;
  const my = (a.tileY + b.tileY) / 2;
  // Karşılıklı sıra: çiftler alt alta dizilir, verenler solda alanlar sağda; bulundukları yere yakın. Dans edecekler 2 x 2 yer ister
  const cost = (t) => Math.hypot(t.x + 0.5 - mx, t.y - my) * 0.25 + (shy ? Math.max(0, 5 - t.gap) * 0.5 : Math.abs(t.gap - 2) * 0.9) + t.walk * 0.25 + (t.y < stage.box.y ? 1 : 0) + ((t.x - stage.box.x) % 3 === 0 ? 0 : 0.4);
  const { book, zone, back } = stage;
  const block = (dance ? book.pickBlock(zone, 2, 2, cost) : null) ?? book.pickBlock(zone, 2, 1, cost) ?? book.pickBlock(back, 2, 1, cost);
  if (!block) return false;
  const room = dance && [0, 1].every((dx) => stage.has(block.x + dx, block.y + 1) && (book.has(block.x + dx, block.y + 1)));
  const pair = { a: a.id, b: b.id, at: stage.pairs.length, peace: peace && !gave(a), block, dance, narrow: !room, both: gave(a) ? (gave(b) ? R.give.passBack : R.give.pass) : 0, done: gave(a), flower: (a.id + b.id) % 3, back: !gave(b) };
  join2(sys, stage, a, b, pair);
  return true;
}

/** Sonradan gelen, tek başına duran biriyle eşleşir. */
export function lateGift(sys, c, stage) {
  for (const [id, p] of sys.parts) {
    if (p.role !== 'solo' || p.pair) continue;
    const o = sys.world.getCharacter(id);
    if (!o || o === c || atOdds(sys.state, c, o) || getFriendship(sys.state, c, o) < R.give.minScore) continue;
    if (seatGift(sys, sys.state.festivalScene.run, stage, o, c, false)) return sys.parts.get(c.id);
  }
  return null;
}

/** Eşi olmayan çiçeğini suya bırakır (çeşmenin dibinde yer varsa) ya da saçına takar; sonra çiçek verenleri izler. */
export function playSolo(sys, c, part, stage, run) {
  const L = SCENE_LABELS.gifts;
  if (!part.way) {
    const edge = stage.venue.type === 'fountain' && c.id % 2 === 0 ? stage.book.pick(stage.zone, (t) => t.gap < 1, (t) => Math.hypot(t.x - c.tileX, t.y - c.tileY)) : null;
    if (edge) {
      if (part.spot) stage.book.drop(part.spot.x, part.spot.y);
      part.spot = edge;
    }
    part.way = edge ? 'fountain' : 'adorn';
    part.left = R.give.solo;
  }
  if (part.left > 0) {
    sys.stand(c, part, stage, part.way === 'fountain' ? 'bend' : 'adorn', part.way === 'fountain' ? L.fountain : L.adorn);
    if (c.gesture) part.left -= sys.lastMinutes;
    if (c.gesture === 'adorn') c.prop = null;
    return;
  }
  // Son perdede çiçeğini bırakan dansa bakar: eş bulursa kalkar
  if (stage.info.act.stage === 'finale') {
    afterGift(sys, c, part, stage);
    return;
  }
  sys.stand(c, part, stage, Math.floor(gestureClock.t / GESTURE_SLOT_SECONDS + c.id) % 2 ? 'clap' : 'laugh', L.watch);
}

/** Son perdede çiçekten sonra: dans edecekse eş arar, değilse kendi köşesine çekilir. */
export function afterGift(sys, c, part, stage) {
  const role = danceRole(sys, c, stage);
  if (part.spot) stage.book.drop(part.spot.x, part.spot.y);
  if (role === 'main') {
    sys.parts.set(c.id, { role: 'edge', on: true });
    if (latePair(sys, c, stage)) return;
  }
  const next = { role: role === 'main' ? 'edge' : role, on: true, since: 0, real: 0 };
  sys.parts.set(c.id, next);
  sys.place(c, next, stage);
}

export function playGift(sys, c, part, stage, run) {
  const { pair, side } = part;
  const L = SCENE_LABELS.gifts;
  const other = sys.world.getCharacter(side ? pair.a : pair.b);
  const mate = other ? sys.parts.get(other.id) : null;
  if (!other || pair.gone || mate?.pair !== pair) {
    sys.parts.delete(c.id); // öteki ayrıldı: başka biriyle eşleşir ya da çiçeğini kendisi bırakır
    if (pair.block) stage.book.drop(pair.block.x + side, pair.block.y);
    return;
  }
  const names = (text) => text.replace('{name}', other.name).replace('{to}', dative(other.name)).replace('{from}', ablative(other.name));
  const tile = { x: pair.block.x + side, y: pair.block.y };
  const at = sys.world.standPoint(tile.x, tile.y);
  part.there = sys.walk(c, part, { x: at.x + (side ? -1 : 1), y: at.y }, tile);
  c.gesture = null;
  c.activityLabel = L.going;
  if (!part.there) return;
  c.activityLabel = L.wait;
  c.pose = 'gather';
  c.facing = side ? 'left' : 'right';
  c.gesture = 'hold';
  const first = side === 0;
  if (!mate.there || !mate.on) {
    c.prop = `flower${(pair.flower + side) % 3}`;
    return;
  }
  if (first) pair.both += sys.lastMinutes;
  const t = pair.both;
  const G = R.give;
  if (t >= G.pass && !pair.done) handOver(sys, run, pair);
  if (t < G.pass) {
    c.activityLabel = names(pair.peace ? L.peace : first ? L.offer : L.take);
    c.gesture = first || t > G.offer ? 'give' : 'hold';
    c.prop = first ? `flower${pair.flower}` : pair.back && !pair.peace && t < G.offer ? `flower${(pair.flower + 1) % 3}` : null;
    return;
  }
  if (pair.refused) {
    if (stage.info.act.stage === 'finale' && t >= G.passBack + G.linger) {
      pair.gone = true;
      afterGift(sys, c, part, stage);
      afterGift(sys, other, mate, stage);
      return;
    }
    c.activityLabel = names(L.refuse);
    c.gesture = first ? 'hold' : t < G.back ? 'sulk' : 'hold';
    c.prop = first ? `flower${pair.flower}` : null;
    return;
  }
  // Karşılık: alan da kendi çiçeğini uzatır; sonra gülüşürler
  if (pair.back && t < G.passBack) {
    c.activityLabel = names(first ? L.take : L.offer);
    c.gesture = t < G.back ? (first ? 'laugh' : 'hold') : 'give';
    c.prop = first ? null : `flower${t < G.back ? pair.flower : (pair.flower + 1) % 3}`;
    return;
  }
  if (pair.back && !pair.backDone) handBack(sys, run, pair);
  if (stage.info.act.stage === 'finale' && t >= G.passBack + G.linger) {
    if (pair.dance) {
      // Çiçeğini veren, eşiyle olduğu yerde dansa geçer
      pair.dancing = true;
      mate.held = part.held = true;
      return;
    }
    pair.gone = true;
    afterGift(sys, c, part, stage);
    afterGift(sys, other, mate, stage);
    return;
  }
  c.activityLabel = names(L.after);
  c.gesture = Math.floor(gestureClock.t / GESTURE_SLOT_SECONDS + side) % 2 === 0 ? 'laugh' : 'hold';
  if (!first || pair.back) c.prop = `flower${(pair.flower + (first ? 1 : 0)) % 3}`;
}

/** Çiçek el değiştirir: küçük ve gerçek etki. Küsler barışabilir; hazır olmayan nazikçe zaman ister (puan düşmez). */
export function handOver(sys, run, pair) {
  pair.done = true;
  const a = sys.world.getCharacter(pair.a);
  const b = sys.world.getCharacter(pair.b);
  if (pair.peace) {
    if (refusesPeace(sys.state, a, b)) {
      pair.refused = true;
      return;
    }
    sys.conflicts.reconcile(a, b, 'festival');
    (run.peace ??= []).push([a.id, b.id]);
  } else warm(sys, a, b);
  run.gave.push([a.id, b.id]);
}

export function handBack(sys, run, pair) {
  pair.backDone = true;
  run.gave.push([pair.b, pair.a]);
  if (!pair.peace) warm(sys, sys.world.getCharacter(pair.a), sys.world.getCharacter(pair.b));
}

export function warm(sys, a, b) {
  sys.relationships.add(a, b, R.give.score);
  if (b.visible && !b.bubble) b.showBubble('heart', 1.6);
}
