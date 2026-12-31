// (57) Sözün Ağırlığı: kararın dört adımını yürütür. Kurallar Echoes.js, yer EchoPlaces.js, çizim rendering/EchoProps.js, veri data/echo*.js.
//   1) 'dilemma:opened'   -> açık pencereye sakinlerin görüşleri yazılır (active.views; kayda pencereyle girer)
//   2) 'dilemma:resolved' -> dinlenenler sevinir, dinlenmeyenler kırılır; aynı gün sahnesi kurulur (kafile kasabanın girişinden yürüyerek gelir)
//   3) iz                 -> sahne bitince birkaç gün küçük çizim; bazılarında akşamüstü küçük bir an (yalnızca boş sakinlerle)
//   4) dönüş              -> vadesi gelince 11:00-17:00 arası haritada an + 'echo:returned' (hikâye kartı, günlük, Yıllık); bazıları ikinci seçim sorar
// Dışarıdan gelenler world.travelers'tadır: nüfusa, konuta, işe karışmaz. Sakinler yalnızca boşken (ya da iki işin arasında, kısa süre) katılır;
// yazılı bedeli enerji olan seferberlikte işteki de çağrılır. Uyku, yemek, tedavi bölünmez. Zar çekmez.
import { ECHO as R, ECHO_LOOKS, ECHO_TEXT, ECHO_NAMES, ECHO_SHORT } from '../data/echoes.js';
import { ACTIVITIES } from '../data/activities.js';
import { Character } from '../entities/Character.js';
import { isBedtime, isWorkHours } from '../ai/TraitProfile.js';
import { getSeason } from '../data/seasons.js';
import { SPECIAL_DEFAULTS } from '../data/echoKeep.js';
import { coverMap } from '../rendering/CoverMap.js';
import { getEchoSprite } from '../art/sprites/echoProps.js';
import { FACE } from './scenes/common.js';
import { isEligibleForMahalle, speedTier, isTownMahalleSilenced } from './Mahalle.js';
import { addMemory } from './MemorySystem.js';
import { recordLine } from './SpeechFilter.js';
import { removeTag } from './Chemistry.js';
import { freeBeds } from './TownStatus.js';
import { gateOf, targetsFor, footprint, findSpot } from './EchoPlaces.js';
import {
  isEchoDilemma, echoesOf, sceneOf, returnOf, pickViews, dueDay, blockedBy, townBusy, soupTarget, effectOf, askDef, varsOf, fillVars, returnText, returnLine,
  parentsOf, portraitFor, isSpent, keyOf,
} from './Echoes.js';

const T = 16;
const propWidth = (kind) => getEchoSprite(kind)?.width ?? 16;
const FACING = { '<': 'left', '>': 'right', '^': 'up', v: 'down' };
let nextGuestId = 900000; // yolcuların kimliği: sakin (küçük) ve gezgin konuk (-1) kimlikleriyle çakışmaz; kayda girmez

/** 'give:bread<' -> { gesture, prop, tool, sit, face } */
function parseAct(text) {
  const face = FACING[text.at(-1)] ?? null;
  const body = face ? text.slice(0, -1) : text;
  const [name, prop] = body.split(':');
  if (name === 'sit') return { sit: true, face };
  if (name === 'work') return { tool: prop, face };
  return { gesture: name, prop: prop ?? null, face };
}
const ACTS = new Map();
const actOf = (text) => { let a = ACTS.get(text); if (!a) ACTS.set(text, (a = parseAct(text))); return a; };

