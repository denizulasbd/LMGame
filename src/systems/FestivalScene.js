// (53) Şenlik sahnesinin kuralları: SAF hesaplar (durum değiştirmez, zar yok). Hangi perdedeyiz, kim ne rol alır, halaybaşı ve yarışın
// galibi kim, kim kime çiçek verir, kim kiminle döner, sırada hangi söz var. Sayılar ve metinler data/festivalScenes.js'te.
//
// state.festivalScene (isteğe bağlı kayıt alanı):
//   run  : süren sahne { k: tür, d: gün, s / e: başlangıç ve bitiş dakikası, race: { kimlik: çiçek }, star?: { id, n, f }, lead?, gave: [[veren, alan]],
//          peace?: [[a, b]], said: [perde, [söz sıraları]] } ya da null
//          (54) race: yarışma puanı (çiçek, balık, isabet; halatta ve kabakta katılan = 1), fish?: { kimlik: balık }, snow?: kardan adamın aşaması
//   past : son şenlikler [{ d, k?, star?, name?, lead? }] (galip ve başı çeken her yıl değişsin; k: şenlik ailesi, yoksa çiçek)
import { afterOf, playersOf } from '../data/minigames/index.js';
import { MINIGAME_TEXT } from '../data/minigame.js';
import { SCENES, SCENE_KINDS, SHORE_VENUES, EVENING, SCENE_RULES as R, SCENE_ROLES, SCENE_LINES, MEMORIES_BY_FAMILY, familyOf } from '../data/festivalScenes.js';
import { RECONCILE } from '../data/family.js';
import { getFriendship, isFamily } from './Friendship.js';
import { hasTag } from './Chemistry.js';
import { stillAngry, feudCount } from './Grudge.js';
import { dative } from '../utils/turkish.js';
import { FAIR } from '../data/fair.js';
import { FESTIVAL } from '../data/town.js';

const SCENE_FAMILIES = new Set(Object.values(SCENES).map((s) => s.family).filter((f) => f && f !== 'blossom'));
const has = (c, t) => (c.traits ?? []).includes(t);
const lovers = (a, b) => a.partnerId === b.id && b.partnerId === a.id;

// ------------------------------------------------------------------------------------------------------------------ perde ve zaman

/** Süren şenliğin sahnesi: SCENES anahtarı, 'free' (perdesiz) ya da null (şenlik yok). */
export function sceneKind(state) {
  const f = state.events?.festival;
  if (!f?.active) return null;
  const theme = f.theme === FAIR.theme ? state.currentFestival?.type ?? 'fair' : f.theme;
  const kinds = SCENE_KINDS[theme];
  if (kinds) {
    if (f.theme === FAIR.theme) return kinds[1];
    // (54) Su kıyısındaki yaz şenliğinin bir perdesi fazladır (balık yarışı)
    return (kinds[2] && SHORE_VENUES.includes(state.buildings?.find((b) => b.id === f.venueId)?.type) ? kinds[2] : null) ?? kinds[0];
  }
  if (theme) return 'free';
  const ring = Math.floor(state.time.day / EVENING.everyDays) % 2 === 0;
  return ring && state.characters.length >= EVENING.ringFrom ? 'eveningRing' : 'eveningPairs';
}

/** Şenliğin başladığı dakika; kayıtta yazmıyorsa (eski kayıt) türünden bulunur. */
export function sceneStart(state) {
  const f = state.events.festival;
  if (f.theme === FAIR.theme) return f.endsAt - (FAIR.endHour - FAIR.partyHour) * 60;
  if (f.theme) return state.seasonFestival?.startedAt ?? state.totalMinutes;
  return Math.min(state.totalMinutes, f.endsAt - (FESTIVAL.endHour - FESTIVAL.startHour) * 60);
}

/** Şu anki perde: { i, act, t (0..1), start, end } ya da null. */
export function actAt(run, now) {
  const acts = SCENES[run?.k]?.acts;
  if (!acts) return null;
  const spans = actSpans(run);
  const i = spans.findIndex((x, n) => now < x.end || n === spans.length - 1);
  const { start, end } = spans[i];
  return { i, act: acts[i], start, end, t: Math.max(0, Math.min(1, (now - start) / Math.max(1, end - start))) };
}

/**
 * Perdelerin başlangıç ve bitiş dakikaları. (58.0) run.w: davet ekrandayken toplanma uzar (yarışma oyuncuyu bekler);
 * sonraki perdeler aynı oranda kısalır, hiçbiri düşmez (en çok yarılarına iner).
 */
