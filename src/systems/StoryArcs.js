// (40.5) Çok Günlü Hikâye Zincirleri ve Kalıcı Dünya İzleri — SAF hesaplar (durum değiştirmez, zar çekmez).
// Sayılar ve metinler src/data/storyArcs.js'te; zamanlama ve olaylar src/systems/StoryArcSystem.js'tedir.
// Döngü yasağı: TownStatus / HarborSystem / TradePost / GameState bu modülü okur; burası yalnızca data'ya bağlıdır.
import { STORY_ARCS, STORY_ARC_ORDER, STORY_ARC_SCHEDULE, WORLD_TRACES, STORY_ARC_TEXT } from '../data/storyArcs.js';
import { getSeason } from '../data/seasons.js';

export function emptyStoryArcs() {
  return { current: null, done: {}, nextAllowedDay: 0 };
}

/** Tamamlanmış ve hasarsız yapı var mı? */
function hasCompletedBuilding(state, type) {
  return Boolean(state?.buildings?.some((b) => b.type === type && b.functional && !b.damaged));
}

/** Bir zincirin başlama koşulları tutuyor mu? */
export function arcEligible(state, arcId) {
  const arc = STORY_ARCS[arcId];
  if (!arc || !state) return false;
  const sa = state.storyArcs;
  if (sa?.done?.[arcId]) return false;
  const req = arc.requires ?? {};
  const year = getSeason(state.time?.day ?? 1).year;
  if (year < (req.minYear ?? STORY_ARC_SCHEDULE.startYear)) return false;
  if (req.minTier && (state.town?.tier ?? 1) < req.minTier) return false;
  if (req.anyBuilding && !req.anyBuilding.some((t) => hasCompletedBuilding(state, t))) return false;
  return true;
}

/**
 * Başlatılacak sıradaki zincir kimliği (kuralla, rastgelelik yok).
 * Zaten süren bir zincir varsa, bekleme süresi dolmadıysa ya da uygun zincir yoksa null.
 */
export function nextArc(state) {
  if (!state) return null;
  const sa = state.storyArcs;
  if (sa?.current) return null;
  const day = state.time?.day ?? 1;
  if (day < (sa?.nextAllowedDay ?? 0)) return null;
  for (const arcId of STORY_ARC_ORDER) {
    if (arcEligible(state, arcId)) return arcId;
  }
  return null;
}

/** Süren zincirin sıradaki bölümü bugün açılmaya hazır mı? */
export function chapterDue(state) {
  const cur = state?.storyArcs?.current;
  if (!cur || !STORY_ARCS[cur.id]) return false;
  return (state.time?.day ?? 1) >= (cur.dueDay ?? 0);
}

/** Bölüm 1 x Bölüm 2 seçim çiftinden kesin Dünya İzi kimliği (boşluk yok). */
export function routeTrace(arcId, choices = []) {
  const arc = STORY_ARCS[arcId];
  if (!arc) return null;
  const [c1, c2] = choices;
  const traceId = arc.routes?.[c1]?.[c2] ?? arc.fallbackTrace;
  return WORLD_TRACES[traceId] ? traceId : arc.fallbackTrace;
}

/**
 * Bir zincir bölümünün karar penceresi tanımı (DILEMMAS şemasıyla uyumlu).
 * chapter: 0, 1 (karar bölümleri) veya 2 (final). Geçersiz kimlik/bölümde null.
 */
