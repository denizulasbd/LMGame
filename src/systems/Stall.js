// (54.1) Şenlik Tezgâhı'nın SAF hesapları (durum değiştirmez, zar yok): fiyat, yılın rengi, kim ne takar, tezgâhtar kim, müşteri ne alır,
// alınabilir mi, sürpriz ne zaman, kayıttan gelen verinin temizlenmesi. Sayılar ve metinler data/stall.js'te.
//
// state.stall (isteğe bağlı kayıt alanı):
//   open  : bugünkü tezgâh ya da null { d (gün), k (mevsim), y (yıl), fair?, tx, ty (tezgâhın sol karosu), sold: [tür], by? (tezgâhtar), late? (son perde: alışveriş bitti),
//           seen: [uğrayanlar], owe: [[alan, verilecek kişi, eşya, bağ]], said: [söz sıraları], show?: { p (0..1 ilerleme), done? } }
//   bag   : yerleştirilmeyi bekleyen süsler { yapı türü: [renk, ...] }
//   wear  : bütün kasabanın giysisi { k: tür, t: renk, d: takılacağı ilk gün } ya da null
//   gifts : elde / göğüste duran hediyeler [[kimlik, eşya, bitiş dakikası]] · last: son tezgâhtar
import { STALL as S, STALL_ITEMS, STALL_KINDS, STALL_LINES, DECOR_SEASONS } from '../data/stall.js';
import { SCENES } from '../data/festivalScenes.js';
import { FAIR } from '../data/fair.js';
import { SEASON_FESTIVAL } from '../data/festivals.js';
import { yearInfo } from './Yearbook.js';
import { atOdds, seeksPeace, refusesPeace } from './FestivalScene.js';
import { getFriendship, isFamily } from './Friendship.js';

const has = (c, t) => (c.traits ?? []).includes(t);

/** Bugün açık olan tezgâh ya da null. */
export function stallOf(state) {
  const o = state.stall?.open;
  return o && o.d === state.time.day ? o : null;
}

export const tierIndex = (state) => Math.max(0, Math.min(3, (state.town?.tier ?? 1) - 1));
export const priceOf = (state, kind) => S.prices[kind][tierIndex(state)];
export const colorOf = (year) => (((year - 1) % S.colors) + S.colors) % S.colors;

/** Şenlik ne zaman biter (gün içi saat). */
export const stallEnd = (open) => (open.fair ? FAIR.endHour : SEASON_FESTIVAL.endHour);
export const stallStart = (open) => (open.fair ? FAIR.partyHour : SEASON_FESTIVAL.startHour);

/** Penceredeki dört satır: { kind, item, price, tone, sold, ok, reason }. */
export function stallGoods(state) {
  const o = stallOf(state);
  if (!o) return [];
  const gold = state.resources.gold ?? 0;
  return STALL_KINDS.map((kind) => {
    const item = STALL_ITEMS[o.k][kind];
    const price = priceOf(state, kind);
    const sold = o.sold.includes(kind);
    const late = kind === 'surprise' && !sold && !showFits(state);
    const why = sold ? 'sold' : late ? 'late' : gold < price ? 'poor' : null;
    return { kind, item, season: o.k, price, tone: colorOf(o.y), sold, ok: !why, why, short: Math.max(0, price - gold) };
  });
}

// ------------------------------------------------------------------------------------------------------------------ sürpriz

/** Sürprizin başlayacağı dakika (sahnesi olmayan şenlikte ya da şenlik başlamadıysa null). */
export function showStart(state, season) {
  const run = state.festivalScene?.run;
  const acts = SCENES[run?.k]?.acts;
  if (!acts) return null;
  const [key, t] = S.show.at[season];
  const i = key ? Math.max(0, acts.findIndex((a) => a.key === key)) : acts.length - 1;
  const before = acts.slice(0, i).reduce((n, a) => n + a.share, 0);
  return run.s + (run.e - run.s) * (before + acts[i].share * t) + (i > 0 ? run.w ?? 0 : 0); // (58.0) w: toplanma uzadıysa
}

/** Bu akşama hâlâ yetişir mi? */
export function showFits(state) {
  const run = state.festivalScene?.run;
  if (!run || !SCENES[run.k]?.big) return !state.events.festival.active;
  return state.totalMinutes < run.s + (run.e - run.s) * S.show.latest;
}

// ------------------------------------------------------------------------------------------------------------------ giysi