export function actSpans(run) {
  const acts = SCENES[run.k].acts;
  const length = Math.max(1, run.e - run.s);
  const first = acts[0].share * length;
  const rest = length - first;
  const w = rest > 0 ? Math.min(run.w ?? 0, rest / 2) : 0;
  let start = run.s;
  return acts.map((a, i) => {
    const end = i === acts.length - 1 ? run.e : start + (i ? (a.share * length * (rest - w)) / rest : first + w);
    const span = { start, end };
    start = end;
    return span;
  });
}

// ------------------------------------------------------------------------------------------------------------------ kişiler ve roller

/** İki kişi yan yana durmaz: öfkesi sürüyor, küs ya da kırgın. */
export function atOdds(state, a, b) {
  return stillAngry(a, b, state.totalMinutes) || getFriendship(state, a, b) < RECONCILE.below || hasTag(a, b.id, 'resentful') || hasTag(b, a.id, 'resentful');
}

export const isMoody = (c) => c.needs.fun < R.lowFun || (c.mood?.tone === 'negative' && c.needs.fun < R.joinFun);

/** Kişinin perdedeki yeri: 'still' (yas) | 'tired' | 'sad' | 'edge' | 'grumpy' | 'bench' | 'table' | 'kids' | 'main'. last: son perde. */
export function roleOf(c, act, { last = false, table = false } = {}) {
  if (c.mood?.grief) return act.solemn ? 'main' : 'still'; // sessiz fener anı yaslıya da iyi gelir
  if (c.needs.energy < R.tiredEnergy) return 'tired';
  const { stage } = act;
  if (stage === 'gifts' || stage === 'finale' || act.calm) return 'main'; // çiçek (fener, sofra, ateş başı) herkese yakışır
  if (isMoody(c)) return 'sad';
  if (SCENE_ROLES.edge.some((t) => has(c, t))) return 'edge';
  if (SCENE_ROLES.grumpy.some((t) => has(c, t)) && !(last && c.needs.fun >= R.joinFun)) return 'grumpy';
  if (c.isElder && stage !== 'gather') return 'bench';
  if (table && SCENE_ROLES.table.some((t) => has(c, t)) && (stage === 'gather' || act.contest || stage === 'race')) return 'table';
  if (c.isChild && (stage === 'gather' || stage === 'pairs')) return 'kids';
  return 'main';
}

export const pastOf = (state, family = 'blossom') => (state.festivalScene?.past ?? []).filter((p) => (p.k ?? 'blossom') === family);

/** Halaybaşı: girişken, şenlikli ve keyifli olan. Son iki şenliğin halaybaşı bir kez dinlenir (başka aday varsa). */
export function leaderOf(state, people, family = 'blossom') {
  const score = (c) => {
    let v = c.needs.fun * 0.3 + c.needs.energy * 0.1;
    for (const [t, n] of Object.entries(SCENE_ROLES.lead)) if (has(c, t)) v += n;
    v += SCENE_ROLES.leadQuirks[c.quirk] ?? 0;
    return v;
  };
  const adults = people.filter((c) => !c.isChild);
  const recent = pastOf(state, family).slice(-2).map((p) => p.lead);
  const fresh = adults.filter((c) => !recent.includes(c.id));
  return best(fresh.length ? fresh : adults.length ? adults : people, score);
}

const best = (list, score) => list.reduce((m, c) => {
  const v = score(c);
  return !m || v > m.v || (v === m.v && c.id < m.c.id) ? { c, v } : m;
}, null)?.c ?? null;

/**
 * Yarışçılar ve hakem: çocuklar ve gençler, yetmezse dinç yetişkinler. Geçen yılın yıldızı yarışmaz, sepeti tutar; ondan öncekinin
 * yıldızı da bir yıl dinlenir (yarışacak başka kimse yoksa ikisi de koşar). Dönüş: { racers, referee }.
 */
export function racersOf(state, people) {
  const [min, max] = R.race.racers;
  const lastStar = pastOf(state).at(-1)?.star ?? null;
  const resting = pastOf(state).slice(-2).map((p) => p.star);
  const fit = (c) => c.needs.energy + (c.isChild ? 60 : c.isYouth ? 40 : 0) + (has(c, 'cheerful') || has(c, 'socialButterfly') ? 15 : 0);
  const able = people.filter((c) => !c.isElder && !c.isInjured && !c.illness).sort((a, b) => fit(b) - fit(a) || a.id - b.id);
  const pool = able.filter((c) => !resting.includes(c.id));
  if (pool.length < 2) pool.push(...able.filter((c) => c.id !== lastStar && !pool.includes(c)));
  const young = pool.filter((c) => c.isChild || c.isYouth);
  const racers = young.slice(0, max);
  const limit = Math.min(min, Math.max(1, Math.ceil(people.length * 0.6)));
  for (const c of pool) if (racers.length < limit && !racers.includes(c)) racers.push(c);
  const referee = people.find((c) => c.id === lastStar) ?? null;
  if (!racers.length && referee) return { racers: [referee], referee: null };
  return { racers, referee };
}

