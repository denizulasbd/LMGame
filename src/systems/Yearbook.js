// (52) Kasaba Yıllığı'nın saf hesapları (durum değiştirmez, zar çekmez): yılın başı ve sonu, yıl farkları, "Yılın yüzü", sayfa metni,
// eski yılların tek satıra inmesi ve kayıttan gelen verinin temizlenmesi. Sayılar ve metinler data/yearbook.js'te.
//
// state.yearbook (isteğe bağlı kayıt alanı):
//   cur   : süren yıl { y, d0 (kayda başlanan gün), p? (yılın ortasında başlandıysa true), base (sayaçların yıl başındaki değeri),
//           n (yalnızca yıllığın saydıkları: in, storm, fam, cold), f { kimlik: { iz: kez } }, gone { kimlik: vefat edenin portresi }, names, coldDay? }
//   years : kapanmış son yıllar (en çok YEARBOOK.detailedYears) { y, d0, d1, p?, pop [ilk, son], c (sıfır olmayan sayılar), tier?, hi, lo,
//           keep? (54.1: tezgâhtan alınan hatıraların mevsimleri; süren yılda ve eski yıllarda da),
//           cs (çizginin ilk günü), cp / cw (gün gün nüfus / refah), names?, face?, wish?, o (ilk cümlenin kalıbı) }
//   old   : daha eski yıllar { y, t } (tek satır)
//   wish  : bu yılın dilekleri (systems/YearWishes.js); picked: [[yıl, dilek]] son seçilenler; offered: son çıkan üçlü; seen: açılan son yıl
import { YEARBOOK, FACE_POINTS, FACE_TEXT, OPENINGS, MIDDLES, ENDINGS, LINES, YEARBOOK_TEXT } from '../data/yearbook.js';
import { YEAR_WISHES, YEAR_WISH, YEAR_WISH_TEXT } from '../data/yearWishes.js';
import { RESOURCES } from '../data/resources.js';
import { TOWN_TIERS } from '../data/town.js';
import { CALENDAR, calendarIndex, calendarOffsetOf } from '../data/seasons.js';
import { CONFIG } from '../config.js';
import { MINIGAME } from '../data/minigame.js';

const YEAR = CALENDAR.daysPerYear;
const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];

/** O günün yılı ve yıl içindeki yeri; durumun kendi takvim kaymasıyla: { year, dayOfYear (1..28), firstDay, left }. */
export function yearInfo(state, day = state.time.day) {
  const index = calendarIndex(day, calendarOffsetOf(state));
  const dayOfYear = (index % YEAR) + 1;
  return { year: Math.floor(index / YEAR) + 1, dayOfYear, firstDay: Math.max(1, day - dayOfYear + 1), left: YEAR - dayOfYear + 1 };
}

// Zaten tutulan sayaçlar: yıllık bunları yeniden saymaz, yıl başındaki değerlerinden farkını alır.
const court = (s) => s.justice?.stats?.court?.exiled ?? 0;
export const COUNTERS = {
  born: (s) => s.stats.births ?? 0,
  wed: (s) => s.stats.weddings ?? 0,
  died: (s) => s.stats.deaths ?? 0,
  left: (s) => (s.stats.emigrants ?? 0) + court(s),
  built: (s) => s.stats.buildingsCompleted ?? 0,
  art: (s) => s.masterworks?.made ?? 0,
  ok: (s) => s.petitions?.fulfilled ?? 0,
  no: (s) => s.petitions?.rejected ?? 0,
  exp: (s) => s.petitions?.expired ?? 0,
  fire: (s) => s.crisis?.fires ?? 0,
  burn: (s) => s.crisis?.burned ?? 0,
  raid: (s) => s.crisis?.raids ?? 0,
  rep: (s) => s.crisis?.repelled ?? 0,
};
const OWN = ['in', 'storm', 'fam', 'cold']; // hiçbir yerde sayılmayanlar

export const residentsOf = (state) => state.characters.filter((c) => !c.role);

/** Yeni bir yılın boş defteri. partial: kayıtlar yılın ortasında başladı. */
export function openYear(state, { partial = false } = {}) {
  const info = yearInfo(state);
  return {
    y: info.year,
    d0: state.time.day,
    ...(partial ? { p: true } : {}),
    pop: residentsOf(state).length,
    base: { tier: state.town?.tier ?? 1, ...Object.fromEntries(Object.entries(COUNTERS).map(([k, f]) => [k, f(state)])) },
    n: {},
    f: {},
    gone: {},
    names: {},
  };
}

