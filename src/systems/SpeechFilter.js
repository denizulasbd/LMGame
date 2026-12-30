// (55) Ortak söz süzgeci: aynı cümle aynı gün kasabada en çok 2 kez, aynı sakinde 3 gün içinde bir kez söylenir.
// Hem yeni sohbet sistemi (TalkSystem) hem de eski tek başına sözler (Moodlet, Chemistry, Want, Temperament, LifeStage,
// Apprenticeship, Evolution, Rite, Feast, Fair, Discontent) bu süzgeçten geçer.
// Durum WeakMap ile GameState nesnesine bağlanır (kayda girmez, döngüsel içe aktarma yok, zar çekmez).
import { TALK_RULES } from '../data/talk.js';

const stores = new WeakMap();

const DAY_MINUTES = 1440;
const TEMPLATE_MAX_PER_DAY = 3;

/** Bu oyun durumunun söz hafızası (son 24 saat kasaba sayacı + kişi bazlı son gün + aktif rezervasyon + şablon sınırı + günlük konu/haber çeşitliliği). */
function storeOf(state) {
  let s = stores.get(state);
  const day = state?.time?.day ?? 1;
  if (!s) {
    s = {
      day,
      town: new Map(),
      tpl: new Map(),
      reserved: new Map(),
      byChar: new Map(),
      soloAt: new Map(),
      soloSeq: 0,
      topicToday: new Map(),
      familyToday: new Map(),
      totalChatsToday: 0,
      charTopicToday: new Map(),
      charNewsToday: new Map(),
    };
    stores.set(state, s);
  }
  if (s.day !== day) {
    s.day = day;
    s.topicToday.clear();
    s.familyToday.clear();
    s.totalChatsToday = 0;
    s.charTopicToday.clear();
    s.charNewsToday.clear();
    const now = state?.totalMinutes ?? 0;
    const cutoff = now - DAY_MINUTES;
    for (const [text, times] of s.town) {
      const fresh = times.filter((t) => t > cutoff);
      if (fresh.length) s.town.set(text, fresh);
      else s.town.delete(text);
    }
    for (const [raw, times] of s.tpl) {
      const fresh = times.filter((t) => t > cutoff);
      if (fresh.length) s.tpl.set(raw, fresh);
      else s.tpl.delete(raw);
    }
    // 3 günden eski kişi kayıtlarını temizle (bellek şişmesin)
    const minDay = day - TALK_RULES.charRepeatDays;
    for (const [cid, map] of s.byChar) {
      for (const [text, d] of map) if (d <= minDay) map.delete(text);
      if (map.size === 0) s.byChar.delete(cid);
    }
  }
  return s;
}

/** Günlük konu/aile/kişi/haber çeşitlilik sayaçlarını işler (yalnızca yol dışı sohbetler). */
export function recordTalkStart(state, { topicId, family, speakerId, listenerId, newsId = null } = {}) {
  if (!state || !topicId) return;
  const s = storeOf(state);
  s.totalChatsToday++;
  s.topicToday.set(topicId, (s.topicToday.get(topicId) ?? 0) + 1);
  if (family) s.familyToday.set(family, (s.familyToday.get(family) ?? 0) + 1);
  for (const cid of [speakerId, listenerId]) {
    if (!Number.isInteger(cid)) continue;
    let cm = s.charTopicToday.get(cid);
    if (!cm) { cm = new Map(); s.charTopicToday.set(cid, cm); }
    cm.set(topicId, (cm.get(topicId) ?? 0) + 1);
  }
  if (newsId && Number.isInteger(speakerId)) {
    let nm = s.charNewsToday.get(speakerId);
    if (!nm) { nm = new Map(); s.charNewsToday.set(speakerId, nm); }
    nm.set(newsId, (nm.get(newsId) ?? 0) + 1);
  }
}

export function topicCountToday(state, topicId) {
  if (!state || !topicId) return 0;
  return storeOf(state).topicToday.get(topicId) ?? 0;
}