export class EchoSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   * @param {{ loyalty, behavior, population, mahalle, dilemmas: () => import('./DilemmaSystem.js').DilemmaSystem, townEvents }} services
   */
  constructor(game, world, { loyalty, behavior, population, mahalle, dilemmas, townEvents }, { attract = false } = {}) {
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    Object.assign(this, { loyalty, behavior, population, mahalle, dilemmas, townEvents, attract });
    this.scenes = []; // süren anlar (en çok bir karar anı ve bir akşamüstü anı)
    this.traces = []; // haritadaki izler (kayıttaki kararlardan yeniden kurulur)
    this.dailyDone = new Set(); // bugün küçük anı oynanan kararlar
    this.joinAt = 0;
    this.sceneSeq = 1;
    this.log = []; // ölçüm ve oyun günlüğü (kaydedilmez)
    this.heard = { fell: [], kind: [], recruit: null };
    world.travelers = [];
    this.unsubscribers = [];
    if (attract) return;
    const on = (name, fn) => this.unsubscribers.push(game.events.on(name, fn));
    on('dilemma:opened', ({ active } = {}) => this.onOpened(active));
    on('dilemma:recruited', ({ character }) => (this.heard.recruit = character?.id ?? null));
    on('health:fellIll', ({ character }) => this.heard.fell.push(character?.id));
    on('loyalty:delta', ({ character, delta, reason }) => { if (reason === 'dilemma:bumperHarvest' && delta > 0) this.heard.kind.push(character.id); });
    on('dilemma:resolved', (p) => this.onResolved(p));
    on('echo:chosen', (p) => this.onAnswered(p));
    on('storm:struck', ({ kind, damaged } = {}) => this.onStruck(kind, damaged ?? []));
    on('time:newDay', () => this.onNewDay());
    on('time:hour', (hour) => this.onHour(hour));
    on('festival:started', ({ festival, fair } = {}) => this.onFestival(Boolean(festival || fair)));
    for (const name of ['crisis:fireStarted', 'revolt:started', 'rally:rung']) on(name, () => this.scenes.slice().forEach((s) => this.releaseFolk(s)));
    on('building:placed', () => this.onGround());
    on('map:parcelOpened', () => (this.gate = null));
    on('building:removed', () => { this.gate = null; this.buildTraces(); });
    on('building:moved', () => { this.gate = null; this.buildTraces(); });
    on('population:left', ({ character } = {}) => this.drop(character?.id));
    on('population:dying', ({ character } = {}) => this.drop(character?.id));
    this.resume();
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
    this.scenes = [];
    this.world.travelers = [];
  }

  get store() {
    return (this.state.echoes ??= { q: [] });
  }

  /** Açılışta: yarım kalan katılım temizlenir, izler ve (bitmediyse) süren an yerinden sürer. */
  resume() {
    for (const c of this.world.characters) if (String(c.task?.mahalleId ?? '').startsWith('echo')) { c.task = null; c.gesture = c.prop = c.tool = null; c._inMahalle = null; }
    this.buildTraces();
    const live = this.state.echoes?.live;
    if (!live) return;
    const echo = this.state.echoes.q[live.i];
    delete this.state.echoes.live;
    if (!echo || live.e - this.state.totalMinutes < 20) return;
    const def = live.b ? returnOf(echo)?.scene : sceneOf(echo);
    if (def) this.start(echo, live.b ? 'back' : 'day', def, { at: live.b ? echo.p2 : echo.p, until: live.e, inPlace: true });
  }

  // ---------------------------------------------------------------------------------------------------------------- 1) görüşler

  onOpened(active) {
    if (!active || active.kind || !isEchoDilemma(active.id)) return;
    this.heard = { fell: [], kind: [], recruit: null };
    if (active.views) { // kayıttan açılan pencere: ayrılmış olan konuşmaz
      active.views = active.views.filter((v) => v && this.world.getCharacter(v.id) && typeof v.t === 'string');
      if (active.views.length) return;
    }
    active.views = pickViews(this.state, active, active.options ?? []);
  }

  // ---------------------------------------------------------------------------------------------------------------- 2) karar

  onResolved(p) {
    if (!isEchoDilemma(p.id)) return;
    const { state, heard } = this;
    const day = state.time.day;
    const echo = { k: p.id, o: p.option.id, d: day, u: dueDay(p.id, p.option.id, day) };
    const [who, who2] = (p.targetIds ?? []).map((id) => this.world.getCharacter(id));
    if (who) echo.w = who.id;
    if (who2) echo.w2 = who2.id;
    if (heard.recruit !== null && echo.o === 'recruit') echo.w = heard.recruit;
    if (echo.k === 'bumperHarvest' && echo.o === 'give' && heard.kind.length) echo.w = heard.kind[0];
    const names = [this.world.getCharacter(echo.w)?.name ?? null, this.world.getCharacter(echo.w2)?.name ?? null];
    if (echo.o === 'dogs') names[2] = state.animals.find((a) => a.kind === 'dog')?.name ?? null;
    if (names.some(Boolean)) echo.n = names;
    if (echo.o === 'release' && who) echo.m = portraitFor(who);
    const homes = (ids) => [...new Set(ids.map((id) => this.world.getCharacter(id)?.homeId).filter((x) => Number.isInteger(x)))].slice(0, 3);
    if (echo.o === 'ignore' && echo.k === 'plagueRumor') echo.b = homes(heard.fell);
    if (echo.o === 'give' && echo.k === 'bumperHarvest') echo.b = homes(heard.kind);
    this.hear(p, echo);
    this.store.q = [...this.store.q.filter((e) => !isSpent(e, day)), echo];
    while (this.store.q.length > R.maxItems) this.store.q.splice(Math.max(0, this.store.q.findIndex((e) => Number.isFinite(e.r))), 1);
    const scene = this.start(echo, 'day', sceneOf(echo));
    if (scene) p.place = { x: scene.x, y: scene.y };
    this.events.emit('echo:started', { echo, scene });
  }

  /** Görüşü sorulanlar: dinlenen sevinir, dinlenmeyen biraz kırılır (yalnızca onlar). Karşılanamayan dileği olan kırılmaz. */
  hear(p, echo) {
    const v = [];
    for (const view of p.views ?? []) {
      const c = this.world.getCharacter(view.id);
      if (!c || (view.n && view.o !== echo.o)) continue;
      const ok = view.o === echo.o;
      v.push([c.id, ok ? 1 : -1]);
      this.loyalty?.adjust(c, ok ? R.views.pleased : R.views.hurt, `echo:${ok ? 'heard' : 'ignored'}`);
      addMemory(this.state, c, ok ? ECHO_TEXT.listened(p.title) : ECHO_TEXT.ignored(p.title), ok ? 'heart' : 'sulk', { kind: 'town', fond: ok });
      if (c.visible && !c.isSleeping) c.showBubble(ok ? 'heart' : 'sulk', 3);
    }
    if (v.length) echo.v = v;
  }

  /** Fırtına ya da kurtlar vurdu: hazırlıksız kararın izi ve dönüşü sonuca göre değişir. */
  onStruck(kind, damaged) {
    const echo = [...echoesOf(this.state)].reverse().find((e) => e.k === kind);
    if (!echo || Number.isFinite(echo.r) || !damaged.length) return;
    echo.h = 1;
    echo.hd = this.state.time.day;
    const b = damaged[0];
    if (sceneOf(echo).trace.hurt) echo.p = [b.tileX + Math.floor(b.definition.size.w / 2), b.tileY + b.definition.size.h];
    this.buildTraces();
  }

  // ---------------------------------------------------------------------------------------------------------------- takvim

  onNewDay() {
    this.dailyDone.clear();
    const { echoes } = this.state;
    if (echoes) {
      const day = this.state.time.day;
      for (const e of echoes.q) if (!Number.isFinite(e.r) && day > e.d + R.back.max) this.cancel(e, 'süre doldu');
      const live = this.scenes.find((s) => s.kind !== 'daily')?.echo;
      echoes.q = echoes.q.filter((e) => e === live || !isSpent(e, day));
    }
    this.buildTraces();
  }

  onHour(hour) {
    if (hour >= R.back.hours[0] && hour <= R.back.hours[1]) this.tryReturn(hour);
    if (hour >= R.daily.hour && hour < R.daily.until) this.tryDaily();
  }

  /** Bugün karar penceresi açıldı mı? (dönüş ertesi güne kalır) */
  decidedToday() {
    const day = this.state.time.day;
    return Object.values(this.state.dilemma?.history ?? {}).includes(day) || echoesOf(this.state).some((e) => e.d === day) || this.arcDay === day;
  }

  waiting() {
    const day = this.state.time.day;
    return echoesOf(this.state).filter((e) => !Number.isFinite(e.r) && e.u <= day && day >= e.d + R.back.min).sort((a, b) => a.u - b.u || a.d - b.d);
  }

  tryReturn(hour, festival = false) {
    const { state } = this;
    const day = state.time.day;
    if (state.echoes?.day === day || this.scenes.some((s) => s.kind !== 'daily') || !echoesOf(state).length) return false;
    if (this.decidedToday() || townBusy(state)) return false;
    for (const e of this.waiting()) {
      const def = returnOf(e);
      if (def.on === 'festival' && !festival && !(day >= e.d + R.back.festivalLast && hour >= 16)) continue; // ozanlar akşam şenliğini bekler
      if (festival && def.on !== 'festival') continue;
      if (def.late && hour < R.back.lateFrom) continue; // yolcu mesai bitmeden yola çıkar; konusu çalışan komşular mesai bitince gelir
      if (def.late && day < Math.min(e.u + R.back.festivalWait, e.d + R.back.max - 2) && this.townEvents?.festivalVenue()) continue; // bu akşam şenlik var: herkes halaya koşar, sofra yarına kalır
      const why = blockedBy(state, this.world, e);
      if (why) {
        this.cancel(e, why);
        continue;
      }
      if (def.need?.includes('soupFor')) { const c = soupTarget(state, e); e.w2 = c.id; e.n = [e.n?.[0] ?? null, c.name]; }
      return Boolean(this.start(e, 'back', festival || def.on !== 'festival' ? def.scene : { ...def.scene, at: 'plaza' }));
    }
    return false;
  }

  /** Sıradan akşam şenliği: ozanlar türküyü orada söyler. */
  onFestival(big) {
    if (!big) this.tryReturn(this.state.time.hour, true);
  }

  cancel(echo, why) {
    echo.r = this.state.time.day;
    echo.x = why.slice(0, 12);
    this.log.push({ t: 'cancel', k: echo.k, o: echo.o, d: echo.d, day: echo.r, why });
    this.events.emit('echo:cancelled', { echo, why });
  }

  // ---------------------------------------------------------------------------------------------------------------- 4) dönüş

  /** Dönüş anı başladı: ikinci seçim sorulur ya da küçük etki uygulanır ve kart çıkar. Bir kez. */
  fire(scene) {
    const { echo } = scene;
    if (Number.isFinite(echo.r)) return;
    const why = blockedBy(this.state, this.world, echo);
    if (why) {
      this.cancel(echo, why);
      this.leave(scene);
      return;
    }
    echo.r = this.state.time.day;
    this.store.day = echo.r;
    echo.p2 = [scene.x, scene.y];
    const def = returnOf(echo);
    const place = { x: scene.x, y: scene.y };
    if (def.ask && this.dilemmas().openEcho(echo)) {
      this.log.push({ t: 'ask', k: echo.k, o: echo.o, d: echo.d, day: echo.r });
      return;
    }
    this.applyFx(echo, (echo.h && def.hurtFx) || def.fx);
    this.tell(echo, null, place);
  }

  applyFx(echo, fx = {}) {
    const who = this.world.getCharacter(echo.w);
    const who2 = this.world.getCharacter(echo.w2);
    this.dilemmas().apply('echo', effectOf(fx), { who, who2 }, true);
    if (fx.youth) for (const c of this.state.characters.filter((x) => x.lifeStage === 'youth' && x.id !== echo.w)) this.loyalty?.adjust(c, fx.youth, 'echo:gift');
  }

  /** Hikâye kartı, günlük ve Yıllık için tek olay. result: ikinci seçimin sonucu. */
  tell(echo, result, place) {
    const text = returnText(this.state, echo, result);
    const line = returnLine(this.state, echo, result);
    if (!text) return;
    const people = [echo.w, echo.w2].map((id) => this.world.getCharacter(id)).filter(Boolean);
    this.log.push({ t: 'back', k: echo.k, o: echo.o, d: echo.d, day: echo.r, y: echo.y ?? null, text });
    this.events.emit('echo:returned', { echo, name: ECHO_NAMES[echo.k], text, line, short: fillVars(ECHO_SHORT[keyOf(echo)], varsOf(this.state, echo)), people, place });
  }

  /** İkinci seçim yapıldı (bedeli ve etkisi DilemmaSystem'de uygulandı). */
  onAnswered({ id, option }) {
    const echo = echoesOf(this.state).find((e) => keyOf(e) === id && Number.isFinite(e.r));
    if (!echo || echo.y) return;
    echo.y = option.id;
    if (option.act === 'home') this.bringBack(echo);
    if (option.act === 'mend') { const c = this.world.getCharacter(echo.w2); if (echo.k === 'neighborFeud' && c) removeTag(c, echo.w, 'resentful'); }
    const place = echo.p2 ? { x: echo.p2[0], y: echo.p2[1] } : null;
    this.tell(echo, option.result, place);
    this.buildTraces();
  }

  /** Şehre giden usta döner: aynı ad, yüz, huy ve en iyi iki mesleğiyle; boş yatağa yerleşir. */
  bringBack(echo) {
    const m = echo.m;
    if (!m || freeBeds(this.state).open <= 0) return null;
    const c = this.population.spawnNewcomer(0, { name: m.n, age: m.g, traits: [...m.t], appearance: { ...m.a } });
    if (!c) return null;
    for (const [k, v] of m.s) c.skills[k] = v;
    delete echo.m;
    echo.w = c.id;
    return c;
  }

  // ---------------------------------------------------------------------------------------------------------------- sahne: kuruluş

  gateway() {
    return (this.gate ??= gateOf(this.world));
  }

  /** Karoyu başka bir an ya da mahalle sahnesi tutuyor mu? */
  taken(own = null) {
    const set = new Set();
    for (const s of this.scenes) if (s !== own) for (const [x, y] of s.tiles) set.add(`${x},${y}`);
    for (const s of this.mahalle?.active ?? []) for (const m of s.members) if (m.spot) set.add(`${m.spot.x},${m.spot.y}`);
    return (x, y) => set.has(`${x},${y}`);
  }

  placeOf(echo, def, at = def.at) {
    const { state, world } = this;
    const who = world.getCharacter(echo.w);
    const festival = state.currentFestival?.day === state.time.day || state.seasonFestival?.stage === 'active' || state.seasonFestival?.stage === 'announced' || getSeason(state.time.day).dayOfSeason === getSeason(state.time.day).daysInSeason;
    const ctx = {
      gate: this.gateway(), who, who2: world.getCharacter(echo.w2), sick: state.characters.find((c) => c.illness && c.homeId !== null) ?? null,
      work: who?.task?.workBuildingId ?? null, venue: world.getBuilding(state.events.festival.venueId), busyPlaza: festival,
    };
    return targetsFor(world, at, ctx);
  }

  start(echo, kind, def, { at = null, until = null, inPlace = false } = {}) {
    if (!def) return null;
    const { state, world } = this;
    const now = state.totalMinutes;
    const need = footprint(def, propWidth);
    const targets = at ? [{ x: at[0], y: at[1] }] : this.placeOf(echo, def);
    const spot = findSpot(world, targets, need, { day: state.time.day, blocked: this.taken(), radius: at ? 1 : R.scene.radius });
    if (!spot) return null;
    const id = `echo${this.sceneSeq++}`;
    const till = def.till ? Math.floor(now / 1440) * 1440 + def.till * 60 : null;
    const scene = {
      id, echo, kind, def, x: spot.x, y: spot.y, seen: spot.seen, phase: 'come', born: now, playAt: null, endAt: until, till,
      guests: [], folk: (def.folk ?? []).map((f, i) => ({ ...f, i, c: null, m: null, since: 0 })), tiles: need.must.concat(need.nice).map(([x, y]) => [spot.x + x, spot.y + y]).filter(([x, y]) => world.map.isWalkable(x, y)),
      props: (def.props ?? []).map(([name, x, y]) => ({ kind: name, x: (spot.x + x) * T + 8, y: (spot.y + y) * T + 14 })), lines: [], say: 0, turn: 0, wait: 0, speaking: null, joined: new Set(), vis: { n: 0, ok: 0 },
    };
    // İz ve kayıt: aynı gün anının yeri kararın yeridir; dönüşünki ayrı yazılır
    if (kind === 'day') echo.p = [spot.x, spot.y];
    if (kind === 'back') echo.p2 = [spot.x, spot.y];
    this.spawnGuests(scene, inPlace);
    this.placeSpecials(scene, inPlace);
    this.scenes.push(scene);
    this.syncTravelers();
    if (kind !== 'daily') this.store.live = { i: this.store.q.indexOf(echo), b: kind === 'back' ? 1 : 0, e: Math.floor(until ?? till ?? now + (def.h ?? 2) * 60 + R.scene.arriveMax) };
    if (inPlace || !scene.guests.length && kind !== 'day' && kind !== 'daily') this.play(scene);
    if (kind === 'day') this.buildTraces();
    return scene;
  }

  spawnGuests(scene, inPlace) {
    const { world } = this;
    const gate = this.gateway();
    const list = scene.def.guests ?? [];
    list.forEach((g, i) => {
      const look = ECHO_LOOKS[g.l];
      const real = Math.random; // Character kurucusu nefes ve balon zamanı için zar çeker: sakinlerin üreteci kaymasın
      Math.random = () => 0.37 + (i % 5) * 0.11;
      let c;
      try { c = new Character({ id: nextGuestId++, name: look.name, age: look.age, traits: [], appearance: look.app, x: 0, y: 0, growsUpAt: look.child ? 1e9 : null, lifeStage: look.age >= 65 ? 'elder' : null }); } finally { Math.random = real; }
      c.role = 'traveler';
      c.isTraveler = true;
      const tile = { x: scene.x + g.s[0], y: scene.y + g.s[1] };
      const m = { goal: null, stuck: 0, spot: tile, arrived: false };
      const guest = { ...g, c, m, cart: null, i };
      const goal = world.standPoint(tile.x, tile.y);
      const path = !inPlace && gate ? world.findPath(gate.entry, tile) : null;
      if (path && path.length > 1) {
        // Kafile tek sıra yürür; çok uzak kenardan gelen, yolun son 46 karosuna girerken görünür
        const from = Math.max(0, path.length - 46);
        const step = Math.min(path.length - 1, from + Math.max(0, (list.length - 1 - i) * 2));
        Object.assign(c, world.standPoint(path[step].x, path[step].y));
        c.hurry = 1.35;
      } else {
        Object.assign(c, goal);
        m.arrived = true;
      }
      if (g.pull) guest.cart = { kind: g.pull, x: c.x - 22, y: c.y, left: false };
      if (m.arrived && guest.cart) Object.assign(guest.cart, this.parkOf(scene, g));
      scene.guests.push(guest);
    });
  }

  parkOf(scene, g) {
    return { x: (scene.x + g.park[0]) * T, y: (scene.y + g.park[1]) * T + 13, left: true };
  }

  syncTravelers() {
    this.world.travelers = this.scenes.flatMap((s) => s.guests.map((g) => g.c));
  }

  /** Kayıp çocuk, nöbetçi köpek ve seferberlik: sahnenin baştan belli oyuncuları. */
  placeSpecials(scene, inPlace) {
    const { echo, def } = scene;
    const { world } = this;
    if (echo.k === 'lostChild' && scene.kind === 'day') {
      const kid = world.getCharacter(echo.w);
      if (kid && !kid.away) {
        const slot = scene.folk.find((f) => f.r === 'who');
        const far = def.late && !inPlace ? this.lateStart(scene) : null;
        this.claim(scene, slot, kid, true);
        Object.assign(kid, world.standPoint(far?.x ?? scene.x + slot.s[0], far?.y ?? scene.y + slot.s[1]));
      }
    }
    if (def.dog) {
      const dog = this.state.animals.find((a) => a.kind === 'dog' && (!echo.n?.[2] || a.name === echo.n[2]));
      if (dog && !dog._mahalleId) {
        dog._mahalleId = scene.id;
        dog.clearPath?.();
        scene.dog = { a: dog, x: (scene.x + def.dog[0]) * T + 8, y: (scene.y + def.dog[1]) * T + 12 };
      }
    }
  }

  /** "Sabahı bekle": çocuk ormanın kıyısından eve kendi yürür. */
  lateStart(scene) {
    const t = targetsFor(this.world, 'forest', { gate: this.gateway() })[0];
    const path = t ? this.world.findPath(t, { x: scene.x, y: scene.y }) : null;
    return path?.length ? path[Math.max(0, path.length - 34)] : null;
  }

  // ---------------------------------------------------------------------------------------------------------------- sahne: katılım

  roleOf(scene, r) {
    const { echo } = scene;
    const { world, state } = this;
    if (r === 'who') return world.getCharacter(echo.w);
    if (r === 'who2') return world.getCharacter(echo.w2);
    if (r === 'parentA' || r === 'parentB') return parentsOf(state, world.getCharacter(echo.w))[r === 'parentA' ? 0 : 1] ?? null;
    if (r === 'seeker') return world.getCharacter(echo.w2);
    return null;
  }

  /** Sakin bu ana çağrılabilir mi? named: konunun kişisi (iki işin arasında da gelir) · muster: seferberlik (işteki de gelir). */
  mayJoin(c, hour, { named = false, muster = false } = {}) {
    if (!c || c.role || c.away || c.emigrating || c.isSleeping || c.illness || c.isInjured || c.mood?.grief || c.newcomer || c.relocating || c.carrying) return false;
    if (c._inMahalle || c._inTalk || c.sentence?.exile || c.crimePlan) return false;
    if (isBedtime(c.profile, hour) || c.needs.hunger < (c.profile.thresholds?.hunger ?? 35) + 4 || c.needs.energy < (muster ? 12 : (c.profile.thresholds?.energy ?? 22) + 4)) return false;
    const kind = c.task ? ACTIVITIES[c.task.activity]?.kind : 'idle';
    if (muster) return c.visible && ['work', 'leisure', 'social', 'idle'].includes(kind) && !c.task?.dateWithId && !c.task?.fireId;
    if (named) return kind === 'idle' || ((kind === 'leisure' || kind === 'social') && c.visible && !['grieve', 'memorial', 'lecture', 'school'].includes(c.task?.activity));
    return false;
  }

  claim(scene, slot, c, force = false) {
    if (force || c.task || c.insideBuildingId) this.behavior.endTask(c);
    this.behavior.leaveBuilding(c);
    c.visible = true;
    c.pose = 'stand';
    c.hurry = 1.35;
    c.task = { activity: 'mahalle', phase: 'perform', elapsed: 0, duration: 900, mahalleId: scene.id, mahalleKey: 'echo' };
    c._inMahalle = scene.id;
    c.activityLabel = ECHO_TEXT.joining;
    slot.c = c;
    slot.since = this.state.totalMinutes;
    slot.m = { goal: null, stuck: 0, arrived: false };
    slot.busy = isWorkHours(this.state.time.hour) && !c.isChild && !c.retired;
    scene.joined.add(c.id);
  }

  free(slot) {
    const { c } = slot;
    slot.c = null;
    slot.done = true;
    if (!c || !c._inMahalle) return;
    c._inMahalle = null;
    if (c.speech?.mahalle) c.speech = null;
    if (String(c.task?.mahalleId ?? '').startsWith('echo')) this.behavior.endTask(c);
  }

  releaseFolk(scene) {
    for (const slot of scene.folk) if (slot.c) this.free(slot);
  }

  /** Yapı kuruldu: yollar yeniden hesaplanır; anın üstüne kurulduysa an nazikçe dağılır. */
  onGround() {
    this.gate = null;
    for (const s of this.scenes.slice()) {
      for (const r of [...s.guests, ...s.folk]) if (r.c && r.m) { r.m.goal = null; if (!r.m.arrived) r.c.clearPath(); }
      if (s.phase !== 'go' && s.tiles.some(([x, y]) => this.world.map.inBounds(x, y) && this.world.map.getOccupant(x, y) !== 0 && !this.world.map.isWalkable(x, y)) && !s.blocked) { s.blocked = true; if (s.kind === 'back' && !Number.isFinite(s.echo.r)) this.fire(s); this.leave(s); }
    }
  }

  drop(id) {
    if (!Number.isInteger(id)) return;
    for (const s of this.scenes) for (const slot of s.folk) if (slot.c?.id === id) { slot.c._inMahalle = null; slot.c = null; }
    this.buildTraces();
  }

  /** Boş yerlere uygun sakin arar (kuralla: önce adı belli olanlar, sonra en yakın boş sakin). */
  recruit(scene) {
    const { state, world } = this;
    const hour = state.time.hour + state.time.minute / 60;
    const { def, echo } = scene;
    const silent = isTownMahalleSilenced(state) && def.at !== 'show';
    if (silent) return;
    const now = state.totalMinutes;
    const muster = def.muster && scene.kind === 'day' && now - scene.born < 60;
    const daily = scene.kind === 'daily';
    let calls = scene.folk.filter((f) => f.called).length;
    for (const slot of scene.folk) {
      if (slot.c || slot.done) continue;
      if (slot.r && slot.r !== 'seeker') {
        const c = this.roleOf(scene, slot.r);
        if (c && !scene.joined.has(c.id) && this.mayJoin(c, hour, { named: true, muster })) this.claim(scene, slot, c);
        continue;
      }
      const wantKid = slot.f === 'kid' && state.characters.some((c) => c.isChild && !c.away);
      const taken = new Set([echo.w, echo.w2]);
      const spot = { x: scene.x + slot.s[0], y: scene.y + slot.s[1] };
      const free = world.characters.filter((c) => !scene.joined.has(c.id) && (slot.r === 'seeker' ? true : !taken.has(c.id)) && (wantKid ? c.isChild : !c.isChild) && isEligibleForMahalle(state, c, hour, daily ? 40 : R.scene.joinFree, 0));
      let pool = free;
      if (slot.r === 'seeker' && Number.isInteger(echo.w2)) { const c = world.getCharacter(echo.w2); pool = c && !scene.joined.has(c.id) && (free.includes(c) || this.mayJoin(c, hour, { named: true })) ? [c] : []; }
      if (!pool.length && muster && calls < (def.musterMax ?? 8)) pool = world.characters.filter((c) => !c.isChild && !scene.joined.has(c.id) && !taken.has(c.id) && this.mayJoin(c, hour, { muster: true }));
      const c = pool.sort((a, b) => Math.hypot(a.tileX - spot.x, a.tileY - spot.y) - Math.hypot(b.tileX - spot.x, b.tileY - spot.y) || a.id - b.id).find((x) => Math.hypot(x.tileX - spot.x, x.tileY - spot.y) <= 40);
      if (!c) continue;
      if (!free.includes(c) && muster) { slot.called = true; calls++; }
      this.claim(scene, slot, c);
      if (slot.r === 'seeker' && echo.w2 === undefined) { echo.w2 = c.id; echo.n = [echo.n?.[0] ?? null, c.name]; }
    }
  }

  // ---------------------------------------------------------------------------------------------------------------- sahne: yürütme

  update(tick) {
    if (!this.scenes.length || this.attract) return;
    if (!(tick.gameMinutes > 0)) return;
    for (const scene of this.scenes.slice()) this.step(scene, tick);
  }

  play(scene) {
    const now = this.state.totalMinutes;
    scene.phase = 'play';
    scene.playAt = now;
    for (const f of scene.folk) f.since = now;
    if (scene.endAt === null) {
      const long = scene.def.brief ? 80 : R.scene.minPlay;
      scene.endAt = scene.kind === 'daily' ? now + R.daily.play : scene.till ? Math.max(now + long, scene.till) : now + (scene.def.folk?.some((f) => f.r && f.r !== 'seeker') && scene.kind === 'back' ? Math.min(scene.def.h, R.scene.stayNamed / 60) : scene.def.h ?? 2) * 60;
      if (scene.def.brief) scene.endAt = now + long;
    }
    if (scene.kind !== 'daily' && this.store.live) this.store.live.e = Math.floor(scene.endAt);
    if (scene.kind === 'back') this.fire(scene);
  }

  step(scene, tick) {
    const now = this.state.totalMinutes;
    if (now >= this.joinAt || scene.fresh !== false) {
      scene.fresh = false;
      this.joinAt = now + R.scene.joinEvery;
      if (scene.phase !== 'go') this.recruit(scene);
      this.checkFolk(scene, now);
    } else if (scene.phase !== 'go' && scene.folk.some((f) => f.r && !f.c && !f.done)) this.catchNamed(scene);
    if (scene.dog) this.moveDog(scene, tick);

    let home = 0; // yerine varan
    for (const g of scene.guests) {
      if (scene.phase === 'go') this.walkOut(scene, g);
      else if (!g.m.arrived) {
        g.c.hurry = 1.35;
        g.m.arrived = this.mahalle.walkToTile(g.c, g.m, g.m.spot);
        if (g.m.arrived && g.up) { g.c.y -= g.up; g.c.x = g.m.spot.x * T + 8; }
      }
      if (g.m.arrived) home++;
      if (g.cart) this.pullCart(scene, g, tick);
    }
    let folk = 0;
    for (const f of scene.folk) {
      if (!f.c) continue;
      if (f.c._inMahalle !== scene.id || f.c.task?.mahalleId !== scene.id) { // acil ihtiyaç, şenlik ya da başka bir görev aldı
        if (f.c._inMahalle === scene.id) f.c._inMahalle = null;
        f.c = null;
        f.done = true;
        continue;
      }
      f.m.arrived = this.mahalle.walkToTile(f.c, f.m, { x: scene.x + f.s[0], y: scene.y + f.s[1] });
      if (f.m.arrived) folk++;
    }

    if (scene.phase === 'come') {
      const ready = scene.guests.length ? home === scene.guests.length : folk >= Math.min(2, scene.def.need ?? 2);
      const waited = now - scene.born;
      // Konunun kişileri olmadan başlamaz (işlerinin arası beklenir), ama sonsuza dek de beklemez
      const missing = scene.kind !== 'daily' && waited < (scene.guests.length ? R.scene.waitNamed : R.scene.waitPair) && scene.folk.some((f) => f.r && f.r !== 'seeker' && !f.soft && !f.done && !f.m?.arrived && this.roleOf(scene, f.r));
      if ((ready && !missing) || waited >= (scene.kind === 'daily' ? 60 : scene.guests.length ? R.scene.arriveMax : R.scene.waitPair)) {
        if (scene.kind === 'daily' && folk < scene.def.need) { this.finish(scene); return; }
        this.play(scene);
      }
    }
    if (scene.phase === 'play') {
      const p = Math.min(0.999, (now - scene.playAt) / Math.max(1, scene.endAt - scene.playAt));
      for (const g of scene.guests) if (g.m.arrived) this.act(scene, g, g.c, p);
      for (const f of scene.folk) if (f.c && f.m.arrived) { f.c.activityLabel = ECHO_TEXT.joined; this.act(scene, f, f.c, p); }
      this.speak(scene, tick, p);
      this.measure(scene, now);
      if (now >= scene.endAt) this.leave(scene);
      return;
    }
    // Yürürken selam: beklerken yerine varanlar gelenlere bakar
    for (const f of scene.folk) if (f.c && f.m.arrived && scene.phase === 'come') { f.c.pose = 'gather'; f.c.facing = f.s[0] <= 0 ? 'right' : 'left'; f.c.gesture = scene.def.guests?.length ? 'wave' : 'think'; }
    if (scene.phase === 'go' && scene.guests.every((g) => g.gone)) this.finish(scene);
  }

  /** Adı belli oyuncu iki işin arasında yakalanır (her adımda bakılır; işi bölünmez). */
  catchNamed(scene) {
    const hour = this.state.time.hour + this.state.time.minute / 60;
    for (const slot of scene.folk) {
      if (!slot.r || slot.c || slot.done || slot.r === 'seeker') continue;
      const c = this.roleOf(scene, slot.r);
      if (c && !c.task && !scene.joined.has(c.id) && this.mayJoin(c, hour, { named: true })) this.claim(scene, slot, c);
    }
  }

  /** Vakti dolan sakin kalkar: işteki en çok R.scene.stayNamed, seferberlikteki 120 dakika kalır; acıkan ve uykusu gelen hemen gider. */
  checkFolk(scene, now) {
    const hour = this.state.time.hour + this.state.time.minute / 60;
    for (const slot of scene.folk) {
      const { c } = slot;
      if (!c) continue;
      const stay = slot.called ? 120 : R.scene.stayNamed;
      const named = Boolean(slot.r) || slot.called;
      const out = named
        ? (slot.busy && scene.phase !== 'come' && now - slot.since > stay) || c.needs.hunger < (c.profile.thresholds?.hunger ?? 35) || isBedtime(c.profile, hour)
        : (isWorkHours(hour) && !c.isChild && !c.retired && Boolean(c.workplaceId)) || c.needs.hunger < (c.profile.thresholds?.hunger ?? 35) || isBedtime(c.profile, hour);
      if (out) this.free(slot);
    }
  }

  act(scene, role, c, p) {
    const a = actOf(role.a[Math.min(role.a.length - 1, Math.floor(p * role.a.length))]);
    const dx = scene.x * T + 8 - c.x;
    const dy = scene.y * T + 10 - c.y;
    c.pose = a.sit ? 'sit' : a.tool ? 'work' : 'gather';
    c.tool = a.tool ?? null;
    c.gesture = a.sit || a.tool ? null : a.gesture;
    c.prop = a.prop ?? null;
    c.facing = a.face ?? (Math.hypot(dx, dy) < 6 ? 'down' : FACE(dx, dy));
  }

  pullCart(scene, g, tick) {
    const { cart, c } = g;
    if (g.m.arrived && scene.phase !== 'go') {
      const to = this.parkOf(scene, g);
      const d = Math.hypot(to.x - cart.x, to.y - cart.y);
      const s = Math.min(d, tick.simDt * 40);
      if (d > 0.5) { cart.x += ((to.x - cart.x) / d) * s; cart.y += ((to.y - cart.y) / d) * s; }
      return;
    }
    const left = c.facing === 'left' ? true : c.facing === 'right' ? false : cart.left;
    const to = { x: c.x + (left ? 21 : -21), y: c.y + 2 };
    const k = 1 - Math.exp(-tick.simDt * 5);
    cart.x += (to.x - cart.x) * k;
    cart.y += (to.y - cart.y) * k;
    cart.left = left;
  }

  moveDog(scene, tick) {
    const { a, x, y } = scene.dog;
    const d = Math.hypot(x - a.x, y - a.y);
    const s = tick.simDt * 46;
    if (d <= s) { a.x = x; a.y = y; a.pose = 'sit'; return; }
    a.x += ((x - a.x) / d) * s;
    a.y += ((y - a.y) / d) * s;
    a.pose = 'walk';
    if (Math.abs(x - a.x) > 0.4) a.facing = x < a.x ? 'left' : 'right';
  }

  /** Sırayla konuşma: her karşılıklı söz, konuşanların hepsi yerindeyse söylenir; yoksa sırası geçince atlanır. */
  speak(scene, tick, p) {
    const list = scene.def.say ?? [];
    if (scene.speaking) {
      if (scene.speaking.speech?.mahalle === scene.id) return;
      scene.speaking = null;
      scene.wait = R.scene.gap[speedTier(this.state.time.speed)] ?? 0.5;
    }
    scene.wait -= tick.dtSeconds;
    if (scene.wait > 0 || scene.say >= list.length) return;
    const n = list.length;
    if (scene.turn === 0 && p < scene.say / n - 0.02) return;
    const talk = list[scene.say];
    const who = (key) => (key[0] === 'g' ? scene.guests[key[1]]?.m.arrived && scene.guests[key[1]].c : scene.folk[key[1]]?.m?.arrived && scene.folk[key[1]].c) || null;
    if (scene.turn === 0 && !talk.every(([key]) => who(key))) {
      if (p > (scene.say + 0.8) / n) { scene.say++; }
      return;
    }
    const [key, raw] = talk[scene.turn];
    const c = who(key);
    const text = c ? fillVars(raw, varsOf(this.state, scene.echo)) : null;
    if (text && text.length <= R.speechChars) {
      c.speech = { text, at: -1, duration: R.scene.speech[speedTier(this.state.time.speed)] ?? 2.4, scene: true, mahalle: scene.id };
      scene.speaking = c;
      scene.lines.push({ who: c.name, key, text });
      if (!c.isTraveler) recordLine(this.state, c, text);
    }
    if (++scene.turn >= talk.length) { scene.turn = 0; scene.say++; }
  }

  /** Görünürlük ölçümü: oyun ortasında bir kez, insanların ve eşyaların durduğu karolar (CoverMap). */
  measure(scene, now) {
    if (scene.measured || now < (scene.playAt + scene.endAt) / 2) return;
    scene.measured = true;
    const tiles = [...scene.guests.map((g) => g.m.spot), ...scene.folk.filter((f) => f.c && f.m.arrived).map((f) => ({ x: f.c.tileX, y: f.c.tileY })), ...(scene.def.props ?? []).map(([, x, y]) => ({ x: scene.x + x, y: scene.y + y }))];
    const cover = coverMap(this.world, tiles, getSeason(this.state.time.day).key);
    scene.vis = { n: tiles.length, ok: tiles.filter((t) => (cover.get(`${t.x},${t.y}`) ?? 0) < R.scene.cover).length, people: scene.guests.length + scene.folk.filter((f) => f.c && f.m.arrived).length };
  }

  /** Veda: konuklar geldikleri yoldan gider, sakinler işine döner; iz kalır. */
  leave(scene) {
    if (scene.phase === 'go') return;
    scene.phase = 'go';
    this.releaseFolk(scene);
    if (scene.dog) this.freeDog(scene);
    for (const g of scene.guests) { g.c.speech = null; g.c.gesture = g.c.prop = g.c.tool = null; g.c.pose = 'stand'; if (g.up) { g.c.y += g.up; } g.m = { ...g.m, goal: null, stuck: 0 }; }
    if (scene.kind !== 'daily') delete this.store.live;
    scene.props = scene.kind === 'daily' ? [] : scene.props;
    this.buildTraces();
    if (!scene.guests.length) this.finish(scene);
  }

  walkOut(scene, g) {
    if (g.gone) return;
    const entry = this.gateway()?.entry;
    if (!entry) { g.gone = true; return; }
    g.c.hurry = 1.25;
    if (this.mahalle.walkToTile(g.c, g.m, entry)) { g.gone = true; g.c.visible = false; }
    else if (this.state.totalMinutes > scene.endAt + 360) g.gone = true;
  }

  freeDog(scene) {
    const { a } = scene.dog;
    if (a._mahalleId === scene.id) a._mahalleId = null;
    a.mode = 'idle';
    a.timer = 1.5;
    scene.dog = null;
  }

  finish(scene) {
    this.releaseFolk(scene);
    if (scene.dog) this.freeDog(scene);
    this.scenes = this.scenes.filter((s) => s !== scene);
    this.syncTravelers();
    this.log.push({ t: 'scene', kind: scene.kind, k: scene.echo.k, o: scene.echo.o, x: scene.x, y: scene.y, day: this.state.time.day, born: scene.born, playAt: scene.playAt, endAt: scene.endAt, joined: scene.joined.size, seen: scene.seen, vis: scene.vis, lines: scene.lines });
    if (this.log.length > 300) this.log.splice(0, 100);
    this.buildTraces();
  }

  // ---------------------------------------------------------------------------------------------------------------- 3) iz

  /** Haritadaki izler: süren kararların küçük çizimleri (dünya pikseli). Yol ve inşaatı engellemez; üstüne yapı kurulursa çizilmez. */
  buildTraces() {
    this.traces = [];
    const { state, world } = this;
    const day = state.time.day;
    const add = (kind, x, y, extra = {}) => this.traces.push({ kind, x, y, ...extra });
    const at = (tile, props) => { for (const [kind, dx, dy] of props) add(kind, (tile.x + dx) * T + 8, (tile.y + dy) * T + 14, { tx: tile.x + dx, ty: tile.y + dy }); };
    for (const e of echoesOf(state)) {
      const tr = sceneOf(e)?.trace;
      const live = this.scenes.find((s) => s.echo === e && s.phase !== 'go' && s.kind !== 'daily');
      const from = e.hd ?? e.d;
      if (tr && day <= from + tr.d && !(live && live.kind === 'day' && !/^brace|^stakes/.test(tr.at ?? ''))) {
        const anchor = e.p ? { x: e.p[0], y: e.p[1] } : null;
        const buildings = (e.b ?? []).map((id) => world.getBuilding(id)).filter(Boolean);
        if (tr.at === 'brace:iron' || tr.at === 'brace:plank') {
          for (const b of this.braced(e)) this.traces.push({ brace: tr.at.slice(6), b });
        } else if (tr.at === 'stakes') {
          for (const b of world.getCompleted('sheepFarm').slice(0, 2)) this.traces.push({ stakes: true, b });
        }
        if (e.h && tr.hurt && anchor) at(anchor, tr.hurt);
        else if (tr.at === 'homes') {
          const list = buildings.length ? buildings : world.getCompleted('cabin').slice(0, 2);
          for (const b of list) at({ x: b.tileX, y: b.tileY + b.definition.size.h }, tr.props);
        } else if (tr.at === 'home:who' || tr.at === 'work:who') {
          const who = world.getCharacter(e.w);
          const b = world.getBuilding((tr.at === 'home:who' ? who?.homeId : who?.workplaceId) ?? -1);
          if (b) at({ x: b.tileX, y: b.tileY + b.definition.size.h }, tr.props);
          else if (anchor) at(anchor, tr.props);
        } else if (anchor && !(live && live.kind === 'day')) at(anchor, tr.props);
      }
      const back = returnOf(e)?.scene;
      if (Number.isFinite(e.r) && !e.x && e.p2 && !(live && live.kind === 'back')) {
        const spot = { x: e.p2[0], y: e.p2[1] };
        const keep = e.y ? SPECIAL_DEFAULTS[e.y === 'build' ? `${e.k}.build` : e.y] : back?.keep ? back.props : null;
        if (keep && day <= e.r + 2) at(spot, keep);
      }
    }
    if (this.traces.length) this.traceSeason = getSeason(day).key;
  }

  /** Güçlendirilen yapılar: hasar alabilen türlerden sahneye en yakın üçü. */
  braced(e) {
    const [x, y] = e.p ?? [0, 0];
    return this.world.buildings.filter((b) => b.functional && ['lumberHut', 'mill', 'workshop', 'market', 'healerHut', 'ironMine', 'quarry', 'cabin'].includes(b.type))
      .sort((a, b) => Number(a.type === 'cabin') - Number(b.type === 'cabin') || Math.hypot(a.tileX - x, a.tileY - y) - Math.hypot(b.tileX - x, b.tileY - y) || a.id - b.id).slice(0, 4);
  }

  /** Akşamüstü küçük an: izin başında çocuklar oynar, barışanlar çay içer, küsler sırt sırta oturur. */
  tryDaily() {
    const { state } = this;
    if (this.scenes.length || isTownMahalleSilenced(state)) return;
    const day = state.time.day;
    const hour = state.time.hour + state.time.minute / 60;
    for (const e of echoesOf(state)) {
      const tr = sceneOf(e)?.trace;
      const d = tr?.daily;
      if (!d || !e.p || e.x || day <= e.d || day > e.d + tr.d || this.dailyDone.has(e)) continue;
      if (e.k === 'neighborFeud' && Number.isFinite(e.r)) continue; // dönüşten sonra araları değişti
      const eligible = (c) => isEligibleForMahalle(state, c, hour, 60, 0);
      const named = d.who === 'pair' ? ['who', 'who2'] : d.who === 'who2' ? ['who2'] : null;
      const folk = d.s.map((s, i) => ({ s, a: rotate(d.a, i), ...(named ? { r: named[i] } : { f: d.who }) }));
      if (named ? !named.every((r) => this.mayJoin(r === 'who' ? this.world.getCharacter(e.w) : this.world.getCharacter(e.w2), hour, { named: true })) : state.characters.filter((c) => c.isChild && eligible(c)).length < d.need) continue;
      this.dailyDone.add(e);
      this.start(e, 'daily', { at: 'gate', need: d.need, folk, guests: [], props: [], say: d.say ? [d.say] : [] }, { at: e.p });
      return;
    }
  }

  /** "Git" ve ölçüm: kararın süren anı (yoksa son yeri). */
  spotOf(echo) {
    const s = this.scenes.find((x) => x.echo === echo && x.kind !== 'daily');
    return s ? { x: s.x, y: s.y } : echo.p ? { x: echo.p[0], y: echo.p[1] } : null;
  }
}

const rotate = (list, n) => list.map((_x, i) => list[(i + n) % list.length]);
