// (52) Kasaba Yıllığı ve halkın yıl dileği. Sayılar data/yearbook.js ve data/yearWishes.js'te, saf hesaplar Yearbook.js ve YearWishes.js'te.
//
//   Yıl kaydı : kişilerin izleri ("Yılın yüzü" için) ve hiçbir yerde sayılmayan birkaç olay (yeni gelen, fırtına, kıtlık ve ayaz günü) birikir;
//               ötekiler var olan sayaçların yıl başındaki değerinden farkıdır. Gün dönümünde yıl değiştiyse sayfa BİR kez yazılır
//               (cur.y < bu yıl): 'yearbook:closed' { entry }. Yıl dönümünden hemen önceki kayıt açılırsa sayfa açılışta kapanır.
//   Kart      : yılın ilk günü öğlen 'yearbook:ready' { year } (hikâye kartı; piyasa bildiriminden dört saat sonra). Oyunu durdurmaz.
//   Dilek     : yıl dönünce üç dilek (wish.st: open). 'ui:chooseWish' { key } -> active, 'ui:restWish' -> rest; 7 günden sonra closed.
//               'ui:giveWish' o an verilebilecek kadarını depodan alır. Hedef dolunca done: gönül, güven ve o akşam çeşme başında kısa
//               şenlik (EventSystem'in akşam şenliği). Yetişmezse yıl sonunda sayfaya yazılır, hiçbir değer düşmez.
// Zar çekmez. Durum: state.yearbook (isteğe bağlı kayıt alanı).
import { SCENE_STARS } from '../data/festivalScenes.js'; // (54)
import { MINIGAME } from '../data/minigame.js';
import { YEARBOOK } from '../data/yearbook.js';
import { YEAR_WISH, YEAR_WISHES, YEAR_WISH_TEXT } from '../data/yearWishes.js';
import { FESTIVAL } from '../data/town.js';
import { RESOURCES } from '../data/resources.js';
import { seasonOf } from '../data/seasons.js';
import { openYear, startsWhole, closeYear, addYear, yearInfo, portraitOf } from './Yearbook.js';
import { chooseWishes, wishProgress, wishCounter } from './YearWishes.js';
import { isFamine } from './Justice.js';

const lower = (res) => RESOURCES[res].name.toLocaleLowerCase('tr');