export function arcChapterDef(arcId, chapter, traceId = null) {
  const arc = STORY_ARCS[arcId];
  if (!arc || !Number.isInteger(chapter) || chapter < 0 || chapter >= STORY_ARC_SCHEDULE.totalChapters) return null;
  const modalTitle = STORY_ARC_TEXT.chapterPrefix(chapter + 1, STORY_ARC_SCHEDULE.totalChapters, arc.title);
  if (chapter < STORY_ARC_SCHEDULE.totalChapters - 1) {
    const ch = arc.chapters[chapter];
    if (!ch) return null;
    return {
      id: `${arcId}:${chapter}`,
      arcId,
      chapter,
      title: ch.title,
      modalTitle,
      icon: ch.icon ?? arc.icon,
      text: ch.text,
      options: ch.options,
    };
  }
  const trace = WORLD_TRACES[traceId] ?? WORLD_TRACES[arc.fallbackTrace];
  if (!trace) return null;
  return {
    id: `${arcId}:${chapter}`,
    arcId,
    chapter,
    traceId: trace.id,
    title: trace.finalTitle,
    modalTitle,
    icon: trace.icon ?? arc.icon,
    text: trace.finalText,
    options: [
      {
        id: 'seal',
        label: STORY_ARC_TEXT.sealLabel,
        detail: trace.effectText,
        effect: trace.finalEffect ?? {},
        result: trace.finalResult,
        default: true,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Kalıcı Dünya İzi getirileri (tek kaynak; iz yoksa etkisiz: 1 veya 0)
// ---------------------------------------------------------------------------

/** Kazanılmış geçerli Dünya İzleri listesi. */
export function earnedTraces(state) {
  const done = state?.storyArcs?.done;
  if (!done || typeof done !== 'object') return [];
  const out = [];
  for (const [arcId, rec] of Object.entries(done)) {
    if (!STORY_ARCS[arcId] || !rec) continue;
    const trace = WORLD_TRACES[rec.trace];
    if (trace) out.push(trace);
  }
  return out;
}

/** Liman ihracat değer çarpanı (kaynağa göre; iz yoksa 1). */
export function traceExportMultiplier(state, resource) {
  let mul = 1;
  for (const trace of earnedTraces(state)) {
    const e = trace.effect;
    if (!e?.exportMultiplier) continue;
    if (!e.exportResources || e.exportResources.includes(resource)) mul *= e.exportMultiplier;
  }
  return mul;
}

/** Liman tekne kapasitesi çarpanı (iz yoksa 1). */
export function traceCapacityMultiplier(state) {
  let mul = 1;
  for (const trace of earnedTraces(state)) {
    if (trace.effect?.capacityMultiplier) mul *= trace.effect.capacityMultiplier;
  }
  return mul;
}

/** Ticaret İskelesi sözleşme altın çarpanı (iz yoksa 1). */
export function traceContractMultiplier(state) {
  let mul = 1;
  for (const trace of earnedTraces(state)) {
    if (trace.effect?.contractMultiplier) mul *= trace.effect.contractMultiplier;
  }
  return mul;
}

/** Göç nüfus sınırı kalıcı ek kotası (iz yoksa 0). */
export function traceImmigrationBonus(state) {
  let bonus = 0;
  for (const trace of earnedTraces(state)) {
    if (trace.effect?.immigrationBonus) bonus += trace.effect.immigrationBonus;
  }
  return bonus;
}

// ---------------------------------------------------------------------------
// Tarihçe Kütüğü satırları
// ---------------------------------------------------------------------------

/** StatsPanel.renderChronicle için satırlar: { icon, title, body, meta, pending }. */
export function chronicleEntries(state) {
  const sa = state?.storyArcs;
  const year = getSeason(state?.time?.day ?? 1).year;
  return STORY_ARC_ORDER.map((arcId) => {
    const arc = STORY_ARCS[arcId];
    const done = sa?.done?.[arcId];
    const trace = done ? WORLD_TRACES[done.trace] : null;
    if (done && trace) {
      return {
        icon: trace.icon,
        title: `${arc.title} · ${trace.name}`,
        body: `${trace.chronicleSummary} (${trace.effectText})`,
        meta: STORY_ARC_TEXT.doneMeta(done.day ?? 1),
        pending: false,
      };
    }
    if (sa?.current?.id === arcId) {
      return {
        icon: arc.icon,
        title: arc.title,
        body: STORY_ARC_TEXT.runningBody((sa.current.chapter ?? 0) + 1, STORY_ARC_SCHEDULE.totalChapters),
        meta: arc.summary,
        pending: true,
      };
    }
    return {
      icon: arc.icon,
      title: arc.title,
      body: year < (arc.requires?.minYear ?? STORY_ARC_SCHEDULE.startYear) ? STORY_ARC_TEXT.pendingYear : STORY_ARC_TEXT.pendingSoon,
      meta: arc.requirementText,
      pending: true,
    };
  });
}

// ---------------------------------------------------------------------------
// Kayıt temizleme (GameState.restore)
// ---------------------------------------------------------------------------

const posInt = (v, fallback = 1) => (Number.isFinite(v) && v >= 1 ? Math.floor(v) : fallback);

/**
 * Kayıttaki state.storyArcs alanını temizler.
 * - Alan yoksa veya tamamen boşsa null döner (eski kayıtlar değişmez).
 * - Bilinmeyen zincir kimlikli bitmiş kayıtlar silinmez ama etkisiz/zararsız biçimde korunur.
 * - Bozuk veya bilinmeyen kimlikli süren zincir sessizce temizlenir.
 */
export function sanitizeStoryArcs(data) {
  if (!data || typeof data !== 'object') return null;
  const done = {};
  if (data.done && typeof data.done === 'object' && !Array.isArray(data.done)) {
    for (const [arcId, rec] of Object.entries(data.done)) {
      if (typeof arcId !== 'string' || !arcId || !rec || typeof rec !== 'object') continue;
      const arc = STORY_ARCS[arcId];
      if (arc) {
        const rawChoices = Array.isArray(rec.choices) ? rec.choices : [];
        const choices = arc.chapters.map((ch, idx) => {
          const picked = rawChoices[idx];
          if (typeof picked === 'string' && ch.options.some((o) => o.id === picked)) return picked;
          return (ch.options.find((o) => o.default) ?? ch.options[0]).id;
        });
        const trace = typeof rec.trace === 'string' && WORLD_TRACES[rec.trace] ? rec.trace : routeTrace(arcId, choices);
        done[arcId] = { choices, trace, day: posInt(rec.day, 1) };
      } else {
        // Bilinmeyen kimlikli bitmiş zincir kayıttan silinmez, güvenli biçimde korunur (etki vermez)
        const choices = Array.isArray(rec.choices) ? rec.choices.filter((c) => typeof c === 'string').slice(0, 8) : [];
        const trace = typeof rec.trace === 'string' ? rec.trace : null;
        done[arcId] = { choices, trace, day: posInt(rec.day, 1) };
      }
    }
  }

  let current = null;
  const rawCur = data.current;
  if (rawCur && typeof rawCur === 'object' && STORY_ARCS[rawCur.id] && !done[rawCur.id]) {
    const arc = STORY_ARCS[rawCur.id];
    const chIdx = Number.isInteger(rawCur.chapter) && rawCur.chapter >= 0 && rawCur.chapter < STORY_ARC_SCHEDULE.totalChapters ? rawCur.chapter : null;
    if (chIdx !== null) {
      const rawChoices = Array.isArray(rawCur.choices) ? rawCur.choices : [];
      const needed = Math.min(chIdx, arc.chapters.length);
      const choices = [];
      for (let i = 0; i < needed; i++) {
        const ch = arc.chapters[i];
        const picked = rawChoices[i];
        choices.push(typeof picked === 'string' && ch.options.some((o) => o.id === picked) ? picked : (ch.options.find((o) => o.default) ?? ch.options[0]).id);
      }
      current = { id: rawCur.id, chapter: chIdx, dueDay: posInt(rawCur.dueDay, 1), choices };
    }
  }

  const nextAllowedDay = Number.isFinite(data.nextAllowedDay) && data.nextAllowedDay >= 0 ? Math.floor(data.nextAllowedDay) : 0;
  if (!current && Object.keys(done).length === 0 && nextAllowedDay === 0) return null;
  return { current, done, nextAllowedDay };
}
