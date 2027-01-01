// (57.1) Süren karşılıklar: "yarın dinlen" denince ertesi gün işe gitmemek, akşam sofrası, gece yürüyüşü, iki iş denemesi, emeklinin
// uğraşı... Her biri state.echoes.t.f listesinde durur (kayıt-aç sonrası sürer, `l` / `n` sayesinde iki kez olmaz). Brain her yeni kararda
// plan() sorar; zar çekilmez (süre dışında: sistemin üreteci yok, sakin kimliği ve gün yeter).
import { HABIT as R, HABIT_TEXT, DEBT_MEMO, SU } from '../data/troubleHabits.js';
import { ACTIVITIES } from '../data/activities.js';
import { PROFESSIONS } from '../data/apprenticeship.js';
import { BUILDINGS } from '../data/buildings.js';
import { fillVars } from './Echoes.js';
import { addCoins, payCoins } from './Citizens.js';
import { addMemory } from './MemorySystem.js';
import { dominantSkillOf } from './Lineage.js';
import { TROUBLE } from '../data/troubles.js';
import { MEAL_FOOD_COST } from '../data/resources.js';

const T = 16;
const FREE_KINDS = new Set(['social', 'leisure', 'idle']);
// Alışkanlığın başladığı saat: boş vakitteki sakin o saatte bırakıp gider
const STARTS = { rest: [8], early: [18], quiet: [21], walk: [21], job: [17], trial: [8], tales: [19], garden: [9], teach: [14], debt: [17] };

/** Sakinin bugün süren alışkanlıkları (ölçüm ve kartlar da okur). */
export const habitsOf = (state) => state.echoes?.t?.f ?? [];

export class TroubleHabitSystem {
  constructor(game, world, { behavior, apprenticeship }) {
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    this.behavior = behavior;
    this.apprenticeship = apprenticeship;
    this.log = []; // ölçüm; kaydedilmez
    behavior.brain.habits = this;
    const on = (name, fn) => game.events.on(name, fn);
    this.unsubscribers = [
      on('time:hour', (hour) => this.onHour(hour)),
      on('task:finished', ({ character, task } = {}) => task?.habit && this.onDone(character, task.habit)),
      on('echo:returned', ({ echo } = {}) => this.onReturn(echo)),
    ];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
    if (this.behavior.brain.habits === this) this.behavior.brain.habits = null;
  }

  get list() {
    return habitsOf(this.state);
  }

  set(list) {
    const t = this.state.echoes?.t;
    if (!t) return;
    if (list.length) t.f = list;
    else delete t.f;
  }

  /** Yeni alışkanlık (aynı sakinde aynı türden eskisinin yerine geçer). extra: { x } */
  add(e, who, extra = {}) {
    if (!who) return null;
    const day = this.state.time.day;
    const def = R[e];
    let a = day + (def.from ?? 0);
    if (e === 'job' && this.state.time.hour >= def.last) a += 1; // akşam geçti: yarından başlar
    const h = { e, w: who.id, a, b: a + def.days - (e === 'season' ? 0 : 1), ...extra };
    const echoes = (this.state.echoes ??= { q: [] });
    const t = (echoes.t ??= { n: day + TROUBLE.first, h: [] });
    t.f = [...(t.f ?? []).filter((x) => !(x.e === e && x.w === who.id)), h].slice(-R.max);
    this.log.push({ t: 'add', e, w: who.id, day, a: h.a, b: h.b });
    this.nudge(h);
    return h;
  }

  /** (58) Kasa borcu tam dönmediyse 7-14 gün sonra bir kez daha hatırlanır (x: ilk seferde hiç ödenmediyse 0, y: kalan). */
  onReturn(echo) {
    if (echo?.k !== 'purse' || echo.o !== 'loan') return;
    const paid = Number(echo.y) || 0;
    const rest = TROUBLE.loan - paid;
    const who = this.world.getCharacter(echo.w);
    if (rest <= 0 || !who) return;
    const day = this.state.time.day;
    const [lo, hi] = R.debt.after;
    const a = day + lo + ((who.id + day) % (hi - lo + 1));
    const h = { e: 'debt', w: who.id, a, b: a + R.debt.grace, x: paid ? 1 : 0, y: rest };
    const echoes = (this.state.echoes ??= { q: [] });
    const t = (echoes.t ??= { n: day + TROUBLE.first, h: [] });
    t.f = [...(t.f ?? []).filter((x) => !(x.e === 'debt' && x.w === who.id)), h].slice(-R.max);
    this.log.push({ t: 'add', e: 'debt', w: who.id, day, a: h.a, b: h.b });
  }

