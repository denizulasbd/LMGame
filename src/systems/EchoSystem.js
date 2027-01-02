// (57) Sözün Ağırlığı: kararın dört adımını yürütür. Kurallar Echoes.js, yer EchoPlaces.js, çizim rendering/EchoProps.js, veri data/echo*.js.
//   1) 'dilemma:opened'   -> açık pencereye sakinlerin görüşleri yazılır (active.views; kayda pencereyle girer)
//   2) 'dilemma:resolved' -> dinlenenler sevinir, dinlenmeyenler kırılır; aynı gün sahnesi kurulur (kafile kasabanın girişinden yürüyerek gelir)
//   3) iz                 -> sahne bitince birkaç gün küçük çizim; bazılarında akşamüstü küçük bir an (yalnızca boş sakinlerle)
//   *) bütün kasabanın kararı (def.crowd): gündüz sahne kurulur, akşam boştaki sakinler toplanır (EchoCrowd.js); kayıp çocuk: LostChild.js
//   4) dönüş              -> vadesi gelince 11:00-17:00 arası haritada an + 'echo:returned' (hikâye kartı, günlük, Yıllık); bazıları ikinci seçim sorar
// Dışarıdan gelenler world.travelers'tadır: nüfusa, konuta, işe karışmaz. Sakinler yalnızca boşken (ya da iki işin arasında, kısa süre) katılır;
// yazılı bedeli enerji olan seferberlikte işteki de çağrılır. Uyku, yemek, tedavi bölünmez. Zar çekmez.
import { ECHO as R, ECHO_LOOKS, ECHO_TEXT, ECHO_NAMES, ECHO_SHORT } from '../data/echoes.js';
import { TROUBLE, TROUBLES } from '../data/troubles.js';
import { MOMENT, LATER } from '../data/troubleHabits.js';
import { ACTIVITIES } from '../data/activities.js';
import { Character } from '../entities/Character.js';
import { isBedtime, isWorkHours } from '../ai/TraitProfile.js';
import { getSeason } from '../data/seasons.js';
import { isRainActive } from '../data/weather.js';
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
import { crowdWant, crewSize, crowdSeats, ownTiles, plazaSpot, crowdPlace, openSlots, chainSlots, searchPosts } from './EchoCrowd.js';
import { childLost, dawnOf, hideChild, showChild } from './LostChild.js';
import {
  isEchoDilemma, echoesOf, sceneOf, returnOf, returnFor, isYoung, hasYoung, pickViews, dueDay, blockedBy, townBusy, soupTarget, effectOf, askDef, varsOf, fillVars, returnText, returnLine, loanPaid,
  parentsOf, portraitFor, isSpent, keyOf,
} from './Echoes.js';
import { payCoins, addCoins } from './Citizens.js';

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
    this.leftAt = new Map(); // sahneden kalkan sakin -> dakika (hemen geri çağrılmaz, ama akşam dönebilir)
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
    on('festival:started', ({ festival, fair } = {}) => { this.joinFestival(); this.onFestival(Boolean(festival || fair)); });
    for (const name of ['crisis:fireStarted', 'revolt:started', 'rally:rung']) on(name, () => this.scenes.slice().forEach((s) => (this.unheardTrouble(s) ? this.later(s) : this.releaseFolk(s))));
    on('weather:changed', () => this.buildTraces());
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
    const def = live.b ? returnFor(this.state, echo)?.scene : this.dayDef(echo);
    if (def) this.start(echo, live.b ? 'back' : 'day', def, { at: live.b ? echo.p2 : echo.p, until: live.e, inPlace: true });
    if (this.state.events.festival.active) this.joinFestival();
  }

  // ---------------------------------------------------------------------------------------------------------------- 1) görüşler

  onOpened(active) {
    if (!active || active.kind || !isEchoDilemma(active.id)) return;
    if (active.id === 'lostChild') this.hideLost(this.world.getCharacter(active.who));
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
    this.remember(echo);
    if (echo.k === 'lostChild') this.hideLost(who);
    const scene = sceneOf(echo).start ? null : this.start(echo, 'day', this.dayDef(echo));
    const place = scene ?? (who ? this.placeOf(echo, this.dayDef(echo))[0] : null);
    if (place) p.place = { x: place.x, y: place.y };
    this.events.emit('echo:started', { echo, scene });
  }

  /** İzlenen kararlara ekler (en çok R.maxItems: sığmazsa önce dönüşü yaşanmış olan gider). */
  remember(echo) {
    const day = this.state.time.day;
    this.store.q = [...this.store.q.filter((e) => !isSpent(e, day)), echo];
    while (this.store.q.length > R.maxItems) this.store.q.splice(Math.max(0, this.store.q.findIndex((e) => Number.isFinite(e.r))), 1);
  }

  /** Anın bugünkü hâli: (57.1) kasabada genç de çocuk da yoksa emeklinin dinleyeni ve kartı değişir (def.alone). */
  dayDef(echo) {
    const def = sceneOf(echo);
    return def?.alone && !hasYoung(this.state) ? { ...def, ...def.alone } : def;
  }

  /** (57.1) Derdin cevabı da bir karardır: aynı listede, aynı an / iz / dönüş düzeniyle yaşar. Anın vakti story'dedir (MOMENT). */
  keep(echo) {
    this.remember(echo);
    const def = this.dayDef(echo);
    const { day, hour } = this.state.time;
    const win = MOMENT[def?.when];
    if (win) echo.dd = def.when !== 'morning' && hour < win[1] - 1 ? day : day + 1;
    if (def?.later) echo.ld = day + 1;
    const now = win ? echo.dd === day && hour >= win[0] : hour < R.troubleLate;
    const scene = now && this.ready(echo) ? this.start(echo, 'day', def) : null;
    this.events.emit('echo:started', { echo, scene });
    return scene;
  }

  /** (57.1) Derdin anında adı geçenler: taşınan yeni taşınmışken, iş yerindeki an mesaideyken de gelir. */
  troubleJoin(echo, def, rush = false) {
    return TROUBLES[echo.k] ? { moved: true, atWork: rush || Boolean(def?.at?.startsWith('work:')), inside: Boolean(MOMENT[def?.when]) } : {};
  }

  /** (57.1) Anda adı geçenler (derdi olan ve öteki) gelebilecek durumda mı? */
  ready(echo) {
    if (townBusy(this.state, R.momentRaidHours)) return false; // şenlik, kriz: an sakin güne kalır
    const hour = this.state.time.hour + this.state.time.minute / 60;
    const def = this.dayDef(echo);
    return (def?.folk ?? []).filter((f) => f.r).every((f) => this.mayJoin(this.world.getCharacter(f.r === 'who' ? echo.w : echo.w2), hour, { named: true, ...this.troubleJoin(echo, def) }));
  }

  /**
   * (57.1) Derdin anı kendi vaktinde yaşanır: sabahın anı sabah, akşamın anı akşam. Vakitli an yalnız kişiler boşken kurulur; akşam
   * olmazsa ertesi akşama kalır. Asıl sonucun kartı an oynarken (play), hiç oynayamazsa vakti geçince gelir.
   */
  troubleMoments(hour) {
    const day = this.state.time.day;
    let started = false;
    for (const e of echoesOf(this.state)) {
      if (!TROUBLES[e.k] || e.x) continue;
      const def = this.dayDef(e);
      if (!def) continue;
      const playing = () => this.scenes.some((s) => s.echo === e);
      // ikinci kart ertesi sabah, seçimin anı yaşandıktan sonra
      if (e.ld && day >= e.ld && hour >= LATER.hour && !playing() && (e.p || day > e.ld)) { delete e.ld; this.moment(e, def.later?.card); }
      if (Number.isFinite(e.r)) continue;
      const win = MOMENT[def.when];
      // vakti geçtiği ya da şenlik araya girdiği için başlayamayan vakitli an kaldırılır; akşamınki ertesi akşama kalır
      if (win) for (const s of this.scenes.filter((x) => x.echo === e && x.kind === 'day' && x.phase === 'come')) if (hour >= win[1] || this.state.events.festival.active) this.later(s);
      if (!e.p && !playing() && !started) {
        if (win) {
          if (day === (e.dd ?? e.d + 1) && hour >= win[0] && hour < win[1] && this.ready(e)) started = Boolean(this.start(e, 'day', def));
        } else if (hour >= 8 && hour < R.troubleLate && day <= e.d + 1) {
          const ok = this.ready(e);
          const scene = ok || (day > e.d && hour >= R.troubleNoon) ? this.start(e, 'day', def) : null; // son fırsat: işin arasında kısa bir an
          if (scene) { started = true; scene.rush = !ok; }
        }
      }
      if (!def.card || e.g || playing()) continue;
      if (!win) { if (!e.p && (day > e.d + 1 || (day > e.d && hour >= R.troubleLate))) this.sceneCard(e); continue; }
      const due = e.dd ?? e.d + 1;
      if (day < due || (day === due && hour < win[1])) continue;
      if (def.when === 'evening' && !e.p && due < e.d + 3) e.dd = day === due ? day + 1 : day; // akşam kaçtı: ertesi akşam
      else this.sceneCard(e);
    }
  }

  sceneCard(echo) {
    const def = this.dayDef(echo);
    if (!def?.card || echo.g) return;
    echo.g = 1;
    // an hiç kurulamadıysa da bahsedilen yerde izi kalır
    const spot = echo.p ? null : this.placeOf(echo, def)[0];
    if (spot) echo.p = [spot.x, spot.y];
    let text = def.card;
    const key = keyOf(echo);
    // Kese o anda el değiştirir; dostunda verecek yoksa bir tencere aş
    if (echo.k === 'purse' && echo.o === 'tell' && !this.gift(echo)) text = returnOf(echo)?.none ?? text;
    if (key === 'pup.keep~') this.sleepless(echo);
    this.moment(echo, text);
    this.buildTraces();
  }

  /** Anın kısa kartı ('trouble:moment': hikâye kartı ve günlük). */
  moment(echo, template) {
    const text = fillVars(template ?? '', varsOf(this.state, echo));
    const who = this.world.getCharacter(echo.w);
    if (!text || !who) return;
    const place = echo.p ? { x: echo.p[0], y: echo.p[1] } : { x: who.tileX, y: who.tileY };
    this.log.push({ t: 'moment', k: echo.k, o: echo.o, d: echo.d, day: this.state.time.day, hour: this.state.time.hour, text });
    this.events.emit('trouble:moment', { k: echo.k, text, who, who2: this.world.getCharacter(echo.w2), place });
  }

  /** (57.1) purse.tell: dostu keseyi o akşam bırakır. Döner: verilen akçe. */
  gift(echo) {
    const who = this.world.getCharacter(echo.w);
    const friend = this.world.getCharacter(echo.w2);
    const amount = Math.max(0, Math.min(TROUBLE.loan, (friend?.coins ?? 0) - TROUBLE.poor));
    if (!who || !amount || payCoins(friend, amount) === false) return 0;
    addCoins(who, amount);
    echo.y = String(amount);
    return amount;
  }

  /** (57.1) Yavru gece ağladı: evdekiler o sabah uykusuz. */
  sleepless(echo) {
    const who = this.world.getCharacter(echo.w);
    if (who?.homeId === null || who?.homeId === undefined) return;
    for (const c of this.state.characters) if (c.homeId === who.homeId) c.needs.energy = Math.max(0, c.needs.energy - LATER.sleepLoss);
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
    this.troubleMoments(hour);
    if (childLost(this.state)) this.lostMorning(hour);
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
      const def = returnFor(state, e);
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
    if (keyOf(echo) === 'purse.loan') this.repay(echo);
    const def = returnFor(this.state, echo);
    const place = { x: scene.x, y: scene.y };
    if (def.ask && this.dilemmas().openEcho(echo)) {
      this.log.push({ t: 'ask', k: echo.k, o: echo.o, d: echo.d, day: echo.r });
      return;
    }
    this.applyFx(echo, (echo.h && def.hurtFx) || def.fx);
    this.tell(echo, null, place);
  }

  /** (57.1) Borç sakinin kesesinden kasaya döner (yettiği kadarı). */
  repay(echo) {
    const who = this.world.getCharacter(echo.w);
    const paid = loanPaid(this.state, echo);
    if (who && paid && payCoins(who, paid) !== false) this.state.resources.gold = (this.state.resources.gold ?? 0) + paid;
    echo.y = String(paid);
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
    this.events.emit('echo:returned', { echo, name: ECHO_NAMES[echo.k], text, line, short: fillVars(returnFor(this.state, echo).short ?? ECHO_SHORT[keyOf(echo)], varsOf(this.state, echo)), people, place });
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
    const blocked = this.taken();
    const people = state.characters.length;
    if (def.crowd) { // bütün kasabanın kararı: meydanda, kalabalığa yer kalacak düzenle
      const found = plazaSpot(world, def, { propWidth, want: crowdWant(people), day: state.time.day, blocked, at });
      if (!found) return null;
      def = found.def;
      at = [found.spot.x, found.spot.y];
    }
    const need = footprint(def, propWidth);
    const targets = at ? [{ x: at[0], y: at[1] }] : this.placeOf(echo, def);
    const spot = findSpot(world, targets, need, { day: state.time.day, blocked, radius: def.crowd ? 0 : at ? 1 : R.scene.radius });
    if (!spot) return null;
    const id = `echo${this.sceneSeq++}`;
    const till = def.till ? Math.floor(now / 1440) * 1440 + def.till * 60 : null;
    const scene = {
      id, echo, kind, def, x: spot.x, y: spot.y, seen: spot.seen, phase: 'come', born: now, playAt: null, endAt: until, till,
      guests: [], folk: (def.folk ?? []).map((f, i) => ({ ...f, i, c: null, m: null, since: 0 })), tiles: need.must.concat(need.nice).map(([x, y]) => [spot.x + x, spot.y + y]).filter(([x, y]) => world.map.isWalkable(x, y)),
      props: (def.props ?? []).map(([name, x, y]) => ({ kind: name, x: (spot.x + x) * T + 8, y: (spot.y + y) * T + 14 })), lines: [], list: def.say ?? [], say: 0, turn: 0, cast: null, wait: 0, speaking: null, joined: new Set(), second: false, from: null, vis: { n: 0, ok: 0 },
    };
    openSlots(world, spot, scene.folk, ownTiles(def, propWidth), state.time.day, blocked);
    if (def.crew) this.addCrew(scene, crewSize(people), blocked);
    if (def.roam) scene.posts = searchPosts(world, scene, 3, { day: state.time.day, size: 2, blocked });
    // İz ve kayıt: aynı gün anının yeri kararın yeridir; dönüşünki ayrı yazılır
    if (kind === 'day') echo.p = [spot.x, spot.y];
    if (kind === 'back') echo.p2 = [spot.x, spot.y];
    this.spawnGuests(scene, inPlace);
    this.placeSpecials(scene);
    this.scenes.push(scene);
    this.syncTravelers();
    if (kind !== 'daily') this.store.live = { i: this.store.q.indexOf(echo), b: kind === 'back' ? 1 : 0, e: Math.floor(until ?? till ?? now + (def.h ?? 2) * 60 + R.scene.arriveMax) };
    if (def.find === 'start') this.findChild(scene);
    // (57.1) komşu derdinin dönüşü kişileri gelince başlar (uzaktan gelen de yetişsin)
    if (inPlace || !scene.guests.length && kind !== 'day' && kind !== 'daily' && !TROUBLES[echo.k]) this.play(scene);
    if (inPlace && def.find && echo.f && !scene.second) this.openSecond(scene, now); // kayıttan: çocuk zaten bulunmuştu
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
    if (g.parked) return g.parked;
    return { x: (scene.x + g.park[0]) * T, y: (scene.y + g.park[1]) * T + 13, left: true };
  }

  syncTravelers() {
    this.world.travelers = this.scenes.flatMap((s) => s.guests.map((g) => g.c));
  }

  /** Nöbetçi köpek: sahnenin baştan belli oyuncusu. */
  placeSpecials(scene) {
    const { echo, def } = scene;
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
  mayJoin(c, hour, { named = false, muster = false, moved = false, atWork = false, inside = false } = {}) {
    if (!c || c.role || c.away || c.emigrating || c.isSleeping || c.illness || c.isInjured || c.mood?.grief || c.newcomer || (c.relocating && !moved) || c.carrying) return false;
    // vakitli dert anı, adı geçeni küçük bir mahalle uğraşından da alır (MahalleSystem ayrılanı kendisi bırakır)
    if ((c._inMahalle && !(inside && named && !String(c._inMahalle).startsWith('echo'))) || c._inTalk || c.sentence?.exile || c.crimePlan) return false;
    if (isBedtime(c.profile, hour)) return false;
    // vakitli dert anı kapı önünde kısacıktır: biraz acıkmış ya da yorgun olan da çıkar (uyuyan çağrılmaz)
    if (!(inside && named) && (c.needs.hunger < (c.profile.thresholds?.hunger ?? 35) + 4 || c.needs.energy < (muster ? 12 : (c.profile.thresholds?.energy ?? 22) + 4))) return false;
    const kind = c.task ? ACTIVITIES[c.task.activity]?.kind : 'idle';
    if (muster) return c.visible && ['work', 'leisure', 'social', 'idle'].includes(kind) && !c.task?.dateWithId && !c.task?.fireId;
    if (named && atWork && kind === 'work') return !c.task?.fireId; // (57.1) iş yerindeki an: içeride çalışan da kapıya çıkar
    // inside: vakitli dert anında (akşam sofrası gibi) içeride oturan da kapıya çıkar
    if (named) return kind === 'idle' || ((kind === 'leisure' || kind === 'social') && (c.visible || inside) && !['grieve', 'memorial', 'lecture', 'school'].includes(c.task?.activity));
    return false;
  }

  claim(scene, slot, c, force = false) {
    if (force || c.task || c.insideBuildingId) this.behavior.endTask(c);
    this.behavior.leaveBuilding(c);
    c.visible = true;
    c.pose = 'stand';
    c.hurry = slot.crowd || slot.crew ? R.crowd.hurry : 1.35;
    c.task = { activity: 'mahalle', phase: 'perform', elapsed: 0, duration: 900, mahalleId: scene.id, mahalleKey: 'echo', ...(slot.lost ? { hold: true } : {}) };
    c._inMahalle = scene.id;
    c.activityLabel = ECHO_TEXT.joining;
    slot.c = c;
    slot.since = this.state.totalMinutes;
    slot.m = { goal: null, stuck: 0, arrived: false };
    slot.busy = isWorkHours(this.state.time.hour) && !c.isChild && !c.retired;
    scene.joined.add(c.id);
  }

  /** Sakin sahneden kalkar; yeri başkasına (akşam yine kendisine) açılır. Konunun kişisinin yeri yalnızca akşam sahnesinde yeniden dolar. */
  free(slot) {
    const { c } = slot;
    this.vacate(slot);
    if (!c || !c._inMahalle) return;
    c._inMahalle = null;
    if (c.speech?.mahalle) c.speech = null;
    if (String(c.task?.mahalleId ?? '').startsWith('echo')) this.behavior.endTask(c);
  }

  vacate(slot) {
    if (slot.c) this.leftAt.set(slot.c.id, this.state.totalMinutes);
    slot.c = null;
    slot.called = false;
    slot.done = Boolean(slot.r) && slot.r !== 'seeker' && !slot.open;
  }

  /** Az önce kalkan hemen geri çağrılmaz. */
  rested(c) {
    return this.state.totalMinutes - (this.leftAt.get(c.id) ?? -1e9) >= R.crowd.backAfter;
  }

  releaseFolk(scene) {
    for (const slot of scene.folk) if (slot.c) this.free(slot);
  }

  /** (57.1) Derdin anı daha tek söz edilmeden alarmla bölündüyse, sakin bir vakte ertelenir. */
  unheardTrouble(scene) {
    return (scene.kind === 'day' || scene.kind === 'back' && !Number.isFinite(scene.echo.r)) && Boolean(TROUBLES[scene.echo.k]) && !scene.lines.length;
  }

  later(scene) {
    delete scene.echo[scene.kind === 'day' ? 'p' : 'p2'];
    delete this.store.live;
    this.finish(scene);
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
    if (silent || scene.fest) return;
    if (scene.second && def.crowd) this.gather(scene, hour);
    const now = state.totalMinutes;
    const muster = def.muster && scene.kind === 'day' && now - scene.born < 60;
    const daily = scene.kind === 'daily';
    let calls = scene.folk.filter((f) => f.called).length;
    for (const slot of scene.folk) {
      if (slot.c || slot.done || slot.crowd || slot.lost || slot.shut) continue;
      if (slot.r && slot.r !== 'seeker') {
        const c = this.roleOf(scene, slot.r);
        if (c && (slot.open ? this.rested(c) : !scene.joined.has(c.id)) && this.mayJoin(c, hour, { named: true, muster, ...this.troubleJoin(echo, def, scene.rush) })) this.claim(scene, slot, c);
        continue;
      }
      const wantKid = slot.f === 'kid' && state.characters.some((c) => c.isChild && !c.away);
      const fits = slot.f === 'youth' ? isYoung : slot.f === 'young' ? (c) => c.isChild || isYoung(c) : (c) => (wantKid ? c.isChild : !c.isChild);
      const taken = new Set([echo.w, echo.w2]);
      const spot = { x: scene.x + slot.s[0], y: scene.y + slot.s[1] };
      const free = world.characters.filter((c) => this.rested(c) && (slot.r === 'seeker' ? true : !taken.has(c.id)) && fits(c) && isEligibleForMahalle(state, c, hour, daily ? 40 : R.scene.joinFree, 0));
      let pool = free;
      // Konunun genci iki işin arasında da gelir; (57.1) komşu derdinde yan oyuncu işinden de kısa bir mola verir
      if ((slot.f === 'youth' || slot.f === 'young' || TROUBLES[echo.k]) && !pool.length) pool = world.characters.filter((c) => fits(c) && this.rested(c) && !taken.has(c.id) && this.mayJoin(c, hour, { named: true, atWork: Boolean(TROUBLES[echo.k]) }));
      if (slot.r === 'seeker' && Number.isInteger(echo.w2)) { const c = world.getCharacter(echo.w2); pool = c && this.rested(c) && (free.includes(c) || this.mayJoin(c, hour, { named: true })) ? [c] : []; }
      if (!pool.length && muster && calls < (def.musterMax ?? R.crowd.crew.max)) pool = world.characters.filter((c) => !c.isChild && this.rested(c) && !taken.has(c.id) && this.mayJoin(c, hour, { muster: true }));
      const c = pool.sort((a, b) => Math.hypot(a.tileX - spot.x, a.tileY - spot.y) - Math.hypot(b.tileX - spot.x, b.tileY - spot.y) || a.id - b.id).find((x) => Math.hypot(x.tileX - spot.x, x.tileY - spot.y) <= 40);
      if (!c) continue;
      if (!free.includes(c) && muster) { slot.called = true; calls++; }
      this.claim(scene, slot, c);
      if (slot.r === 'seeker' && echo.w2 === undefined) { echo.w2 = c.id; echo.n = [echo.n?.[0] ?? null, c.name]; }
    }
  }

  /** Akşam bölümü: boştaki ve kişiliği uygun sakinler kalabalığa katılır; çocuklar öne, içine kapanık ve huysuzlar kenara. */
  gather(scene, hour) {
    const { state, world } = this;
    const { echo, def } = scene;
    const open = scene.folk.filter((f) => f.crowd && !f.c);
    if (!open.length) return;
    const near = (c) => Math.hypot(c.tileX - scene.x, c.tileY - scene.y);
    const list = world.characters.filter((c) => c.id !== echo.w && this.rested(c) && isEligibleForMahalle(state, c, hour, R.crowd.joinFree, 0))
      .map((c) => ({ c, place: crowdPlace(state, c, echo), d: near(c) })).filter((x) => x.place).sort((a, b) => a.d - b.d || a.c.id - b.c.id);
    for (const { c, place } of list) {
      if (!open.length) return;
      const wants = place === 'edge';
      const slot = (c.isChild ? [...open].sort((a, b) => Math.abs(a.s[0]) + a.s[1] - Math.abs(b.s[0]) - b.s[1])[0] : null) ?? open.find((f) => Boolean(f.edge) === wants) ?? (wants ? open.at(-1) : open[0]);
      open.splice(open.indexOf(slot), 1);
      slot.a = wants ? def.crowd.edge : def.crowd.acts;
      this.claim(scene, slot, c);
    }
  }

  // ---------------------------------------------------------------------------------------------------------------- sahne: iki bölüm

  /** Seferberlik yerleri: kova zinciri ya da meşaleli arama kolları (sayısı nüfusla artar). */
  addCrew(scene, n, blocked) {
    const { world, state } = this;
    const { def } = scene;
    const day = state.time.day;
    const used = ownTiles(def, propWidth);
    const add = (s, extra) => scene.folk.push({ s, i: scene.folk.length, crew: true, loop: true, a: def.acts, c: null, m: null, since: 0, ...extra });
    const prop = (kind, x, y) => scene.props.push({ kind, x: (scene.x + x) * T + 8, y: (scene.y + y) * T + 14 });
    if (def.crew === 'chain') {
      const chain = chainSlots(world, scene, n, { day, used, blocked });
      for (const { s, face } of chain) add(s, { a: def.acts.map((a) => a + face) });
      const end = chain.at(-1);
      if (end) prop('buckets', end.s[0] + 1, end.s[1]);
    } else {
      const seats = crowdSeats(world, scene, { crowd: { shape: 'round' } }, { want: n, day, blocked, used });
      const posts = searchPosts(world, scene, n >= 9 ? 3 : 2, { day, blocked });
      seats.forEach(({ s }, k) => {
        const post = posts[k % Math.max(1, posts.length)];
        add(s, { seek: def.seek, s0: post?.tiles[Math.floor(k / posts.length)] ?? s, ...(k === 0 ? { r: 'seeker' } : {}) });
      });
      for (const f of scene.folk) if (/^parent/.test(f.r ?? '') && posts[0]) f.s0 = posts[0].tiles.at(f.r === 'parentA' ? -1 : -2) ?? f.s;
      for (const p of posts) prop('torchPost', p.x - scene.x, p.y - scene.y);
      scene.groups = posts.map((p) => [p.x, p.y]);
    }
    for (const f of scene.folk) if (f.crew) scene.tiles.push([scene.x + f.s[0], scene.y + f.s[1]]);
  }

  /** İkinci bölümün (akşam kalabalığı, çocuğun bulunması) başladığı dakika. */
  secondAt(scene) {
    const { def, echo } = scene;
    if (def.crowd) return (echo.d - 1) * 1440 + R.crowd.from * 60;
    if (def.find === 'after') return Math.min(scene.playAt + R.lost.found, scene.endAt - 30);
    return def.find === 'dawn' ? dawnOf(echo) : Infinity;
  }

  secondDue(scene, now) {
    return now >= this.secondAt(scene);
  }

  /** Süren bölümün başı ve sonu (sözler ve hareketler buna yayılır). */
  spanOf(scene) {
    return scene.second ? [scene.from, scene.endAt] : [scene.playAt, Math.min(scene.endAt, this.secondAt(scene))];
  }

  openSecond(scene, now) {
    const { def } = scene;
    if (scene.speaking) scene.speaking.speech = null;
    Object.assign(scene, { second: true, from: now, list: def.later?.say ?? scene.list, say: 0, turn: 0, cast: null, wait: 0, speaking: null, fresh: true });
    scene.guests.forEach((g, i) => {
      if (def.later?.guests?.[i]) g.a = def.later.guests[i];
      if (scene.posts) g.m = { goal: null, stuck: 0, spot: { x: scene.x + g.s[0], y: scene.y + g.s[1] }, arrived: false };
    });
    if (def.find) this.findChild(scene);
    if (!def.crowd) return;
    for (const f of scene.folk) { f.open = true; f.done = false; }
    const seats = crowdSeats(this.world, scene, def, { want: crowdWant(this.state.characters.length), day: this.state.time.day, blocked: this.taken(scene), used: new Set([...ownTiles(def, propWidth), ...scene.folk.map((f) => f.s.join(','))]) });
    for (const { s, edge } of seats) {
      scene.folk.push({ s, edge, i: scene.folk.length, crowd: true, loop: true, a: def.crowd.acts, c: null, m: null, since: 0 });
      scene.tiles.push([scene.x + s[0], scene.y + s[1]]);
    }
  }

  /** O akşam sıradan (ya da mevsim) şenliği başladıysa ikisi yarışmaz: ozanlar, oyuncular ve konuklar şenliğe katılır; sakinler zaten oraya koşar. */
  joinFestival() {
    const venue = this.world.getBuilding(this.state.events.festival.venueId);
    for (const scene of this.scenes) {
      if (!scene.def.crowd || scene.phase === 'go' || scene.fest || !venue) continue;
      this.look(scene);
      this.releaseFolk(scene);
      const guests = scene.def.guests.map((g) => ({ ...g, pull: null }));
      const spot = findSpot(this.world, targetsFor(this.world, 'show', { venue, gate: this.gateway() }).slice(0, 3), footprint({ guests }, propWidth), { day: this.state.time.day, blocked: this.taken(scene), radius: 5 });
      if (!spot) { this.leave(scene); continue; }
      const now = this.state.totalMinutes;
      if (scene.phase === 'come') this.play(scene);
      Object.assign(scene, { fest: true, second: true, from: now, x: spot.x, y: spot.y, folk: [], props: [], measured: true, list: [[['g0', scene.def.later.fest]]], say: 0, turn: 0, cast: null, speaking: null });
      scene.tiles = guests.map((g) => [spot.x + g.s[0], spot.y + g.s[1]]);
      scene.guests.forEach((g, i) => {
        if (g.up && g.m.arrived) g.c.y += g.up;
        g.up = 0;
        if (g.cart) g.parked = { x: g.cart.x, y: g.cart.y, left: g.cart.left };
        g.a = scene.def.later.guests[i] ?? g.a;
        g.m = { goal: null, stuck: 0, spot: { x: spot.x + g.s[0], y: spot.y + g.s[1] }, arrived: false };
      });
    }
  }

  /** Bekçiler gece boyunca arama noktaları arasında dolaşır. */
  roam(scene, now) {
    const n = Math.floor((now - scene.playAt) / 45);
    if (n === scene.round || !scene.posts.length) return;
    scene.round = n;
    const post = scene.posts[n % scene.posts.length];
    scene.guests.forEach((g, i) => { const [x, y] = post.tiles[i % post.tiles.length]; g.m = { goal: null, stuck: 0, spot: { x: scene.x + x, y: scene.y + y }, arrived: false }; });
  }

  // ---------------------------------------------------------------------------------------------------------------- kayıp çocuk

  hideLost(kid) {
    if (kid) hideChild(this.state, this.world, this.behavior, kid, this.gateway()?.gate ?? null);
  }

  /** Çocuk bulundu: sahnedeki yerinde belirir ("sabahı bekle"de ormandan eve yürür). */
  findChild(scene) {
    const { echo } = scene;
    const kid = this.world.getCharacter(echo.w);
    scene.second = true;
    scene.from ??= this.state.totalMinutes;
    const slot = scene.folk.find((f) => f.lost);
    if (!kid || !slot) return;
    const far = scene.def.find === 'start' ? this.lateStart(scene) : null;
    if (kid.away?.lost) {
      showChild(this.world, kid, far ?? { x: scene.x + slot.s[0], y: scene.y + slot.s[1] });
      this.announce(echo, kid);
    }
    if (!kid.away && !kid.isSleeping) this.claim(scene, slot, kid, true);
  }

  announce(echo, kid) {
    echo.f = 1;
    this.events.emit('echo:found', { echo, character: kid, text: ECHO_TEXT.found[echo.o](kid.name) });
    this.events.emit('toast', { text: ECHO_TEXT.found[echo.o](kid.name), tone: 'success', icon: 'heart' });
  }

  /** Arama yarım kaldıysa çocuk evinin önündedir. */
  bringHome(echo) {
    const kid = this.world.getCharacter(echo.w);
    if (kid && showChild(this.world, kid)) this.announce(echo, kid);
  }

  lostMorning(hour) {
    const echo = echoesOf(this.state).find((e) => e.k === 'lostChild' && !e.f && this.world.getCharacter(e.w)?.away?.lost);
    if (!echo || this.state.time.day <= echo.d) return;
    if (hour >= R.lost.latest) { this.bringHome(echo); return; }
    if (hour >= R.lost.dawn && sceneOf(echo).start && !this.scenes.some((s) => s.echo === echo)) this.start(echo, 'day', sceneOf(echo));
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
    // (57.1) Anı görenler (yakında, uyanık): dert yalnızca onların ve yakınlarının dilindedir
    if (scene.kind === 'day' && TROUBLES[scene.echo.k] && !TROUBLES[scene.echo.k].private && !scene.echo.s) {
      const seen = this.world.characters.filter((c) => !c.role && c.visible && !c.isSleeping && !c.illness && Math.hypot(c.x - scene.x * T, c.y - scene.y * T) <= R.witness * T);
      if (seen.length) scene.echo.s = seen.slice(0, 6).map((c) => c.id);
    }
    if (scene.endAt === null) {
      const long = scene.def.brief ? 80 : R.scene.minPlay;
      scene.endAt = scene.kind === 'daily' ? now + R.daily.play : scene.till ? Math.max(now + long, scene.till) : now + (scene.def.folk?.some((f) => f.r && f.r !== 'seeker') && scene.kind === 'back' ? Math.min(scene.def.h, R.scene.stayNamed / 60) : scene.def.h ?? 2) * 60;
      if (scene.def.brief) scene.endAt = now + long;
    }
    if (scene.kind !== 'daily' && this.store.live) this.store.live.e = Math.floor(scene.endAt);
    if (scene.kind === 'back') this.fire(scene);
    else if (scene.kind === 'day' && TROUBLES[scene.echo.k] && scene.echo.ld) scene.echo.ld = this.state.time.day + 1; // sabah kartı, anın ertesi sabahı
  }

  step(scene, tick) {
    const now = this.state.totalMinutes;
    if (now >= this.joinAt || scene.fresh !== false) {
      scene.fresh = false;
      this.joinAt = now + (scene.second && scene.def.crowd ? R.crowd.joinEvery : R.scene.joinEvery);
      if (scene.phase !== 'go') this.recruit(scene);
      this.checkFolk(scene, now);
    } else if (scene.phase !== 'go' && scene.folk.some((f) => f.r && !f.c && !f.done)) this.catchNamed(scene);
    if (scene.dog) this.moveDog(scene, tick);
    if (scene.phase === 'come' && scene.def.crowd && this.secondDue(scene, now)) this.play(scene); // yolcular geciktiyse akşam onları beklemez
    if (!scene.second && scene.phase === 'play' && this.secondDue(scene, now)) this.openSecond(scene, now);
    if (scene.posts && !scene.second && scene.phase === 'play') this.roam(scene, now);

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
        this.vacate(f);
        continue;
      }
      const s = scene.second ? f.s : f.s0 ?? f.s;
      f.m.arrived = this.mahalle.walkToTile(f.c, f.m, { x: scene.x + s[0], y: scene.y + s[1] });
      if (f.m.arrived) folk++;
    }

    if (scene.phase === 'come') {
      const crew = scene.def.crew ? scene.folk.filter((f) => f.crew).length : 0;
      const waited = now - scene.born;
      // (57.1) komşu derdinin anı adı geçenler gelince başlar; yan oyuncu en çok R.troubleExtraWait beklenir
      const named = TROUBLES[scene.echo.k] && scene.folk.filter((f) => f.r);
      const ready = named ? folk > 0 && named.every((f) => f.m?.arrived) && (folk >= Math.min(2, scene.folk.length) || waited >= R.troubleExtraWait)
        : crew ? folk >= Math.ceil(crew * 0.7) : scene.guests.length ? home === scene.guests.length : folk >= Math.min(2, scene.def.need ?? 2);
      // Konunun kişileri olmadan başlamaz (işlerinin arası beklenir), ama sonsuza dek de beklemez
      const missing = scene.kind !== 'daily' && waited < (scene.guests.length ? R.scene.waitNamed : R.scene.waitPair) && scene.folk.some((f) => f.r && f.r !== 'seeker' && !f.soft && !f.lost && !f.done && !f.m?.arrived && this.roleOf(scene, f.r));
      if ((ready && !missing) || waited >= (scene.def.patience ?? (crew ? R.crowd.crew.wait : scene.kind === 'daily' ? 60 : scene.guests.length ? R.scene.arriveMax : R.scene.waitPair))) {
        if (scene.kind === 'daily' && folk < scene.def.need) { this.finish(scene); return; }
        this.play(scene);
      }
    }
    if (scene.phase === 'play') {
      const [from, to] = this.spanOf(scene);
      const p = Math.max(0, Math.min(0.999, (now - from) / Math.max(1, to - from)));
      for (const g of scene.guests) if (g.m.arrived) this.act(scene, g, g.c, p);
      for (const f of scene.folk) if (f.c && f.m.arrived) {
        f.c.activityLabel = ECHO_TEXT.joined;
        this.act(scene, f, f.c, f.loop ? ((now / 14 + f.i * 1.7) % f.a.length) / f.a.length : p);
        if (f.crowd && scene.def.crowd?.meal && !scene.ate?.has(f.c.id)) { (scene.ate ??= new Set()).add(f.c.id); f.c.needs.hunger = Math.min(100, f.c.needs.hunger + R.crowd.meal); }
      }
      this.speak(scene, tick, p);
      this.measure(scene, now);
      // (57.1) derdin kartı an yaşanırken, ilk sözler söylendikten sonra gelir
      if (scene.kind === 'day' && TROUBLES[scene.echo.k] && (now >= scene.playAt + R.cardAfter || now >= scene.endAt)) this.sceneCard(scene.echo);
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
      if (c && !c.task && !scene.joined.has(c.id) && this.mayJoin(c, hour, { named: true, ...this.troubleJoin(scene.echo, scene.def, scene.rush) })) this.claim(scene, slot, c);
    }
  }

  /** Vakti dolan sakin kalkar: işteki en çok R.scene.stayNamed, seferberlikteki 120 dakika kalır; acıkan ve uykusu gelen hemen gider. */
  checkFolk(scene, now) {
    const hour = this.state.time.hour + this.state.time.minute / 60;
    for (const slot of scene.folk) {
      const { c } = slot;
      if (!c || slot.lost) continue; // bulunan çocuk anı bitene dek ailesinin yanındadır
      const stay = slot.called ? 120 : R.scene.stayNamed;
      const named = Boolean(slot.r) || slot.called;
      const patient = slot.r && TROUBLES[scene.echo.k] ? R.troublePatience : 0; // (57.1) kısa dert anı: biraz acıkmış da kalır
      const out = named
        ? (slot.busy && scene.phase !== 'come' && now - slot.since > stay) || c.needs.hunger < (c.profile.thresholds?.hunger ?? 35) - patient || isBedtime(c.profile, hour)
        : (isWorkHours(hour) && !c.isChild && !c.retired && Boolean(c.workplaceId)) || c.needs.hunger < (c.profile.thresholds?.hunger ?? 35) || isBedtime(c.profile, hour);
      if (out) this.free(slot);
    }
  }

  act(scene, role, c, p) {
    const list = (!scene.second && role.seek) || role.a;
    const a = actOf(list[Math.min(list.length - 1, Math.floor(p * list.length))]);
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

  /** Sözün sahibi: g yolcu, f sahnedeki yer, x o an sahnede olan herhangi bir yetişkin (x0, x1: iki ayrı kişi). */
  speakerOf(scene, key, crowd) {
    const n = Number(key.slice(1));
    if (key[0] === 'g') return (scene.guests[n]?.m.arrived && scene.guests[n].c) || null;
    if (key[0] === 'f') return (scene.folk[n]?.m?.arrived && scene.folk[n].c) || null;
    return crowd[n] ?? null;
  }

  /**
   * Sırayla konuşma. Aynı parantezdeki sözler birbirine bağlıdır: konuşanların hepsi yerindeyse söylenir. Biri gelmediyse, vakti geçerken
   * yalnızca ondan önceki sözler söylenir (son söz soru olarak havada kalacaksa o da söylenmez); karşılık tek başına duyulmaz.
   */
  speak(scene, tick, p) {
    const { list } = scene;
    if (scene.speaking) {
      if (scene.speaking.speech?.mahalle === scene.id) return;
      scene.speaking = null;
      scene.wait = R.scene.gap[speedTier(this.state.time.speed)] ?? 0.5;
    }
    scene.wait -= tick.dtSeconds;
    if (scene.wait > 0 || scene.say >= list.length) return;
    const n = list.length;
    if (scene.turn === 0) {
      if (p < scene.say / n - 0.02) return;
      const talk = list[scene.say];
      const crowd = scene.folk.filter((f) => f.c && f.m?.arrived && !f.c.isChild && !f.lost).sort((a, b) => Number(a.edge ?? 0) - Number(b.edge ?? 0) || a.i - b.i).map((f) => f.c);
      const cast = talk.map(([key]) => this.speakerOf(scene, key, crowd));
      const missing = cast.indexOf(null);
      if (missing >= 0) {
        if (p <= (scene.say + 0.8) / n) return;
        cast.length = missing;
        if (missing && talk[missing - 1][1].trim().endsWith('?')) cast.length--;
        if (!cast.length) { scene.say++; return; }
      }
      scene.cast = cast;
    }
    let c = scene.cast[scene.turn];
    const [key, raw] = list[scene.say][scene.turn];
    let still = scene.guests.some((g) => g.c === c && g.m.arrived) || scene.folk.some((f) => f.c === c);
    if (!still && key[0] === 'x') { // kalabalıktan biri kalktıysa sözü yanındaki alır
      c = scene.folk.find((f) => f.c && f.m?.arrived && !f.c.isChild && !f.lost && !scene.cast.includes(f.c))?.c;
      still = Boolean(c);
    }
    const text = still ? fillVars(raw, varsOf(this.state, scene.echo)) : null;
    if (text && text.length <= R.speechChars) {
      c.speech = { text, at: -1, duration: R.scene.speech[speedTier(this.state.time.speed)] ?? 2.4, scene: true, mahalle: scene.id };
      scene.speaking = c;
      scene.lines.push({ who: c.name, key, text, say: scene.say, turn: scene.turn, second: scene.second });
      if (!c.isTraveler) recordLine(this.state, c, text);
    }
    if (!text || ++scene.turn >= scene.cast.length) { scene.turn = 0; scene.say++; } // söz söylenemediyse ona bağlı olan da söylenmez
  }

  /** Görünürlük ölçümü: oyun ortasında bir kez, insanların ve eşyaların durduğu karolar (CoverMap). */
  measure(scene, now) {
    if (scene.measured || (scene.def.crowd || scene.def.find ? !scene.second || now < (scene.from + scene.endAt) / 2 : now < (scene.playAt + scene.endAt) / 2)) return;
    this.look(scene);
  }

  look(scene) {
    scene.measured = true;
    const tiles = [...scene.guests.map((g) => g.m.spot), ...scene.folk.filter((f) => f.c && f.m.arrived).map((f) => ({ x: f.c.tileX, y: f.c.tileY })), ...(scene.def.props ?? []).map(([, x, y]) => ({ x: scene.x + x, y: scene.y + y }))];
    const cover = coverMap(this.world, tiles, getSeason(this.state.time.day).key);
    scene.vis = { n: tiles.length, ok: tiles.filter((t) => (cover.get(`${t.x},${t.y}`) ?? 0) < R.scene.cover).length, people: scene.guests.length + scene.folk.filter((f) => f.c && f.m.arrived).length };
  }

  /** Veda: konuklar geldikleri yoldan gider, sakinler işine döner; iz kalır. */
  leave(scene) {
    if (scene.phase === 'go') return;
    if (scene.def.find && !scene.echo.f) this.bringHome(scene.echo);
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
    // (57.1) an kartı okunmadan dağılırsa kart yine gelir (ertelenen anda p silinmiştir)
    if (scene.kind === 'day' && TROUBLES[scene.echo.k] && scene.playAt !== null && scene.echo.p !== undefined) this.sceneCard(scene.echo);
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
      const props = e.k === 'drought' && isRainActive(state.weather) ? tr?.props.filter(([kind]) => kind !== 'cracked') : tr?.props; // yağmurda çatlak toprak kalmaz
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
          for (const b of list) at({ x: b.tileX, y: b.tileY + b.definition.size.h }, props);
        } else if (/^(home|work):who2?$/.test(tr.at ?? '')) {
          const who = world.getCharacter(tr.at.endsWith('2') ? e.w2 : e.w);
          const b = world.getBuilding((tr.at.startsWith('home') ? who?.homeId : who?.workplaceId) ?? -1);
          if (b) at({ x: b.tileX, y: b.tileY + b.definition.size.h }, props);
          else if (anchor) at(anchor, props);
        } else if (anchor && !(live && live.kind === 'day')) at(anchor, props);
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
