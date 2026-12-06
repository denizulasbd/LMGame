// (40.5) Çok Günlü Hikâye Zincirleri ve Kalıcı Dünya İzleri — SAF hesaplar (durum değiştirmez, zar çekmez).
// Sayılar ve metinler src/data/storyArcs.js'te; zamanlama ve olaylar src/systems/StoryArcSystem.js'tedir.
// Döngü yasağı: TownStatus / HarborSystem / TradePost / GameState bu modülü okur; burası yalnızca data'ya bağlıdır.
import { STORY_ARCS, STORY_ARC_ORDER, STORY_ARC_SCHEDULE, WORLD_TRACES, STORY_ARC_TEXT } from '../data/storyArcs.js';
import { seasonOf } from '../data/seasons.js';

export function emptyStoryArcs() {
  return { current: null, done: {}, nextAllowedDay: 0 };
}

/** Tamamlanmış ve hasarsız yapı var mı? */
function hasCompletedBuilding(state, type) {
  return Boolean(state?.buildings?.some((b) => b.type === type && b.functional && !b.damaged));
}

/** (45.2) İlk 2. kuşak yetişkin, ilk ocak devri ya da ata kaydı gibi bir kuşak olayı yaşandı mı? */
export function hasGenerationEvent(state) {
  if (!state) return false;
  if ((state.lineage?.handovers ?? 0) >= 1) return true;
  if (Object.keys(state.lineage?.ancestors ?? {}).length >= 1) return true;
  return (state.characters ?? []).some((c) => !c.role && !c.isChild && (c.generation ?? 1) >= 2);
}

const DEFAULT_ARC_VARS = {
  town: 'Kasaba',
  resident: 'Bir Usta',
  hearth: 'Kurucu Ocağı',
  elder: 'Aksakal',
  youth: 'Genç Çırak',
  ancestor: 'Kurucular',
};

const ARC_VAR_KEYS = ['town', 'resident', 'hearth', 'elder', 'youth', 'ancestor'];

/** (45.2) Hikâye metinlerini kişiselleştirmek için sakin, ocak ve ata adlarını seçer (deterministik, zar çekmez). */
export function pickArcVars(state, arcId) {
  const people = (state?.characters ?? []).filter((c) => !c.role).sort((a, b) => a.id - b.id);
  const adults = people.filter((c) => !c.isChild);
  const elders = adults.filter((c) => c.lifeStage === 'elder');
  const gen2s = adults.filter((c) => (c.generation ?? 1) >= 2);
  const youths = adults.filter((c) => c.lifeStage === 'youth');
  const offset = Math.max(0, state?.storyArcs?.done?.[arcId]?.runs ?? 0);
  const pickAt = (arr, fallback) => (arr.length ? arr[offset % arr.length] : fallback);

  const residentChar = pickAt(adults, null);
  const oldestAdult = adults.length ? adults.reduce((b, c) => ((c.ageInDays ?? 0) > (b.ageInDays ?? 0) || (c.ageInDays === b.ageInDays && c.id < b.id) ? c : b)) : null;
  const elderChar = pickAt(elders, oldestAdult);
  const youthChar = pickAt(gen2s, pickAt(youths, adults[adults.length - 1] ?? null));

  const ancestors = Object.values(state?.lineage?.ancestors ?? {}).sort((a, b) => (a.day ?? 0) - (b.day ?? 0) || a.id - b.id);
  const ancestorRec = pickAt(ancestors, null);

  const families = state?.lineage?.families ?? {};
  const activeFamilyIds = [...new Set(people.map((c) => c.familyId).filter((id) => families[id]?.name))];
  const allFamilyNames = activeFamilyIds.length
    ? activeFamilyIds.map((id) => families[id].name)
    : Object.values(families).map((f) => f?.name).filter(Boolean);

  return {
    town: (state?.townName && state.townName.trim()) || DEFAULT_ARC_VARS.town,
    resident: residentChar?.name ?? DEFAULT_ARC_VARS.resident,
    hearth: pickAt(allFamilyNames, DEFAULT_ARC_VARS.hearth),
    elder: elderChar?.name ?? DEFAULT_ARC_VARS.elder,
    youth: youthChar?.name ?? DEFAULT_ARC_VARS.youth,
    ancestor: ancestorRec?.name ?? DEFAULT_ARC_VARS.ancestor,
  };
}