/** Bir turda toplanan çiçek: yaş, enerji, keyif ve huy. */
export function flowersFor(c) {
  let n = R.race.base + (c.isChild || c.isYouth ? R.race.young : 0) + (c.needs.energy >= R.race.energy ? 1 : 0) + (c.needs.fun >= R.race.fun ? 1 : 0);
  for (const t of c.traits ?? []) n += R.race.traits[t] ?? 0;
  return Math.max(1, n);
}

/** Yarışın galibi: sepete en çok çiçek getiren; eşitlikte daha önce hiç kazanmamış, sonra daha dinç olan. { c, n } ya da null. */
export function raceWinner(state, race, people) {
  const won = new Set(pastOf(state).map((p) => p.star));
  const list = people.filter((c) => race[c.id] > 0);
  const c = best(list, (x) => race[x.id] * 1000 + (won.has(x.id) ? 0 : 200) + x.needs.energy);
  return c ? { c, n: race[c.id] } : null;
}

/**
 * Halka sırası: başta halaybaşı, her kişinin yanına en sevdiği; küsler yan yana gelmez (gerekirse araya biri girer), çocuklar kuyrukta.
 * Dönüş: { order, left } (left: küsler yüzünden yer bulamayanlar).
 */
export function ringOrder(state, people, leader) {
  const order = leader ? [leader] : [];
  let rest = people.filter((c) => c !== leader);
  for (const kids of [false, true]) {
    let pool = rest.filter((c) => Boolean(c.isChild) === kids);
    while (pool.length) {
      const last = order.at(-1);
      let next = null;
      let score = -Infinity;
      for (const c of pool) {
        if (last && atOdds(state, last, c)) continue;
        const v = last ? getFriendship(state, last, c) : 0;
        if (v > score) [next, score] = [c, v];
      }
      if (!next) break;
      order.push(next);
      pool = pool.filter((c) => c !== next);
    }
    rest = rest.filter((c) => !order.includes(c));
  }
  const left = [];
  for (const c of rest) {
    let at = -1;
    for (let i = 1; i <= order.length && at < 0; i++) if (!atOdds(state, order[i - 1], c) && (i === order.length || !atOdds(state, order[i], c))) at = i;
    if (at < 0) left.push(c);
    else order.splice(at, 0, c);
  }
  return { order, left };
}

// ------------------------------------------------------------------------------------------------------------------ çiçek ve eş

/** Küs biri çiçekle barışmak ister mi: öfkesi soğumuş ya da barışmayı diliyor. */
export function seeksPeace(state, a, b) {
  if (a.isChild || b.isChild) return false;
  const wish = [[a, b], [b, a]].some(([x, y]) => (x.wants ?? []).some((w) => w.key === 'reconcile' && w.whoId === y.id));
  if (stillAngry(a, b, state.totalMinutes, wish)) return false;
  const sore = getFriendship(state, a, b) < RECONCILE.below || hasTag(a, b.id, 'resentful') || hasTag(b, a.id, 'resentful');
  return sore && (wish || getFriendship(state, a, b) > R.give.refuseBelow * 1.6);
}

/** Barışma çiçeği kabul edilir mi: ara çok açıksa ya da sık atışmışlarsa nazikçe "biraz zaman" ister. */
export function refusesPeace(state, a, b) {
  return getFriendship(state, a, b) < R.give.refuseBelow || feudCount(a, b, state.totalMinutes) >= R.give.refuseFeuds;
}

/** Çiçek vermek için ilgi puanı: eş / sevgili, barışmak istediği, ailesi, dostu; 0 ve altı: vermez. */
function giftScore(state, a, b) {
  if (lovers(a, b)) return 200;
  if (seeksPeace(state, a, b)) return a.id < b.id ? 120 : 90;
  if (atOdds(state, a, b)) return 0;
  const f = getFriendship(state, a, b);
  if (isFamily(a, b)) return 80 + f * 0.3;
  return f >= R.give.minScore ? 5 + f : 0;
}

