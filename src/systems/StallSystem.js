// (54.1) Şenlik Tezgâhı: şenlik günü duyuruyla birlikte (mevsim şenliğinde 08:00, panayırda 06:00) sahnenin kenarında kurulur, şenlik bitince
// toplanır. Harita matrisine yazılmaz: yolu kapatmaz, yalnızca çizilir. Kurallar Stall.js'te, sayılar ve metinler data/stall.js'te. Zar çekmez.
//
//   Oyuncu   : 'ui:openStall' pencereyi açar; 'ui:buyStall' { kind } hazineden öder. Süs çantaya girer (state.stall.bag; İnşa Et menüsünde
//              görünür), giysi ertesi sabahtan 7 gün takılır, sürpriz o akşam bir kez oynar, hatıra Yıllık'taki yıla yazılır.
//   Tezgâhtar: şenlik başlayana dek tabela bekler (kimse işinden kalmaz); şenlikte huyuna en uygun kişi tezgâhın arkasına geçer.
//   Sakinler : şenlikteyken sırayla uğrar, kendi keselerinden küçük bir şey alır, çoğunu birine götürür. Şenlik sahnesi (FestivalSceneSystem)
//              her adımda "bu kişi tezgâhla mı ilgileniyor" diye sorar (busy); öyleyse onu bu sistem oynatır (play).
//   Sürpriz  : herkes durur, bakar (gaze); çizimi rendering/StallShow.js.
// Durum: state.stall (isteğe bağlı kayıt alanı; biçimi Stall.js'in başında).
// Olaylar: 'stall:opened' { festival, open }, 'stall:closed', 'stall:bought' { kind, item, text }, 'stall:shown' { season, text }.
import { STALL as S, STALL_ITEMS, STALL_TEXT, STALL_LINES, STALL_GRUMPY_NEXT } from '../data/stall.js';
import { SCENES, SCENE_RULES as R, familyOf } from '../data/festivalScenes.js';
import { SEASON_FESTIVALS } from '../data/festivals.js';
import { FAIRS } from '../data/fair.js';
import { getSeason } from '../data/seasons.js';
import { gestureClock } from '../rendering/Gestures.js';
import { coverMap } from '../rendering/CoverMap.js';
import { clamp } from '../utils/math.js';
import { dative, ablative } from '../utils/turkish.js';
import { atOdds, roleOf } from './FestivalScene.js';
import { payCoins } from './Citizens.js';
import { putInBag } from './StallBag.js';
import { addMemory } from './MemorySystem.js';
import { boxOf, zoneOf, isOpen, pickWindow, walkFrom, rowsFor } from './StageLayout.js';
import { fairVenue, fairOwnsToday } from './Fair.js';
import { stallOf, stallYear, stallGoods, showStart, wearOf, sellerFor, giftFor, goodFor, goodPrice, payerFor, stallLine } from './Stall.js';

const T = 16;
const has = (c, t) => c.traits.includes(t);
// Perdede işi olmayanlar: bunlar tezgâha gidince sahne eksilmez
const LOOSE = new Set(['edge', 'grumpy', 'bench', 'table', 'front', 'crowd', 'solo', 'stand', 'kids']);

