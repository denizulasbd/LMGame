// (57.1) Komşunun Gönlü: derdi olan sakin boş vaktinde meydana gelir, başında işaretle bekler; oyuncu dokununca karar penceresi açılır
// (oyun ancak o zaman durur). Gelinmezse akşam evine döner, ertesi gün bir kez daha gelir; yine gelinmezse işi kendi çözer.
// Kurallar Troubles.js'te, sözler data/troubles.js'te, seçimin hayatı değiştirmesi TroubleOutcome.js'te.
// Yayınladığı: 'trouble:waiting' { character, again } · 'trouble:left' { character } (akşam ya da erteleme) · 'trouble:closed'
//              'trouble:resolved' { k, o, bad, self, who, who2, text, name }
// Dinlediği: 'time:hour', 'ui:talkTrouble', 'trouble:chosen' (DilemmaSystem)
import { TROUBLE as R, TROUBLES, TROUBLE_TEXT } from '../data/troubles.js';
import { ECHO } from '../data/echoes.js';
import { pickTrouble, stillValid, gapOf, selfText, petNameFor, inTown, tiredSample } from './Troubles.js';
import { echoesOf, townBusy } from './Echoes.js';
import { chapterDue } from './StoryArcs.js';
import { isEligibleForMahalle } from './Mahalle.js';
import { targetsFor, findSpot, gateOf } from './EchoPlaces.js';
import { addMemory } from './MemorySystem.js';
import { isBedtime } from '../ai/TraitProfile.js';

const T = 16;

