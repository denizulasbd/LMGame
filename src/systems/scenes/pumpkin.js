// (54.1) "Yılın Kabağı": çiftçiler ve bahçesi olanlar kabaklarını masaya taşır (en büyüğünü iki kişi); yaşlı bir sakin aralarında dolaşır,
// düşünür, birini seçer. Büyüklük ve seçim FestivalGames.js'te (zarsız).
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { getFriendship } from '../Friendship.js';
import { atOdds, pastOf } from '../FestivalScene.js';
import { tableStrips } from '../SceneGeometry.js';
import { growersOf, pumpkinSize, judgeOf, heroOf } from '../FestivalGames.js';
import { T, announce, claim, crowdAround, freeIn, joinable, playedHero, reach, trailOf } from './common.js';

const R = SCENE_RULES.pumpkin;
const L = SCENE_LABELS.pumpkin;
const CARRY = 13; // iki taşıyıcının arası (piksel)

export const pumpkin = {
  crowd: 'crowd',

  setUp(sys, run, stage, { ready, main, here }) {
    const judge = judgeOf(ready.filter((c) => here(c) && !['sad', 'tired'].includes(sys.roleIn(c, stage))));
    const pool = main.filter((c) => here(c) && c !== judge);
    const growers = growersOf(sys.state, pool, R.growers[1]);
    // Yeterince uzun tek masa varsa o; yoksa yan yana duran iki kısa masa
    const want = Math.max(R.growers[0], growers.length) * 2;
    const long = tableStrips(freeIn(stage), stage.win, stage.box, want, [R.growers[0], R.growers[1]]).slice(0, 1);
    const strips = long.length ? long : tableStrips(freeIn(stage), stage.win, stage.box, want, [2, R.growers[1]]).slice(0, 2);
    if (!strips.length) return;
    const slots = strips.flatMap((s) => Array.from({ length: s.n }, (_, i) => ({ x: s.x + i, y: s.y }))).slice(0, R.growers[1]);
    stage.tables = strips;
    claim(stage, strips.flatMap((s) => Array.from({ length: s.n * 3 }, (_, i) => ({ x: s.x + (i % s.n), y: s.y - 1 + Math.floor(i / s.n) }))));
    const s0 = strips[0];
    stage.focus = { x: (s0.x + s0.n / 2) * T, y: s0.y * T + 4 };
    crowdAround(stage, s0.x + s0.n / 2, s0.y + 0.5, s0.n / 2 + 1.2, 2.1);
    stage.pumpkins = [];
    if (judge) sys.parts.set(judge.id, { role: 'referee', fixed: true, judge: true, at: -1 });
    const chosen = growers.slice(0, slots.length);
    // En büyük kabağı iki kişi taşır: önce boştaki bir yetişkin, yoksa bir çocuk; küçük kasabada son yarışmacı yardımcı olur
    const mates = () => { const left = pool.filter((o) => !chosen.includes(o)); return left.some((o) => !o.isChild) ? left.filter((o) => !o.isChild) : left; };
    if (!mates().length && chosen.length >= R.growers[0]) chosen.pop();
    // En büyük kabak masanın ortasına yakın dursun: sıra büyüklüğe göre ortadan dışa
    const middle = (slots.length - 1) / 2;
    const order = slots.map((s, i) => ({ s, d: Math.abs(i - middle) })).sort((a, b) => a.d - b.d).map((o) => o.s);
    chosen.sort((a, b) => pumpkinSize(sys.state, b) - pumpkinSize(sys.state, a) || a.id - b.id).forEach((c, i) => this.enter(sys, stage, c, order[i], i === 0 ? 3 : i <= 2 ? 2 : i <= 4 ? 1 : 0));
    stage.freeSlots = order.slice(chosen.length);
    const giant = stage.pumpkins[0];
    if (!giant || run.star || stage.info.t > R.place) return;
    const c = sys.world.getCharacter(giant.by);
    const helper = mates().filter((o) => !atOdds(sys.state, c, o)).sort((a, b) => getFriendship(sys.state, c, b) - getFriendship(sys.state, c, a) || a.id - b.id)[0];
    if (!helper) return;
    giant.helper = helper.id;
    sys.parts.set(helper.id, { role: 'helper', fixed: true, giant });
  },

  /** (58.0) Oyun için yarışan kabaklar ve gerçek ağırlıkları. Son iki yılın galibi, başka aday varsa bu yıl yarışmaz. */
  lineup(sys, run, stage) {
    const list = (stage.pumpkins ?? []).filter((p) => sys.parts.get(p.by)?.item);
    if (!list.length || (list.length < 2 && stage.info.t < 0.3)) return null;
    const recent = pastOf(sys.state, 'harvest').slice(-2).map((p) => p.star);
    const fresh = list.filter((p) => !recent.includes(p.by));
    const use = (fresh.length >= 2 ? fresh : list).slice(0, 5);
    return { players: use.map((p) => p.by), sizes: use.map((p) => p.size), weights: use.map((p) => pumpkinSize(sys.state, sys.world.getCharacter(p.by))) };
  },

  enter(sys, stage, c, slot, size) {
    const done = stage.info.t > R.place;
    const item = { by: c.id, slot, size, on: done };
    // Kabak sahnenin kenarından gelir: masadan uzak, kişiye yakın bir karo
    if (!done) item.from = stage.zone.filter((t) => Math.hypot(t.x - slot.x, t.y - slot.y) >= R.from).sort((a, b) => Math.hypot(a.x - c.tileX, a.y - c.tileY) - Math.hypot(b.x - c.tileX, b.y - c.tileY))[0] ?? null;
    stage.pumpkins.push(item);
    const part = { role: 'grower', fixed: true, item, step: item.from ? 'fetch' : 'carry' };
    sys.parts.set(c.id, part);
    return part;
  },

  late(sys, c, stage) {
    if (!stage.freeSlots?.length || sys.state.festivalScene.run.star || !joinable(stage, R.joinUntil) || !growersOf(sys.state, [c], 1).length) return null;
    return this.enter(sys, stage, c, stage.freeSlots.shift(), 1);
  },

  turn(sys, run, stage) {
    const { t } = stage.info;
    if (!stage.pumpkins) return;
    for (const p of stage.pumpkins) if (!p.on && (t > R.place + 0.04 || !sys.parts.get(p.by)?.item)) p.on = true;
    if (run.star || t < R.finish) return;
    const people = stage.pumpkins.map((p) => sys.world.getCharacter(p.by)).filter((c) => c && sys.parts.get(c.id)?.item);
    const hero = playedHero(sys, run) ?? heroOf(sys.state, 'harvest', people, (c) => pumpkinSize(sys.state, c));
    if (!hero) return;
    for (const c of people) run.race[c.id] = 1;
    announce(sys, run, hero, (stage.pumpkins.find((p) => p.by === hero.id)?.size ?? 2) + 1);
  },

  play(sys, c, part, stage, run) {
    if (part.judge) return this.judge(sys, c, part, stage, run);
    if (part.giant) return this.help(sys, c, part, stage, run);
    if (!part.item) return false;
    const { item } = part;
    const heavy = item.helper !== undefined && !item.on;
    const mate = heavy ? sys.world.getCharacter(item.helper) : null;
    c.gesture = null;
    c.activityLabel = L.carry;
    if (part.step === 'fetch') {
      if (!sys.walk(c, part, sys.world.standPoint(item.from.x, item.from.y), item.from)) return true;
      c.pose = 'gather';
      c.gesture = 'bend';
      part.until ??= sys.state.totalMinutes + 2;
      // İki kişilik kabakta yardımcı beklenir
      if (sys.state.totalMinutes < part.until || (mate && !sys.parts.get(mate.id)?.there && stage.info.t < 0.2)) return true;
      part.step = 'carry';
      part.trail = null;
    }
    const spot = { x: item.slot.x, y: item.slot.y - 1 };
    if (!part.held) {
      if (heavy) { c.activityLabel = L.heavy.replace('{name}', mate?.name ?? ''); c.hurry = 1.1; }
      part.trail ??= [];
      trailOf(part, c, CARRY);
      if (!item.on) { c.gesture = heavy ? 'duo' : 'carry'; c.prop = heavy ? null : `pumpkin${item.size}`; }
      if (!reach(sys, c, part, sys.world.standPoint(spot.x, spot.y), spot)) return true;
      item.on = true;
    }
    c.pose = 'gather';
    c.facing = 'down';
    const star = run.star;
    c.activityLabel = !star ? L.grower : star.id === c.id ? L.star : L.cheer.replace('{name}', star.n);
    c.gesture = star ? (star.id === c.id ? 'cheer' : 'clap') : sys.cycle(c, stage, 'grower');
    return true;
  },

  /** Büyük kabağın öteki ucundaki kişi: önce kabağın başına gelir, sonra taşıyanın izinden yürür; kabak konunca seyirciye katılır. */
  help(sys, c, part, stage) {
    const { giant } = part;
    const lead = sys.parts.get(giant.by);
    const boss = sys.world.getCharacter(giant.by);
    if (giant.on || !lead?.item || !boss) {
      const next = { role: 'crowd', on: true, since: 0, real: 0 };
      sys.parts.set(c.id, next);
      sys.place(c, next, stage);
      return true;
    }
    c.gesture = null;
    c.activityLabel = L.heavy.replace('{name}', boss.name);
    if (lead.step === 'fetch') {
      const spot = part.spot ??= stage.zone.filter((t) => Math.max(Math.abs(t.x - giant.from.x), Math.abs(t.y - giant.from.y)) === 1)[0] ?? giant.from;
      part.there = sys.walk(c, part, sys.world.standPoint(spot.x, spot.y), spot);
      if (part.there) { c.pose = 'gather'; c.gesture = 'bend'; }
      return true;
    }
    const p = trailOf(lead, boss, CARRY);
    if (c.waypoints) c.clearPath();
    c.x += (p.x - c.x) * 0.4;
    c.y += (p.y - c.y) * 0.4;
    c.pose = 'gather';
    c.facing = boss.facing;
    c.gesture = 'duo';
    return true;
  },

  judge(sys, c, part, stage, run) {
    const { t } = stage.info;
    const list = [...stage.pumpkins].sort((a, b) => a.slot.y - b.slot.y || a.slot.x - b.slot.x);
    if (!list.length) return false;
    const [a, b] = R.judge;
    const star = run.star ? list.find((p) => p.by === run.star.id) : null;
    const i = Math.max(0, Math.min(list.length - 1, Math.floor(((t - a) / (b - a)) * list.length)));
    // Dolaşma bitince seçeceği kabağa döner; karar anına dek başında bekler
    const goal = star ?? (run.play ? list.find((p) => p.by === run.play.w) : null) ?? (t > b ? this.pick(sys, stage, list) : list[i]);
    const spot = { x: goal.slot.x, y: goal.slot.y + 1 };
    c.activityLabel = L.referee;
    c.gesture = null;
    c.hurry = 1.1;
    if (!sys.walk(c, part, sys.world.standPoint(spot.x, spot.y), spot)) return true;
    c.pose = 'gather';
    c.facing = star ? 'down' : t < a ? 'down' : c.id % 2 ? 'right' : 'left';
    c.gesture = star ? 'clap' : t < a ? 'wave' : 'think';
    return true;
  },

  pick(sys, stage, list) {
    const people = list.map((p) => sys.world.getCharacter(p.by)).filter((c) => c && sys.parts.get(c.id)?.item);
    const hero = heroOf(sys.state, 'harvest', people, (c) => pumpkinSize(sys.state, c));
    return list.find((p) => p.by === hero?.id) ?? list[0];
  },

  tags: (sys, c, part) => (part.item && part.held ? ['grower'] : part.judge ? ['referee'] : []),

  draw(sys, stage, run, queue, sprites) {
    if (!stage.tables) return;
    const table = sprites.prop('trestle').sprite;
    for (const s of stage.tables) for (let i = 0; i < s.n; i++) queue.addImage((s.y + 1) * T - 2, table, (s.x + i) * T, (s.y + 1) * T - table.height);
    for (const p of stage.pumpkins) {
      const { sprite } = sprites.prop(`pumpkin${p.size}`);
      if (p.on) {
        const x = p.slot.x * T + 8;
        const y = p.slot.y * T + 6;
        queue.addImage((p.slot.y + 1) * T - 1.9, sprite, x - (sprite.width >> 1), y - sprite.height + 2);
        if (run.star?.id === p.by) { const r = sprites.prop('rosette').sprite; queue.addImage((p.slot.y + 1) * T - 1.8, r, x - (r.width >> 1), y - 5); }
      } else if (p.helper !== undefined) {
        const a = sys.world.getCharacter(p.by);
        const b = sys.world.getCharacter(p.helper);
        const carrying = sys.parts.get(p.by)?.step === 'carry';
        if (a && carrying && b) queue.addImage(Math.max(a.y, b.y) + 0.2, sprite, Math.round((a.x + b.x) / 2) - (sprite.width >> 1), Math.round((a.y + b.y) / 2) - sprite.height - 1);
        else if (p.from) queue.addImage(p.from.y * T + 11, sprite, p.from.x * T + 8 - (sprite.width >> 1), p.from.y * T + 14 - sprite.height);
      } else if (p.from && sys.parts.get(p.by)?.step === 'fetch') queue.addImage(p.from.y * T + 11, sprite, p.from.x * T + 8 - (sprite.width >> 1), p.from.y * T + 14 - sprite.height);
    }
  },
};
