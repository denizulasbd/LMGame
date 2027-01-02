// (55) Kulaktan kulağa haberler ve sohbet geçmişinin SAF yardımcıları (durum kaydı temizliği, 1,5 KB sınırı).
// state.talk (isteğe bağlı kayıt alanı, SAVE_VERSION 43 değişmez):
//   nid  : sıradaki haber kimliği
//   news : son 5-6 önemli kasaba haberi [{ id, k, d, h, a?, b?, p?, seen: [kimlik] }]
//   hist : son 7 günün çift-konu geçmişi [[pairKey, topicId, day]] (haftalık tekrar ≤ %5)
//   mem  : unutulmaz sohbet anısı aralığı [[pairKey, day]]
import { TALK_RULES } from '../data/talk.js';

export const NEWS_KINDS = new Set([
  'arrived', 'fire', 'raid', 'verdict', 'built', 'festivalStar',
  'yearWish', 'tax', 'petition', 'caravan', 'tierUp', 'married',
  'childBorn', 'masterwork', 'reconciled', 'expedition', 'feast', 'played',
]);

export function emptyTalkState() {
  return { nid: 1, news: [], hist: [], mem: [] };
}

/** Kayıttan gelen state.talk verisini temizler; eski kayıtlarda null döner. */
export function sanitizeTalk(data, aliveIds = null, currentDay = null) {
  if (!data || typeof data !== 'object') return null;
  const out = emptyTalkState();
  const hasAlive = aliveIds instanceof Set;
  const maxAge = TALK_RULES.newsExpireDays;
  const rawNews = Array.isArray(data.news) ? data.news : [];
  for (const n of rawNews) {
    if (!n || typeof n !== 'object' || !NEWS_KINDS.has(n.k)) continue;
    const id = Math.floor(Number(n.id));
    const d = Math.floor(Number(n.d));
    const h = Math.floor(Number(n.h) || 0);
    if (!(id > 0) || !(d >= 1)) continue;
    if (Number.isFinite(currentDay) && currentDay - d >= maxAge) continue;
    const seen = Array.isArray(n.seen)
      ? [...new Set(n.seen.map(Number).filter((x) => Number.isInteger(x) && x > 0 && (!hasAlive || aliveIds.has(x))))]
      : [];
    const item = { id, k: n.k, d, h: Math.max(0, Math.min(23, h)), seen };
    if (typeof n.a === 'string' && n.a) item.a = n.a.slice(0, 24);
    if (typeof n.b === 'string' && n.b) item.b = n.b.slice(0, 24);
    if (typeof n.p === 'string' && n.p) item.p = n.p.slice(0, 24);
    out.news.push(item);
  }
  if (out.news.length > TALK_RULES.newsMaxItems) out.news = out.news.slice(-TALK_RULES.newsMaxItems);
  const maxId = out.news.reduce((m, n) => Math.max(m, n.id), 0);
  out.nid = Math.max(maxId + 1, Math.floor(Number(data.nid) || 1));

  if (Array.isArray(data.hist)) {
    for (const row of data.hist) {
      if (!Array.isArray(row) || row.length < 3) continue;
      const [pk, tid, day] = row;
      const dn = Math.floor(Number(day));
      if (typeof pk !== 'string' || typeof tid !== 'string' || !(dn >= 1)) continue;
      if (Number.isFinite(currentDay) && currentDay - dn >= TALK_RULES.pairTopicDays) continue;
      out.hist.push([pk.slice(0, 16), tid.slice(0, 28), dn]);
    }
  }
  if (Array.isArray(data.mem)) {
    for (const row of data.mem) {
      if (!Array.isArray(row) || row.length < 2) continue;
      const [pk, day] = row;
      const dn = Math.floor(Number(day));
      if (typeof pk !== 'string' || !(dn >= 1)) continue;
      if (Number.isFinite(currentDay) && currentDay - dn >= TALK_RULES.memoryCooldownDays) continue;
      out.mem.push([pk.slice(0, 16), dn]);
    }
  }
  return fitTalkBytes(out);
}

/** Kayıt boyutunu TALK_RULES.saveMaxBytes (≤ 1,5 KB) altında tutar; boşsa null döner. */
export function fitTalkBytes(talk) {
  if (!talk || (!talk.news?.length && !talk.hist?.length && !talk.mem?.length)) return null;
  const copy = {
    nid: talk.nid ?? 1,
    news: (talk.news ?? []).slice(-TALK_RULES.newsMaxItems).map((n) => ({ ...n, seen: [...(n.seen ?? [])] })),
    hist: (talk.hist ?? []).slice(-40),
    mem: (talk.mem ?? []).slice(-16),
  };
  const lim = TALK_RULES.saveMaxBytes;
  while (JSON.stringify(copy).length > lim && copy.hist.length > 0) copy.hist.shift();
  while (JSON.stringify(copy).length > lim && copy.mem.length > 0) copy.mem.shift();
  while (JSON.stringify(copy).length > lim && copy.news.length > 1) copy.news.shift();
  if (JSON.stringify(copy).length > lim && copy.news.length === 1 && copy.news[0].seen.length > 24) {
    copy.news[0].seen = copy.news[0].seen.slice(-24);
  }
  return copy.news.length || copy.hist.length || copy.mem.length ? copy : null;
}