export class TroubleSystem {
  /**
   * @param {{ behavior, mahalle, dilemmas: () => object, echoes: () => object, outcome: object }} services
   */
  constructor(game, world, services, { attract = false } = {}) {
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    Object.assign(this, services);
    this.attract = attract;
    this.unsubscribers = [];
    this.m = null; // bekleme yerine yürüyüş
    this.tile = null;
    this.log = []; // ölçüm (kaydedilmez)
    this.announce = null; // kart, dinleyenler kurulduktan sonra (ilk adımda) duyurulur
    if (attract) return;
    const on = (name, fn) => this.unsubscribers.push(game.events.on(name, fn));
    on('time:hour', (hour) => this.onHour(hour));
    on('ui:talkTrouble', () => this.talk());
    on('trouble:chosen', (p) => this.onChosen(p));
    // Kasabayı saran bir şey olursa bekleyen sakin sonra gelir
    on('dilemma:opened', ({ active } = {}) => { if (active?.kind !== 'trouble') this.defer(); });
    for (const name of ['crisis:fireStarted', 'revolt:started', 'rally:rung', 'festival:started']) on(name, () => this.defer());
    for (const name of ['population:left', 'population:dying']) on(name, ({ character } = {}) => this.onGone(character?.id));
    this.resume();
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  get store() {
    const echoes = (this.state.echoes ??= { q: [] });
    return (echoes.t ??= { n: this.state.time.day + R.first, h: [] });
  }

  /** Bekleyen dert (yoksa null). */
  get current() {
    return this.state.echoes?.t?.c ?? null;
  }

  get person() {
    const cur = this.current;
    return cur ? this.world.getCharacter(cur.w) ?? null : null;
  }

  /** Sakin şu an meydanda (ya da yolda) seni bekliyor mu? */
  get holding() {
    return this.person?.task?.mahalleId === 'trouble' ? this.person : null;
  }

  resume() {
    for (const c of this.world.characters) if (c.task?.mahalleId === 'trouble') { c.task = null; c.gesture = null; c._inMahalle = null; }
    const cur = this.current;
    const hour = this.state.time.hour;
    // Beklerken ya da penceresi açıkken kaydedildiyse aynı gün yine meydandadır
    if (cur && (this.state.dilemma?.active?.kind === 'trouble' || (cur.l === this.state.time.day && hour < R.evening))) this.come(cur, { again: cur.v > 0 });
  }

  /** Büyük karar, açık bölüm, şenlik, kriz, dönüş günü: sakin beklemeye gelmez. */
  blocked() {
    const { state } = this;
    const day = state.time.day;
    if (state.dilemma?.active) return true;
    if (Object.values(state.dilemma?.history ?? {}).includes(day)) return true;
    if (state.echoes?.day === day || chapterDue(state) || townBusy(state)) return true;
    // Vakti gelmiş bir 57 dönüşü, dönüş saatleri geçene kadar yolu tutar; o saatte de olmadıysa o gün dönüş günü değildir
    return state.time.hour <= ECHO.back.hours[1] && echoesOf(state).some((e) => !Number.isFinite(e.r) && e.u <= day && day >= e.d + ECHO.back.min);
  }

  /** İşi, uykusu, yemeği, tedavisi bölünmeden gelebilir mi? */
  free(c, k) {
    const { state } = this;
    const hour = state.time.hour + state.time.minute / 60;
    if (!c || !inTown(c) || !isEligibleForMahalle(state, c, hour, 60, 0) || isBedtime(c.profile, hour)) return false;
    const th = c.profile?.thresholds ?? {};
    return c.needs.hunger >= (th.hunger ?? 35) + R.margin && c.needs.energy >= (th.energy ?? 25) + (k === 'tired' ? 2 : R.margin);
  }

  onHour(hour) {
    if (this.attract) return;
    const t = this.store;
    const day = this.state.time.day;
    if (hour === R.tiredHour) t.y = tiredSample(this.state, t.y);
    const cur = t.c;
    const open = hour >= R.hours[0] && hour <= R.hours[1];
    if (cur) {
      if (this.state.dilemma?.active?.kind === 'trouble') return;
      if (!stillValid(this.state, cur)) { this.close(); return; }
      const c = this.holding;
      if (c) {
        const th = c.profile?.thresholds ?? {};
        if (hour >= R.evening || isBedtime(c.profile, hour) || c.needs.hunger < (th.hunger ?? 35) || c.needs.energy < (th.energy ?? 25)) this.goHome();
        return;
      }
      if (day - cur.d >= R.giveUp) { if (cur.v) this.selfResolve(); else this.close(); return; }
      if (open && cur.l !== day && !this.blocked() && this.free(this.person, cur.k)) this.come(cur, { again: cur.v > 0 });
      return;
    }
    if (day < t.n || !open || this.blocked()) return;
    const pick = pickTrouble(this.state, (c, k) => this.free(c, k));
    if (!pick) return;
    const next = { ...pick, d: day, v: 0, l: 0 };
    t.c = next;
    if (!this.come(next, { again: false })) delete t.c;
  }

  /** Meydanda görünür bir yer bulup sakini çağırır. */
  come(cur, { again }) {
    const c = this.world.getCharacter(cur.w);
    if (!c) return false;
    const { world, state } = this;
    const gate = gateOf(world);
    const busy = new Set();
    for (const other of world.characters) if (other !== c && other.visible) busy.add(`${Math.floor(other.x / T)},${Math.floor(other.y / T)}`);
    const spot = findSpot(world, targetsFor(world, 'plaza', { gate }), { must: [[0, 0], [0, 1], [0, -1]], nice: [[-1, 0], [1, 0]] }, { day: state.time.day, blocked: (x, y) => busy.has(`${x},${y}`), radius: R.seats });
    if (!spot) return false;
    if (c.task) this.behavior.endTask(c);
    c.task = { activity: 'mahalle', phase: 'perform', elapsed: 0, duration: 900, mahalleId: 'trouble', mahalleKey: 'trouble' };
    c._inMahalle = 'trouble';
    c.activityLabel = TROUBLE_TEXT.coming;
    this.m = { goal: null, stuck: 0, arrived: false };
    this.tile = { x: spot.x, y: spot.y };
    cur.l = state.time.day;
    this.log.push({ t: 'come', k: cur.k, w: cur.w, day: state.time.day, hour: state.time.hour, again });
    this.announce = { character: c, again, k: cur.k };
    return true;
  }

  release(c) {
    if (!c) return;
    if (c.task?.mahalleId === 'trouble') this.behavior.endTask(c);
    if (c._inMahalle === 'trouble') c._inMahalle = null;
    c.gesture = null;
    c.sortLift = 0;
    this.m = null;
    this.announce = null;
  }

  /** Akşam oldu: evine döner. İkinci gelişse işi kendi çözer. */
  goHome() {
    const cur = this.current;
    const c = this.person;
    this.release(c);
    cur.v += 1;
    this.log.push({ t: 'home', k: cur.k, day: this.state.time.day, v: cur.v });
    this.events.emit('trouble:left', { character: c });
    if (cur.v >= R.visits) this.selfResolve();
  }

  /** Araya başka bir şey girdi: geliş sayılmaz, vakit bulunca yine gelir. */
  defer() {
    const cur = this.current;
    const c = this.holding;
    if (!cur || !c) return;
    this.release(c);
    cur.l = 0;
    this.events.emit('trouble:left', { character: c });
  }

  /** Dert ortadan kalktı: sessizce kapanır. */
  close() {
    const c = this.person;
    this.release(c);
    const t = this.store;
    this.log.push({ t: 'close', k: t.c?.k, day: this.state.time.day });
    delete t.c;
    t.n = this.state.time.day + 1;
    this.events.emit('trouble:closed', { character: c });
  }

  onGone(id) {
    const cur = this.current;
    if (cur && (cur.w === id || cur.w2 === id)) this.close();
  }

  /** Dokunuldu: karar penceresi açılır. */
  talk() {
    const cur = this.current;
    if (!cur || !this.holding || this.state.dilemma?.active) return false;
    if (!stillValid(this.state, cur)) { this.close(); return false; }
    const pet = cur.k === 'pup' ? petNameFor(this.state, cur.w) : null;
    return this.dilemmas().openTrouble({ ...cur, ...(pet ? { pet } : {}) });
  }

  /** Dert kayda geçer, sıradaki için ara başlar. */
  settle() {
    const t = this.store;
    const cur = t.c;
    const day = this.state.time.day;
    t.h = [...t.h.filter(([, , d]) => day - d < R.coolDays), Number.isInteger(cur.w2) ? [cur.k, cur.w, day, cur.w2] : [cur.k, cur.w, day]];
    t.n = day + gapOf(this.state, day);
    delete t.c;
  }

  onChosen({ active, option } = {}) {
    const cur = this.current;
    if (!cur || !option) return;
    const who = this.person;
    const who2 = this.world.getCharacter(cur.w2) ?? null;
    this.release(who);
    this.settle();
    const name = TROUBLES[cur.k].name;
    addMemory(this.state, who, option.bad ? TROUBLE_TEXT.memoBad(name) : TROUBLE_TEXT.memo(name), option.bad ? 'sulk' : 'heart', { kind: 'town', fond: !option.bad });
    if (who?.visible && !who.isSleeping) who.showBubble(option.bad ? 'sulk' : 'heart', 3);
    const place = this.outcome?.apply({ ...cur, pet: active?.pet ?? null }, option, { who, who2 }) ?? null;
    this.log.push({ t: 'chosen', k: cur.k, o: option.id, bad: option.bad, day: this.state.time.day, text: option.result });
    this.events.emit('trouble:resolved', { k: cur.k, o: option.id, label: option.label, bad: option.bad, self: false, who, who2, text: option.result, name, place: place ?? (who ? { x: Math.floor(who.x / T), y: Math.floor(who.y / T) } : null) });
  }

  /** İki gün kimse dinlemedi: kendi kişiliğince çözer. Cezası yok. */
  selfResolve() {
    const cur = this.current;
    const who = this.person;
    const who2 = this.world.getCharacter(cur.w2) ?? null;
    const pet = cur.k === 'pup' ? petNameFor(this.state, cur.w) : null;
    const text = selfText(this.state, cur, pet);
    this.release(who);
    this.settle();
    const name = TROUBLES[cur.k].name;
    if (who) addMemory(this.state, who, TROUBLE_TEXT.selfMemo(name), 'book', { kind: 'town' });
    this.outcome?.selfApply({ ...cur, pet }, { who, who2 });
    this.log.push({ t: 'self', k: cur.k, day: this.state.time.day, text });
    this.events.emit('trouble:resolved', { k: cur.k, o: TROUBLES[cur.k].self, self: true, who, who2, text, name, place: who ? { x: Math.floor(who.x / T), y: Math.floor(who.y / T) } : null });
  }

  update() {
    if (this.attract) return;
    const c = this.holding;
    if (!c) return;
    if (this.announce) {
      this.events.emit('trouble:waiting', this.announce);
      this.announce = null;
    }
    c.task.elapsed = 0;
    c.sortLift = R.lift;
    c.speech = null;
    c.bubble = null;
    if (!this.m || !this.tile) return;
    if (!this.m.arrived) {
      if (!this.mahalle.walkToTile(c, this.m, this.tile)) return;
      this.m.arrived = true;
    }
    c.pose = 'gather';
    c.facing = 'down';
    c.activityLabel = TROUBLE_TEXT.waiting;
    // Arada bir el sallar: "buradayım"
    c.gesture = Math.floor(this.state.totalMinutes / 4 + c.id) % 5 === 0 ? 'wave' : null;
  }
}