/** Sakinin o anki şenlik giysisi ('hat:1', içine kapanıkta sade 'hat:p') ya da null. Huysuz ilk gün takmaz. */
export function wearOf(state, c) {
  const w = state.stall?.wear;
  if (!w || c.role) return null;
  const day = state.time.day - w.d;
  if (day < 0 || day >= S.wearDays || (day === 0 && state.time.hour < 6)) return null;
  if (has(c, 'grumpy') && day === 0) return null;
  return `${w.k}:${has(c, 'introvert') ? 'p' : w.t}`;
}

// ------------------------------------------------------------------------------------------------------------------ tezgâhtar ve müşteri

/** Tezgâhtar: girişimci, sosyal, neşeli olan; çocuk, yaslı, hasta ve yorgun olmaz. */
export function sellerFor(state, people) {
  const score = (c) => {
    let v = (S.seller.quirks[c.quirk] ?? 0) + (state.stall?.last === c.id ? S.seller.rest : 0) + (c.isElder ? S.seller.elder : 0) + c.needs.energy * 0.05;
    for (const [t, n] of Object.entries(S.seller.traits)) if (has(c, t)) v += n;
    return v;
  };
  const fit = people.filter((c) => !c.isChild && !c.role && !c.away && !c.mood?.grief && !c.illness && c.needs.energy > 25);
  return fit.reduce((m, c) => { const v = score(c); return !m || v > m.v || (v === m.v && c.id < m.c.id) ? { c, v } : m; }, null)?.c ?? null;
}

/** Hediye kime gider: { to, tie: 'lover' | 'peace' | 'kid' | 'kin' | 'friend' } ya da null (kendine alır). got: bu akşam hediye almış olanlar; peace: küse de alınır mı. */
export function giftFor(state, c, people, got = new Set(), peace = true) {
  let best = null;
  for (const o of people) {
    if (o === c || o.role || o.mood?.grief) continue;
    const f = getFriendship(state, c, o);
    let tie = null;
    let v = 0;
    if (c.partnerId === o.id && o.partnerId === c.id) [tie, v] = ['lover', 200];
    else if (o.isChild && isFamily(c, o)) [tie, v] = ['kid', 190];
    else if (!c.isChild && !o.isChild && atOdds(state, c, o)) { if (peace && seeksPeace(state, c, o) && !refusesPeace(state, c, o)) [tie, v] = ['peace', 150]; } // hazır olmayana tezgâhtan gidilmez
    else if (isFamily(c, o)) [tie, v] = ['kin', 80 + f * 0.3];
    else if (f >= 20) [tie, v] = ['friend', f];
    if (!tie) continue;
    if (got.has(o.id)) v -= 120;
    if (v > 0 && (!best || v > best.v || (v === best.v && o.id < best.to.id))) best = { to: o, tie, v };
  }
  return best;
}

/** Ne alır: obur kurabiye; çocuğa oyuncak, sevgiliye ve yaşlıya mendil, küse kurabiye, dosta rozet. */
export function goodFor(c, gift) {
  if (!gift) return c.isChild ? 'toy' : has(c, 'glutton') ? 'cookie' : c.isElder ? 'hanky' : 'badge';
  if (gift.tie === 'kid' || (gift.to.isChild && gift.tie === 'kin')) return 'toy';
  if (gift.tie === 'peace' || has(c, 'glutton')) return 'cookie';
  if (gift.tie === 'lover' || gift.to.isElder) return 'hanky';
  return gift.to.id % 2 ? 'badge' : 'cookie';
}

/** Kesesine göre ödeyeceği: girişimci pazarlık eder (en az 1). */
export const goodPrice = (c, good) => Math.max(1, S.goods[good].price - (c.quirk === 'entrepreneur' ? S.shop.haggle : 0));

/** Çocuğun parası yetmiyorsa ödeyecek büyük: önce ailesi, sonra yakındaki kesesi yeten ilk dost büyük. */
export function payerFor(state, kid, price, people) {
  const able = people.filter((c) => !c.isChild && !c.role && !c.mood?.grief && (c.coins ?? 0) >= price);
  return able.sort((a, b) => Number(isFamily(b, kid)) - Number(isFamily(a, kid)) || Math.hypot(a.x - kid.x, a.y - kid.y) - Math.hypot(b.x - kid.x, b.y - kid.y) || a.id - b.id)[0] ?? null;
}