/**
 * Çiçek çiftleri [{ a, b, peace }]: a verir (sonra b de verir). did: çiçeğini vermiş olanların kimlikleri (kayıttan dönünce); vermeyenler
 * önce. Yakında duran yeğlenir (kısa perdede yolda vakit geçmesin); group(c): aynı kümedekiler yeğlenir (sonra birlikte dans edecekler; 54.1: yakınlıktan önce gelir, dans edecek biri içine kapanığa düşüp eşsiz kalmasın).
 */
export function giftPairs(state, people, did = new Set(), group = null) {
  const list = [];
  for (const a of people) for (const b of people) {
    if (a === b) continue;
    const s = giftScore(state, a, b);
    const far = Math.min(R.give.apart * 20, Math.hypot(a.tileX - b.tileX, a.tileY - b.tileY) * R.give.apart);
    if (s > 0) list.push({ a, b, s: s - far + (group && group(a) === group(b) ? R.give.group : 0) + (did.has(a.id) ? 0 : 60) + (did.has(b.id) ? 0 : 60) });
  }
  return match(list).map(({ a, b }) => ({ a, b, peace: seeksPeace(state, a, b) && !lovers(a, b) }));
}

/** Dans çiftleri: eşler, sonra yakın dostlar; çocuk yalnızca çocukla ya da ailesiyle. */
export function dancePairs(state, people, avoid = new Set()) {
  const list = [];
  for (const a of people) for (const b of people) {
    if (a.id >= b.id || atOdds(state, a, b) || avoid.has(`${a.id}>${b.id}`)) continue;
    if (Boolean(a.isChild) !== Boolean(b.isChild) && !isFamily(a, b)) continue;
    const taken = !lovers(a, b) && [a, b].some((c) => c.partnerId !== null && people.some((o) => o.id === c.partnerId && lovers(c, o)));
    list.push({ a, b, s: lovers(a, b) ? 500 : getFriendship(state, a, b) + (taken ? -200 : 0) });
  }
  return match(list);
}

/** Açgözlü eşleştirme: en güçlü bağdan başlayarak herkes en çok bir çifte girer. */
function match(list) {
  const used = new Set();
  const out = [];
  for (const e of list.sort((x, y) => y.s - x.s || x.a.id - y.a.id || x.b.id - y.b.id)) {
    if (used.has(e.a.id) || used.has(e.b.id)) continue;
    used.add(e.a.id).add(e.b.id);
    out.push(e);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------------------------ söz, anı, kayıt

/** Kişi bu sözü söyleyebilir mi? info: { role, tags: Set, partner }. */
export function speaks(who, c, info) {
  if (info.tags?.has(who)) return true;
  switch (who) {
    case 'any': return info.role !== 'sad' && info.role !== 'still' && !has(c, 'grumpy') && !c.mood?.grief;
    case 'cheerful': return info.role === 'main' && (has(c, 'cheerful') || has(c, 'socialButterfly') || c.quirk === 'festive');
    case 'grumpy': return has(c, 'grumpy') && !info.tags?.has('refuse');
    case 'introvert': return has(c, 'introvert');
    case 'glutton': return has(c, 'glutton') && info.role !== 'sad';
    case 'elder': return Boolean(c.isElder);
    case 'kid': return Boolean(c.isChild) && info.role !== 'sad';
    case 'sad': return info.role === 'sad';
    case 'mourner': return Boolean(c.mood?.grief);
    case 'lover': return Boolean(info.partner) && info.role !== 'sad';
    default: return false;
  }
}

/** Sözlerin bu yılki sırası: her yıl başka yerden başlar. */
export function lineOrder(actKey, year) {
  const n = SCENE_LINES[actKey]?.length ?? 0;
  const all = Array.from({ length: n }, (_, i) => i);
  return [...new Set([...all.map((i) => (i * 3 + year) % n), ...all])];
}

/** Katılanın anısı: gerçekten yaptığı şey ("Çiçek Şenliği'nde halayın başını çekti"); özel bir işi yoksa null. */
export function sceneMemory(state, c) {
  const run = state.festivalScene?.run;
  const place = SCENES[run?.k]?.memory;
  if (!place || !c) return null;
  const nameOf = (id) => state.characters.find((o) => o.id === id)?.name ?? null;
  const other = (list) => (list ?? []).find((p) => p.includes(c.id))?.find((id) => id !== c.id);
  let deed = null;
  const M = MEMORIES_BY_FAMILY[familyOf(run.k)];
  if (run.star?.id === c.id) deed = (run.star.f === 0 && M.hidden) || M.star;
  else if (run.lead === c.id) deed = M.lead;
  else if (nameOf(other(run.peace))) deed = (M.peace ?? '{name} ile barıştı').replace('{name}', nameOf(other(run.peace)));
  // (58.0) oyuncuyla birlikte oynayanlar
  else if (run.play && playersOf(run.play).includes(c.id)) deed = run.play.g ? afterOf(familyOf(run.k), run.play)?.memory[run.play.h === c.id ? 'helped' : 'mate'] : MINIGAME_TEXT.quietMemory;
  else {
    const to = nameOf(run.gave.find(([a]) => a === c.id)?.[1]);
    if (to) deed = M.gave.replace('{to}', dative(to));
    else if (run.race[c.id]) deed = (M.raced ?? M.score).replace('{n}', run.race[c.id]);
    else if (run.fish?.[c.id]) deed = M.fish.replace('{n}', run.fish[c.id]);
  }
  return deed ? `${place} ${deed}` : null;
}

const int = (v) => (Number.isFinite(v) ? Math.floor(v) : null);
const tally = (v) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([id, n]) => int(Number(id)) !== null && int(n) > 0).map(([id, n]) => [id, int(n)]));
const pairList = (v) => (Array.isArray(v) ? v : []).filter((p) => Array.isArray(p) && int(p[0]) !== null && int(p[1]) !== null).map((p) => [int(p[0]), int(p[1])]).slice(0, 400);