  /** Gönlünü hediyeyle alan: oburlar ve eli mutfağa yatkın olanlar; ötekiler iş görür. */
  gifts(c) {
    return (c.traits ?? []).includes('glutton') || dominantSkillOf(this.state, c) === 'cooking';
  }

  /** Borç kapanır: kesesi yetiyorsa para kasaya döner; yetmiyorsa how ('gift' | 'job') ile gönül alınır. */
  closeDebt(h, c, how) {
    this.set(this.list.filter((x) => x !== h));
    const paid = (c.coins ?? 0) >= h.y && payCoins(c, h.y) !== false;
    if (paid) this.state.resources.gold = (this.state.resources.gold ?? 0) + h.y;
    const kind = paid ? 'paid' : how;
    addMemory(this.state, c, DEBT_MEMO[kind], kind === 'job' ? 'hammer' : 'heart', { kind: 'town', fond: true });
    const key = paid ? (h.x ? 'debtRest' : 'debtPaid') : how === 'job' ? 'debtJob' : 'debtGift';
    this.tell('purse', HABIT_TEXT[key], c, { coins: h.y });
  }

  /** Crowded.fix: düzenlenen evde oturanlar birkaç gün keyfini ve gücünü biraz daha yavaş harcar. */
  cozy(home) {
    const until = this.state.totalMinutes + R.cozy.days * 1440;
    for (const c of this.state.characters) if (c.homeId === home?.id) c.buffs.cozy = until;
  }

  active(c, e) {
    const day = this.state.time.day;
    return this.list.find((h) => h.w === c.id && h.e === e && day >= h.a && day <= h.b) ?? null;
  }

  /** İşi vaktinde bırakma: süren akşam sofrası alışkanlığında mesai 17:00'de biter. null: artık yeni iş alınmaz. */
  workCap(c, hour, duration) {
    const h = this.active(c, 'early');
    if (!h || this.state.time.day === h.a) return duration;
    const left = (R.early.leave - hour) * 60 - 10;
    if (left < 20) return null;
    return Math.min(duration, Math.floor(left));
  }

  // ---------------------------------------------------------------------------------------------------------------- günün planı

  /** Brain, uykudan önce sorar: akşam sofrası (yorgunluktan kestirmeye yatsa da o akşam oturup yer). */
  table(c, hour) {
    const h = this.list.length ? this.active(c, 'early') : null;
    const [from, to] = R.early.supper;
    if (!h || h.l === this.state.time.day || hour < from || hour >= to) return null;
    const plan = this.supper(c);
    return plan ? { ...plan, habit: 'early' } : null;
  }

  /** Brain, mesai dalından hemen önce sorar: bu sakinin şu an süren alışkanlığı varsa planı, yoksa null. */
  plan(c, hour) {
    if (!this.list.length) return null;
    const day = this.state.time.day;
    const within = ([from, to]) => (to > 24 ? hour >= from || hour < to - 24 : hour >= from && hour < to);
    for (const e of ['rest', 'quiet', 'walk', 'job', 'trial', 'tales', 'garden', 'teach', 'debt']) {
      const h = this.active(c, e);
      if (!h) continue;
      let plan = null;
      if (e === 'rest' && within(R.rest.hours)) plan = this.atDoor(c, h.x ? 'troubleChores' : 'troubleRest', R.restSession);
      else if (e === 'quiet' && within(R.quiet.hours)) plan = this.indoors(c, 'troubleQuiet');
      else if (e === 'walk' && within(R.walk.hours) && h.l !== day) plan = this.walk(c, h);
      else if (e === 'job' && within(R.job.hours) && h.l !== day) plan = this.atPlaza(c, 'troubleJob');
      else if (e === 'debt' && within(R.debt.hours) && (c.coins ?? 0) < h.y && !this.gifts(c)) plan = this.atPlaza(c, 'troubleJob');
      else if (e === 'trial' && hour >= 8 && hour < R.early.leave) plan = this.trial(c, h);
      else if (e === 'tales' && within(R.tales.hours) && h.l !== day) plan = this.atPlaza(c, 'troubleTales', 'campfire');
      else if (e === 'garden' && within(R.garden.hours) && h.l !== day) plan = this.garden(c);
      else if (e === 'teach' && within(R.teach.hours) && h.l !== day) plan = this.teach(c);
      if (plan) return { ...plan, habit: e };
    }
    return null;
  }