export function familyShareToday(state, family) {
  if (!state || !family) return { count: 0, total: 0 };
  const s = storeOf(state);
  return { count: s.familyToday.get(family) ?? 0, total: s.totalChatsToday };
}

export function charTopicCountToday(state, charId, topicId) {
  if (!state || !Number.isInteger(charId) || !topicId) return 0;
  return storeOf(state).charTopicToday.get(charId)?.get(topicId) ?? 0;
}

export function charNewsCountToday(state, charId, newsId) {
  if (!state || !Number.isInteger(charId) || !newsId) return 0;
  return storeOf(state).charNewsToday.get(charId)?.get(newsId) ?? 0;
}

/** Kayıt yüklenince ya da testte temizlemek için. */
export function resetSpeechFilter(state) {
  if (state) stores.delete(state);
}

/** Metni normalize et (tekrar sayımında boşluk farkı olmasın). */
export function normalizeLine(text) {
  return String(text ?? '').trim();
}

/** 45 harf sınırı: aşan nadir birleşik adlarda sözü temizce kısaltır. */
export function clampSpeech(text, max = TALK_RULES.maxChars) {
  const s = normalizeLine(text);
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.55 ? cut.slice(0, sp) : cut).replace(/[,;:\s]+$/, '')}…`;
}

function recentCount(map, key, now) {
  const times = map.get(key);
  if (!times || times.length === 0) return 0;
  const cutoff = now - DAY_MINUTES;
  let count = 0;
  for (let i = 0; i < times.length; i++) {
    if (times[i] > cutoff) count++;
  }
  return count;
}

/** Şablon (isim ekli kalıplar dahil) bugün kasabada çok tekrarlandı mı? */
export function canUseTemplate(state, raw) {
  if (!state || !raw || !raw.includes('{')) return true;
  const s = storeOf(state);
  return recentCount(s.tpl, raw, state.totalMinutes ?? 0) < TEMPLATE_MAX_PER_DAY;
}

export function recordTemplate(state, raw) {
  if (!state || !raw || !raw.includes('{')) return;
  const s = storeOf(state);
  const now = state.totalMinutes ?? 0;
  const cutoff = now - DAY_MINUTES;
  const prev = s.tpl.get(raw);
  const list = prev ? prev.filter((t) => t > cutoff) : [];
  list.push(now);
  s.tpl.set(raw, list);
}

/** Sıradaki sohbet sözünü ayırt: eşzamanlı iki sohbet aynı cümleyi seçmesin. */
export function reserveLine(state, rawText) {
  const text = normalizeLine(rawText);
  if (!text || !state) return;
  const s = storeOf(state);
  s.reserved.set(text, (s.reserved.get(text) ?? 0) + 1);
}

/** Ayırtılan sözü serbest bırak (söylendiğinde ya da sohbet erken bittiğinde). */
export function releaseLine(state, rawText) {
  const text = normalizeLine(rawText);
  if (!text || !state) return;
  const s = storeOf(state);
  const next = (s.reserved.get(text) ?? 0) - 1;
  if (next > 0) s.reserved.set(text, next);
  else s.reserved.delete(text);
}

/**
 * Bu sakin şu an bu cümleyi söyleyebilir mi?
 * Kurallar: aynı cümle son 24 saatte (ve bugün) kasabada < 2 kez; aynı sakinde son 3 gün içinde söylenmemiş.
 */
export function canSayLine(state, character, rawText) {
  const text = normalizeLine(rawText);
  if (!text || !state || !character) return false;
  const s = storeOf(state);
  const now = state.totalMinutes ?? 0;
  const used = recentCount(s.town, text, now) + (s.reserved.get(text) ?? 0);
  if (used >= TALK_RULES.townRepeatPerDay) return false;
  const cmap = s.byChar.get(character.id);
  if (cmap) {
    const lastDay = cmap.get(text);
    if (lastDay !== undefined && s.day - lastDay < TALK_RULES.charRepeatDays) return false;
  }
  return true;
}

/** Söylenen cümleyi süzgeç defterine işler. */
export function recordLine(state, character, rawText) {
  const text = normalizeLine(rawText);
  if (!text || !state || !character) return;
  const s = storeOf(state);
  const now = state.totalMinutes ?? 0;
  const cutoff = now - DAY_MINUTES;
  const prev = s.town.get(text);
  const list = prev ? prev.filter((t) => t > cutoff) : [];
  list.push(now);
  s.town.set(text, list);
  let cmap = s.byChar.get(character.id);
  if (!cmap) {
    cmap = new Map();
    s.byChar.set(character.id, cmap);
  }
  cmap.set(text, s.day);
}

/** Son 24 saatte kasabada bu cümle kaç kez söylendi? */
export function townCountToday(state, rawText) {
  if (!state) return 0;
  const s = storeOf(state);
  return recentCount(s.town, normalizeLine(rawText), state.totalMinutes ?? 0);
}

/**
 * Aday listeden tekrar sınırına uyan ilk sözü (startIdx'ten başlayarak dönerek) seçer.
 * fill: metindeki {who} vb. yer tutucuları dolduran isteğe bağlı işlev.
 */
export function pickFreshLine(state, character, lines, startIdx = 0, fill = null) {
  if (!Array.isArray(lines) || lines.length === 0) return null;
  const n = lines.length;
  const base = ((Math.floor(startIdx) % n) + n) % n;
  for (let i = 0; i < n; i++) {
    const raw = lines[(base + i) % n];
    if (!canUseTemplate(state, raw)) continue;
    const text = clampSpeech(fill ? fill(raw) : raw);
    if (canSayLine(state, character, text)) {
      recordTemplate(state, raw);
      return text;
    }
  }
  return null;
}

/**
 * Tek başına söz (ruh hâli, selam, dilek, mizaç, usta-çırak...) için birleşik kapı:
 * - Sohbetteki sakinin sözünü bölmez
 * - Şenlik sahnesi aktifse tek başına rastgele söz çıkmaz (FestivalSceneSystem kendi sözlerini söyler)
 * - Seyreltme (thin: true ise kuralla seyrekleşir ve kişi başına soloCooldownMinutes bekler)
 * - Tekrar süzgecinden geçirir; aday dizisi verilmişse süzgeçten geçen ilkini seçer.
 */
export function speakSolo(state, c, textOrLines, duration, { start = 0, fill = null, thin = true, urgent = false, extra = null, target = 'speech' } = {}) {
  if (!state || !c || !c.visible || c.away || c.isSleeping) return false;
  if (target === 'speech' && (c.speech || c._inTalk || c._inMahalle)) return false;
  if (target === 'grumble' && c.grumble) return false;
  if (!urgent && state.events?.festival?.active && state.festivalScene?.run) return false;
  const s = storeOf(state);
  const now = state.totalMinutes ?? 0;
  if (thin && !urgent) {
    const lastSolo = s.soloAt.get(c.id);
    if (lastSolo !== undefined && now - lastSolo < TALK_RULES.soloCooldownMinutes) return false;
    // Zarsız, kurallı seyreltme: ~%45 geçer (yüksek hacimli tek başına sözleri hafifletir)
    s.soloSeq = (s.soloSeq + 1) % 100000;
    if ((s.soloSeq * 7 + c.id * 3) % 11 >= Math.round(11 * TALK_RULES.soloThinRate)) return false;
  }
  const list = Array.isArray(textOrLines) ? textOrLines : [textOrLines];
  const chosen = pickFreshLine(state, c, list, start, fill);
  if (!chosen) return false;
  recordLine(state, c, chosen);
  if (target === 'speech') s.soloAt.set(c.id, now);
  const bubble = { text: chosen, at: -1, duration, ...(extra ?? {}) };
  if (target === 'grumble') c.grumble = bubble;
  else c.speech = bubble;
  return true;
}
