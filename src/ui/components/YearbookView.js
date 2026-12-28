// (52) Kasaba Yıllığı: Kasaba Arşivi penceresinin üçüncü sekmesi. İleri / geri ile yıllar arasında gezilir: arka sayfalarda tek satırlık
// eski yıllar, sonra ayrıntılı sayfalar, en sonda süren yıl. Son kapanan yılın ve süren yılın altında halkın üç dileği (ya da seçilen
// dileğin ilerlemesi ve "Depodan ver" düğmesi) durur. Metinler systems/Yearbook.js -> pageOf'tan gelir; burası yalnızca okur ve olay
// yayınlar: 'ui:chooseWish' { key }, 'ui:restWish', 'ui:giveWish', 'ui:yearbookSeen'.
import { el } from '../dom.js';
import { getAnyIconURL } from '../../art/ui/index.js';
import { getCharacterPortraitURL } from '../../art/sprites/index.js';
import { YEARBOOK_TEXT as T } from '../../data/yearbook.js';
import { YEAR_WISH, YEAR_WISHES, YEAR_WISH_TEXT as W } from '../../data/yearWishes.js';
import { RESOURCES } from '../../data/resources.js';
import { seasonOf } from '../../data/seasons.js';
import { pageOf, yearInfo } from '../../systems/Yearbook.js';
import { wishProgress } from '../../systems/YearWishes.js';
import { keepsakesOf } from '../../systems/Stall.js'; // (54.1)
import { getKeepsakeSprite } from '../../art/sprites/stall.js';
import { STALL_TEXT } from '../../data/stall.js';

const CHART = { w: 224, h: 46, pad: 4 };
const REFRESH_MS = 300;
const lower = (res) => RESOURCES[res].name.toLocaleLowerCase('tr');
const winterDay = (state) => ((s) => (s.cold ? s.dayOfSeason : 0))(seasonOf(state));

function button(text, onClick, className = '') {
  const b = el('button', { className: `hud-btn yearbook-btn ${className}`.trim(), type: 'button', text, tabIndex: -1 });
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', onClick);
  return b;
}

/** Kabul edilen dileğin "40/120 yün" metni. */
const progressText = (state, wish) => ((p) => W.progress(p.have, p.n, p.unit))(wishProgress(state, wish, winterDay(state)));

/** Hedefler penceresinin üstündeki tek satır (kabul edilmiş dilek yoksa null). */
export function wishGoalLine(state, onOpen) {
  const wish = state.yearbook?.wish;
  if (wish?.st !== 'active' && wish?.st !== 'done') return null;
  const { name, icon } = YEAR_WISHES[wish.k];
  const row = el('button', { className: 'goal-wish', type: 'button', tabIndex: -1 }, [
    el('img', { src: getAnyIconURL(icon), alt: '' }),
    el('span', { text: wish.st === 'done' ? W.goalDone(name) : W.goal(name, progressText(state, wish)) }),
  ]);
  row.addEventListener('mousedown', (e) => e.preventDefault());
  row.addEventListener('click', onOpen);
  return row;
}

/** (54.1) Şenlik tezgâhından o yılın hatıraları: yılı yazılı küçük resimler. */
function keepsakeRow(entry) {
  const list = keepsakesOf(entry);
  if (!list.length) return [];
  return [el('div', { className: 'yearbook-keep' }, [
    el('div', { className: 'yearbook-label', text: STALL_TEXT.yearbook }),
    el('div', { className: 'yearbook-shelf' }, list.map((k) => el('figure', { className: 'yearbook-keepsake', title: STALL_TEXT.keepsakeTip(k.name, k.year), dataset: { season: k.season } }, [
      el('img', { src: getKeepsakeSprite(k.season, k.year).toDataURL(), alt: STALL_TEXT.keepsakeTip(k.name, k.year) }),
      el('figcaption', { text: k.name }),
    ]))),
  ])];
}

export class YearbookView {
  constructor(game) {
    this.events = game.events;
    this.year = null; // null: varsayılan sayfa (son kapanan yıl; yoksa süren yıl)
    this.lastKey = '';
    this.refreshAt = 0;
    this.element = el('div', { className: 'yearbook-view', hidden: true });
    for (const name of ['yearbook:closed', 'yearWish:chosen', 'yearWish:rested', 'yearWish:given', 'yearWish:done', 'yearWish:closed']) game.events.on(name, () => (this.refreshAt = 0));
  }

  show(year) {
    this.year = year;
    this.lastKey = '';
    this.refreshAt = 0;
  }