  length(c, [lo, hi]) {
    return lo + ((c.id * 7 + this.state.time.day * 13) % (hi - lo + 1));
  }

  home(c) {
    const home = this.world.getBuilding(c.homeId);
    return home && !home.underConstruction ? home : null;
  }

  door(c, building) {
    const doors = building ? this.world.getSpots(building) : [];
    return doors.length ? this.behavior.brain.nearest(doors, c) : null;
  }

  atDoor(c, activity, session = R.session) {
    const home = this.home(c);
    const spot = this.door(c, home);
    return spot ? { activity, spot, faceTarget: home.center, duration: this.length(c, session) } : null;
  }

  indoors(c, activity) {
    const home = this.home(c);
    if (!home) return null;
    if (c.insideBuildingId === home.id) return { activity, buildingId: home.id, duration: this.length(c, R.session) };
    const spot = this.door(c, home);
    return spot ? { activity, buildingId: home.id, spot, finalPoint: home.entrancePoint, duration: this.length(c, R.session) } : null;
  }

  supper(c) {
    const plan = this.indoors(c, 'meal');
    if (!plan || !this.behavior.economy.canFeed(MEAL_FOOD_COST)) return null;
    return { ...plan, duration: this.behavior.brain.durationFor('meal') };
  }

  /** Meydandaki toplanma yeri (ateş ya da havuz); yoksa kapısının önü. */
  atPlaza(c, activity, prefer = 'fountain') {
    const types = prefer === 'campfire' ? ['campfire', 'fountain', 'gazebo'] : ['fountain', 'campfire', 'gazebo'];
    for (const type of types) {
      for (const b of this.world.getCompleted(type)) {
        const spots = this.world.freeGatherSpots(b, c.id);
        if (spots.length) return { activity, spot: this.behavior.brain.nearest(spots, c), reserve: true, faceTarget: b.center, duration: this.length(c, R.session) };
      }
    }
    return this.atDoor(c, activity);
  }

  /** Kasabada su kıyısı var mı? (yazılar ve gece yürüyüşü buna göre) */
  su() {
    return this.world.riverbankSpots.length ? SU.river : SU.road;
  }

  walk(c, h) {
    const brain = this.behavior.brain;
    const origin = this.home(c) ?? { tileX: c.tileX, tileY: c.tileY };
    const far = (s) => Math.hypot(s.x - origin.tileX, s.y - origin.tileY);
    const pool = this.world.riverbankSpots.length
      ? [...this.world.riverbankSpots].sort((a, b) => far(a) - far(b)).slice(0, 12)
      : [...this.world.strollSpots].sort((a, b) => far(b) - far(a)).slice(0, 12);
    const spot = pool.find((s) => this.world.findPath(brain.originTile(c), s));
    if (!spot) return null;
    if (!h.n) {
      h.n = 1;
      this.tell('night', HABIT_TEXT.walk, c, { su: this.su() }, { x: spot.x, y: spot.y });
    }
    return { activity: 'nightWalk', spot, reserve: true, facing: spot.facing ?? 'down', duration: this.length(c, R.session) };
  }

  garden(c) {
    const spot = this.behavior.brain.pickNearby(this.world.flowerSpots, c, 20);
    return spot ? { activity: 'troubleGarden', spot, reserve: true, facing: spot.facing ?? 'down', duration: this.length(c, R.session) } : this.atDoor(c, 'troubleGarden');
  }