/** Bu sözü bu kişi söyler mi? tags: seller, payer, lover, peace. */
export function saysAtStall(who, c, tags) {
  if (tags.has(who)) return true;
  if (tags.has('seller') || tags.has('payer')) return false;
  switch (who) {
    case 'buyer': return !c.isChild && !has(c, 'grumpy') && !has(c, 'introvert');
    case 'kid': return Boolean(c.isChild);
    case 'elder': return Boolean(c.isElder);
    case 'entrepreneur': return c.quirk === 'entrepreneur';
    case 'glutton': case 'introvert': case 'grumpy': case 'cheerful': return has(c, who) && !c.isChild;
    default: return false;
  }
}

/** Söylenmemiş ilk uygun söz; hepsi söylendiyse null. Sıra her yıl başka yerden başlar. */
export function stallLine(c, tags, said, year) {
  const n = STALL_LINES.length;
  const order = Array.from({ length: n }, (_, i) => (i + year * 3) % n);
  // Role ve huya özel söz, herkesin sözünden önce gelir
  const fits = order.filter((i) => !said.includes(i) && saysAtStall(STALL_LINES[i].who, c, tags));
  const rank = (i) => (tags.has(STALL_LINES[i].who) ? 0 : STALL_LINES[i].who === 'buyer' ? 2 : 1);
  return fits.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

// ------------------------------------------------------------------------------------------------------------------ yıllık

/** Yılın hatıraları: [{ season, name, year }] (Yıllık sayfası). keep: ['spring', ...]. */
export const keepsakesOf = (entry) => (entry?.keep ?? []).filter((k) => STALL_ITEMS[k]).map((season) => ({ season, name: STALL_ITEMS[season].keepsake.name, year: entry.y }));

/** Süren yılın defterine bakılır: tezgâhın yılı. */
export const stallYear = (state) => yearInfo(state).year;

// ------------------------------------------------------------------------------------------------------------------ kayıt

const int = (v) => (Number.isFinite(v) ? Math.floor(v) : null);
const ids = (v, max = 200) => (Array.isArray(v) ? [...new Set(v.map(int).filter((n) => n !== null))].slice(0, max) : []);

/** Kayıttan: bozuk alanlar atılır; hiçbir şey kalmazsa null. */
export function sanitizeStall(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw.open;
  let open = null;
  if (o && STALL_ITEMS[o.k] && [o.d, o.y].every((v) => int(v) > 0)) {
    open = {
      d: int(o.d), k: o.k, y: int(o.y), ...(o.fair ? { fair: true } : {}),
      ...(int(o.tx) !== null && int(o.ty) !== null ? { tx: int(o.tx), ty: int(o.ty) } : {}),
      sold: STALL_KINDS.filter((k) => Array.isArray(o.sold) && o.sold.includes(k)),
      ...(int(o.by) !== null ? { by: int(o.by) } : {}), ...(o.late ? { late: true } : {}),
      seen: ids(o.seen), said: ids(o.said).filter((i) => STALL_LINES[i]),
      owe: (Array.isArray(o.owe) ? o.owe : []).filter((e) => Array.isArray(e) && int(e[0]) !== null && int(e[1]) !== null && S.goods[e[2]]).map((e) => [int(e[0]), int(e[1]), e[2], e[3] === 'peace' ? 'peace' : 'friend']).slice(0, 60),
      ...(o.show && Number.isFinite(o.show.p) ? { show: { p: Math.max(0, Math.min(1, o.show.p)), ...(o.show.done ? { done: true } : {}) } } : {}),
    };
  }
  const bag = Object.fromEntries(Object.keys(DECOR_SEASONS).map((b) => [b, (Array.isArray(raw.bag?.[b]) ? raw.bag[b] : []).map(int).filter((t) => t !== null && t >= 0 && t < S.colors).slice(0, 99)]).filter(([, l]) => l.length));
  const kinds = Object.values(STALL_ITEMS).map((i) => i.wear.kind);
  const w = raw.wear;
  const wear = w && kinds.includes(w.k) && int(w.d) > 0 && int(w.t) >= 0 && int(w.t) < S.colors ? { k: w.k, t: int(w.t), d: int(w.d) } : null;
  const gifts = (Array.isArray(raw.gifts) ? raw.gifts : []).filter((g) => Array.isArray(g) && int(g[0]) !== null && S.goods[g[1]] && Number.isFinite(g[2])).map((g) => [int(g[0]), g[1], g[2]]).slice(0, 200);
  const last = int(raw.last);
  if (!open && !wear && !gifts.length && last === null && !Object.keys(bag).length) return null;
  return { open, bag, wear, gifts, ...(last !== null ? { last } : {}) };
}
