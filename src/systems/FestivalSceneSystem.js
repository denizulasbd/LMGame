// (53) Şenlik sahnesini oynatır: perde değişince herkesi yeni yerine yürütür, halkayı döndürür, yarışı ve çiçekleri sayar, sözleri
// sıraya koyar. Kurallar FestivalScene.js'te, yerler StageLayout.js'te, metin ve sayılar data/festivalScenes.js'te; zar çekmez.
//
//   Sakinin görevi baştan sona aynı 'festival' etkinliğidir (perform): ihtiyaç kazancı, katılım, ikram ve ayrılma kuralları değişmez.
//   Bu sistem yalnızca nerede durduğunu (yol / konum), hareketini (c.gesture, c.prop, c.facing), durum yazısını ve sözünü belirler.
//   Perde her adımda şenliğin saatinden hesaplanır: kayıttan ya da sekmeden dönünce aynı perde sürer.
//   Gerçek saniye (halkanın adımı, sözlerin arası) hareket saatinden gelir; yarışın ve çiçeğin adımları oyun dakikasıdır.
// Durum: state.festivalScene (isteğe bağlı kayıt alanı). Olay: 'festival:star' { character, flowers }.
import { SCENES, SCENE_RULES as R, SCENE_GESTURES, SCENE_LABELS, SCENE_LINES, SCENE_ROLES, SCENE_TEXT, GESTURE_SLOT_SECONDS } from '../data/festivalScenes.js';
import { BEAT_SECONDS, CORNER_GESTURES } from '../data/gestures.js';
import { PALETTE, CHARACTER_COLORS } from '../art/palette.js';
import { gestureClock } from '../rendering/Gestures.js';
import { dative, ablative } from '../utils/turkish.js';
import { yearInfo } from './Yearbook.js';
import { getFriendship } from './Friendship.js';
import { boxOf, zoneOf, centerOf, gapOf, isOpen, ringsFor, SpotBook } from './StageLayout.js';
import {
  sceneKind, sceneStart, actAt, atOdds, roleOf, leaderOf, racersOf, flowersFor, raceWinner, ringOrder, giftPairs, refusesPeace, dancePairs, speaks, lineOrder,
} from './FestivalScene.js';

const T = 16;
const CYCLE = BEAT_SECONDS * 4; // halayın dört adımı: halka bir karo ilerler
const FACE = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');