  teach(c) {
    const skill = dominantSkillOf(this.state, c);
    const shop = this.world.buildings.find((b) => b.functional && PROFESSIONS[b.type]?.skill === skill);
    const spot = this.door(c, shop);
    return spot ? { activity: 'troubleTeach', buildingId: shop.id, spot, faceTarget: shop.center, duration: this.length(c, R.session) } : this.atPlaza(c, 'troubleTeach');
  }

  /** İkisini de dene: ilk iki gün bir tezgâh, sonraki iki gün öteki (x: [yapı, yapı]). */
  trial(c, h) {
    const id = h.x?.[this.state.time.day - h.a < R.trial.stage ? 0 : 1];
    const building = this.world.getBuilding(id);
    if (!building?.functional) return null;
    if (c.apprenticeship?.buildingId === building.id) {
      const real = this.apprenticeship.planFor(c); // usta tezgâhtaysa gerçek ders
      if (real) return real;
    }
    const spot = this.door(c, building);
    return spot ? { activity: 'troubleTrial', buildingId: building.id, spot, faceTarget: building.center, duration: this.length(c, R.session) } : null;
  }

  // ---------------------------------------------------------------------------------------------------------------- takvim

  onDone(c, e) {
    const h = this.list.find((x) => x.e === e && x.w === c?.id);
    if (!h) return;
    const day = this.state.time.day - (this.state.time.hour < 5 ? 1 : 0); // gece yürüyüşü gece yarısını geçse de o gecenindir
    this.log.push({ t: 'done', e, w: c.id, day, hour: this.state.time.hour });
    if (e === 'debt') { this.closeDebt(h, c, 'job'); return; }
    if (e === 'job') {
      if (h.l === day) return;
      h.n = (h.n ?? 0) + 1;
      h.l = day;
      if (h.n >= R.job.times) this.pay(h, c);
      return;
    }
    if (e === 'early' && !h.n) { h.n = 1; this.tell('tired', HABIT_TEXT.supper, c); } // ilk sofra gerçekten yenince
    h.l = day;
  }

  pay(h, c) {
    const coins = Math.round((TROUBLE.wage * Math.min(h.n ?? 0, R.job.times)) / R.job.times);
    this.set(this.list.filter((x) => x !== h));
    if (!coins) return;
    addCoins(c, coins);
    this.tell('purse', h.n >= R.job.times ? HABIT_TEXT.jobDone : HABIT_TEXT.jobHalf, c, { coins });
  }

  onHour(hour) {
    if (!this.list.length) return;
    const day = this.state.time.day;
    for (const h of [...this.list]) {
      const c = this.world.getCharacter(h.w);
      if (!c) { this.set(this.list.filter((x) => x !== h)); continue; }
      if (h.e === 'trial') {
        if (day > h.b && hour >= 7) this.pick(h, c);
        else if (day >= h.a && day <= h.b && hour >= 7) this.stage(h, c);
      } else if (h.e === 'debt') {
        if (day < h.a || hour < R.debt.hour) continue;
        if ((c.coins ?? 0) >= h.y || this.gifts(c) || day > h.b) { this.closeDebt(h, c, 'gift'); continue; }
      } else if (h.e === 'season') {
        if (day >= h.b && hour >= 8) this.season(h, c);
        continue;
      } else if (day > h.b) {
        if (h.e === 'job') this.pay(h, c);
        else this.set(this.list.filter((x) => x !== h));
        continue;
      }
      if (day >= h.a && day <= h.b && STARTS[h.e]?.includes(hour)) this.nudge(h);
    }
  }

  /** Başlama saatinde boş vakitteki sakin elindekini bırakır (mahalle anı ve acil işler bölünmez). */
  nudge(h) {
    const c = this.world.getCharacter(h.w);
    const hour = this.state.time.hour;
    const day = this.state.time.day;
    if (!c?.task || day < h.a || day > h.b || !STARTS[h.e]?.some((x) => hour >= x && hour < x + 2)) return;
    if (c.task.mahalleId || c.task.habit === h.e || c.away) return;
    if (h.e === 'early' && c.task.activity === 'sleep' && c.task.nap) { this.behavior.endTask(c); return; } // sofra vakti: kestirme biter
    if (FREE_KINDS.has(ACTIVITIES[c.task.activity]?.kind)) this.behavior.endTask(c);
  }