/** Oyun bu yıl açıldığında yılın başı mı (yeni kasaba ya da tam yıl dönümü)? Değilse sayfa "ortasında başlandı" der. */
export function startsWhole(state) {
  const { day, hour, minute } = state.time;
  if (day === CONFIG.START_DAY && hour * 60 + minute <= CONFIG.START_HOUR * 60 + CONFIG.START_MINUTE) return true;
  return yearInfo(state).dayOfYear === 1 && hour === 0;
}

/** Süren yılın sayıları (sıfır olmayanlar): sayaç farkları ve yıllığın kendi saydıkları. */
export function yearCounts(state, cur) {
  const out = {};
  for (const [k, f] of Object.entries(COUNTERS)) out[k] = Math.max(0, f(state) - (cur.base[k] ?? 0));
  for (const k of OWN) out[k] = cur.n[k] ?? 0;
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v > 0));
}

/** Bir sakinin yıl içi izlerinin puanı (FACE_POINTS; cap'ten fazlası sayılmaz). */
export function facePoints(traces) {
  return Object.entries(traces ?? {}).reduce((sum, [k, n]) => sum + (FACE_POINTS[k] ? FACE_POINTS[k].points * Math.min(n, FACE_POINTS[k].cap) : 0), 0);
}

const slim = (o) => (o && typeof o === 'object' ? { ...o } : null);
/** Portre için gereken alanlar (vefat edince ve yıl kapanınca saklanır). */
export function portraitOf(c) {
  const look = slim(c.look);
  return { n: c.name, a: slim(c.appearance), ...(look ? { l: look } : {}), age: c.age, ...(c.isChild ? { c: true } : {}) };
}

/**
 * Yılın yüzü: en çok puanlı sakin; eşitlikte küçük kimlik. Geçen yılın yüzü (lastId) seçilmez. Hiç iz yoksa kasabanın en eski
 * sakinlerinden biri (geçen yılki değil). Dönüş: { id, n, a, l?, age, c?, r: { iz: kez }, p: puan, k: anlatılan iz, gone? } ya da null.
 */
export function faceOfYear(state, cur, lastId = null) {
  const alive = new Map(residentsOf(state).map((c) => [c.id, c]));
  const list = Object.entries(cur.f)
    .map(([id, traces]) => ({ id: Number(id), traces, points: facePoints(traces) }))
    .filter((x) => x.points > 0 && x.id !== lastId && (alive.has(x.id) || cur.gone[x.id]))
    .sort((a, b) => b.points - a.points || a.id - b.id);
  const best = list[0] ?? [...alive.keys()].filter((id) => id !== lastId).sort((a, b) => a - b).map((id) => ({ id, traces: {}, points: 0 }))[0];
  if (!best) return null;
  const c = alive.get(best.id);
  return { id: best.id, ...(c ? portraitOf(c) : cur.gone[best.id]), r: { ...best.traces }, p: best.points, ...(c ? {} : { gone: true }) };
}

const tracesOf = (face) => Object.keys(FACE_POINTS).filter((k) => face.r?.[k]).sort((a, b) => FACE_POINTS[b].points - FACE_POINTS[a].points);

/** Cümlede anlatılacak iz: en özel olanı (tek başına en çok puanlısı); başka iz varsa geçen yılın cümlesindeki (lastKey) yinelenmez. */
export function faceKey(face, lastKey = null) {
  const keys = tracesOf(face).filter((k) => FACE_TEXT[k]);
  return keys.find((k) => k !== lastKey) ?? keys[0] ?? 'quiet';
}

/** Yılın yüzünün cümlesi; vefat ettiyse saygıyla ve bıraktığı izle. */
export function faceSentence(face) {
  if (face.gone) {
    const trace = tracesOf(face).map((k) => FACE_TEXT.goneTrace[k]).find(Boolean);
    return `${FACE_TEXT.gone(face.n, face.age)}${trace ? ` ${trace}` : ''}`;
  }
  const key = face.r?.[face.k] ? face.k : faceKey(face);
  return FACE_TEXT[key](face.n, face.r?.[key] ?? 1);
}

/** "8 iz puanı: evlendi 3, usta işi eser 2 × 3" (kuralın denetlenebilir dökümü). */
export function faceRule(face) {
  const parts = Object.entries(face.r ?? {}).filter(([k]) => FACE_POINTS[k]).map(([k, n]) => {
    const f = FACE_POINTS[k];
    const times = Math.min(n, f.cap);
    return `${f.name} ${times > 1 ? `${times} × ` : ''}${f.points}`;
  });
  return parts.length ? YEARBOOK_TEXT.faceRule(parts.join(', '), face.p) : '';
}