function fillArcVars(text, vars) {
  if (typeof text !== 'string' || !text.includes('{')) return text;
  const map = vars ? { ...DEFAULT_ARC_VARS, ...vars } : DEFAULT_ARC_VARS;
  return text.replace(/\{(town|resident|hearth|elder|youth|ancestor)\}/g, (m, k) => map[k] ?? m);
}

/** Bir zincirin başlama koşulları tutuyor mu? */
export function arcEligible(state, arcId) {
  const arc = STORY_ARCS[arcId];
  if (!arc || !state) return false;
  const sa = state.storyArcs;
  const doneRec = sa?.done?.[arcId];
  if (doneRec) {
    const day = state.time?.day ?? 1;
    const repeatGap = STORY_ARC_SCHEDULE.repeatAfterDays ?? 56;
    if (day - (doneRec.day ?? 1) < repeatGap) return false;
  }
  const req = arc.requires ?? {};
  const year = seasonOf(state).year;
  if (year < (req.minYear ?? STORY_ARC_SCHEDULE.startYear)) return false;
  if (req.minTier && (state.town?.tier ?? 1) < req.minTier) return false;
  if (req.anyBuilding && !req.anyBuilding.some((t) => hasCompletedBuilding(state, t))) return false;
  if (req.generationEvent && !hasGenerationEvent(state)) return false;
  return true;
}

/**
 * Başlatılacak sıradaki zincir kimliği (kuralla, rastgelelik yok).
 * Önce hiç tamamlanmamış uygun zincirler (STORY_ARC_ORDER sırasıyla); hepsi bittiyse repeatAfterDays dolan en eski zincir.
 */