  /** Gezilebilen yıllar (eskiden yeniye). */
  static years(book) {
    return [...book.old.map((o) => o.y), ...book.years.map((y) => y.y), book.cur.y];
  }

  render(state) {
    const now = performance.now();
    if (now < this.refreshAt) return;
    this.refreshAt = now + REFRESH_MS;
    const book = state.yearbook;
    if (!book?.cur) return;
    const list = YearbookView.years(book);
    const latest = book.years.at(-1)?.y ?? null;
    const year = list.includes(this.year) ? this.year : (latest ?? book.cur.y);
    if (year === latest && book.seen < latest) this.events.emit('ui:yearbookSeen');
    const { wish } = book;
    const showWish = year === latest || year === book.cur.y;
    const progress = wish?.st === 'active' ? wishProgress(state, wish, winterDay(state)) : null;
    const key = JSON.stringify([year, book.cur.keep, list.length, state.townName, year === book.cur.y ? state.time.day : 0, showWish && [wish?.y, wish?.st, wish?.k, yearInfo(state).dayOfYear, progress, progress?.spare === 0 && state.resources[YEAR_WISHES[wish.k].res] > 0]]);
    if (key === this.lastKey) return;
    this.lastKey = key;
    const at = list.indexOf(year);
    const nav = (delta, icon, label) => {
      const b = button(icon, () => this.show(list[at + delta]), 'yearbook-nav');
      b.setAttribute('aria-label', label);
      b.title = label;
      b.disabled = list[at + delta] === undefined;
      return b;
    };
    const entry = book.years.find((y) => y.y === year);
    const old = book.old.find((y) => y.y === year);
    this.element.replaceChildren(
      el('div', { className: 'yearbook-page', dataset: { year: String(year) } }, [
        el('div', { className: 'yearbook-head' }, [nav(-1, '◀', T.prev), el('div', { className: 'yearbook-title', text: T.title(state.townName, year) }), nav(1, '▶', T.next)]),
        ...(entry ? this.page(state, entry) : old ? this.oldPage(old) : this.currentPage(state)),
      ]),
      ...(showWish && wish ? [this.wishes(state, wish, progress)] : [])
    );
  }

  page(state, entry) {
    const p = pageOf(state, entry);
    const face = p.face;
    return [
      el('div', { className: 'yearbook-days', text: p.days }),
      ...(p.partial ? [el('div', { className: 'yearbook-note', text: p.partial })] : []),
      el('p', { className: 'yearbook-story', text: p.story }),
      ...(p.lines.length ? [el('ul', { className: 'yearbook-lines' }, p.lines.map((l) => el('li', {}, [el('img', { src: getAnyIconURL(l.icon), alt: '' }), el('span', { text: l.text })])))] : []),
      ...(face ? [el('div', { className: 'yearbook-face', title: face.rule }, [
        el('img', { className: `yearbook-portrait${face.gone ? ' is-gone' : ''}`, src: getCharacterPortraitURL(face.a, face.l), alt: face.n }),
        el('div', {}, [el('div', { className: 'yearbook-label', text: `${T.face}: ${face.n}` }), el('div', { text: face.text })]),
      ])] : []),
      ...(entry.cp ? [el('div', { className: 'yearbook-charts' }, [
        this.chart(T.population, p.population, entry.cp, '#b8402f'),
        this.chart(T.welfare, p.welfare, entry.cw, '#2f8a43', 0, 100),
      ])] : []),
      ...keepsakeRow(entry),
      ...(p.wish ? [el('div', { className: `yearbook-record${p.wish.ok ? ' is-done' : ''}` }, [el('div', { className: 'yearbook-label', text: p.wish.title }), el('div', { text: p.wish.text })])] : []),
    ];
  }

  oldPage(old) {
    return [el('p', { className: 'yearbook-story', text: old.t }), ...keepsakeRow(old), el('div', { className: 'yearbook-note', text: T.oldNote })];
  }

  currentPage(state) {
    const info = yearInfo(state);
    return [el('div', { className: 'yearbook-days', text: T.current(info.year) }), el('p', { className: 'yearbook-story', text: `${T.currentEmpty} ${T.daysLeft(info.left)}` }), ...keepsakeRow(state.yearbook.cur)];
  }