/** İlk cümlenin kalıbı ("konu:sıra"): koşulu tutan ilk konu, geçen yılınkinden farklı; başka konu yoksa öteki kalıp. */
export function openingOf(entry, lastKey = '') {
  const [lastTheme, lastVariant] = String(lastKey ?? '').split(':');
  const themes = OPENINGS.filter((o) => o.when(entry));
  const pick = themes.find((o) => o.key !== lastTheme) ?? themes[0];
  const variant = pick.key === lastTheme ? (Number(lastVariant) + 1) % pick.text.length : entry.y % pick.text.length;
  return `${pick.key}:${variant}`;
}

/** Yılın kapanışı: saklanacak sayfa. lastDay: yılın son günü. prev: bir önceki yılın sayfası (kalıp ve yüz yinelenmesin). */
export function closeYear(state, book, wishRecord = null) {
  const cur = book.cur;
  const prev = book.years.at(-1)?.y === cur.y - 1 ? book.years.at(-1) : null;
  const offset = calendarOffsetOf(state);
  const inYear = (d) => Math.floor(calendarIndex(d, offset) / YEAR) + 1 === cur.y;
  const rows = state.history.filter((h) => inYear(h.day)).slice(-YEAR);
  const lastDay = Math.max(cur.d0, Math.min(state.time.day, cur.y * YEAR - offset));
  const wel = rows.map((r) => [Math.round(r.welfare), r.day]).filter((r) => Number.isFinite(r[0]));
  const hi = wel.reduce((m, r) => (!m || r[0] > m[0] ? r : m), null);
  const lo = wel.reduce((m, r) => (!m || r[0] < m[0] ? r : m), null);
  const names = nameLists(cur.names);
  const face = faceOfYear(state, cur, prev?.face?.id ?? null);
  if (face) face.k = faceKey(face, prev?.face?.k);
  const tier = state.town?.tier ?? 1;
  const entry = {
    y: cur.y,
    d0: cur.d0,
    d1: lastDay,
    ...(cur.p ? { p: true } : {}),
    pop: [cur.pop, residentsOf(state).length],
    c: yearCounts(state, cur),
    ...(tier > (cur.base.tier ?? 1) ? { tier } : {}),
    ...(hi ? { hi, lo, cs: rows[0].day, cp: rows.map((r) => r.population), cw: rows.map((r) => Math.round(r.welfare)) } : {}),
    ...(Object.keys(names).length ? { names } : {}),
    ...(face ? { face } : {}),
    ...(wishRecord ? { wish: wishRecord } : {}),
    ...(cur.keep?.length ? { keep: [...cur.keep] } : {}), // (54.1) şenlik tezgâhından yılın hatıraları
  };
  entry.o = openingOf(entry, prev?.o);
  return entry;
}

/** Sayfayı deftere ekler; sınırı aşan en eski yıl tek satıra iner. */
export function addYear(book, entry) {
  book.years.push(entry);
  while (book.years.length > YEARBOOK.detailedYears) {
    const y = book.years.shift();
    book.old.push({ y: y.y, t: YEARBOOK_TEXT.old(y).slice(0, YEARBOOK.lineChars), ...(y.keep ? { keep: y.keep } : {}) });
  }
}

const lower = (res) => RESOURCES[res].name.toLocaleLowerCase('tr');

/** Yılın dileğinin kalıcı cümleleri: { title, text, ok } ya da null (o yıl dilek hiç sorulmadıysa). */
export function wishRecordText(wish) {
  if (!wish) return null;
  const def = YEAR_WISHES[wish.k];
  if (!def) return { title: YEAR_WISH_TEXT.record, text: YEAR_WISH_TEXT.recordRest, ok: null };
  const title = `${YEAR_WISH_TEXT.record}: ${def.name}`;
  if (wish.st === 'done') return { title, text: def.done(wish.n), ok: true };
  return { title, text: `${YEAR_WISH_TEXT.missed}${def.res && wish.g > 0 ? ` ${YEAR_WISH_TEXT.missedGiven(wish.g, lower(def.res))}` : ''}`, ok: false };
}

