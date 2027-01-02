// (53) Şenlik sahnesini oynatır: perde değişince herkesi yeni yerine yürütür, halkayı döndürür, yarışı ve çiçekleri sayar, sözleri
// sıraya koyar. Kurallar FestivalScene.js'te, yerler StageLayout.js'te, metin ve sayılar data/festivalScenes.js'te; zar çekmez.
// (54.0) Her perde türünün işi kendi dosyasındadır (scenes/); bu sistem yalnızca perdeyi seçip yürütür, ortak rolleri oynatır.
//
//   Sakinin görevi baştan sona aynı 'festival' etkinliğidir (perform): ihtiyaç kazancı, katılım, ikram ve ayrılma kuralları değişmez.
//   Bu sistem yalnızca nerede durduğunu (yol / konum), hareketini (c.gesture, c.prop, c.facing), durum yazısını ve sözünü belirler.
//   Perde her adımda şenliğin saatinden hesaplanır: kayıttan ya da sekmeden dönünce aynı perde sürer.
//   Gerçek saniye (halkanın adımı, sözlerin arası) hareket saatinden gelir; yarışın ve çiçeğin adımları oyun dakikasıdır.
// Durum: state.festivalScene (isteğe bağlı kayıt alanı). Olay: 'festival:star' { character, flowers }.
import { SCENES, SCENE_RULES as R, SCENE_GESTURES, SCENE_LABELS, SCENE_STARS, GESTURE_SLOT_SECONDS, familyOf } from '../data/festivalScenes.js';
import { CORNER_GESTURES } from '../data/gestures.js';
import { gestureClock } from '../rendering/Gestures.js';
import { getFriendship } from './Friendship.js';
import { getSeason } from '../data/seasons.js';
import { coverMap } from '../rendering/CoverMap.js';
import { boxOf, zoneOf, gapOf, isOpen, pickWindow, walkFrom, distanceTo, SpotBook } from './StageLayout.js';
import { sceneKind, sceneStart, actAt, atOdds, roleOf } from './FestivalScene.js';
import { STAGES } from './scenes/index.js';
import { talk } from './scenes/speech.js';
import { FACE } from './scenes/common.js';
import { SceneLights } from '../rendering/SceneLights.js'; // (54.0)