  /** Denemenin o günkü tezgâhı: çıraklık gerçekten oraya geçer. */
  stage(h, c) {
    const id = h.x?.[this.state.time.day - h.a < R.trial.stage ? 0 : 1];
    const building = this.world.getBuilding(id);
    if (!building || c.apprenticeship?.buildingId === id || h.l === this.state.time.day) return;
    h.l = this.state.time.day;
    if (c.apprenticeship) this.apprenticeship.release(c, 'trial');
    this.apprenticeship.enroll(c, building, { byPlayer: true });
    if (c.task && FREE_KINDS.has(ACTIVITIES[c.task.activity]?.kind)) this.behavior.endTask(c);
  }

  /** Dört gün bitti: eli hangi işe yatkınsa (kişilik, sonra emek; eşitlikte gönlündeki) o tezgâhta kalır. */
  pick(h, c) {
    this.set(this.list.filter((x) => x !== h));
    const [own, family] = (h.x ?? []).map((id) => this.world.getBuilding(id));
    if (!c.apprenticeship || !own) return;
    const aptitude = (b) => (b ? (c.profile.skillPreference?.[PROFESSIONS[b.type].skill] ?? 0) * 1000 + (c.skills?.[PROFESSIONS[b.type].skill] ?? 0) : -Infinity);
    const chosen = family && aptitude(family) > aptitude(own) ? family : own;
    if (c.apprenticeship.buildingId !== chosen.id) {
      this.apprenticeship.release(c, 'trial');
      this.apprenticeship.enroll(c, chosen, { byPlayer: true });
    }
    const pick = (BUILDINGS[chosen.type]?.name ?? PROFESSIONS[chosen.type].name).toLocaleLowerCase('tr');
    const name = PROFESSIONS[chosen.type].name.toLocaleLowerCase('tr');
    const echo = [...(this.state.echoes?.q ?? [])].reverse().find((e) => e.k === 'path' && e.w === c.id);
    if (echo) echo.n = [echo.n?.[0] ?? c.name, echo.n?.[1] ?? null, name]; // dönüş kartı seçtiği işi söyler
    addMemory(this.state, c, `${PROFESSIONS[chosen.type].name} işinde karar kıldı`, 'hammer', { kind: 'apprentice' });
    this.log.push({ t: 'pick', w: c.id, day: this.state.time.day, building: pick });
    this.tell('path', HABIT_TEXT.pick, c, { pick: name });
  }

  /** "Bir mevsim aile ocağında": mevsim sonunda kalır mı, kişiliği belirler (x: 1 = gönlü başka işte). */
  season(h, c) {
    this.set(this.list.filter((x) => x !== h));
    if (!c.apprenticeship) return;
    const own = this.world.getBuilding(h.y);
    if (!h.x || !own) { this.tell('path', HABIT_TEXT.stay, c); return; }
    this.apprenticeship.release(c, 'season');
    if (!this.apprenticeship.enroll(c, own, { byPlayer: true })) {
      this.apprenticeship.enroll(c, this.world.getBuilding(h.f), { byPlayer: true });
      this.tell('path', HABIT_TEXT.stay, c);
      return;
    }
    this.tell('path', HABIT_TEXT.leave, c, { pick: PROFESSIONS[own.type].name.toLocaleLowerCase('tr') });
  }

  /** Kısa kart: "Git" sakine götürür. */
  tell(k, template, c, vars = {}, place = null) {
    const text = fillVars(template, { who: c.name, ...vars });
    if (!text) return;
    this.log.push({ t: 'card', k, text, day: this.state.time.day, hour: this.state.time.hour });
    this.events.emit('trouble:moment', { k, text, who: c, place: place ?? { x: Math.floor(c.x / T), y: Math.floor(c.y / T) } });
  }
}