export class FestivalSceneSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   * @param {{ relationships: object, conflicts: object }} services
   */
  constructor(game, world, { relationships, conflicts }, { attract = false } = {}) {
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    this.relationships = relationships;
    this.conflicts = conflicts;
    this.attract = attract;
    this.parts = new Map(); // kimlik -> sahnedeki yeri (kaydedilmez; yüklemede perdeden yeniden kurulur)
    this.stage = null; // süren perdenin yerleri
    this.speechAt = 0;
    this.spokeAt = new Map();
    world.festivalScene = this; // Brain.planFestival buradan yer sorar
  }

  destroy() {
    if (this.world.festivalScene === this) this.world.festivalScene = null;
  }

  // ---------------------------------------------------------------------------------------------------------------- sahnenin ömrü

  /** Süren sahnenin kaydı; şenlik başladıysa açar, bittiyse kapatır. */
  ensure() {
    const kind = sceneKind(this.state);
    const store = this.state.festivalScene;
    const day = this.state.events.festival.lastDay;
    let run = store?.run ?? null;
    if (run && (!kind || run.e !== this.state.events.festival.endsAt)) {
      this.close(run);
      run = null;
    }
    if (!run && kind && SCENES[kind]) {
      run = { k: kind, d: day, s: sceneStart(this.state), e: this.state.events.festival.endsAt, race: {}, gave: [], said: [0, []] };
      this.state.festivalScene = { run, past: this.state.festivalScene?.past ?? [] };
      this.stage = null;
    }
    return run;
  }

  close(run) {
    const past = this.state.festivalScene.past ?? [];
    if (run.k === 'blossom') past.push({ d: run.d, ...(run.star ? { star: run.star.id, name: run.star.n } : {}), ...(run.lead ? { lead: run.lead } : {}) });
    this.state.festivalScene = past.length ? { run: null, past: past.slice(-R.keepPast) } : null;
    this.stage = null;
    this.parts.clear();
    for (const c of this.world.characters) {
      c.starCrown = false;
      if (run.k === 'blossom') c.flowerCrown = false; // panayırda takılanlar (mevsim şenliğinin çiçeklerini SeasonFestivalSystem toplar)
    }
  }

  // ---------------------------------------------------------------------------------------------------------------- yer isteyenler

  /** Şenliğe yeni çıkan sakinin yeri (Brain.planFestival): süren perdenin çevresinde boş bir karo. null: eski yer seçici kullanılır. */
  join(c, venue) {
    const run = this.ensure();
    if (!run) return null;
    const stage = this.stageOf(run, venue);
    if (!stage) return null;
    const part = this.parts.get(c.id) ?? this.cast(c, stage);
    const spot = part.spot ?? this.waitSpot(c, stage, part);
    if (!spot) return null;
    return { spot: { x: spot.x, y: spot.y }, corner: 'scene' };
  }

  waitSpot(c, stage, part) {
    if (part.ring) return part.ring.loop.tiles[part.slot % part.ring.loop.tiles.length];
    return stage.zone.find((t) => t.gap >= 1 && !this.world.isReserved(t.x, t.y, c.id)) ?? null;
  }

  // ---------------------------------------------------------------------------------------------------------------- her adım

  update(tick) {
    const run = this.ensure();
    if (!run) {
      this.free();
      return;
    }
    const venue = this.world.getBuilding(this.state.events.festival.venueId);
    if (!venue || !(tick.gameMinutes > 0)) return;
    this.lastMinutes = tick.gameMinutes;
    const stage = this.stageOf(run, venue);
    if (!stage) return;
    const now = this.state.totalMinutes;
    stage.info = actAt(run, now);
    for (const [id] of this.parts) {
      const c = this.world.getCharacter(id);
      if (!c || c.task?.activity !== 'festival') this.leave(id);
    }
    if (stage.info.act.stage === 'race') this.raceTurn(run, stage);
    if (stage.rings) this.turnRings(stage, tick);
    if (stage.info.act.stage === 'pairs') this.turnPairs(stage, tick);
    for (const c of this.world.characters) {
      if (c.task?.activity !== 'festival' || c.task.phase !== 'perform') continue;
      if (c.mood.grief && this.parts.get(c.id)?.role !== 'still') this.leave(c.id); // şenlik sürerken yas geldi: hareketi bırakır, kenara çekilir
      const part = this.parts.get(c.id) ?? this.cast(c, stage);
      if (!part.on) {
        part.on = true;
        part.since = 0;
        this.world.releaseAll(c.id);
      }
      part.since += tick.gameMinutes;
      part.real = (part.real ?? 0) + tick.dtSeconds;
      c.task.act = stage.info.act.key;
      if (run.k === 'blossom' && c.speech && !c.speech.scene) c.speech = null; // öteki sistemlerin gelişigüzel sözleri sahnenin sözünü bölmesin
      this.play(c, part, stage, run, tick);
    }
    this.talk(run, stage, tick);
  }

  /** Perdesiz şenlikler (öteki mevsimler): yerleri ve metinleri eskisi gibi; yalnızca köşesine göre dans eder, alkışlar. */
  free() {
    if (this.parts.size) this.parts.clear();
    const on = sceneKind(this.state) === 'free';
    for (const c of this.world.characters) {
      if (c.task?.activity !== 'festival' || c.task.phase !== 'perform') continue;
      if (c.task.act) delete c.task.act;
      c.prop = null;
      c.starCrown = false;
      c.gesture = on && !c.mood.grief ? CORNER_GESTURES[c.task.corner] ?? 'dance' : null;
    }
  }

  leave(id) {
    const part = this.parts.get(id);
    this.parts.delete(id);
    const c = this.world.getCharacter(id);
    if (c && c.task?.activity !== 'festival') c.starCrown = false;
    if (!part || !this.stage) return;
    if (part.spot) this.stage.book.drop(part.spot.x, part.spot.y);
    if (part.ring) part.ring.members[part.slot] = null;
    if (part.pair) part.pair.gone = true;
  }

  // ---------------------------------------------------------------------------------------------------------------- perde kurulumu

  /** Süren perdenin sahnesi: perde ya da şenlik yeri değiştiyse (ya da yerlerden biri kapandıysa) yeniden kurulur. */
  stageOf(run, venue) {
    const info = actAt(run, this.state.totalMinutes);
    if (!info) return null;
    const key = `${run.s}:${info.i}:${venue.id}:${venue.tileX},${venue.tileY}`;
    if (this.stage?.key === key && !this.blocked()) return this.stage;
    this.parts.clear();
    const box = boxOf(venue);
    const stage = { key, info, venue, box, zone: zoneOf(this.world, box), book: new SpotBook(), rings: null, pairs: [], outer: 1.5, checkAt: this.state.totalMinutes + 5, table: this.tableNear(venue) };
    stage.cx = (box.x + box.w / 2) * T;
    stage.cy = (box.y + box.h / 2) * T;
    // Süslerin karosu boş kalır: kimse çiçek kemerinin arkasında kaybolmasın
    for (const d of this.state.seasonFestival?.stage === 'active' ? this.state.seasonFestival.decor : []) for (const dy of [0, -1]) stage.book.take(d.tx, d.ty + dy);
    this.stage = stage;
    if (run.said[0] !== info.i) {
      run.said = [info.i, []];
      for (const c of this.world.characters) if (c.speech?.scene) c.speech.remaining = Math.min(c.speech.remaining ?? 1, 0.4); // geçen perdenin sözü kapanır
    }
    const people = this.world.characters.filter((c) => c.task?.activity === 'festival' && !c.away);
    this.setUp(run, stage, people);
    return stage;
  }

  /** Yerlerden biri artık yürünmez mi (şantiye kuruldu)? Beş oyun dakikasında bir bakılır. */
  blocked() {
    const s = this.stage;
    const now = this.state.totalMinutes;
    if (now < s.checkAt) return false;
    s.checkAt = now + 5;
    return (s.rings ?? []).some((r) => r.loop.tiles.some((t) => !isOpen(this.world, t.x, t.y))) || s.pairs.some((p) => p.block && !isOpen(this.world, p.block.x, p.block.y));
  }

  tableNear(venue) {
    const box = boxOf(venue);
    return this.world.getCompleted().find((b) => ['inn', 'market'].includes(b.type) && b !== venue && gapOf(box, b.tileX, b.tileY) <= R.tableTiles) ?? null;
  }

  setUp(run, stage, people) {
    const { act, i } = stage.info;
    const last = i === SCENES[run.k].acts.length - 1;
    stage.last = last;
    const ready = people.filter((c) => !c.mood.grief);
    // Kalabalığın payı: henüz yolda olmayanlar için de yer hesaplanır
    const coming = this.world.characters.filter((c) => !c.away && !c.mood.grief && !c.isSleeping).length;
    const roles = new Map(ready.map((c) => [c.id, roleOf(c, act, { last, table: Boolean(stage.table) })]));
    const main = ready.filter((c) => roles.get(c.id) === 'main');
    if (act.stage === 'race') this.setUpRace(run, stage, main);
    if (act.stage === 'ring') {
      const share = ready.length ? main.length / ready.length : 0.75;
      stage.rings = ringsFor(this.world, stage.venue, Math.max(main.length, Math.round(coming * share))).map((loop) => ({ loop, members: [], from: null }));
      stage.outer = Math.max(1.5, ...stage.rings.map((r) => r.loop.distance + (Math.abs(r.loop.cx - stage.cx) + Math.abs(r.loop.cy - stage.cy) > 8 ? 0 : 0.5)));
      for (const r of stage.rings) for (const t of r.loop.tiles) stage.book.take(t.x, t.y);
      const lead = leaderOf(this.state, main);
      if (lead && run.k === 'blossom' && !main.some((c) => c.id === run.lead)) run.lead = lead.id;
      const head = main.find((c) => c.id === run.lead) ?? lead;
      const { order, left } = ringOrder(this.state, main, head);
      for (const c of order) if (!this.seatRing(c, stage, false)) left.push(c);
      for (const c of left) this.parts.set(c.id, { role: 'edge' });
    }
    if (act.stage === 'gifts') this.setUpGifts(run, stage, ready);
    if (act.stage === 'pairs') this.setUpPairs(stage, main);
    for (const c of ready) if (!this.parts.has(c.id)) this.cast(c, stage, roles.get(c.id));
  }

  /** Sakine süren perdede rol ve yer verir. */
  cast(c, stage, known = null) {
    const { act } = stage.info;
    let role = known ?? roleOf(c, act, { last: stage.last, table: Boolean(stage.table) });
    let part = null;
    if (role === 'main') {
      if (act.stage === 'ring') part = this.seatRing(c, stage, true);
      else if (act.stage === 'gifts') part = this.lateGift(c, stage);
      else if (act.stage === 'pairs') part = this.latePair(c, stage);
      if (!part) role = act.stage === 'gather' ? this.gatherRole(c, stage) : act.stage === 'race' ? 'crowd' : act.stage === 'gifts' ? 'wait' : 'edge';
    }
    part ??= { role };
    this.parts.set(c.id, part);
    if (!part.ring && !part.pair && !part.racer) this.place(c, part, stage);
    return part;
  }

  gatherRole(c, stage) {
    const decor = this.state.seasonFestival?.decor?.length ?? 0;
    const done = [...this.parts.values()].filter((p) => p.role === 'decorate').length;
    return stage.info.t < 0.6 && !c.isChild && done < Math.min(3, Math.max(1, decor)) ? 'decorate' : 'front';
  }

  /** Küs olduklarının sahnedeki karoları. */
  oddsOf(...people) {
    const out = [];
    for (const [id, p] of this.parts) {
      const at = p.spot ?? (p.bench ? { x: p.bench.tileX, y: p.bench.tileY } : p.pair?.block ?? null);
      const o = at && !people.some((c) => c.id === id) ? this.world.getCharacter(id) : null;
      if (o && people.some((c) => atOdds(this.state, c, o))) out.push(at);
    }
    return out;
  }

  /** Duran rollerin karosu: seyirciler sahnenin dışında, toplananlar ve alkışlayanlar önünde; dostuna yakın, küs olduğundan uzak. */
  place(c, part, stage) {
    const { role } = part;
    const { book, zone } = stage;
    const odds = this.oddsOf(c);
    if (role === 'bench') {
      const bench = this.world.getCompleted('bench').find((b) => !odds.some((s) => Math.hypot(s.x - b.tileX, s.y - b.tileY) < R.oddsTiles) && gapOf(stage.box, b.tileX, b.tileY) <= R.benchTiles && !book.has(b.tileX, b.tileY) && !this.world.isReserved(b.tileX, b.tileY, c.id));
      if (bench) {
        book.take(bench.tileX, bench.tileY);
        Object.assign(part, { spot: null, bench });
        return;
      }
    }
    if (role === 'kids') return; // koşturur: yeri sürekli değişir
    if (role === 'table' && stage.table) {
      const box = boxOf(stage.table);
      const spot = book.pick(zoneOf(this.world, box, 2), () => true, (t) => t.gap + Math.hypot(t.x - c.tileX, t.y - c.tileY) * 0.1);
      if (spot) {
        part.spot = spot;
        return;
      }
    }
    const inner = ['front', 'crowd', 'wait', 'decorate', 'main', 'referee'].includes(role);
    const from = inner ? 0.9 : Math.max(stage.outer + R.edge[0], stage.info.act.stage === 'gather' ? 3.4 : 2.4);
    const want = role === 'decorate' ? 1.5 : inner ? 2 : from + 0.6;
    const others = [];
    for (const [id, p] of this.parts) if (p !== part && p.spot) { const o = this.world.getCharacter(id); if (o) others.push([o, p.spot]); }
    let friend = null;
    for (const [o, s] of others) { const f = getFriendship(this.state, c, o); if (f > 20 && (!friend || f > friend.f)) friend = { f, s }; }
    const cost = (t) => {
      let v = Math.abs(t.gap - want) * 1.2 + Math.hypot(t.x - c.tileX, t.y - c.tileY) * 0.12;
      if (t.y < stage.box.y) v += 1.2; // yapının arkasında kalmasın
      for (const [, s] of others) if (Math.abs(s.x - t.x) <= 1 && Math.abs(s.y - t.y) <= 1) v += R.near * 0.5;
      for (const s of odds) if (Math.hypot(s.x - t.x, s.y - t.y) < R.oddsTiles) v += R.odds;
      if (friend) v += Math.max(0, Math.hypot(friend.s.x - t.x, friend.s.y - t.y) - 2) * 0.3;
      return v;
    };
    part.spot = book.pick(zone, (t) => t.gap >= from && t.gap <= from + (inner ? 5 : R.edge[1]), cost) ?? book.pick(zone, (t) => inner || t.gap > stage.outer, cost) ?? (inner ? book.pick(zone, () => true, cost) : null);
  }

  // ---------------------------------------------------------------------------------------------------------------- herkesin işi

  play(c, part, stage, run, tick) {
    const kind = stage.info.act.stage;
    c.hurry = R.hurry;
    c.prop = null;
    c.starCrown = run.star?.id === c.id;
    if (run.k === 'blossom' && part.role !== 'still') c.flowerCrown = true;
    if (part.role === 'still') return this.stand(c, part, stage, null, SCENE_LABELS.any.still);
    if (part.ring) return this.playRing(c, part, stage, tick);
    if (part.pair) return kind === 'gifts' ? this.playGift(c, part, stage, run) : this.playPair(c, part, stage);
    if (part.racer) return this.playRacer(c, part, stage, run, tick);
    if (stage.info.act.farewell && stage.info.t >= R.pairs.farewell && part.role !== 'sad') return this.stand(c, part, stage, part.bench ? 'sitclap' : 'wave', SCENE_LABELS.pairs.bye);
    if (part.role === 'kids') return this.playKid(c, part, stage);
    this.stand(c, part, stage, this.gestureFor(c, part, stage, run), this.labelFor(c, part, stage, run));
  }

  /** Karosuna yürür; varınca sahneye döner ve hareketini yapar. */
  stand(c, part, stage, gesture, label) {
    c.activityLabel = label;
    if (!this.goTo(c, part)) {
      c.gesture = null;
      return;
    }
    if (part.bench) {
      c.pose = 'sit';
      c.facing = 'down';
      c.gesture = gesture === 'sulk' || gesture === null ? null : 'sitclap';
      return;
    }
    c.pose = 'gather';
    c.gesture = gesture;
    if (gesture === 'hold') c.prop = `flower${c.id % 3}`;
    const eye = part.look ?? stage.focus ?? stage;
    c.facing = FACE((eye.cx ?? eye.x) - c.x, (eye.cy ?? eye.y) - c.y);
    if (part.role === 'front' || part.role === 'decorate') if (Math.floor(gestureClock.t / GESTURE_SLOT_SECONDS + c.id * 0.61) % 3 === 0) c.facing = 'down'; // gelenlere döner
  }

  gestureFor(c, part, stage, run) {
    const { act, t } = stage.info;
    const { role } = part;
    if (role === 'grumpy' || role === 'sad') {
      if (act.stage === 'race' && run.star && c.needs.fun >= R.joinFun) return 'clap';
      return role === 'grumpy' && c.needs.fun >= R.joinFun && t > 0.7 ? 'clap' : 'sulk'; // sonlara doğru ayağıyla değilse eliyle tempo tutar
    }
    if (role === 'tired') return null;
    if (role === 'table') return 'hold';
    if (act.stage === 'race' && run.star) return 'cheer';
    if (role === 'edge' || role === 'bench') return 'clap';
    if (act.stage === 'gifts') return 'hold';
    const list = SCENE_GESTURES[act.stage]?.[role] ?? ['clap'];
    if (act.stage === 'gather' && part.real < 2.2 && role === 'front') return 'adorn'; // gelir gelmez saçına çiçek takar
    return list[Math.floor(gestureClock.t / GESTURE_SLOT_SECONDS + c.id * 0.37) % list.length];
  }

  labelFor(c, part, stage, run) {
    const { act } = stage.info;
    const set = SCENE_LABELS[act.stage] ?? {};
    if (act.stage === 'race' && run.star && !['sad', 'tired'].includes(part.role)) return run.star.id === c.id ? set.star : set.cheer.replace('{name}', run.star.n);
    if (part.role === 'table') return set.table ?? SCENE_LABELS.gather.table;
    return set[part.role] ?? SCENE_LABELS.any[part.role] ?? SCENE_LABELS.any.edge;
  }

  /** Çocuklar sahnenin çevresinde koşturur: her durakta bir sonraki yer sıradan gelir. */
  playKid(c, part, stage) {
    const { act } = stage.info;
    const set = SCENE_GESTURES[act.stage].kids;
    c.activityLabel = SCENE_LABELS[act.stage].kids;
    c.hurry = R.race.speed;
    if (!part.spot || (!c.waypoints && gestureClock.t > part.until)) {
      part.hop = (part.hop ?? c.id) + 1;
      const ring = stage.zone.filter((t) => t.gap >= Math.max(1, stage.outer) && t.gap <= stage.outer + 4 && !stage.book.has(t.x, t.y));
      if (part.spot) stage.book.drop(part.spot.x, part.spot.y);
      part.spot = ring.length ? ring[(part.hop * 17 + c.id * 5) % ring.length] : null;
      if (part.spot) stage.book.take(part.spot.x, part.spot.y);
      part.goal = null;
      part.until = Infinity;
    }
    if (!part.spot || this.goTo(c, part)) {
      c.pose = 'gather';
      c.gesture = set[(part.hop ?? 0) % set.length];
      if (part.until === Infinity) part.until = gestureClock.t + 1 + (c.id % 3) * 0.4;
    } else c.gesture = null;
  }

  /** Hedefe (part.spot / part.bench / part.goal) yürütür; oradaysa true. */
  goTo(c, part) {
    const goal = part.bench ? part.bench.seatPoint : part.spot ? this.world.standPoint(part.spot.x, part.spot.y) : null;
    return goal ? this.walk(c, part, goal, part.bench ? { x: part.bench.tileX, y: part.bench.tileY } : part.spot, Boolean(part.bench)) : true;
  }

  walk(c, part, goal, tile, blocked = false) {
    if (Math.hypot(goal.x - c.x, goal.y - c.y) < 1.5) {
      if (c.waypoints) c.clearPath();
      c.x = goal.x;
      c.y = goal.y;
      return true;
    }
    if (c.waypoints && part.goal && part.goal.x === goal.x && part.goal.y === goal.y) return false;
    const now = this.state.totalMinutes;
    if (part.stuck && now < part.stuck) return true; // yol bulunamadı: olduğu yerde sürdürür
    part.goal = { x: goal.x, y: goal.y };
    let from = { x: c.tileX, y: c.tileY };
    const points = [];
    if (!this.world.map.isWalkable(from.x, from.y)) {
      const step = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([dx, dy]) => ({ x: from.x + dx, y: from.y + dy })).find((s) => isOpen(this.world, s.x, s.y));
      if (step) {
        from = step;
        points.push(this.world.standPoint(step.x, step.y));
      }
    }
    const path = this.world.findPath(from, tile, { allowBlockedGoal: blocked });
    if (!path) {
      part.stuck = now + R.repathMinutes * 5;
      return true;
    }
    for (const s of path.slice(1)) points.push(this.world.standPoint(s.x, s.y));
    if (points.length && (blocked || path.length > 1)) points.pop();
    points.push(goal);
    c.setWaypoints(points);
    c.pose = 'walk';
    return false;
  }

  // ---------------------------------------------------------------------------------------------------------------- halay

  /** Halkada sıradaki yer: önce boşalanlar (yanındakiler uygunsa), sonra kuyruk. late: şenliğe sonradan gelen. */
  seatRing(c, stage, late) {
    for (const ring of stage.rings ?? []) {
      const max = ring.loop.tiles.length - 1;
      const fits = (i) => [ring.members[i - 1], ring.members[i + 1]].every((id) => { const o = id ? this.world.getCharacter(id) : null; return !o || !atOdds(this.state, c, o); });
      let slot = -1;
      if (late) for (let i = 1; i < ring.members.length && slot < 0; i++) if (!ring.members[i] && fits(i)) slot = i;
      if (slot < 0 && ring.members.length < max && fits(ring.members.length)) slot = ring.members.length;
      if (slot < 0) continue;
      ring.members[slot] = c.id;
      const part = { role: slot === 0 ? 'lead' : 'ring', ring, slot };
      this.parts.set(c.id, part);
      return part;
    }
    return null;
  }

  /** Halka döner: ezginin dört vuruşunda bir karo; üç adım yürür, dördüncüde diz kalkar. */
  turnRings(stage) {
    for (const ring of stage.rings) {
      if (ring.from === null) {
        const seated = ring.members.filter(Boolean);
        const there = seated.filter((id) => this.parts.get(id)?.held).length;
        if (!there || (there < seated.length * R.ringReady && stage.info.t < R.ringWait)) continue;
        ring.from = Math.ceil(gestureClock.t / CYCLE);
      }
      const u = Math.max(0, gestureClock.t / CYCLE - ring.from);
      const f = Math.min(1, (u - Math.floor(u)) / 0.75);
      ring.shift = Math.floor(u) + f * f * (3 - 2 * f);
    }
  }

  /** Halkadaki yerin şu anki noktası (kuyruk halaybaşını izler). */
  ringPoint(ring, slot) {
    const { tiles } = ring.loop;
    const n = tiles.length;
    const at = (ring.shift ?? 0) - slot;
    const base = Math.floor(at);
    let f = at - base;
    if (Math.abs(f - 0.5) < 0.02) f = 0.48; // tam karo sınırında iki kişi aynı karoya düşmesin
    const a = centerOf(tiles[((base % n) + n) % n]);
    const b = centerOf(tiles[(((base + 1) % n) + n) % n]);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }

  playRing(c, part, stage, tick) {
    const { ring, slot } = part;
    c.activityLabel = slot === 0 ? SCENE_LABELS.ring.lead : SCENE_LABELS.ring.ring;
    const p = this.ringPoint(ring, slot);
    if (!part.held) {
      const gap = Math.hypot(p.x - c.x, p.y - c.y);
      const n = ring.loop.tiles.length;
      const tile = ring.loop.tiles[(((Math.round((ring.shift ?? 0)) - slot) % n) + n) % n];
      if (gap < 14) {
        c.clearPath();
        part.held = true;
      } else {
        // Dönen halkada hedef karo değiştikçe yol yenilenir (her adımda değil)
        if (!part.tile || !c.waypoints || (part.tile !== tile && gestureClock.t > (part.repath ?? 0))) {
          part.tile = tile;
          part.repath = gestureClock.t + 0.5;
        }
        c.gesture = null;
        const there = this.walk(c, part, centerOf(part.tile), part.tile);
        if (there && part.stuck) { // halkaya yol yok: kenardan izler
          ring.members[slot] = null;
          this.parts.set(c.id, { role: 'edge', on: true, since: 0 });
          this.place(c, this.parts.get(c.id), stage);
        }
        return;
      }
    }
    const gap = Math.hypot(p.x - c.x, p.y - c.y);
    const step = Math.max(1, tick.simDt * 50);
    const k = gap <= step || gap < 1 ? 1 : step / gap;
    c.x += (p.x - c.x) * k;
    c.y += (p.y - c.y) * k;
    if (k === 1) part.seated = true; // yerine tam oturdu
    c.pose = 'gather';
    c.gesture = slot === 0 ? 'lead' : 'halay';
    if (slot === 0) c.prop = 'mendil';
    c.facing = FACE(ring.loop.cx - c.x, (ring.loop.cy - c.y) * 1.05);
  }

  // ---------------------------------------------------------------------------------------------------------------- çiçek yarışı

  setUpRace(run, stage, main) {
    const { box, zone, book } = stage;
    const front = zone.filter((t) => t.gap < 1.2).sort((a, b) => Math.hypot(a.x + 0.5 - box.x - box.w / 2, a.y - box.y - box.h) - Math.hypot(b.x + 0.5 - box.x - box.w / 2, b.y - box.y - box.h))[0] ?? zone[0];
    if (!front) return;
    stage.basket = front;
    for (let dy = 0; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) book.take(front.x + dx, front.y + dy); // sepetin önü yarışçılara açık kalır, görünsün
    stage.focus = { x: front.x * T + 8, y: front.y * T + 8 };
    const [g0, g1] = R.race.pickGap;
    const picks = zone.filter((t) => t.gap >= g0 && t.gap <= g1 && Math.hypot(t.x - front.x, t.y - front.y) <= g1 + 1);
    stage.picks = (picks.length ? picks : zone.slice(-12)).sort((a, b) => Math.atan2(a.y - front.y, a.x - front.x) - Math.atan2(b.y - front.y, b.x - front.x) || a.gap - b.gap);
    if (run.star) return;
    const { racers, referee } = racersOf(this.state, main);
    racers.forEach((c, i) => this.parts.set(c.id, { role: 'racer', racer: true, lane: i, lanes: racers.length, trip: 0, step: 'out' }));
    if (referee) {
      this.parts.set(referee.id, { role: 'referee', spot: this.besideBasket(stage, -1) });
    }
  }

  /** Sepetin yanındaki karo (dx: -1 hakem, 1 yıldız). */
  besideBasket(stage, dx) {
    const { x, y } = stage.basket;
    return [[dx, 0], [dx, 1], [0, 1], [-dx, 1]].map(([a, b]) => ({ x: x + a, y: y + b })).find((t) => isOpen(this.world, t.x, t.y)) ?? stage.basket;
  }

  pickTile(stage, part) {
    const n = stage.picks.length;
    const year = yearInfo(this.state).year;
    return stage.picks[Math.floor(((part.lane + 0.5) / part.lanes) * n + part.trip * 7 + year * 3) % n];
  }

  playRacer(c, part, stage, run) {
    const now = this.state.totalMinutes;
    const L = SCENE_LABELS.race;
    c.hurry = R.race.speed;
    c.gesture = null;
    if (part.step === 'out') {
      c.activityLabel = L.racer;
      part.pick ??= this.pickTile(stage, part);
      if (!this.walk(c, part, this.world.standPoint(part.pick.x, part.pick.y), part.pick)) return;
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
      if (!this.walk(c, part, this.world.standPoint(part.home.x, part.home.y), part.home)) return;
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

  /** Yarış biter: birinci ilan edilir, yarışçılar seyircilere katılır, herkes yıldıza döner. */
  raceTurn(run, stage) {
    if (!run.star && stage.info.t >= R.race.finish) {
      const win = raceWinner(this.state, run.race, this.world.characters);
      if (win) {
        run.star = { id: win.c.id, n: win.c.name, f: win.n };
        win.c.celebrate();
        this.events.emit('festival:star', { character: win.c, flowers: win.n });
        if (!this.attract) this.events.emit('toast', { text: SCENE_TEXT.starToast(win.c.name), tone: 'success', icon: 'blossom' });
      }
    }
    if (!run.star || stage.crowned) return;
    stage.crowned = true;
    for (const [id, part] of [...this.parts]) {
      if (!part.racer && id !== run.star.id) continue;
      const c = this.world.getCharacter(id);
      if (!c) continue;
      if (part.spot) stage.book.drop(part.spot.x, part.spot.y);
      const next = { role: 'crowd', on: part.on, since: 0, real: 0 };
      this.parts.set(id, next);
      if (id === run.star.id) {
        // Yıldız sepetin önüne, herkesin göreceği yere geçer
        next.spot = this.besideBasket(stage, 1);
        next.look = { x: c.x, y: 1e6 };
      } else this.place(c, next, stage);
    }
  }

  // ---------------------------------------------------------------------------------------------------------------- çiçek verme

  setUpGifts(run, stage, ready) {
    for (const { a, b, peace } of giftPairs(this.state, ready, new Set(run.gave.map(([id]) => id)))) this.seatGift(run, stage, a, b, peace);
  }

  /** Herkesin bir çiçeği vardır: kayıttan dönünce çiçeğini vermiş olanlar yalnızca gülüşür. */
  seatGift(run, stage, a, b, peace) {
    const gave = (c) => run.gave.some(([id]) => id === c.id);
    const shy = [a, b].some((c) => SCENE_ROLES.edge.some((t) => c.traits.includes(t))); // içine kapanık kalabalığın ortasında vermez
    const mx = (a.tileX + b.tileX) / 2;
    const my = (a.tileY + b.tileY) / 2;
    // Karşılıklı sıra: çiftler alt alta dizilir, verenler solda alanlar sağda; yer yoksa nerede boşluk varsa
    const block = stage.book.pickBlock(stage.zone, 2, 1, (t) => Math.hypot(t.x + 0.5 - mx, t.y - my) * 0.18 + (shy ? Math.abs(t.gap - 5.5) : Math.abs(t.gap - 2)) + (t.y < stage.box.y ? 1.5 : 0) + ((t.x - stage.box.x) % 3 === 0 ? 0 : 0.6) + ((t.y - stage.box.y) % 2 === 0 ? 0 : 0.6));
    if (!block) return false;
    const pair = { a: a.id, b: b.id, peace: peace && !gave(a), block, both: gave(a) ? (gave(b) ? R.give.passBack : R.give.pass) : 0, done: gave(a), flower: (a.id + b.id) % 3, back: !gave(b) };
    stage.pairs.push(pair);
    this.parts.set(a.id, { ...(this.parts.get(a.id)?.on ? { on: true } : {}), role: 'main', pair, side: 0 });
    this.parts.set(b.id, { ...(this.parts.get(b.id)?.on ? { on: true } : {}), role: 'main', pair, side: 1 });
    return true;
  }

  /** Sonradan gelen, bekleyen biriyle eşleşir. */
  lateGift(c, stage) {
    for (const [id, p] of this.parts) {
      if (p.role !== 'wait') continue;
      const o = this.world.getCharacter(id);
      if (!o || atOdds(this.state, c, o) || getFriendship(this.state, c, o) < R.give.minScore) continue;
      if (p.spot) stage.book.drop(p.spot.x, p.spot.y);
      if (this.seatGift(this.state.festivalScene.run, stage, o, c, false)) return this.parts.get(c.id);
    }
    return null;
  }

  playGift(c, part, stage, run) {
    const { pair, side } = part;
    const L = SCENE_LABELS.gifts;
    const other = this.world.getCharacter(side ? pair.a : pair.b);
    const mate = other ? this.parts.get(other.id) : null;
    if (!other || pair.gone || mate?.pair !== pair) {
      this.parts.delete(c.id); // öteki ayrıldı: sırasını bekler
      if (pair.block) stage.book.drop(pair.block.x + side, pair.block.y);
      return;
    }
    const names = (text) => text.replace('{name}', other.name).replace('{to}', dative(other.name)).replace('{from}', ablative(other.name));
    const tile = { x: pair.block.x + side, y: pair.block.y };
    const at = this.world.standPoint(tile.x, tile.y);
    part.there = this.walk(c, part, { x: at.x + (side ? -1 : 1), y: at.y }, tile);
    c.gesture = null;
    c.activityLabel = L.wait;
    if (!part.there) return;
    c.pose = 'gather';
    c.facing = side ? 'left' : 'right';
    c.gesture = 'hold';
    const first = side === 0;
    if (!mate.there || !mate.on) {
      c.prop = `flower${(pair.flower + side) % 3}`;
      return;
    }
    if (first) pair.both += this.lastMinutes;
    const t = pair.both;
    const G = R.give;
    if (t >= G.pass && !pair.done) this.handOver(run, pair);
    if (t < G.pass) {
      c.activityLabel = names(pair.peace ? L.peace : first ? L.offer : L.take);
      c.gesture = first || t > G.offer ? 'give' : 'hold';
      c.prop = first ? `flower${pair.flower}` : pair.back && !pair.peace && t < G.offer ? `flower${(pair.flower + 1) % 3}` : null;
      return;
    }
    if (pair.refused) {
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
    if (pair.back && !pair.backDone) this.handBack(run, pair);
    c.activityLabel = names(L.after);
    c.gesture = Math.floor(gestureClock.t / GESTURE_SLOT_SECONDS + side) % 2 === 0 ? 'laugh' : 'hold';
    if (!first || pair.back) c.prop = `flower${(pair.flower + (first ? 1 : 0)) % 3}`;
  }

  /** Çiçek el değiştirir: küçük ve gerçek etki. Küsler barışabilir; hazır olmayan nazikçe zaman ister (puan düşmez). */
  handOver(run, pair) {
    pair.done = true;
    const a = this.world.getCharacter(pair.a);
    const b = this.world.getCharacter(pair.b);
    if (pair.peace) {
      if (refusesPeace(this.state, a, b)) {
        pair.refused = true;
        return;
      }
      this.conflicts.reconcile(a, b, 'festival');
      (run.peace ??= []).push([a.id, b.id]);
    } else this.warm(a, b);
    run.gave.push([a.id, b.id]);
  }

  handBack(run, pair) {
    pair.backDone = true;
    run.gave.push([pair.b, pair.a]);
    if (!pair.peace) this.warm(this.world.getCharacter(pair.a), this.world.getCharacter(pair.b));
  }

  warm(a, b) {
    this.relationships.add(a, b, R.give.score);
    if (b.visible && !b.bubble) b.showBubble('heart', 1.6);
  }

  // ---------------------------------------------------------------------------------------------------------------- eşli dans

  setUpPairs(stage, main) {
    stage.spin = 0;
    const pairs = dancePairs(this.state, main);
    for (const { a, b } of pairs) this.seatPair(stage, a, b);
  }

  seatPair(stage, a, b) {
    const mx = (a.tileX + b.tileX) / 2;
    const my = (a.tileY + b.tileY) / 2;
    const odds = this.oddsOf(a, b);
    const cost = (t) => (odds.some((s) => Math.hypot(s.x - t.x - 0.5, s.y - t.y - 0.5) < R.oddsTiles) ? R.odds : 0) + Math.hypot(t.x + 0.5 - mx, t.y + 0.5 - my) * 0.12 + Math.abs(t.gap - 1.5) * 1.6 + (t.y + 1 < stage.box.y ? 1.5 : 0);
    const block = stage.book.pickBlock(stage.zone, 2, 2, cost, 1.5);
    if (!block) return false;
    const pair = { a: a.id, b: b.id, block, at: stage.pairs.length };
    stage.pairs.push(pair);
    stage.outer = Math.max(stage.outer, Math.min(5, block.gap + 1));
    this.parts.set(a.id, { ...(this.parts.get(a.id)?.on ? { on: true } : {}), role: 'main', pair, side: 0 });
    this.parts.set(b.id, { ...(this.parts.get(b.id)?.on ? { on: true } : {}), role: 'main', pair, side: 1 });
    return true;
  }

  /** Sonradan gelen ya da yalnız kalan, kenarda eşsiz duran biriyle dans eder. */
  latePair(c, stage) {
    for (const [id, p] of this.parts) {
      if (p.pair || p.role !== 'edge') continue;
      const o = this.world.getCharacter(id);
      if (!o || o === c || !dancePairs(this.state, [o, c]).length || roleOf(o, stage.info.act, { last: stage.last }) !== 'main') continue;
      if (p.spot) stage.book.drop(p.spot.x, p.spot.y);
      if (this.seatPair(stage, o, c)) return this.parts.get(c.id);
    }
    return null;
  }

  /** Dönüş hızı: ezgiyle; gün batarken yavaşlar. Yarısında, yalnız kalanı bir dostu dansa kaldırır. */
  turnPairs(stage, tick) {
    const { t } = stage.info;
    const slow = stage.info.act.farewell && t > R.pairs.slowFrom ? R.pairs.slow : 1;
    stage.spin += (tick.dtSeconds / (BEAT_SECONDS * R.pairs.turnBeats)) * Math.PI * 2 * slow;
    if (stage.swapped || t < R.pairs.second) return;
    stage.swapped = true;
    const alone = [...this.parts].filter(([, p]) => p.role === 'edge' && p.on).map(([id]) => this.world.getCharacter(id)).filter((c) => c && roleOf(c, stage.info.act, { last: stage.last }) === 'main');
    for (const c of alone) {
      const free = [...this.parts].filter(([, p]) => p.pair && !p.pair.gone && p.pair.a !== undefined).map(([id]) => this.world.getCharacter(id));
      const friends = free.filter((o) => o && !(o.partnerId && this.parts.get(o.partnerId)?.pair === this.parts.get(o.id).pair)).map((o) => ({ o, f: getFriendship(this.state, c, o) })).filter(({ o, f }) => f > 0 && dancePairs(this.state, [o, c]).length).sort((x, y) => y.f - x.f);
      const host = friends[0]?.o;
      if (!host) continue;
      const pair = this.parts.get(host.id).pair;
      const other = this.world.getCharacter(pair.a === host.id ? pair.b : pair.a);
      const spot = this.parts.get(c.id).spot;
      // Eski eşi, davet edilenin kenardaki yerine geçip el çırpar; davet eden yeni eşiyle aynı yerde döner
      if (other) this.parts.set(other.id, { role: 'edge', on: true, since: 0, real: 0, spot });
      const side = pair.a === host.id ? 1 : 0;
      if (side) pair.b = c.id;
      else pair.a = c.id;
      this.parts.set(c.id, { role: 'main', on: true, since: 0, real: 0, pair, side });
      stage.invite = { host: host.id, name: c.name };
      return;
    }
  }

  playPair(c, part, stage) {
    const { pair, side } = part;
    const other = this.world.getCharacter(side ? pair.a : pair.b);
    const mate = other ? this.parts.get(other.id) : null;
    if (!other || pair.gone || mate?.pair !== pair) {
      this.parts.set(c.id, { role: 'edge', on: true, since: 0, real: 0 });
      this.place(c, this.parts.get(c.id), stage);
      return;
    }
    const bye = stage.info.act.farewell && stage.info.t >= R.pairs.farewell;
    c.activityLabel = bye ? SCENE_LABELS.pairs.bye : SCENE_LABELS.pairs.pair.replace('{name}', other.name);
    const cx = (pair.block.x + 1) * T;
    const cy = (pair.block.y + 1) * T;
    const [rx, ry] = R.pairs.radius;
    // Yerine varana dek kendi köşesine yürür; ikisi de varınca ortak merkezin çevresinde döner
    if (!part.held) {
      const tile = { x: pair.block.x + side, y: pair.block.y + side };
      c.gesture = null;
      part.held = this.walk(c, part, centerOf(tile), tile);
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
    const turn = bye ? 0 : (stage.spin - pair.from) / Math.PI + (pair.at % 3) * 0.33;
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

  // ---------------------------------------------------------------------------------------------------------------- sözler

  /** Sıradaki söz: gerçek saniyeyle aralıklı; o perdede söylenmemiş, uygun bir söyleyeni olan ilk söz. Söyleyen en uzun süredir susandır. */
  talk(run, stage, tick) {
    const lines = SCENE_LINES[stage.info.act.key];
    if (run.k !== 'blossom' || !lines) return;
    this.speechAt -= tick.dtSeconds;
    const S = R.speech;
    const said = run.said[1];
    const urgent = this.urgentTags(stage);
    if (this.speechAt > 0 && !urgent.size) return;
    const actors = [];
    let talking = 0;
    for (const [id, part] of this.parts) {
      const c = this.world.getCharacter(id);
      if (!c || !part.on || !c.visible) continue;
      if (c.speech) talking++;
      else actors.push({ c, part });
    }
    if (talking >= S.max) return;
    for (const i of lineOrder(stage.info.act.key, yearInfo(this.state).year)) {
      if (said.includes(i)) continue;
      const line = lines[i];
      if (line.after && !(stage.info.act.stage === 'race' ? run.star : stage.info.t > R.pairs.slowFrom)) continue;
      if (this.speechAt > 0 && !line.now) continue;
      let pick = null;
      for (const { c, part } of actors) {
        if (gestureClock.t - (this.spokeAt.get(c.id) ?? -99) < S.rest) continue;
        const partner = this.partnerHere(c, part);
        const tags = this.tagsOf(c, part, run, stage, urgent);
        if (!speaks(line.who, c, { role: part.role, tags, partner })) continue;
        const wait = this.spokeAt.get(c.id) ?? -99;
        if (!pick || wait < pick.wait || (wait === pick.wait && c.id < pick.c.id)) pick = { c, wait, partner };
      }
      if (!pick) continue;
      const name = line.who === 'inviter' ? stage.invite?.name : pick.partner?.name;
      pick.c.speech = { text: line.text.replace('{name}', name ?? ''), at: -1, duration: S.seconds, scene: true };
      this.spokeAt.set(pick.c.id, gestureClock.t);
      said.push(i);
      this.speechAt = S.every;
      if (line.who === 'inviter') stage.invite = null;
      return;
    }
    this.speechAt = S.every / 2;
  }

  partnerHere(c, part) {
    if (part.pair) {
      const o = this.world.getCharacter(part.side ? part.pair.a : part.pair.b);
      return o && c.partnerId === o.id ? o : null;
    }
    const o = c.partnerId !== null ? this.world.getCharacter(c.partnerId) : null;
    return o && this.parts.get(o.id)?.on && Math.hypot(o.x - c.x, o.y - c.y) < 48 ? o : null;
  }

  /** O an söylenmesi gereken sözler: barışma, nazik ret, dansa davet. */
  urgentTags(stage) {
    const out = new Map();
    for (const p of stage.pairs) {
      if (p.peace && !p.gone && p.both > 0) out.set(p.refused ? p.b : p.a, p.refused ? 'refuse' : 'peace');
    }
    if (stage.invite) out.set(stage.invite.host, 'inviter');
    return out;
  }

  tagsOf(c, part, run, stage, urgent) {
    const tags = new Set();
    if (urgent.has(c.id)) tags.add(urgent.get(c.id));
    if (run.star?.id === c.id) tags.add('star');
    if (part.role === 'lead') tags.add('lead');
    if (part.racer) tags.add('racer');
    if (part.pair && stage.info.act.stage === 'gifts' && part.side === 0 && part.there && !part.pair.peace) tags.add('giver');
    return tags;
  }

  /** Sahnenin yerdeki parçaları (yalnızca çizim): yarışın sepeti ve bekleyen çiçekler. */
  queueDraw(queue, sprites) {
    const stage = this.stage;
    const run = this.state.festivalScene?.run;
    if (run && stage?.rings) {
      for (const { members } of stage.rings) {
        for (let i = 1; i < members.length; i++) {
          const a = this.parts.get(members[i - 1])?.held ? this.world.getCharacter(members[i - 1]) : null;
          const b = this.parts.get(members[i])?.held ? this.world.getCharacter(members[i]) : null;
          if (a?.gesture && b?.gesture) queue.addCall(Math.max(a.y, b.y) - 0.02, drawHands, a, b);
        }
      }
    }
    if (!stage?.basket || !run || stage.info.act.stage !== 'race') return;
    const basket = sprites.decor('flowerBasket');
    queue.addImage(stage.focus.y + 4, basket, stage.focus.x - (basket.width >> 1), stage.focus.y + 5 - basket.height);
    if (run.star) return;
    for (const [id, part] of this.parts) {
      if (!part.racer) continue;
      const tile = part.pick ?? this.pickTile(stage, part);
      if (part.step === 'back' || part.step === 'drop') continue;
      const p = this.world.standPoint(tile.x, tile.y);
      for (let k = 0; k < 3; k++) {
        const prop = sprites.prop(`sprig${(id + k) % 3}`);
        queue.addImage(p.y - 2 + (k % 2) * 3, prop.sprite, p.x - 8 + k * 6, p.y - 5 + (k % 2) * 3);
      }
    }
  }
}


/** Halkada iki komşunun el ele tutuşması: elleri birbirine yetişmiyorsa araya kol çizilir (köşelerde ve iki yanda). */
function drawHands(renderer, a, b) {
  let best = null;
  for (const p of handsOf(a)) for (const q of handsOf(b)) {
    const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (!best || d < best.d) best = { p, q, d };
  }
  if (best.d < 2.5 || best.d > 20) return;
  const { p, q } = best;
  const n = Math.ceil(best.d);
  const skin = CHARACTER_COLORS.skin[a.appearance.skin]?.[0] ?? CHARACTER_COLORS.skin.light[0];
  for (const [color, r] of [[PALETTE.K, 1], [skin, 0]]) {
    for (let i = 0; i <= n; i++) renderer.fillRect(Math.round(p[0] + ((q[0] - p[0]) * i) / n) - r, Math.round(p[1] + ((q[1] - p[1]) * i) / n) - r, 1 + r * 2, 1 + r * 2, color);
  }
}

/** Halay karesinde ellerin yeri (gestureFrames.js halay / lead kollarının ucu). Halaybaşının boştaki eli sayılmaz. */
function handsOf(c) {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  if (c.facing === 'down') return c.gesture === 'lead' ? [[x + 7, y - 6]] : [[x - 8, y - 6], [x + 7, y - 6]];
  if (c.facing === 'up') return c.gesture === 'lead' ? [[x - 8, y - 6]] : [[x - 8, y - 6], [x + 7, y - 6]];
  const s = c.facing === 'left' ? -1 : 1;
  if (c.gesture === 'lead') return [[x - s * 6, y - 6]];
  return [[x + s * 5, y - 14], [x + s * 4, y - 1]];
}