  /** Yılın küçük çizgisi (gün gün); lo / hi verilmezse değerlerin kendi aralığı. */
  chart(title, caption, values, color, lo = Math.max(0, Math.min(...values) - 1), hi = Math.max(...values) + 1) {
    const { w, h, pad } = CHART;
    const canvas = el('canvas', { className: 'yearbook-canvas', width: w, height: h });
    const ctx = canvas.getContext('2d');
    const x = (i) => Math.round(pad + ((w - pad * 2 - 2) * i) / Math.max(1, values.length - 1));
    const y = (v) => Math.round(h - pad - 2 - ((h - pad * 2 - 2) * (v - lo)) / Math.max(1, hi - lo));
    ctx.fillStyle = 'rgba(122, 74, 18, 0.18)';
    for (const k of [0, 0.5, 1]) ctx.fillRect(pad, Math.round(pad + (h - pad * 2 - 1) * k), w - pad * 2, 1);
    ctx.fillStyle = color;
    values.forEach((v, i) => {
      const [x1, y1] = [x(i), y(v)];
      const [x0, y0] = i ? [x(i - 1), y(values[i - 1])] : [x1, y1];
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let s = 0; s <= steps; s++) ctx.fillRect(Math.round(x0 + ((x1 - x0) * s) / steps), Math.round(y0 + ((y1 - y0) * s) / steps), 2, 2);
    });
    return el('div', { className: 'yearbook-chart' }, [el('div', { className: 'yearbook-label', text: title }), canvas, el('div', { className: 'yearbook-caption', text: caption })]);
  }

  wishes(state, wish, progress) {
    const box = (title, children) => el('div', { className: `yearbook-wishes is-${wish.st}` }, [el('div', { className: 'building-section-title', text: title }), ...children]);
    if (wish.st === 'open') {
      const left = YEAR_WISH.chooseDays - yearInfo(state).dayOfYear + 1;
      return box(W.section(wish.y), [
        el('div', { className: 'yearbook-intro', text: W.intro(left) }),
        el('div', { className: 'wish-cards' }, wish.opts.map((o) => this.wishCard(o))),
        button(W.rest, () => this.events.emit('ui:restWish'), 'wish-rest'),
      ]);
    }
    if (wish.st === 'active' || wish.st === 'done') return box(W.active(wish.y), [this.activeWish(state, wish, progress)]);
    return box(W.active(wish.y), [el('div', { className: 'yearbook-intro', text: wish.st === 'rest' ? W.resting(wish.y) : W.closed(wish.y) })]);
  }

  wishCard({ k, n, easy }) {
    const def = YEAR_WISHES[k];
    return el('div', { className: 'wish-card', dataset: { wish: k } }, [
      el('div', { className: 'wish-name' }, [el('img', { src: getAnyIconURL(def.icon), alt: '' }), el('span', { text: def.name })]),
      el('div', { className: 'wish-ask', text: askText(def, n) }),
      el('div', { className: 'wish-meta' }, [el('b', { text: W.wants(n, def.res ? lower(def.res) : def.unit) }), el('span', { text: easy ? W.easy : W.long })]),
      button(W.choose, () => this.events.emit('ui:chooseWish', { key: k }), 'wish-choose'),
    ]);
  }

  activeWish(state, wish, progress) {
    const def = YEAR_WISHES[wish.k];
    const children = [el('div', { className: 'wish-name' }, [el('img', { src: getAnyIconURL(def.icon), alt: '' }), el('span', { text: def.name })])];
    if (wish.st === 'done') children.push(el('div', { className: 'wish-ask', text: def.done(wish.n) }));
    else {
      children.push(
        el('div', { className: 'wish-ask', text: askText(def, wish.n) }),
        el('div', { className: 'goal-status' }, [
          el('span', { className: 'need-bar goal-bar' }, [el('span', { className: 'need-fill goal-fill', style: `width: ${Math.round((100 * progress.have) / progress.n)}%` })]),
          el('span', { className: 'goal-detail', text: W.progress(progress.have, progress.n, progress.unit) }),
        ])
      );
      if (def.res) {
        const res = lower(def.res);
        const give = button(progress.spare > 0 ? W.give(progress.spare, res) : W.giveNone, () => this.events.emit('ui:giveWish'), 'wish-give');
        give.disabled = !(progress.spare > 0);
        children.push(give, el('div', { className: 'yearbook-intro', text: progress.spare > 0 ? W.giveTip : (state.resources[def.res] ?? 0) > 0 ? W.reserved(res) : W.empty(res) }));
      } else children.push(el('div', { className: 'yearbook-intro', text: progress.slip ? W.coldSlip : W.hopeful }));
    }
    return el('div', { className: 'wish-card is-active', dataset: { wish: wish.k } }, children);
  }
}

const askText = (def, n) => (typeof def.ask === 'function' ? def.ask(n) : def.ask);