/** Bir yılın sayfası (arayüz ve ölçüm aynı metni kullanır): { title, days, partial, story, lines, face, wish }. */
export function pageOf(state, entry) {
  const ctx = { town: state.townName, tier: entry.tier ? TOWN_TIERS.find((t) => t.tier === entry.tier)?.name ?? '' : '' };
  const say = (def, i) => def.text[i % def.text.length](entry, ctx);
  const [theme, variant] = String(entry.o ?? '').split(':');
  const opening = OPENINGS.find((o) => o.key === theme) ?? OPENINGS.at(-1);
  const story = [say(opening, Number(variant) || 0)];
  const skip = { hard: 'famine', weddings: 'wedding' }[opening.key]; // aynı şeyi iki kez söyleme
  const middle = MIDDLES.find((m) => m.key !== skip && m.when(entry));
  if (middle) story.push(say(middle, entry.y));
  if (entry.cw?.length) {
    const delta = entry.cw.at(-1) - entry.cw[0];
    const mean = entry.cw.reduce((a, b) => a + b, 0) / entry.cw.length;
    const set = delta >= ENDINGS.delta ? ENDINGS.up : delta <= -ENDINGS.delta ? ENDINGS.down : mean >= ENDINGS.highAt ? ENDINGS.high : ENDINGS.low;
    story.push(set[entry.y % set.length]);
  }
  return {
    title: YEARBOOK_TEXT.title(state.townName, entry.y),
    days: YEARBOOK_TEXT.days(entry.d0, entry.d1),
    partial: entry.p ? YEARBOOK_TEXT.partial(entry.d0) : null,
    story: story.join(' '),
    lines: LINES.map((l) => ({ icon: l.icon, text: l.text(entry) })).filter((l) => l.text).slice(0, YEARBOOK.maxLines),
    face: entry.face ? { ...entry.face, text: faceSentence(entry.face), rule: faceRule(entry.face) } : null,
    population: YEARBOOK_TEXT.popRange(entry.cp?.[0] ?? entry.pop[0], entry.pop[1]),
    welfare: entry.hi ? YEARBOOK_TEXT.welfareRange(entry.hi, entry.lo) : null,
    wish: wishRecordText(entry.wish),
  };
}

// ------------------------------------------------------------------------------------------------------------------ kayıttan gelen veri

const int = (v, lo = 0, hi = 1e9) => (Number.isFinite(Number(v)) && v !== null ? Math.max(lo, Math.min(hi, Math.floor(Number(v)))) : null);
const str = (v, max = 40) => (typeof v === 'string' ? v.slice(0, max) : null);
const counts = (o) => Object.fromEntries([...Object.keys(COUNTERS), ...OWN].map((k) => [k, int(o?.[k])]).filter(([, v]) => v > 0));
const nameLists = (o) => Object.fromEntries(['b', 'w', 'd', 's', 't', 'h', 'k', 'e', 'o'].map((k) => [k, Array.isArray(o?.[k]) ? o[k].map((n) => str(n, 80)).filter(Boolean).slice(0, k === 'o' ? MINIGAME.yearTitles : YEARBOOK.maxNames) : []]).filter(([, v]) => v.length));
const traces = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, n]) => FACE_POINTS[k] && int(n) > 0).map(([k, n]) => [k, int(n)]));
const face = (o) => {
  if (!o || typeof o !== 'object' || !str(o.n) || !o.a || typeof o.a !== 'object') return null;
  const r = traces(o.r);
  return { ...(int(o.id) !== null ? { id: int(o.id) } : {}), n: str(o.n), a: { ...o.a }, ...(slim(o.l) ? { l: slim(o.l) } : {}), age: int(o.age) ?? 0, ...(o.c ? { c: true } : {}), r, p: facePoints(r), ...(FACE_POINTS[o.k] ? { k: o.k } : {}), ...(o.gone ? { gone: true } : {}) };
};
const keepsakes = (o) => { const list = SEASON_ORDER.filter((k) => Array.isArray(o?.keep) && o.keep.includes(k)); return list.length ? { keep: list } : {}; }; // (54.1)
const point = (o) => (Array.isArray(o) && int(o[0]) !== null && int(o[1]) !== null ? [int(o[0]), int(o[1])] : null);
const line = (o) => (Array.isArray(o) ? o.map((v) => int(v) ?? 0).slice(0, YEAR) : []);

function wishOf(o) {
  if (!o || typeof o !== 'object') return null;
  if (!YEAR_WISHES[o.k]) return { st: 'rest' };
  const n = int(o.n, 1) ?? 1;
  return { k: o.k, n, g: Math.min(n, int(o.g) ?? 0), st: o.st === 'done' ? 'done' : 'missed' };
}