/** Kayıttan: bozuk alanlar atılır; alan hiç yoksa null. */
/** (58.0) Şenlik oyununun sonucu (bkz. Minigame.js); bozuksa yok sayılır ve yarışma kendi sonucuna gider. */
export function sanitizePlay(p) {
  if (!p || typeof p !== 'object' || int(p.w) === null) return null;
  const small = (v) => int(v) !== null && v >= 0 && v < 1000;
  return {
    w: int(p.w), g: [0, 1, 2].includes(p.g) ? p.g : 0,
    ...(small(p.n) ? { n: int(p.n) } : {}),
    ...(p.s === 0 || p.s === 1 ? { s: p.s } : {}),
    ...(int(p.h) !== null ? { h: int(p.h) } : {}),
    ...(Array.isArray(p.m) ? { m: p.m.map(int).filter((id) => id !== null).slice(0, 8) } : {}),
  };
}

export function sanitizeFestivalScene(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw.run;
  let run = null;
  if (r && typeof r === 'object' && SCENES[r.k] && [r.d, r.s, r.e].every(Number.isFinite) && r.e > r.s) {
    run = {
      k: r.k, d: int(r.d), s: r.s, e: r.e,
      race: tally(r.race),
      gave: pairList(r.gave),
      said: Array.isArray(r.said) && int(r.said[0]) !== null && Array.isArray(r.said[1]) ? [int(r.said[0]), r.said[1].map(int).filter((n) => n !== null)] : [0, []],
      ...(r.star && int(r.star.id) !== null && typeof r.star.n === 'string' ? { star: { id: int(r.star.id), n: r.star.n.slice(0, 40), f: int(r.star.f) ?? 0 } } : {}),
      ...(int(r.lead) !== null ? { lead: int(r.lead) } : {}),
      ...(pairList(r.peace).length ? { peace: pairList(r.peace) } : {}),
      ...(Object.keys(tally(r.fish)).length ? { fish: tally(r.fish) } : {}),
      ...(int(r.snow) > 0 ? { snow: Math.min(4, int(r.snow)) } : {}),
      ...(r.w > 0 && Number.isFinite(r.w) ? { w: Math.min(r.w, r.e - r.s) } : {}), // (58.0)
      ...(sanitizePlay(r.play) ? { play: sanitizePlay(r.play) } : {}), // (58.0) oyunun sonucu
    };
  }
  const past = (Array.isArray(raw.past) ? raw.past : []).filter((p) => p && int(p.d) !== null)
    .map((p) => ({ d: int(p.d), ...(SCENE_FAMILIES.has(p.k) ? { k: p.k } : {}), ...(int(p.star) !== null ? { star: int(p.star) } : {}), ...(typeof p.name === 'string' ? { name: p.name.slice(0, 40) } : {}), ...(int(p.lead) !== null ? { lead: int(p.lead) } : {}) }))
    .slice(-R.keepPast);
  return run || past.length ? { run, past } : null;
}