export function nextArc(state) {
  if (!state) return null;
  const sa = state.storyArcs;
  if (sa?.current) return null;
  const day = state.time?.day ?? 1;
  if (day < (sa?.nextAllowedDay ?? 0)) return null;
  for (const arcId of STORY_ARC_ORDER) {
    if (!sa?.done?.[arcId] && arcEligible(state, arcId)) return arcId;
  }
  const repeats = STORY_ARC_ORDER
    .filter((arcId) => Boolean(sa?.done?.[arcId]) && arcEligible(state, arcId))
    .sort((a, b) => (sa.done[a].day ?? 0) - (sa.done[b].day ?? 0) || STORY_ARC_ORDER.indexOf(a) - STORY_ARC_ORDER.indexOf(b));
  return repeats[0] ?? null;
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
export function arcChapterDef(arcId, chapter, traceId = null, variant = 0, vars = null) {
  const arc = STORY_ARCS[arcId];
  if (!arc || !Number.isInteger(chapter) || chapter < 0 || chapter >= STORY_ARC_SCHEDULE.totalChapters) return null;
  const v = variant > 0 && Array.isArray(arc.variants) && arc.variants.length ? arc.variants[(variant - 1) % arc.variants.length] : null;
  const personalize = Boolean(v || vars || arcId === 'generations');
  const modalTitle = STORY_ARC_TEXT.chapterPrefix(chapter + 1, STORY_ARC_SCHEDULE.totalChapters, arc.title);
  if (chapter < STORY_ARC_SCHEDULE.totalChapters - 1) {
    const ch = arc.chapters[chapter];
    if (!ch) return null;
    const vCh = v?.chapters?.[chapter] ?? null;
    const options = personalize
      ? ch.options.map((o) => {
          const vo = vCh?.options?.[o.id];
          return {
            ...o,
            label: fillArcVars(vo?.label ?? o.label, vars),
            result: fillArcVars(vo?.result ?? o.result, vars),
          };
        })
      : ch.options;
    return {
      id: `${arcId}:${chapter}`,
      arcId,
      chapter,
      title: fillArcVars(vCh?.title ?? ch.title, vars),
      modalTitle,
      icon: ch.icon ?? arc.icon,
      text: fillArcVars(vCh?.text ?? ch.text, vars),
      options,
    };
  }
  const trace = WORLD_TRACES[traceId] ?? WORLD_TRACES[arc.fallbackTrace];
  if (!trace) return null;
  return {
    id: `${arcId}:${chapter}`,
    arcId,
    chapter,
    traceId: trace.id,
    title: fillArcVars(v?.finalTitle ?? trace.finalTitle, vars),
    modalTitle,
    icon: trace.icon ?? arc.icon,
    text: fillArcVars(v?.finalText ?? trace.finalText, vars),
    options: [
      {
        id: 'seal',
        label: STORY_ARC_TEXT.sealLabel,
        detail: v ? 'Kutlama hatırası (Dünya İzi korunur)' : trace.effectText,
        effect: trace.finalEffect ?? {},
        result: fillArcVars(v?.finalResult ?? trace.finalResult, vars),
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
  const year = seasonOf(state).year;
  return STORY_ARC_ORDER.map((arcId) => {
    const arc = STORY_ARCS[arcId];
    const done = sa?.done?.[arcId];
    const trace = done ? WORLD_TRACES[done.trace] : null;
    if (done && trace) {
      return {
        icon: trace.icon,
        title: `${arc.title} · ${trace.name}`,
        body: `${trace.chronicleSummary} (${trace.effectText})`,
        meta: STORY_ARC_TEXT.doneMeta(done.day ?? 1, done.runs ?? 1),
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

function sanitizeArcVars(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const clean = {};
  for (const k of ARC_VAR_KEYS) {
    if (typeof raw[k] === 'string' && raw[k].trim()) clean[k] = raw[k].trim().slice(0, 40);
  }
  return Object.keys(clean).length ? clean : null;
}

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
      const runs = Number.isInteger(rec.runs) && rec.runs > 1 ? rec.runs : 1;
      if (arc) {
        const rawChoices = Array.isArray(rec.choices) ? rec.choices : [];
        const choices = arc.chapters.map((ch, idx) => {
          const picked = rawChoices[idx];
          if (typeof picked === 'string' && ch.options.some((o) => o.id === picked)) return picked;
          return (ch.options.find((o) => o.default) ?? ch.options[0]).id;
        });
        const trace = typeof rec.trace === 'string' && WORLD_TRACES[rec.trace] ? rec.trace : routeTrace(arcId, choices);
        done[arcId] = { choices, trace, day: posInt(rec.day, 1), ...(runs > 1 ? { runs } : {}) };
      } else {
        // Bilinmeyen kimlikli bitmiş zincir kayıttan silinmez, güvenli biçimde korunur (etki vermez)
        const choices = Array.isArray(rec.choices) ? rec.choices.filter((c) => typeof c === 'string').slice(0, 8) : [];
        const trace = typeof rec.trace === 'string' ? rec.trace : null;
        done[arcId] = { choices, trace, day: posInt(rec.day, 1), ...(runs > 1 ? { runs } : {}) };
      }
    }
  }

  let current = null;
  const rawCur = data.current;
  const validRepeat = rawCur && (!done[rawCur.id] || (Number.isInteger(rawCur.variant) && rawCur.variant >= 1));
  if (rawCur && typeof rawCur === 'object' && STORY_ARCS[rawCur.id] && validRepeat) {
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
      const variant = Number.isInteger(rawCur.variant) && rawCur.variant >= 1 ? rawCur.variant : 0;
      const vars = sanitizeArcVars(rawCur.vars);
      current = {
        id: rawCur.id,
        chapter: chIdx,
        dueDay: posInt(rawCur.dueDay, 1),
        choices,
        ...(variant >= 1 ? { variant } : {}),
        ...(vars ? { vars } : {}),
      };
    }
  }

  const nextAllowedDay = Number.isFinite(data.nextAllowedDay) && data.nextAllowedDay >= 0 ? Math.floor(data.nextAllowedDay) : 0;
  if (!current && Object.keys(done).length === 0 && nextAllowedDay === 0) return null;
  return { current, done, nextAllowedDay };
}