function yearOf(o) {
  if (!o || typeof o !== 'object' || !int(o.y, 0) || !Array.isArray(o.pop)) return null;
  const hi = point(o.hi);
  const lo = point(o.lo);
  const cp = line(o.cp);
  const cw = line(o.cw);
  const f = face(o.face);
  const w = wishOf(o.wish);
  const names = nameLists(o.names);
  const tier = int(o.tier);
  return {
    y: int(o.y), d0: int(o.d0) ?? 1, d1: int(o.d1) ?? 1, ...(o.p ? { p: true } : {}), pop: [int(o.pop[0]) ?? 0, int(o.pop[1]) ?? 0], c: counts(o.c),
    ...(TOWN_TIERS.some((t) => t.tier === tier) ? { tier } : {}),
    ...(hi && lo && cp.length && cp.length === cw.length ? { hi, lo, cs: int(o.cs) ?? 1, cp, cw } : {}),
    ...(Object.keys(names).length ? { names } : {}), ...(f ? { face: f } : {}), ...(w ? { wish: w } : {}), ...keepsakes(o), o: str(o.o, 24) ?? 'calm:0',
  };
}

const WISH_STATES = ['open', 'active', 'done', 'rest', 'closed'];
function currentWish(o) {
  if (!o || typeof o !== 'object' || !WISH_STATES.includes(o.st) || !int(o.y)) return null;
  const opts = (Array.isArray(o.opts) ? o.opts : []).filter((x) => YEAR_WISHES[x?.k] && int(x.n) > 0).slice(0, YEAR_WISH.count).map((x) => ({ k: x.k, n: int(x.n), ...(x.easy ? { easy: true } : {}) }));
  const out = { y: int(o.y), st: o.st, opts };
  if (o.st === 'open') return opts.length ? out : null;
  if (o.st === 'active' || o.st === 'done') {
    if (!YEAR_WISHES[o.k] || !(int(o.n) > 0)) return null;
    Object.assign(out, { k: o.k, n: int(o.n), g: Math.min(int(o.n), int(o.g) ?? 0), base: int(o.base) ?? 0, ...(o.slip ? { slip: true } : {}) });
  }
  return out;
}

/** Kayıttan: bozuk alanlar atılır; alan hiç yoksa null (YearbookSystem açılışta yeni defter başlatır). */
export function sanitizeYearbook(data) {
  if (!data || typeof data !== 'object') return null;
  const c = data.cur;
  let cur = null;
  if (c && typeof c === 'object' && int(c.y) > 0 && c.base && typeof c.base === 'object') {
    cur = {
      y: int(c.y), d0: int(c.d0, 1) ?? 1, ...(c.p ? { p: true } : {}), pop: int(c.pop) ?? 0,
      base: Object.fromEntries(['tier', ...Object.keys(COUNTERS)].map((k) => [k, int(c.base[k])]).filter(([, v]) => v !== null)),
      n: counts(c.n),
      f: Object.fromEntries(Object.entries(c.f ?? {}).filter(([id]) => int(id) !== null).map(([id, t]) => [id, traces(t)]).filter(([, t]) => Object.keys(t).length)),
      gone: Object.fromEntries(Object.entries(c.gone ?? {}).map(([id, g]) => [id, face(g)]).filter(([, g]) => g).map(([id, { r, p, k, ...g }]) => [id, g])),
      names: nameLists(c.names),
      ...(int(c.coldDay) > 0 ? { coldDay: int(c.coldDay) } : {}),
      ...keepsakes(c),
    };
    if (Object.keys(COUNTERS).some((k) => cur.base[k] === undefined)) cur = null; // eksik sayaç tabanı uydurma sayı üretir: yıl yeniden başlar
  }
  return {
    cur,
    years: (Array.isArray(data.years) ? data.years : []).map(yearOf).filter(Boolean).slice(-YEARBOOK.detailedYears),
    old: (Array.isArray(data.old) ? data.old : []).filter((o) => o && int(o.y) > 0 && str(o.t)).map((o) => ({ y: int(o.y), t: str(o.t, YEARBOOK.lineChars), ...keepsakes(o) })),
    wish: currentWish(data.wish),
    picked: (Array.isArray(data.picked) ? data.picked : []).filter((p) => Array.isArray(p) && int(p[0]) > 0 && YEAR_WISHES[p[1]]).slice(-YEAR_WISH.avoidYears).map((p) => [int(p[0]), p[1]]),
    offered: (Array.isArray(data.offered) ? data.offered : []).filter((k) => YEAR_WISHES[k]).slice(0, YEAR_WISH.count),
    ...(int(data.party) > 0 ? { party: int(data.party) } : {}),
    seen: int(data.seen) ?? 0,
  };
}