export class YearbookSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {{ economy, loyalty, trust, townEvents }} services
   */
  constructor(game, { economy, loyalty, trust, townEvents }, { attract = false } = {}) {
    this.state = game.state;
    this.events = game.events;
    Object.assign(this, { economy, loyalty, trust, townEvents });
    this.unsubscribers = [];
    this.carded = 0; // bu oturumda kartı çıkarılan yıl
    if (attract) return;
    const s = this.state;
    s.yearbook ??= { cur: null, years: [], old: [], wish: null, picked: [], offered: [], seen: 0 };
    const now = yearInfo(s).year;
    if (s.yearbook.cur && s.yearbook.cur.y > now) s.yearbook.cur = null;
    if (!s.yearbook.cur) s.yearbook.cur = openYear(s, { partial: !startsWhole(s) });

    const on = (name, fn) => this.unsubscribers.push(game.events.on(name, fn));
    on('time:newDay', () => this.onDay());
    on('time:hour', (hour) => this.onHour(hour));
    on('population:joined', () => this.count('in'));
    on('storm:struck', ({ kind } = {}) => kind === 'storm' && this.count('storm'));
    on('heating:cold', () => this.onCold());
    // Yılın yüzü için kişi izleri
    on('relationship:married', ({ a, b }) => { this.trace(a, 'wed'); this.trace(b, 'wed'); this.name('w', `${a.name} ile ${b.name}`); this.checkWish(); });
    on('family:childBorn', ({ child, parents }) => { this.trace(child, 'born'); (parents ?? []).forEach((p) => this.trace(p, 'parent')); this.name('b', child?.name); });
    on('family:grownUp', ({ character }) => this.trace(character, 'grown'));
    on('masterwork:created', ({ character }) => this.trace(character, 'art'));
    on('apprentice:grandmaster', ({ character }) => this.trace(character, 'grandmaster'));
    on('university:graduated', ({ character }) => this.trace(character, 'graduated'));
    on('venerable:became', ({ character }) => this.trace(character, 'venerable'));
    on('heirloom:passed', ({ from }) => this.trace(from, 'heirloom'));
    on('expedition:returned', ({ members }) => (members ?? []).forEach((c) => this.trace(c, 'voyage')));
    on('crisis:fireOut', ({ helpers }) => (helpers ?? []).forEach((id) => this.traceId(id, 'rescue')));
    on('petition:resolved', ({ outcome, character }) => { if (outcome === 'fulfilled') this.trace(character, 'petition'); this.checkWish(); });
    on('festival:star', ({ character, family }) => this.name(SCENE_STARS[family ?? 'blossom'].names, character.name)); // (53, 54)
    on('echo:returned', ({ name, short }) => short && this.name('e', `${name}: ${short}`)); // (57) karar ile dönüşü
    on('minigame:result', ({ title }) => this.joined(title)); // (58.0) oyuncunun katıldığı yarışmalar
    on('population:died', ({ character, age }) => this.onDied(character, age));
    on('building:completed', () => this.checkWish());
    // Oyuncunun istekleri
    on('ui:chooseWish', ({ key } = {}) => this.choose(key));
    on('ui:restWish', () => this.rest());
    on('ui:giveWish', () => this.give());
    on('ui:yearbookSeen', () => this.markSeen());

    if (this.book.cur.y < now) this.turn();
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  get book() {
    return this.state.yearbook;
  }

  // ------------------------------------------------------------------------------------------------------------------ yıl kaydı

  count(key) {
    this.book.cur.n[key] = (this.book.cur.n[key] ?? 0) + 1;
  }

  trace(c, key) {
    if (c && !c.role) this.traceId(c.id, key);
  }

  traceId(id, key) {
    if (!Number.isInteger(id)) return;
    const row = (this.book.cur.f[id] ??= {});
    row[key] = (row[key] ?? 0) + 1;
  }

  /** Sayfada adı geçecek ilk birkaç kişi (b: doğan, w: evlenen, d: vefat eden). */
  name(kind, text) {
    const list = (this.book.cur.names[kind] ??= []);
    if (text && list.length < YEARBOOK.maxNames) list.push(text);
  }

  /** Oyuncunun katıldığı yarışma: her biri sayfada bir kez. */
  joined(title) {
    const list = (this.book.cur.names.o ??= []);
    if (title && !list.includes(title) && list.length < MINIGAME.yearTitles) list.push(title);
  }

  onDied(c, age) {
    if (!c) return;
    this.trace(c, 'died');
    this.name('d', c.name);
    this.book.cur.gone[c.id] = { ...portraitOf(c), age: age ?? c.age };
  }

  onCold() {
    if (!seasonOf(this.state).cold) return;
    const { cur, wish } = this.book;
    if (cur.coldDay !== this.state.time.day) {
      cur.coldDay = this.state.time.day;
      this.count('cold');
    }
    if (wish?.st === 'active' && YEAR_WISHES[wish.k].winter) wish.slip = true;
  }

  onDay() {
    if (yearInfo(this.state).year > this.book.cur.y) this.turn();
    else if (this.state.heating?.cold) this.onCold(); // ocak dünden beri sönük
    if (isFamine(this.state)) this.count('fam');
    const { wish } = this.book;
    if (wish?.st === 'open' && yearInfo(this.state).dayOfYear > YEAR_WISH.chooseDays) {
      wish.st = 'closed';
      this.events.emit('yearWish:closed', { wish });
    }
  }

  /** Yıl döndü: dileğin sonucu belli olur, sayfa yazılır, yeni defter ve yeni üç dilek açılır. */
  turn() {
    const s = this.state;
    const book = this.book;
    const entry = closeYear(s, book, this.settleWish(book.cur.y));
    addYear(book, entry);
    book.cur = openYear(s, { partial: yearInfo(s).dayOfYear > 1 }); // defter zaten tutuluyordu: dönüm günü açılan yıl tamdır
    const year = book.cur.y;
    const opts = chooseWishes(s, book, year, entry);
    book.wish = opts.length ? { y: year, st: yearInfo(s).dayOfYear > YEAR_WISH.chooseDays ? 'closed' : 'open', opts } : null;
    book.offered = opts.map((o) => o.k);
    this.events.emit('yearbook:closed', { entry });
  }

  onHour(hour) {
    this.checkWish();
    this.party(hour);
    const { dayOfYear } = yearInfo(this.state);
    const last = this.book.years.at(-1);
    if (!last || last.y !== this.book.cur.y - 1 || last.y <= this.book.seen || this.carded >= last.y) return;
    if (dayOfYear > YEARBOOK.cardDays || (dayOfYear === 1 && hour < YEARBOOK.cardHour)) return;
    this.carded = last.y;
    this.events.emit('yearbook:ready', { year: last.y });
  }

  /** Sayfa açıldı ya da kart kapatıldı: kart yeniden çıkmaz. */
  markSeen() {
    this.book.seen = Math.max(this.book.seen ?? 0, this.book.years.at(-1)?.y ?? 0);
  }

  // ------------------------------------------------------------------------------------------------------------------ dilek

  choose(key) {
    const { wish } = this.book;
    const opt = wish?.st === 'open' ? wish.opts.find((o) => o.k === key) : null;
    if (!opt) return false;
    Object.assign(wish, { st: 'active', k: opt.k, n: opt.n, g: 0, base: wishCounter(this.state, opt.k) });
    this.book.picked = [...this.book.picked, [wish.y, opt.k]].slice(-YEAR_WISH.avoidYears);
    this.events.emit('yearWish:chosen', { wish, text: YEAR_WISH_TEXT.journalChosen(YEAR_WISHES[opt.k].name) });
    this.events.emit('toast', { text: YEAR_WISH_TEXT.toastChosen(YEAR_WISHES[opt.k].name), tone: 'info', icon: YEAR_WISHES[opt.k].icon });
    return true;
  }

  rest() {
    const { wish } = this.book;
    if (wish?.st !== 'open') return false;
    wish.st = 'rest';
    this.events.emit('yearWish:rested', { wish });
    return true;
  }

  /** "Depodan ver": kalan miktarın, kış payından artan stokla karşılanabilen kadarı. */
  give() {
    const { wish } = this.book;
    const res = wish?.st === 'active' ? YEAR_WISHES[wish.k].res : null;
    if (!res) return 0;
    const qty = wishProgress(this.state, wish).spare;
    if (!(qty > 0) || !this.economy.spend({ [res]: qty })) return 0;
    wish.g += qty;
    this.events.emit('yearWish:given', { wish, res, qty });
    if (wish.g < wish.n) this.events.emit('toast', { text: YEAR_WISH_TEXT.toastGiven(qty, lower(res), wish.n - wish.g), tone: 'info', icon: RESOURCES[res].icon });
    this.checkWish();
    return qty;
  }

  checkWish() {
    const { wish } = this.book;
    if (wish?.st === 'active' && wishProgress(this.state, wish).done) this.fulfil(wish);
  }

  /** Dilek gerçekleşti: bütün yetişkinlerin gönlü ve güven artar, akşama çeşme başında şenlik. Kalıcı bonus yoktur. */
  fulfil(wish) {
    if (wish.st !== 'active') return;
    wish.st = 'done';
    const { day, hour } = this.state.time;
    this.loyalty?.everyone(YEAR_WISH.reward.loyalty, 'yearWish');
    this.trust?.adjust(YEAR_WISH.reward.trust, 'yearWish');
    this.book.party = hour <= YEAR_WISH.party.latestHour ? day : day + 1;
    const { name, icon } = YEAR_WISHES[wish.k];
    this.events.emit('yearWish:done', { wish, text: YEAR_WISH_TEXT.journalDone(name) });
    this.events.emit('toast', { text: YEAR_WISH_TEXT.toastDone(name), tone: 'success', icon });
  }

  /** Kapanan yılın dileğinin sayfadaki kaydı: { k, n, g, st: done | missed } | { st: 'rest' } | null (dilek hiç sorulmadıysa). */
  settleWish(year) {
    const { wish } = this.book;
    if (!wish || wish.y !== year) return null;
    this.checkWish();
    if (wish.st === 'active' && YEAR_WISHES[wish.k].winter && !wish.slip) this.fulfil(wish);
    if (wish.st !== 'active' && wish.st !== 'done') return { st: 'rest' };
    return { k: wish.k, n: wish.n, g: wish.g, st: wish.st === 'done' ? 'done' : 'missed' };
  }

  /** Şenlik: var olan akşam şenliği, daha kısa. Olağan şenliklerin takvimini kaydırmaz; o akşam zaten şenlik varsa ikisi birleşir. */
  party(hour) {
    const { party } = this.book;
    if (!party || this.state.time.day < party || hour < FESTIVAL.startHour) return;
    delete this.book.party;
    const f = this.townEvents.festival;
    const venue = f.active ? null : this.townEvents.findVenue();
    if (!venue) return;
    const { lastDay } = f;
    this.townEvents.startFestival(venue);
    f.lastDay = lastDay;
    f.endsAt = this.state.totalMinutes + YEAR_WISH.party.hours * 60;
  }
}