/** Kayda yazmadan önce temiz ve ≤ 1,5 KB kopya döndürür. */
export function pruneTalkForSave(talk, characters, currentDay) {
  if (!talk) return null;
  const alive = new Set((characters ?? []).map((c) => c.id));
  return sanitizeTalk(talk, alive, currentDay);
}

/** Yeni bir haber ekler (aynı gün aynı tür ve aynı konu yinelenmez). */
export function pushNews(state, { k, a = null, b = null, p = null, witnesses = [], supersede = null } = {}) {
  if (!state || !NEWS_KINDS.has(k)) return null;
  const store = (state.talk ??= emptyTalkState());
  const d = state.time?.day ?? 1;
  const h = state.time?.hour ?? 0;
  // Eski durumu geçersiz kılan haber (örn. baskın uyarısı -> baskın sonucu, eski vergi -> yeni vergi, seçilen dilek -> gerçekleşen dilek)
  if (supersede) {
    store.news = store.news.filter((n) => !(n.k === k && (supersede === true || n.p === supersede)));
  }
  // Aynı gün aynı tür + aynı özne + aynı sonuç zaten eklendiyse yenileme
  const dup = store.news.find((n) => n.k === k && n.d === d && (n.a ?? null) === (a ?? null) && (n.p ?? null) === (p ?? null));
  if (dup) {
    for (const id of witnesses) if (Number.isInteger(id) && !dup.seen.includes(id)) dup.seen.push(id);
    return dup;
  }
  const seen = [...new Set(witnesses.filter((id) => Number.isInteger(id) && id > 0))];
  const item = { id: store.nid++, k, d, h, seen };
  if (a) item.a = String(a).slice(0, 24);
  if (b) item.b = String(b).slice(0, 24);
  if (p) item.p = String(p).slice(0, 24);
  store.news.push(item);
  if (store.news.length > TALK_RULES.newsMaxItems) store.news.splice(0, store.news.length - TALK_RULES.newsMaxItems);
  return item;
}

/** Süresi dolan haberleri ve eski geçmişi temizler. */
export function expireTalkData(state) {
  const store = state?.talk;
  if (!store) return;
  const day = state.time?.day ?? 1;
  store.news = (store.news ?? []).filter((n) => day - n.d < TALK_RULES.newsExpireDays);
  store.hist = (store.hist ?? []).filter((r) => day - r[2] < TALK_RULES.pairTopicDays);
  store.mem = (store.mem ?? []).filter((r) => day - r[1] < TALK_RULES.memoryCooldownDays);
}

/** İkilinin haberi: önce birinin bilip ötekinin bilmediği en yeni haber, yoksa ikisinin de bildiği en yeni haber. */
export function newsForPair(state, a, b) {
  const list = state?.talk?.news;
  if (!list?.length) return null;
  const day = state.time?.day ?? 1;
  let shared = null;
  for (let i = list.length - 1; i >= 0; i--) {
    const n = list[i];
    if (day - n.d >= TALK_RULES.newsExpireDays) continue;
    const hasA = n.seen.includes(a.id);
    const hasB = n.seen.includes(b.id);
    if (hasA && !hasB) return { news: n, teller: a, listener: b, learned: true };
    if (hasB && !hasA) return { news: n, teller: b, listener: a, learned: true };
    if (hasA && hasB && !shared) shared = { news: n, teller: a, listener: b, learned: false };
  }
  return shared;
}

/** Dinleyici haberi öğrendi olarak işaretler. */
export function markNewsHeard(news, listenerId) {
  if (!news || !Number.isInteger(listenerId)) return false;
  if (news.seen.includes(listenerId)) return false;
  news.seen.push(listenerId);
  return true;
}

/** Çiftin son 7 günde bu konuyu konuşup konuşmadığı. */
export function pairDiscussedRecently(state, pairKey, topicId) {
  const hist = state?.talk?.hist;
  if (!hist?.length) return false;
  const day = state.time?.day ?? 1;
  for (let i = hist.length - 1; i >= 0; i--) {
    const [pk, tid, d] = hist[i];
    if (pk === pairKey && tid === topicId && day - d < TALK_RULES.pairTopicDays) return true;
  }
  return false;
}

/** Çift-konu kaydını yazar. */
export function recordPairTopic(state, pairKey, topicId) {
  if (!state || !pairKey || !topicId) return;
  const store = (state.talk ??= emptyTalkState());
  const day = state.time?.day ?? 1;
  store.hist.push([pairKey, topicId, day]);
  if (store.hist.length > 600) store.hist.splice(0, store.hist.length - 600);
}

/** Çift yakın zamanda unutulmaz sohbet anısı aldı mı? */
export function pairHadTalkMemory(state, pairKey) {
  const mem = state?.talk?.mem;
  if (!mem?.length) return false;
  const day = state.time?.day ?? 1;
  return mem.some(([pk, d]) => pk === pairKey && day - d < TALK_RULES.memoryCooldownDays);
}

export function recordTalkMemory(state, pairKey) {
  if (!state || !pairKey) return;
  const store = (state.talk ??= emptyTalkState());
  store.mem.push([pairKey, state.time?.day ?? 1]);
  if (store.mem.length > 20) store.mem.splice(0, store.mem.length - 20);
}