const T = 16;
// Sahnenin içinde duran roller (yerleri sahneye yakın aranır); ötekiler kenardadır
const INNER = new Set(['front', 'crowd', 'solo', 'decorate', 'referee', 'lantern', 'stomper', 'stand', 'walker', 'swayer']);
// Bazı hareketlerde elde tutulan şey (şenlik ailesine göre; ad ya da { aile: ad })
const HELD = { fan: 'fan', sip: 'cup', toast: 'cup', hold: { sun: 'melon', harvest: 'cup', lights: 'cup' } };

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
    this.lamps = new SceneLights(); // (54.0) akşam sahnenin üstündeki şenlik fenerleri
    this.cover = null; // karoların örtülme haritası (çevredeki bir yapı değişince yenilenir)
    const changed = (e) => this.onBuilt(e?.building ?? e);
    this.unsubscribers = ['building:placed', 'building:completed', 'building:removed', 'building:moved'].map((name) => game.events.on(name, changed));
    world.festivalScene = this; // Brain.planFestival buradan yer sorar
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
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
    if (SCENES[run.k].big) past.push({ d: run.d, ...(familyOf(run.k) === 'blossom' ? {} : { k: familyOf(run.k) }), ...(run.star ? { star: run.star.id, name: run.star.n } : {}), ...(run.lead ? { lead: run.lead } : {}) });
    this.state.festivalScene = past.length ? { run: null, past: past.slice(-R.keepPast) } : null;
    this.stage = null;
    this.parts.clear();
    for (const c of this.world.characters) {
      if (c.task?.activity === 'festival') c.tool = null; // (54.0) balık yarışının oltası
      c.starCrown = false;
      if (SCENES[run.k].big) c.flowerCrown = false; // panayırda takılanlar (mevsim şenliğinin çiçeklerini SeasonFestivalSystem toplar)
    }
  }

  /** Şenlik alanında bir yapı kuruldu, bitti, kalktı: sahne bir sonraki adımda yeniden yerleşir. */
  onBuilt(b) {
    if (!this.stage || !b?.definition) return;
    const [w, h] = R.view;
    const { box } = this.stage;
    if (Math.abs(b.tileX - box.x) <= w + 4 && Math.abs(b.tileY - box.y) <= h + 4) this.cover = null;
  }

  // ---------------------------------------------------------------------------------------------------------------- yer isteyenler

  /** Şenliğe yeni çıkan sakinin yeri (Brain.planFestival): süren perdenin çevresinde boş bir karo. null: eski yer seçici kullanılır. */
  join(c, venue) {
    const run = this.ensure();
    if (!run) return null;
    const stage = this.stageOf(run, venue);
    if (!stage) return null;
    const part = this.parts.get(c.id) ?? (STAGES[stage.info.act.stage].reserve ? this.cast(c, stage) : {}); // halayda yeri ayrılır, öteki perdelerde varınca belli olur
    const spot = part.spot ?? this.waitSpot(c, stage, part);
    if (!spot) return null;
    return { spot: { x: spot.x, y: spot.y }, corner: 'scene' };
  }

  waitSpot(c, stage, part) {
    return STAGES[stage.info.act.stage].wait?.(this, part) ?? stage.zone.find((t) => t.gap >= 1 && !this.world.isReserved(t.x, t.y, c.id)) ?? null;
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
    const stall = this.world.stall ?? null; // (54.1) Şenlik Tezgâhı
    if (stall?.show) return this.watchShow(stall, tick, stage);
    STAGES[stage.info.act.stage].turn?.(this, run, stage, tick);
    for (const c of this.world.characters) {
      if (c.task?.activity !== 'festival') continue;
      if (c.task.phase !== 'perform') {
        this.stepIn(c, stage);
        continue;
      }
      if (stall?.busy(c.id)) {
        // (54.1) tezgâhtar, müşteri, hediye götüren: yeri sahnede değildir
        if (this.parts.has(c.id)) this.leave(c.id);
        stall.play(this, c, stage, tick);
        continue;
      }
      if (c.mood.grief && !stage.info.act.solemn && this.parts.get(c.id)?.role !== 'still') this.leave(c.id); // şenlik sürerken yas geldi: hareketi bırakır, kenara çekilir
      const part = this.parts.get(c.id) ?? this.cast(c, stage);
      if (!part.on) {
        part.on = true;
        part.since = 0;
        this.world.releaseAll(c.id);
        if (!part.bench) this.stepOut(c);
      }
      part.since += tick.gameMinutes;
      part.real = (part.real ?? 0) + tick.dtSeconds;
      c.task.act = stage.info.act.key;
      if (SCENES[run.k].big && c.speech && !c.speech.scene) c.speech = null; // öteki sistemlerin gelişigüzel sözleri sahnenin sözünü bölmesin
      this.play(c, part, stage, run, tick);
      stall?.touch(c);
    }
    talk(this, run, stage, tick);
    if (SCENES[run.k].big) this.lamps.update(this, stage, tick);
  }

  /** (54.1) Akşam sürprizi sürerken perde bekler: herkes durur ve bakar; bitince kaldığı yerden sürer. */
  watchShow(stall, tick, stage) {
    for (const c of this.world.characters) {
      if (c.task?.activity !== 'festival') continue;
      if (c.task.phase === 'perform') stall.gaze(c);
      else this.stepIn(c, stage);
    }
    this.lamps.update(this, stage, tick);
  }

  /** Yoldaki sakin sahnenin penceresine girince varmış sayılır; süren perdedeki yerine oradan yürür (eski hedefine gidip geri dönmez). */
  stepIn(c, stage) {
    const { win } = stage;
    if (c.waypoints && c.visible && !c.task.leavingHome && isOpen(this.world, c.tileX, c.tileY) && c.tileX >= win.x0 && c.tileX <= win.x1 && c.tileY >= win.y0 && c.tileY <= win.y1) c.clearPath();
  }

  /** Perdesi olmayan şenlik (tanınmayan tür): yerleri ve metinleri eskisi gibi; yalnızca köşesine göre dans eder, alkışlar. */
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

  /** (54.1) Yürünmez bir karodaysa (bank, evin eşiği) hemen dibindeki açık karoya iner. */
  stepOut(c) {
    const { tileX: x, tileY: y } = c;
    if (this.world.map.isWalkable(x, y)) return;
    if (isOpen(this.world, x, y + 1)) c.y = (y + 1) * T + 1;
    else if (isOpen(this.world, x - 1, y)) c.x = x * T - 1;
    else if (isOpen(this.world, x + 1, y)) c.x = (x + 1) * T + 1;
  }

  leave(id) {
    const part = this.parts.get(id);
    this.parts.delete(id);
    const c = this.world.getCharacter(id);
    if (c && c.task?.activity !== 'festival') c.starCrown = false;
    if (!part || !this.stage) return;
    if (part.spot) this.stage.book.drop(part.spot.x, part.spot.y);
    STAGES[this.stage.info.act.stage].leave?.(this, part);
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
    const stage = { key, info, born: info.t, venue, box, book: new SpotBook(), core: new Set(), toCore: null, rings: null, pairs: [], checkAt: this.state.totalMinutes + 5, fire: familyOf(run.k) === 'lights', table: this.tableNear(venue) };
    stage.cx = (box.x + box.w / 2) * T;
    stage.cy = (box.y + box.h / 2) * T;
    const decor = this.state.seasonFestival?.stage === 'active' ? this.state.seasonFestival.decor : [];
    // Pencere: tek bakışta görülecek alan. zone: içindeki görünür boş karolar; back: ötekiler (örtülenler ve uzaktakiler), son çare
    const [w, h] = R.view;
    const wide = zoneOf(this.world, box, w - box.w, h - box.h);
    if (this.cover?.venue !== venue.id || this.cover.decor !== decor.length) this.cover = { venue: venue.id, decor: decor.length, map: coverMap(this.world, wide, getSeason(this.state.time.day).key, decor) };
    const walk = walkFrom(this.world, box);
    for (const t of wide) t.walk = walk.get(`${t.x},${t.y}`) ?? 99;
    const clear = wide.filter((t) => t.walk <= R.walk[1] && (this.cover.map.get(`${t.x},${t.y}`) ?? 0) < R.hidden);
    stage.win = pickWindow(box, clear);
    const inside = (t) => t.x >= stage.win.x0 && t.x <= stage.win.x1 && t.y >= stage.win.y0 && t.y <= stage.win.y1;
    stage.zone = clear.filter((t) => inside(t) && !this.world.stall?.covers(t.x, t.y)); // (54.1) tezgâhın karoları sahnenin değildir
    const kept = new Set(stage.zone.map((t) => `${t.x},${t.y}`));
    stage.has = (x, y) => kept.has(`${x},${y}`);
    stage.back = wide.filter((t) => !stage.has(t.x, t.y)).sort((p, q) => p.walk - q.walk || p.gap - q.gap);
    // Süslerin karosu boş kalır (kemerlerin altından geçilir ama kimse içinde durmaz)
    for (const d of decor) stage.book.take(d.tx, d.ty);
    for (const t of this.world.stall?.reserved() ?? []) stage.book.take(t.x, t.y); // (54.1) tezgâh ve önü boş kalır
    this.stage = stage;
    if (run.said[0] !== info.i) {
      run.said = [info.i, []];
      for (const c of this.world.characters) if (c.speech?.scene) c.speech.remaining = Math.min(c.speech.remaining ?? 1, 0.4); // geçen perdenin sözü kapanır
    }
    const people = this.world.characters.filter((c) => c.task?.activity === 'festival' && !c.away && !this.world.stall?.busy(c.id));
    this.setUp(run, stage, people);
    return stage;
  }

  /** Yerlerden biri artık yürünmez mi (şantiye kuruldu)? Beş oyun dakikasında bir bakılır. */
  blocked() {
    const s = this.stage;
    const now = this.state.totalMinutes;
    if (!this.cover) return true; // çevrede bir yapı değişti (onBuilt)
    if (now < s.checkAt) return false;
    s.checkAt = now + 5;
    for (const k of s.core) {
      const [x, y] = k.split(',').map(Number);
      if (!isOpen(this.world, x, y)) return true;
    }
    return false;
  }

  tableNear(venue) {
    const box = boxOf(venue);
    return this.world.getCompleted().find((b) => ['inn', 'market'].includes(b.type) && b !== venue && gapOf(box, b.tileX, b.tileY) <= R.tableTiles) ?? null;
  }

  setUp(run, stage, people) {
    const { act, i } = stage.info;
    const last = i === SCENES[run.k].acts.length - 1;
    stage.last = last;
    const ready = people.filter((c) => !c.mood.grief || act.solemn);
    // Kalabalığın payı: henüz yolda olmayanlar için de yer hesaplanır
    const coming = this.world.characters.filter((c) => !c.away && !c.mood.grief && !c.isSleeping).length;
    const roles = new Map(ready.map((c) => [c.id, roleOf(c, act, { last, table: Boolean(stage.table) })]));
    const main = ready.filter((c) => roles.get(c.id) === 'main');
    const here = (c) => c.task.phase === 'perform'; // yoldakiler eşleri ve kulvarları bekletmesin: varınca katılırlar
    STAGES[act.stage].setUp?.(this, run, stage, { ready, main, coming, here });
    for (const c of ready) if (!this.parts.has(c.id) && here(c)) this.cast(c, stage, roles.get(c.id));
  }

  /** (58.0) Süren yarışmanın katılanları (şenlik oyunu için); henüz yerlerinde değillerse null. */
  lineup() {
    const run = this.state.festivalScene?.run;
    const stage = this.stage;
    if (!run || !stage) return null;
    return STAGES[stage.info.act.stage].lineup?.(this, run, stage) ?? null;
  }

  /** Sakine süren perdede rol ve yer verir. */
  cast(c, stage, known = null) {
    const { act } = stage.info;
    const work = STAGES[act.stage];
    let role = known ?? roleOf(c, act, { last: stage.last, table: Boolean(stage.table) });
    let part = null;
    if (role === 'main') {
      part = work.late?.(this, c, stage) ?? null;
      if (!part) role = (typeof work.crowd === 'function' ? work.crowd(this, c, stage) : work.crowd) ?? 'edge';
    }
    part ??= { role };
    this.parts.set(c.id, part);
    if (!part.ring && !part.pair && !part.racer && !part.fixed && !part.spot) this.place(c, part, stage);
    return part;
  }

  /** (54.0) Kişinin bu perdedeki rolü (huyuna, yaşına ve hâline göre; henüz yer almamış olsa da). */
  roleIn(c, stage) {
    return roleOf(c, stage.info.act, { last: stage.last, table: Boolean(stage.table) });
  }

  /** Küs olduklarının sahnedeki karoları. */
  oddsOf(...people) {
    const out = [];
    for (const [id, p] of this.parts) {
      const o = people.some((c) => c.id === id) ? null : this.world.getCharacter(id);
      if (!o || !people.some((c) => atOdds(this.state, c, o))) continue;
      const at = p.spot ?? (p.bench ? { x: p.bench.tileX, y: p.bench.tileY } : p.pair?.block ?? null);
      if (at) out.push(at);
      else if (p.ring?.loop) out.push(...p.ring.loop.tiles); // (54.1) halkadaki dönüp durur: perde ortasında banka dönen, yolunun kıyısına oturmasın
    }
    return out;
  }

  /** Duran rollerin karosu: seyirciler sahnenin dışında, toplananlar ve alkışlayanlar önünde; dostuna yakın, küs olduğundan uzak. */
  place(c, part, stage) {
    const { role } = part;
    const { book, zone } = stage;
    const odds = this.oddsOf(c);
    if (role === 'bench') {
      const bench = this.world.getCompleted('bench').find((b) => !odds.some((s) => Math.hypot(s.x - b.tileX, s.y - b.tileY) < R.oddsTiles) && gapOf(stage.box, b.tileX, b.tileY) <= R.benchTiles && b.tileX >= stage.win.x0 && b.tileX <= stage.win.x1 && b.tileY >= stage.win.y0 && b.tileY <= stage.win.y1 && !book.has(b.tileX, b.tileY) && !this.world.isReserved(b.tileX, b.tileY, c.id));
      if (bench) {
        book.take(bench.tileX, bench.tileY);
        Object.assign(part, { spot: null, bench });
        return;
      }
    }
    if (role === 'kids') return; // koşturur: yeri sürekli değişir
    if (role === 'table' && stage.table) {
      const box = boxOf(stage.table);
      const spot = book.pick(zoneOf(this.world, box), () => true, (t) => t.gap + Math.hypot(t.x - c.tileX, t.y - c.tileY) * 0.1);
      if (spot) {
        part.spot = spot;
        return;
      }
    }
    const inner = INNER.has(role);
    // Sahnede olanlar çeşmeye yakın; kenardakiler sahnenin dışında ama ona bakar (core: halayın, çiftlerin karoları)
    const away = inner || !stage.core.size ? null : (stage.toCore ??= distanceTo(stage.core));
    const from = inner ? 0.9 : 3.4;
    const want = role === 'decorate' ? 1.5 : inner ? 2 : from + 0.6;
    const others = [];
    for (const [id, p] of this.parts) if (p !== part && p.spot) { const o = this.world.getCharacter(id); if (o) others.push([o, p.spot]); }
    let friend = null;
    for (const [o, s] of others) { const f = getFriendship(this.state, c, o); if (f > 20 && (!friend || f > friend.f)) friend = { f, s }; }
    const seat = inner ? stage.seat : null; // (54.0) perdenin kendi oturma düzeni (ipin iki yanı, harman halkası, su kenarı...)
    if (seat) {
      const cost = (t) => {
        let v = seat.cost(t, c, part) + Math.hypot(t.x - c.tileX, t.y - c.tileY) * (seat.walk ?? 0.2);
        if (seat.spread !== 0) for (const [, s] of others) if (Math.abs(s.x - t.x) <= 1 && Math.abs(s.y - t.y) <= 1) v += seat.spread ?? 0.6;
        for (const s of odds) if (Math.hypot(s.x - t.x, s.y - t.y) < R.oddsTiles) v += R.odds;
        if (friend) v += Math.max(0, Math.hypot(friend.s.x - t.x, friend.s.y - t.y) - 2) * 0.15;
        return v;
      };
      part.spot = book.pick(zone, (t) => seat.fits(t), cost) ?? book.pick(stage.back, (t) => t.walk <= R.walk[1], cost);
      return;
    }
    const cost = (t) => {
      let v = Math.abs(away ? away(t.x, t.y) - 2 : t.gap - want) * 1.2 + (away ? t.gap * 0.15 : 0) + Math.hypot(t.x - c.tileX, t.y - c.tileY) * 0.12;
      if (t.y < stage.box.y) v += 1.2; // yapının arkasında kalmasın
      for (const [, s] of others) if (Math.abs(s.x - t.x) <= 1 && Math.abs(s.y - t.y) <= 1) v += R.near * 0.5;
      for (const s of odds) if (Math.hypot(s.x - t.x, s.y - t.y) < R.oddsTiles) v += R.odds;
      if (friend) v += Math.max(0, Math.hypot(friend.s.x - t.x, friend.s.y - t.y) - 2) * 0.3;
      return v;
    };
    const fits = (t) => (away ? away(t.x, t.y) >= 2 : t.gap >= from);
    part.spot = book.pick(zone, fits, cost) ?? book.pick(stage.back, (t) => fits(t) && t.walk <= R.walk[1], cost) ?? book.pick(zone, (t) => inner || !away || away(t.x, t.y) >= 1, cost);
  }

  // ---------------------------------------------------------------------------------------------------------------- herkesin işi

  play(c, part, stage, run, tick) {
    c.hurry = R.hurry;
    c.prop = null;
    c.tool = null;
    const family = familyOf(run.k);
    c.starCrown = run.star?.id === c.id ? SCENE_STARS[family].crown : false;
    if (SCENES[run.k].big && family === 'blossom' && part.role !== 'still') c.flowerCrown = true;
    if (part.role === 'still') return this.stand(c, part, stage, null, SCENE_LABELS.any.still);
    if (STAGES[stage.info.act.stage].play?.(this, c, part, stage, run, tick)) return;
    if (stage.info.act.farewell && stage.info.t >= R.pairs.farewell && part.role !== 'sad') return this.stand(c, part, stage, part.bench ? 'sitclap' : 'wave', SCENE_LABELS.pairs.bye);
    if (part.role === 'kids') return this.playKid(c, part, stage);
    this.stand(c, part, stage, this.gestureFor(c, part, stage, run), this.labelFor(c, part, stage, run));
  }

  /** Karosuna yürür; varınca sahneye döner ve hareketini yapar. */
  stand(c, part, stage, gesture, label) {
    c.activityLabel = label;
    if (stage.seat && c.waypoints?.length > 8) c.hurry = R.run; // (54.0) uzaktan gelen koşar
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
    const held = HELD[gesture];
    if (held) c.prop = typeof held === 'string' ? held : held[familyOf(this.state.festivalScene.run.k)] ?? `flower${c.id % 3}`;
    const eye = part.look ?? stage.focus ?? stage;
    c.facing = FACE((eye.cx ?? eye.x) - c.x, (eye.cy ?? eye.y) - c.y);
    if (part.role === 'front' || part.role === 'decorate') if (Math.floor(gestureClock.t / GESTURE_SLOT_SECONDS + c.id * 0.61) % 3 === 0) c.facing = 'down'; // gelenlere döner
  }

  gestureFor(c, part, stage, run) {
    const { act, t } = stage.info;
    const { role } = part;
    if (role === 'grumpy' || role === 'sad') {
      if (act.contest && run.star && c.needs.fun >= R.joinFun) return 'clap';
      return role === 'grumpy' && c.needs.fun >= R.joinFun && t > 0.7 ? 'clap' : 'sulk'; // sonlara doğru ayağıyla değilse eliyle tempo tutar
    }
    if (role === 'tired') return null;
    if (role === 'table') return 'hold';
    if (act.contest && run.star) return 'cheer';
    if (role === 'edge' || role === 'bench') return 'clap';
    if (act.key === 'gather' && part.real < 2.2 && role === 'front') return 'adorn'; // gelir gelmez saçına çiçek takar
    return this.cycle(c, stage, role);
  }

  /** Rolün hareketleri sırayla (her biri birkaç saniye). */
  cycle(c, stage, role) {
    const { act } = stage.info;
    const list = (SCENE_GESTURES[act.key] ?? SCENE_GESTURES[act.stage])?.[role] ?? ['clap'];
    return list[Math.floor(gestureClock.t / GESTURE_SLOT_SECONDS + c.id * 0.37) % list.length];
  }

  labelFor(c, part, stage, run) {
    const { act } = stage.info;
    const set = SCENE_LABELS[act.key] ?? SCENE_LABELS[act.stage] ?? {};
    if (act.contest && run.star && !['sad', 'tired'].includes(part.role)) return run.star.id === c.id ? set.star : set.cheer.replace('{name}', run.star.n);
    if (part.role === 'table') return set.table ?? SCENE_LABELS.gather.table;
    return set[part.role] ?? SCENE_LABELS.any[part.role] ?? SCENE_LABELS.any.edge;
  }

  /** Çocuklar sahnenin çevresinde koşturur: her durakta bir sonraki yer sıradan gelir. */
  playKid(c, part, stage) {
    const { act } = stage.info;
    const set = (SCENE_GESTURES[act.key] ?? SCENE_GESTURES[act.stage]).kids;
    c.activityLabel = (SCENE_LABELS[act.key] ?? SCENE_LABELS[act.stage]).kids;
    c.hurry = R.race.speed;
    if (!part.spot || (!c.waypoints && gestureClock.t > part.until)) {
      part.hop = (part.hop ?? c.id) + 1;
      const ring = (stage.kidTiles?.(part.hop) ?? stage.zone.filter((t) => t.gap >= 1 && t.gap <= 7)).filter((t) => !stage.book.has(t.x, t.y));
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

  /** Sahnenin yerdeki parçaları (yalnızca çizim): yarışın sepeti, el ele tutuşma... */
  queueDraw(queue, sprites) {
    const stage = this.stage;
    const run = this.state.festivalScene?.run;
    if (!run || !stage) return;
    STAGES[stage.info.act.stage].draw?.(this, stage, run, queue, sprites);
    if (!SCENES[run.k].big) return;
    this.lamps.queueDraw(stage, queue, sprites);
    // (54.2) Kış panayırında kardan adam süslerin arasında değildir: sahnenin seçtiği yerde, sakinlerin yaptığı kadarıyla durur
    if (stage.info.act.stage === 'snowman' && stage.snowSpot && this.state.seasonFestival?.stage !== 'active') this.drawSnowman(stage.snowSpot, queue, sprites);
  }

  drawSnowman(spot, queue, sprites) {
    const at = this.snowStage();
    if (at.stage < 0) return;
    const sprite = sprites.decor('snowman', at);
    queue.addImage(spot.y * T + 14, sprite, Math.round(spot.x * T + 8 - sprite.width / 2), Math.round(spot.y * T + 16 - sprite.height));
  }

  /** (54.2) Kardan adamın görünen aşaması: { stage: -1..2, bare } ya da null (perdeli kış şenliği sürmüyor: eski saat kuralı geçerlidir). */
  snowStage() {
    const run = this.state.festivalScene?.run;
    if (!run || familyOf(run.k) !== 'lights') return null;
    const n = this.stage?.info.i > 0 ? 4 : run.snow ?? 0;
    return { stage: Math.min(2, n - 1), bare: n === 3 };
  }

  /** (54.0) Şenlik fenerlerinin ve elde taşınanların ışığı (var olan ışık listesine). */
  collectLights(out) {
    const run = this.state.festivalScene?.run;
    if (!run || !this.stage || !SCENES[run.k].big) return;
    this.lamps.collect(this, this.stage, out);
    STAGES[this.stage.info.act.stage].lights?.(this, this.stage, out);
  }

  /** (54.3) Sahnenin ortası (dünya pikseli; "İzle" kamerası buraya bakar) ya da null. */
  eye() {
    const { stage } = this;
    if (!stage || !this.state.festivalScene?.run) return null;
    const show = this.world.stall?.eye(); // (54.1) sürpriz sırasında kamera ona bakar
    if (show) return show;
    return this.lamps.middle(this, stage) ?? { x: ((stage.win.x0 + stage.win.x1 + 1) / 2) * T, y: ((stage.win.y0 + stage.win.y1 + 1) / 2) * T };
  }
}