export class StallSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   * @param {{ economy, relationships, conflicts, seasonFestivals }} services
   */
  constructor(game, world, { economy, relationships, conflicts, seasonFestivals }, { attract = false } = {}) {
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    Object.assign(this, { economy, relationships, conflicts, seasonFestivals, attract });
    this.errands = new Map(); // kimlik -> tezgâhla ilgili işi (kaydedilmez)
    this.nextAt = 0;
    this.speechAt = 3;
    this.site = null; // tezgâhın karoları (bugünkü yerinden)
    this.show = null; // süren sürprizin çizim bilgisi { season, p, focus, ... }
    const on = (name, fn) => game.events.on(name, fn);
    this.unsubscribers = [
      on('seasonFestival:announced', () => this.open(false)),
      on('fair:prep', () => this.open(true)),
      on('fair:cancelled', () => this.close()),
      on('festival:started', ({ festival, venue, fair } = {}) => festival?.name && this.settle(venue, Boolean(fair))),
      on('seasonFestival:ended', () => this.close()),
      on('fair:ended', () => this.close()),
      on('time:newDay', () => { if (this.state.stall?.open && !stallOf(this.state)) this.close(); }),
      on('time:hour', () => this.hourly()),
      on('building:placed', ({ building } = {}) => this.onBuilt(building)),
      on('ui:buyStall', ({ kind } = {}) => this.buy(kind)),
    ];
    world.stall = this;
    // Kayıttan: dünden kalan tezgâh toplanır; bugünkü yerine kurulur
    if (this.state.stall?.open && !stallOf(this.state)) this.state.stall.open = null;
    if (stallOf(this.state)) this.place();
    else if (!attract && fairOwnsToday(this.state)) this.open(true); // tezgâhsız sürümden şenlik gününde kaydedilmiş oyun
    else if (!attract && this.state.seasonFestival?.stage && this.state.seasonFestival.day === this.state.time.day) this.open(false);
    this.dress();
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
    if (this.world.stall === this) this.world.stall = null;
  }

  get book() {
    return (this.state.stall ??= { open: null, bag: {}, wear: null, gifts: [] });
  }

  get today() {
    return stallOf(this.state);
  }

  /** Bugünkü şenliğin tanımı (adı, simgesi). */
  festivalOf(open = this.today) {
    return open ? (open.fair ? FAIRS : SEASON_FESTIVALS)[open.k] : null;
  }

  // ---------------------------------------------------------------------------------------------------------------- kurulum ve toplanma

  open(fair) {
    if (this.today) return;
    this.errands.clear();
    this.show = null;
    const open = { d: this.state.time.day, k: getSeason(this.state.time.day).key, y: stallYear(this.state), ...(fair ? { fair: true } : {}), sold: [], seen: [], said: [], owe: [] };
    this.book.open = open;
    if (!this.place()) {
      this.book.open = null; // şenlik yeri yok: tezgâh da yok
      return;
    }
    this.events.emit('stall:opened', { festival: this.festivalOf(open), open });
  }

  close() {
    const { open } = this.book;
    if (!open) return;
    const seller = open.by;
    for (const id of [...this.errands.keys()]) this.finish(id);
    // Dans edenlere verilemeyen hediyeler eve dönerken el değiştirir
    for (const [from, to, good, tie] of open.owe) {
      const [a, b] = [this.world.getCharacter(from), this.world.getCharacter(to)];
      if (a && b && !a.away && !b.away) this.handOver(a, b, { good, tie });
    }
    if (seller !== undefined) this.book.last = seller;
    this.book.open = null;
    this.site = null;
    this.show = null;
    this.events.emit('stall:closed', {});
  }

  /** Şenlik başladı: yer değiştiyse (liman hasarlı, çeşme yıkık) tezgâh yeni yerin yanına taşınır; kurulmamışsa kurulur. */
  settle(venue, fair) {
    if (!this.today) this.open(fair);
    else if (venue && this.site?.venue !== venue.id) this.place(venue);
  }

  onBuilt(b) {
    if (!this.today || !this.site || !b?.definition) return;
    const { w, h } = b.definition.size;
    if (this.site.tiles.some((t) => t.x >= b.tileX && t.x < b.tileX + w && t.y >= b.tileY && t.y < b.tileY + h)) this.place();
  }

  venue(open = this.today) {
    const f = this.state.events.festival;
    if (f.active && f.lastDay === open.d) return this.world.getBuilding(f.venueId);
    return open.fair ? fairVenue(this.world) : this.seasonFestivals.venueFor(SEASON_FESTIVALS[open.k]);
  }

  /**
   * Yer seçimi: şenliğin tek bakışta görülen penceresinde, şenlik yerinin yakınında, görünür, dansa en az değerli karolar (kuytu, duvar dibi).
   * Tezgâh iki karo; tezgâhtar tezgâhın içinde durur, önünde müşteri durabilmelidir. Dar meydanda koşullar sırayla gevşer.
   */
  place(venue = this.venue()) {
    const open = this.today;
    if (!open || !venue) return false;
    const box = boxOf(venue);
    const [w, h] = R.view;
    const wide = zoneOf(this.world, box, w - box.w, h - box.h);
    const cover = coverMap(this.world, wide, open.k, []);
    const walk = walkFrom(this.world, box);
    for (const t of wide) t.walk = walk.get(`${t.x},${t.y}`) ?? 99;
    const clear = wide.filter((t) => t.walk <= R.walk[1] && (cover.get(`${t.x},${t.y}`) ?? 0) < R.hidden);
    const win = pickWindow(box, clear);
    const at = new Map(clear.map((t) => [`${t.x},${t.y}`, t]));
    const tile = (x, y) => at.get(`${x},${y}`);
    const inWin = (t) => t && t.x >= win.x0 && t.x <= win.x1 && t.y >= win.y0 && t.y <= win.y1;
    const room = (x, y) => { let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (tile(x + dx, y + dy)) n++; return n; };
    // Kayıttaki yer hâlâ uygunsa aynı yerde durur
    const fits = (x, y, loose) => {
      const need = loose ? [[0, 0], [1, 0], [0, 1]] : [[0, 0], [1, 0], [0, 1], [1, 1]];
      return need.every(([dx, dy]) => tile(x + dx, y + dy));
    };
    // Tezgâh kurulunca dizilere (halay, horon, sofra) kaç kişilik yer kalır
    const people = Math.max(12, Math.round(this.world.characters.length * 0.8));
    const seats = (x, y) => {
      const taken = new Set([[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].map(([a, b]) => `${a},${b}`));
      const inside = (a, b) => at.has(`${a},${b}`) && !taken.has(`${a},${b}`);
      return rowsFor(inside, win, box, people).reduce((n, r) => n + r.n, 0);
    };
    let best = null;
    if (open.tx !== undefined && fits(open.tx, open.ty, true)) best = { x: open.tx, y: open.ty };
    for (const [loose, gap, outside] of best ? [] : [[false, S.gap[0], false], [true, S.gap[0], false], [true, 1.4, false], [true, 1.4, true]]) {
      const list = [];
      for (const t of clear) {
        if (t.gap < gap || (!outside && (!inWin(t) || !inWin(tile(t.x + 1, t.y)) || !inWin(tile(t.x, t.y + 1)))) || !fits(t.x, t.y, loose)) continue;
        // Şenlik yerinin yanı başında (gap: üç karo), çeşmenin hizasında ya da arkasında (önünde dans edilir), kuytuda, önü açık
        const near = Math.min(t.gap, tile(t.x + 1, t.y).gap);
        const v = Math.abs(near - S.gap[1]) * 1.1 + Math.max(0, t.y - box.y - box.h + 1) * 0.5 + (room(t.x, t.y) + room(t.x + 1, t.y)) * 0.16 + t.walk * 0.15 + (isOpen(this.world, t.x - 1, t.y) || isOpen(this.world, t.x + 2, t.y) ? 0 : 5) /* sokağı tıkamasın */ - (tile(t.x + 2, t.y + 1) || tile(t.x - 1, t.y + 1) ? 0.6 : 0);
        list.push({ v, x: t.x, y: t.y });
      }
      if (!list.length) continue;
      // En uygun birkaç yerden, dans dizilerine en az dokunanı
      const top = list.sort((a, b) => a.v - b.v).slice(0, S.tries).map((s) => ({ ...s, n: seats(s.x, s.y) }));
      best = top.sort((a, b) => a.v - a.n * S.seatWorth - (b.v - b.n * S.seatWorth) || a.y - b.y || a.x - b.x)[0];
      break;
    }
    if (!best) return false;
    open.tx = best.x;
    open.ty = best.y;
    const { x, y } = best;
    const free = (a, b) => isOpen(this.world, a, b);
    // Kuyruk: önündeki karo, sonra yana doğru
    const dir = [[1, 1], [-1, 1]].map(([d]) => d).sort((a, b) => lane(b) - lane(a))[0];
    function lane(d) { let n = 0; for (let i = 1; i < 4 && free(x + (d > 0 ? 0 : 1) + d * i, y + 1); i++) n++; return n; }
    const start = dir > 0 ? x : x + 1;
    const queue = [];
    for (let i = 0; i < 4 && free(start + dir * i, y + 1); i++) queue.push({ x: start + dir * i, y: y + 1 });
    while (queue.length < 3) {
      const last = queue.at(-1);
      const next = [[0, 1], [dir, 0], [-dir, 0], [1, 1], [-1, 1]].map(([dx, dy]) => ({ x: last.x + dx, y: last.y + dy })).find((t) => free(t.x, t.y) && t.y > y && !queue.some((q) => q.x === t.x && q.y === t.y));
      if (!next) break;
      queue.push(next);
    }
    const tiles = [{ x, y }, { x: x + 1, y }];
    this.site = { venue: venue.id, x, y, queue, tiles, dir, px: (x + 1) * T, py: (y + 1) * T };
    return true;
  }

  /** Şenlik sahnesinin boş bırakacağı karolar: tezgâh ve kuyruğun başı. */
  reserved() {
    if (!this.today || !this.site) return [];
    const shut = this.today.late || this.waiting; // alışveriş yokken kuyruğun yeri de sahnenindir
    return shut ? this.site.tiles : [...this.site.tiles, ...this.site.queue.slice(0, 2)];
  }

  /** Bu karo tezgâhın kendi karosu mu (yol bulma ve sahne kaçınır)? */
  covers(x, y) {
    const s = this.site;
    return s !== null && y === s.y && (x === s.x || x === s.x + 1);
  }

  /** Şenlik sürerken yol bulma bu karodan kaçınır. Gündüz yalnızca tabela vardır: geçen, tezgâhın arkasından geçer gibi görünür; kimsenin yolu, işi değişmez. */
  busyTile(x, y) {
    return this.site !== null && this.state.events.festival.active && this.covers(x, y);
  }

  /** Dünya pikseli tezgâhın üstünde mi (tıklama)? */
  hitTest(x, y) {
    const s = this.today && this.site;
    return Boolean(s) && x >= s.px - 18 && x <= s.px + 18 && y >= s.py - 34 && y <= s.py + 2;
  }

  // ---------------------------------------------------------------------------------------------------------------- oyuncunun alışverişi

  buy(kind) {
    const open = this.today;
    const row = open && stallGoods(this.state).find((g) => g.kind === kind);
    if (!row?.ok || !this.economy.spend({ gold: row.price })) return false;
    open.sold.push(kind);
    const { name } = row.item;
    if (kind === 'decor') putInBag(this.state, row.item.building, row.tone);
    if (kind === 'wear') this.book.wear = { k: row.item.kind, t: row.tone, d: open.d + 1 };
    if (kind === 'surprise') open.show = { p: 0 };
    if (kind === 'keepsake') this.keep(open.k);
    this.events.emit('stall:bought', { kind, item: row.item, text: STALL_TEXT.journal[kind](name), season: open.k });
    if (!this.attract) this.events.emit('toast', { text: STALL_TEXT.toast[kind](name), tone: 'success', icon: this.festivalOf().icon });
    return true;
  }

  /** Yılın hatırası süren yılın defterine yazılır. */
  keep(season) {
    const cur = this.state.yearbook?.cur;
    if (cur && !cur.keep?.includes(season)) (cur.keep ??= []).push(season);
  }

  // ---------------------------------------------------------------------------------------------------------------- giysi ve hediyeler

  hourly() {
    const { wear, gifts } = this.state.stall ?? {};
    const { day, hour } = this.state.time;
    if (wear && day >= wear.d + S.wearDays) {
      this.state.stall.wear = null;
      this.events.emit('stall:wearOver', { text: STALL_TEXT.wearOver(Object.values(STALL_ITEMS).find((i) => i.wear.kind === wear.k).wear.name) });
    }
    if (gifts?.length) this.state.stall.gifts = gifts.filter((g) => g[2] > this.state.totalMinutes);
    this.dress(hour === 6);
  }

  /** Herkesin giysisi ve elindeki hediye, durumdan (yüklemede, saat başında, alışverişte). morning: takıldığı an (küçük keyif, huysuzun sözü). */
  dress(morning = false) {
    const st = this.state.stall;
    const held = new Map((st?.gifts ?? []).filter((g) => g[2] > this.state.totalMinutes).map((g) => [g[0], g[1]]));
    const nth = st?.wear ? this.state.time.day - st.wear.d : -1;
    for (const c of this.world.characters) {
      const before = c.wear;
      c.wear = st?.wear ? wearOf(this.state, c) : null;
      c.trinket = held.get(c.id) ?? null;
      if (!morning || nth < 0 || nth > 1) continue;
      if (c.wear && !before) c.needs.fun = clamp(c.needs.fun + S.wearFun, 0, 100);
      if (has(c, 'grumpy') && c.visible) c.speech = { text: nth === 0 ? STALL_TEXT.wearSay.grumpyFirst : STALL_GRUMPY_NEXT[st.wear.k], at: -1, duration: S.speechSeconds };
    }
  }

  hold(id, good) {
    const list = this.book.gifts.filter((g) => g[0] !== id);
    this.book.gifts = [...list, [id, good, Math.round(this.state.totalMinutes + S.shop.holdMinutes)]];
    const c = this.world.getCharacter(id);
    if (c) c.trinket = good;
  }

  // ---------------------------------------------------------------------------------------------------------------- şenlik sürerken

  /** Tezgâhla ilgilenen (tezgâhtar, müşteri, hediye götüren) mi? Sahne bu kişilere yer vermez. */
  busy(id) {
    return this.errands.has(id);
  }

  /** Her adımda sahneden önce çağrılır: tezgâhtar, yeni müşteri, sürpriz. */
  update(tick) {
    const open = this.today;
    if (!open || !(tick.gameMinutes > 0)) return;
    const run = this.state.festivalScene?.run;
    if (!run || !SCENES[run.k]?.big || !this.site) return;
    this.runShow(open, run, tick);
    for (const [id, e] of [...this.errands]) {
      const c = this.world.getCharacter(id);
      if (!c || c.task?.activity !== 'festival' || c.task.phase !== 'perform' || (c.mood.grief && e.step !== 'done')) this.finish(id);
    }
    if (this.show) return;
    // Son perde (dans, sofra, ateş başı) ve harman herkesindir: tezgâhtar da şenliğe katılır, tabela geri döner
    if (!open.late && this.lastCall(run) < S.shop.packMinutes) this.pack(open);
    if (open.late || this.waiting) return;
    this.staff(open);
    this.invite(open, run);
  }

  /** Herkesin eline iş düşen ilk perde (kardan adam) sürüyor mu? Sonuna doğru tezgâhtar yerini alır. */
  get waiting() {
    const info = this.world.festivalScene?.stage?.info;
    return Boolean(info) && S.skipActs.includes(info.act.key) && info.t < S.skipUntil;
  }

  /** Alışverişin biteceği perdeye (son perde ya da S.closeActs) kaç dakika kaldı? */
  lastCall(run) {
    const { acts } = SCENES[run.k];
    let share = 0;
    for (let i = 0; i < acts.length - 1 && !S.closeActs.includes(acts[i].key); i++) share += acts[i].share;
    return run.s + (run.e - run.s) * share - this.state.totalMinutes;
  }

  /** Alışveriş biter: müşteriler işini bitirir, tezgâhtar şenliğe döner. */
  pack(open) {
    if ([...this.errands.values()].some((e) => ['queue', 'buy'].includes(e.step))) return;
    open.late = true;
    const { by } = open;
    if (by === undefined) return;
    this.finish(by);
    open.by = by;
  }

  here() {
    return this.world.characters.filter((c) => c.task?.activity === 'festival' && c.task.phase === 'perform' && !c.away && !c.role);
  }

  staff(open) {
    if ([...this.errands.values()].some((e) => e.step === 'sell')) return;
    const all = this.here();
    if (all.length < S.minPeople) return; // üç beş kişilik şenlikte kimse eğlenceden kalmasın: tabela durur
    const c = (open.by !== undefined && all.find((x) => x.id === open.by && x.needs.energy > 15)) || sellerFor(this.state, all.filter((x) => !this.errands.has(x.id)));
    if (!c) return;
    open.by = c.id;
    this.errands.set(c.id, { step: 'sell' });
  }

  get sellerHere() {
    const e = this.errands.get(this.today?.by);
    return Boolean(e?.there);
  }

  /** Sıradaki müşteri: perdede işi olmayanlar önce; aynı anda en çok shop.max kişi. */
  invite(open, run) {
    const now = this.state.totalMinutes;
    if (now < this.nextAt && this.nextAt - now < 60) return;
    this.nextAt = now + S.shop.everyMinutes;
    const share = (now - run.s) / (run.e - run.s);
    const sys = this.world.festivalScene;
    if (!this.sellerHere || this.lastCall(run) < S.shop.packMinutes * 2) return;
    const active = [...this.errands.values()].filter((e) => e.step !== 'sell');
    const crowd = this.here();
    if (active.length >= Math.min(S.shop.max, Math.max(1, Math.floor(crowd.length / S.shop.perPerson)))) return;
    const all = crowd.filter((c) => !this.errands.has(c.id));
    // Verilmeyi bekleyen hediyeler: alacak kişi boştaysa götürülür
    for (const [i, [from, to, good, tie]] of open.owe.entries()) {
      const a = all.find((c) => c.id === from);
      const b = all.find((c) => c.id === to);
      if (!a || !b || !this.loose(sys, a) || !this.reachable(sys, b) || (sys.stage.info.act.stage !== 'gather' && sys.roleIn(a, sys.stage) === 'main')) continue;
      open.owe.splice(i, 1);
      sys.stepOut(a);
      this.errands.set(from, { step: 'bring', to, good, tie, since: now });
      return;
    }
    const queue = active.filter((e) => ['go', 'queue', 'buy'].includes(e.step)).length;
    if (queue >= 3) return;
    const { act, end, i: nth } = sys.stage.info;
    const after = SCENES[run.k].acts[nth + 1];
    const next = end - now < S.shop.hurryBack * (after?.calm ? 0.6 : 1) ? after : null; // sakin perdeye (alay) biraz geç de katılınır
    const list = [];
    for (const c of all) {
      if (open.seen.includes(c.id) || c.mood.grief || c.needs.energy < R.tiredEnergy) continue;
      if (has(c, 'introvert') && (share < S.shop.quietFrom || queue > 0)) continue; // kalabalık dağılınca
      const poor = !Object.keys(S.goods).some((g) => goodPrice(c, g) <= (c.coins ?? 0));
      if (poor && !c.isChild) continue;
      // Perdede işi olan (dans eden, yarışan, sofradaki) çağrılmaz; toplanma perdesinde herkes serbesttir. Yarışmanın seyircisinden en çok biri
      if (!this.loose(sys, c) || (next && roleOf(c, next) === 'main')) continue;
      const fan = act.stage !== 'gather' && sys.roleIn(c, sys.stage) === 'main';
      if (fan && (!act.contest || sys.parts.get(c.id)?.role !== 'crowd' || active.some((e) => e.fan))) continue;
      list.push({ c, fan, v: (fan ? 60 : 0) + Math.hypot(c.tileX - this.site.x, c.tileY - this.site.y) + (c.isChild ? -4 : 0) });
    }
    const pick = list.sort((a, b) => a.v - b.v || a.c.id - b.c.id)[0];
    if (!pick) return;
    open.seen.push(pick.c.id);
    sys.stepOut(pick.c);
    this.errands.set(pick.c.id, { step: 'go', since: now, fan: pick.fan });
  }

  /** Perdede sabit bir yeri (sıra, çift, sofra, yarış) olmayan kişi mi? */
  loose(sys, c) {
    const p = sys?.parts.get(c.id);
    return !p || (LOOSE.has(p.role) && !p.fixed && !p.pair && !p.ring && !p.racer);
  }

  /** Yanına gidilebilir mi: duran biri (dans edip yer değiştirmeyen). */
  reachable(sys, c) {
    const p = sys?.parts.get(c.id);
    return !this.errands.has(c.id) && Boolean(p?.on) && !p.fixed && !p.pair && !p.ring && !p.racer && p.role !== 'kids' && !c.waypoints;
  }

  finish(id) {
    const e = this.errands.get(id);
    this.errands.delete(id);
    const c = this.world.getCharacter(id);
    if (e?.good && e.to !== undefined && !e.given) this.today?.owe.push([id, e.to, e.good, e.tie]); // veremeden bitti: sonra götürür
    if (c) { c.gesture = null; c.prop = null; }
    if (e?.step === 'sell' && this.today) delete this.today.by;
  }

  // ---------------------------------------------------------------------------------------------------------------- kişilerin işi

  /** Sahne, tezgâhla ilgilenen her kişi için çağırır. */
  play(sys, c, stage, tick) {
    const e = this.errands.get(c.id);
    const L = STALL_TEXT.labels;
    c.hurry = R.hurry;
    c.prop = null;
    c.tool = null;
    c.gesture = null;
    c.pose = c.waypoints ? 'walk' : 'gather';
    const now = this.state.totalMinutes;
    const go = (tile) => sys.walk(c, e, this.world.standPoint(tile.x, tile.y), tile);
    if (e.step === 'sell') {
      e.there = sys.walk(c, e, { x: this.site.px, y: this.site.py - 9 }, { x: this.site.x, y: this.site.y }); // tezgâhın içinde: tentenin altından yüzü görünür
      c.activityLabel = L.sell;
      if (!e.there) return;
      const client = [...this.errands].find(([, x]) => x.step === 'buy' && x.there);
      c.facing = 'down';
      c.gesture = client ? 'laugh' : Math.floor(gestureClock.t / 2.4) % 3 === 2 ? 'cheer' : 'wave';
      if (!client) c.activityLabel = L.call;
      this.talkSeller(c, client, tick);
      return;
    }
    if (now - e.since > S.shop.patience && e.step !== 'give') {
      this.finish(c.id);
      return;
    }
    if (e.step === 'go' || e.step === 'queue' || e.step === 'buy') this.shopping(sys, c, e, go, tick);
    else this.bringing(sys, c, e, tick);
  }

  shopping(sys, c, e, go, tick) {
    const L = STALL_TEXT.labels;
    const line = [...this.errands].filter(([, x]) => ['go', 'queue', 'buy'].includes(x.step));
    const ahead = line.findIndex(([id]) => id === c.id);
    e.there = go(this.site.queue[Math.min(ahead, this.site.queue.length - 1)]);
    c.activityLabel = e.step === 'go' ? L.go : L.queue;
    if (!e.there) return;
    c.facing = ahead === 0 ? 'up' : this.site.dir > 0 ? 'left' : 'right';
    if (ahead > 0) {
      e.step = 'queue';
      c.gesture = ['clap', 'laugh', 'wave', 'laugh'][Math.floor(gestureClock.t / 2.4 + c.id * 0.37) % 4]; // sırada sohbet
      return;
    }
    if (e.step !== 'buy') {
      e.step = 'buy';
      e.left = S.shop.buyMinutes;
      this.choose(c, e);
      if (!e.good) return this.finish(c.id);
      this.say(c, new Set([e.payer ? 'kidpaid' : 'client', ...(e.tie === 'lover' ? ['lover'] : []), ...(e.tie === 'peace' ? ['peace'] : [])]), e.to !== undefined ? this.world.getCharacter(e.to)?.name : '');
      const payer = e.payer !== undefined ? this.world.getCharacter(e.payer) : null;
      if (payer) this.say(payer, new Set(['payer']));
    }
    const name = S.goods[e.good].name;
    c.activityLabel = L.buy.replace('{item}', name);
    c.gesture = e.left > S.shop.buyMinutes * 0.45 ? (has(c, 'grumpy') ? 'sulk' : c.quirk === 'entrepreneur' || c.isElder ? 'think' : ['laugh', 'clap', 'wave'][c.id % 3]) : 'hold';
    if (c.gesture === 'hold') c.prop = e.good;
    e.left -= tick.gameMinutes;
    if (e.left > 0) return;
    if (!this.pay(c, e)) return this.finish(c.id);
    if (e.to === undefined) {
      this.keepOwn(c, e.good);
      return this.finish(c.id);
    }
    e.step = 'bring';
  }

  /** Neyi, kime alacağına ve kimin ödeyeceğine tezgâhın başında karar verir. */
  choose(c, e) {
    const people = this.here();
    // Bugün hediye almış ya da yolda hediyesi olan kişiye ikincisi gitmez
    const got = new Set([...this.book.gifts.map((g) => g[0]), ...this.today.owe.map((o) => o[1]), ...[...this.errands.values()].flatMap((x) => (x.to !== undefined ? [x.to] : []))]);
    const gift = has(c, 'glutton') && !c.isChild && c.id % 2 ? null : c.isChild ? null : giftFor(this.state, c, people, got, S.shop.peace.includes(familyOf(this.state.festivalScene?.run?.k)));
    let good = goodFor(c, gift);
    let price = goodPrice(c, good);
    if (c.isChild && (c.coins ?? 0) < price) {
      const payer = payerFor(this.state, c, price, people);
      if (payer) Object.assign(e, { payer: payer.id });
    }
    if (e.payer === undefined && (c.coins ?? 0) < price) { // parası neye yetiyorsa
      good = Object.keys(S.goods).filter((g) => goodPrice(c, g) <= (c.coins ?? 0)).sort((a, b) => S.goods[b].price - S.goods[a].price)[0] ?? null;
      price = good ? goodPrice(c, good) : 0;
    }
    Object.assign(e, { good, price, ...(gift && good ? { to: gift.to.id, tie: gift.tie } : {}) });
  }

  pay(c, e) {
    const purse = e.payer !== undefined ? this.world.getCharacter(e.payer) : c;
    if (!purse || !payCoins(purse, e.price)) return false;
    this.state.stats.purchases = (this.state.stats.purchases ?? 0) + 1;
    this.events.emit('stall:sold', { character: purse, for: e.payer !== undefined ? c : e.to !== undefined ? this.world.getCharacter(e.to) : c, good: e.good, price: e.price });
    if (purse === c && e.to === undefined) this.events.emit('citizen:bought', { character: c, kind: e.good, price: e.price, building: null }); // kendine aldı: "kendimi şımartsam" dileği
    if (purse !== c) {
      this.relationships.add(purse, c, S.shop.score);
      this.remember(purse, 'gave', c, e.good);
      this.remember(c, 'got', purse, e.good);
      if (purse.visible) purse.showBubble('purse', 1.6);
      this.hold(c.id, e.good);
      c.needs.fun = clamp(c.needs.fun + S.shop.fun, 0, 100);
    }
    return true;
  }

  /** Kendine aldı (çocuk, obur, yalnız). */
  keepOwn(c, good) {
    if (this.book.gifts.some((g) => g[0] === c.id && g[1] === good)) return;
    this.hold(c.id, good);
    c.needs.fun = clamp(c.needs.fun + S.shop.fun, 0, 100);
    this.remember(c, 'self', null, good);
  }

  /** Hediyeyi götürür: yanındaki boş bir karoda durur, uzatır. Öteki dans ediyorsa sonra verir. */
  bringing(sys, c, e, tick) {
    const L = STALL_TEXT.labels;
    const o = this.world.getCharacter(e.to);
    if (!o || o.task?.activity !== 'festival' || o.mood?.grief || (e.step === 'bring' && !e.there && !this.reachable(sys, o) && !o.waypoints)) {
      this.finish(c.id);
      return;
    }
    const names = (text) => text.replace('{to}', dative(o.name)).replace('{from}', ablative(c.name)).replace('{item}', S.goods[e.good].name);
    c.activityLabel = names(L.bring);
    c.prop = e.good;
    if (e.step === 'bring') {
      if (!e.near || Math.hypot(e.near.x - o.tileX, e.near.y - o.tileY) > 1.6) {
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]].map(([dx, dy]) => ({ x: o.tileX + dx, y: o.tileY + dy }))
          .filter((t) => isOpen(this.world, t.x, t.y) && !this.site.tiles.some((s) => s.x === t.x && s.y === t.y))
          .sort((a, b) => Number(sys.stage.book.has(a.x, a.y)) - Number(sys.stage.book.has(b.x, b.y)) || Math.hypot(a.x - c.tileX, a.y - c.tileY) - Math.hypot(b.x - c.tileX, b.y - c.tileY))[0];
        if (!near) return this.finish(c.id);
        e.near = near;
        e.goal = null;
      }
      e.there = sys.walk(c, e, this.world.standPoint(e.near.x, e.near.y), e.near);
      if (!e.there) { c.prop = null; return; }
      e.step = 'give';
      e.left = S.shop.giveMinutes;
    }
    c.pose = 'gather';
    c.facing = Math.abs(o.x - c.x) >= Math.abs(o.y - c.y) ? (o.x > c.x ? 'right' : 'left') : o.y > c.y ? 'down' : 'up';
    c.gesture = e.given ? 'laugh' : 'give';
    if (e.given) c.prop = null;
    c.activityLabel = names(L.give);
    e.left -= tick.gameMinutes;
    if (!e.given && e.left < S.shop.giveMinutes * 0.45) this.handOver(c, o, e);
    if (e.left <= 0) this.finish(c.id);
  }

  /** Hediye el değiştirir: ilişkiye küçük, gerçek etki; küs olan barışır. */
  handOver(c, o, e) {
    e.given = true;
    if (e.tie === 'peace' && atOdds(this.state, c, o)) {
      this.conflicts.reconcile(c, o, 'festival');
      this.remember(c, 'peace', o, e.good);
      this.remember(o, 'peace', c, e.good);
    } else {
      this.relationships.add(c, o, S.shop.score);
      this.remember(c, 'gave', o, e.good);
      this.remember(o, 'got', c, e.good);
      if (o.visible && !o.bubble) o.showBubble('heart', 1.6);
    }
    o.needs.fun = clamp(o.needs.fun + S.shop.fun, 0, 100);
    this.hold(o.id, e.good);
  }

  /** Hediye alan kişi de verene döner (yerinden oynamaz); sahne kendi işini yaptıktan sonra çağırır. */
  touch(c) {
    for (const [id, e] of this.errands) {
      if (e.to !== c.id || e.step !== 'give' || c.waypoints || !c.gesture) continue;
      const from = this.world.getCharacter(id);
      if (!from || !this.reachable(this.world.festivalScene, c)) return; // perde değişti, halkaya girdi: düzeni bozulmasın
      c.facing = Math.abs(from.x - c.x) >= Math.abs(from.y - c.y) ? (from.x > c.x ? 'right' : 'left') : from.y > c.y ? 'down' : 'up';
      c.gesture = e.given ? 'hold' : 'laugh';
      c.prop = e.given ? e.good : null;
      c.activityLabel = STALL_TEXT.labels.take.replace('{from}', ablative(from.name)).replace('{item}', S.goods[e.good].name);
      return;
    }
  }

  remember(c, how, other, good) {
    const place = SCENES[this.state.festivalScene?.run?.k]?.memory ?? 'Şenlikte';
    const text = STALL_TEXT.memory[how].replace('{place}', place).replace('{item}', S.goods[good].name).replace('{to}', other ? dative(other.name) : '').replace('{from}', other ? ablative(other.name) : '').replace('{name}', other?.name ?? '');
    addMemory(this.state, c, text, 'souvenir', { kind: 'festival', whoId: other?.id ?? null });
  }

  // ---------------------------------------------------------------------------------------------------------------- sözler

  say(c, tags, name = '') {
    const open = this.today;
    if (!open || !c.visible) return false;
    const i = stallLine(c, tags, open.said, open.y);
    if (i === null) return false;
    c.speech = { text: STALL_LINES[i].text.replace('{name}', name ?? ''), at: -1, duration: S.speechSeconds, scene: true };
    open.said.push(i);
    return true;
  }

  /** Müşteri yokken seslenir. */
  talkSeller(c, client, tick) {
    this.speechAt -= tick.dtSeconds;
    if (client || this.speechAt > 0 || c.speech) return;
    this.speechAt = S.callEvery;
    this.say(c, new Set(['seller']));
  }

  // ---------------------------------------------------------------------------------------------------------------- akşam sürprizi

  runShow(open, run, tick) {
    if (!open.show || open.show.done) {
      this.show = null;
      return;
    }
    const start = showStart(this.state, open.k);
    const now = this.state.totalMinutes;
    const sys = this.world.festivalScene;
    if (open.show.p === 0 && (start === null || now < start || !sys?.stage || sys.stage.quiet?.(sys.stage.info.t))) return;
    if (!this.show) this.show = this.stageShow(open, run, sys);
    if (!this.show) return;
    // Gerçek saniyeyle ilerler; hızlı oyunda şenliğin maxShare payını aşmaz
    open.show.p = Math.min(1, open.show.p + Math.max(tick.dtSeconds / S.show.seconds, tick.gameMinutes / ((run.e - run.s) * S.show.maxShare)));
    this.show.p = open.show.p;
    if (open.show.p < 1) return;
    open.show.done = true;
    this.show = null;
    for (const c of this.here()) {
      c.needs.fun = clamp(c.needs.fun + S.surpriseFun, 0, 100);
      c.prop = null;
    }
    this.events.emit('stall:shown', { season: open.k, text: STALL_TEXT.shown[open.k] });
  }

  /** Sürprizin yeri: sahnenin ortası; dilek fenerleri suya, kazan boş bir karoya. */
  stageShow(open, run, sys) {
    const { stage } = sys;
    const eye = sys.eye();
    if (!stage || !eye) return null;
    const { win } = stage;
    const show = { season: open.k, p: open.show.p, x: eye.x, y: eye.y, win, seed: open.d };
    if (open.k === 'summer') {
      const { map } = this.world;
      const water = [];
      for (let y = win.y0 - 2; y <= win.y1 + 2; y++) for (let x = win.x0 - 2; x <= win.x1 + 2; x++) if (map.inBounds(x, y) && map.isOpen(x, y) && map.get(x, y) === 'water' && map.getOccupant(x, y) === 0) water.push({ x: x * T + 8, y: y * T + 8 });
      if (water.length >= 8) {
        show.water = water;
        // Kamera suyun kalabalığa yakın ucuna
        const near = water.sort((a, b) => Math.hypot(a.x - eye.x, a.y - eye.y) - Math.hypot(b.x - eye.x, b.y - eye.y)).slice(0, 40);
        show.x = (eye.x + near.reduce((n, t) => n + t.x, 0) / near.length) / 2;
        show.y = (eye.y + near.reduce((n, t) => n + t.y, 0) / near.length) / 2;
        show.look = near[0];
      } else {
        const b = stage.box;
        show.pool = { x: (b.x + b.w / 2) * T, y: (b.y + b.h / 2) * T + 4 };
        show.look = show.pool;
        show.x = (eye.x + show.pool.x) / 2;
        show.y = (eye.y + show.pool.y) / 2;
      }
    }
    if (open.k === 'autumn') {
      const free = (t) => [[0, 0], [1, 0], [-1, 0]].every(([dx, dy]) => stage.has(t.x + dx, t.y + dy));
      const at = stage.zone.filter((t) => free(t) && t.gap >= 1.5).sort((a, b) => Math.hypot(a.x * T - eye.x, a.y * T - eye.y) + Number(stage.book.has(a.x, a.y)) * 20 - Math.hypot(b.x * T - eye.x, b.y * T - eye.y) - Number(stage.book.has(b.x, b.y)) * 20 || a.y - b.y || a.x - b.x)[0] ?? stage.zone[0];
      if (!at) return null;
      show.pot = { x: at.x * T + 8, y: (at.y + 1) * T };
      show.look = show.pot;
      show.x = (eye.x + show.pot.x) / 2;
      show.y = (eye.y + show.pot.y) / 2;
    }
    return show;
  }

  /** Sürpriz sürerken herkes durur ve bakar. */
  gaze(c) {
    const { show } = this;
    if (c.waypoints) c.clearPath();
    c.tool = null;
    c.prop = null;
    c.pose = c.pose === 'sit' ? 'sit' : 'gather';
    c.activityLabel = STALL_TEXT.labels.look;
    if (c.speech?.scene) c.speech.remaining = Math.min(c.speech.remaining ?? 1, 0.4);
    if (c.mood.grief) {
      c.gesture = null;
      return;
    }
    const beat = Math.floor(show.p * S.show.seconds / 1.5 + c.id * 0.37) % 4;
    const { p } = show;
    if (show.look) {
      c.facing = Math.abs(show.look.x - c.x) > Math.abs(show.look.y - c.y) * 1.2 ? (show.look.x > c.x ? 'right' : 'left') : show.look.y > c.y ? 'down' : 'up';
    } else c.facing = c.id % 3 === 0 ? 'up' : 'down';
    if (show.season === 'autumn' && p > 0.3 + (c.id % 7) * 0.05) {
      c.prop = 'apple';
      c.gesture = beat % 2 ? 'hold' : 'sip';
      c.activityLabel = STALL_TEXT.labels.treat;
      return;
    }
    if (has(c, 'grumpy') && p < 0.6) c.gesture = 'think';
    else if (p < 0.25) c.gesture = beat % 2 ? 'wave' : null;
    else c.gesture = ['cheer', 'wave', 'clap', null][beat];
  }

  /** "İzle" kamerasının sürpriz sırasındaki yeri. */
  eye() {
    return this.show ? { x: this.show.x, y: this.show.y } : null;
  }
}
