// (55) "Söz Sözü Açar" SAF kural motoru: durum değiştirmez, zar çekmez.
// Konu uygunluğu (yalnızca gerçek olaylar), puanlama, kişilik/ruh hâline göre karşılık seçimi,
// hız uyumlu sohbet uzunluğu, yürüyüş selamları ve sessizlik koşulları burada hesaplanır.
import {
  TALK_RULES,
  TALK_GESTURES,
  TALK_CLOSINGS,
  TALK_PASS_PAIRS,
  TALK_THIRD_CHIMES,
  LOW_MOOD_FEELS,
  LOW_MOOD_REPLIES,
  SILENT_ACTIVITIES,
} from '../data/talk.js';
import { TALK_TOPIC_LIST } from '../data/talkTopics/index.js';
import { SKILLS } from '../data/skills.js';
import { WANTS } from '../data/wants.js';
import { getSeason } from '../data/seasons.js';
import { TOWN_TIERS } from '../data/town.js';
import { YEAR_WISHES } from '../data/yearWishes.js';
import { MASTERPIECES } from '../data/masterpieces.js';
import { genitive, dative, accusative, ablative } from '../utils/turkish.js';
import { getFriendship, isFamily, pairKey } from './Friendship.js';
import { hasTag } from './Chemistry.js';
import { feudCount } from './Grudge.js';
import { primarySkill } from './SkillSystem.js';
import { foodSupply } from './TownStatus.js';
import { canSayLine, clampSpeech, pickFreshLine } from './SpeechFilter.js';
import { newsForPair, pairDiscussedRecently } from './TalkNews.js';

const WEATHER_WORDS = {
  sunny: 'güneşli',
  cloudy: 'bulutlu',
  rainy: 'yağmurlu',
  mist: 'sisli',
  thunderstorm: 'fırtınalı',
};

const arePartners = (a, b) => a.partnerId !== null && a.partnerId === b.id && b.partnerId === a.id;
const hasTrait = (c, t) => Array.isArray(c.traits) && c.traits.includes(t);

/** Zarsız deterministik döndürme dizini: gün, saat, kimlikler ve sayaçla doğal dağılım. */
export function deterministicIndex(state, a, b, salt = 0) {
  const day = state?.time?.day ?? 1;
  const slot = Math.floor((state?.totalMinutes ?? 0) / 10);
  const h = ((day * 73 + slot * 31 + a.id * 17 + (b?.id ?? 0) * 13 + salt * 41) >>> 0);
  return h;
}

/** Kasaba genelinde sohbet düzeni susmalı mı (şenlik sahnesi, yangın, isyan/baskın)? */
export function isTownTalkSilenced(state) {
  if (!state) return true;
  if (state.events?.festival?.active && state.festivalScene?.run) return true;
  if (state.trust?.revolt) return true;
  if (state.buildings?.some((b) => b.isBurning)) return true;
  const raid = state.crisis?.raid;
  if (raid && Number.isFinite(raid.arriveAt) && state.totalMinutes >= raid.arriveAt - 30) return true;
  return false;
}

/** Tek bir sakin şu an sohbete girebilir mi? Yas, uyku, hastalık, sefer, şenlik, kriz sırasında susar. */
export function isCharacterSilenced(state, c) {
  if (!c || c.role || !c.visible || c.away || c.isSleeping || c.emigrating) return true;
  if (c.mood?.grief || c.task?.grieve) return true;
  if (c.illness || c.isInjured) return true;
  if (c.task?.activity && SILENT_ACTIVITIES.has(c.task.activity)) return true;
  if (c.task?.act) return true; // şenlik sahnesinde
  return false;
}

/** Dinleyicinin kişilik profili (cevap kanalı): yaş/çocukluk ve belirgin kişilik özellikleri. */
export function listenerVoice(c) {
  if (c.isChild) return 'child';
  if (c.lifeStage === 'elder') return 'elder';
  if (hasTrait(c, 'grumpy')) return 'grumpy';
  if (hasTrait(c, 'introvert')) return 'introvert';
  if (hasTrait(c, 'glutton')) return 'glutton';
  if (hasTrait(c, 'ambitious')) return 'ambitious';
  if (hasTrait(c, 'natureLover')) return 'natureLover';
  if (hasTrait(c, 'cheerful') || hasTrait(c, 'socialButterfly')) return 'cheerful';
  return 'default';
}

/** Ruh hâli kişiliğin önüne geçiyor mu (üzgün / yorgun / sarsılmış dinleyici)? */
export function isLowMood(c) {
  if (!c || c.isChild) return false;
  if (c.mood?.tone === 'trauma') return true;
  if (LOW_MOOD_FEELS.has(c.mood?.feel)) return true;
  return (c.needs?.fun ?? 50) < 30 || (c.needs?.energy ?? 50) < 22;
}

/** Oyun hızı ve sohbet türüne göre hedef söz sayısı (2–6). */
export function targetTurnsFor(speed, kind, a, b, hasThird, salt = 0) {
  if (kind === 'pass') return TALK_RULES.passMaxTurns;
  const spd = speed >= 4 ? 4 : speed >= 2 ? 2 : 1;
  const [lo, hi] = TALK_RULES.turnsBySpeed[spd] ?? [2, 3];
  if (lo === hi) return lo;
  if (spd === 2) {
    // 2x: içine kapanık/huysuz/iş arası 2, dost/neşeli 3
    if (kind === 'work' || hasTrait(a, 'introvert') || hasTrait(b, 'introvert')) return 2;
    return hasThird || hasTrait(a, 'socialButterfly') || hasTrait(b, 'cheerful') ? 3 : (salt % 2 === 0 ? 3 : 2);
  }
  // 1x: 3–6 söz
  if (kind === 'work') return 3;
  let n = 4;
  if (hasTrait(a, 'introvert') || hasTrait(b, 'introvert') || hasTrait(a, 'grumpy')) n -= 1;
  if (hasTrait(a, 'socialButterfly') || hasTrait(b, 'socialButterfly') || hasTrait(a, 'cheerful')) n += 1;
  if (hasThird) n += 1;
  if (salt % 3 === 0) n += 1;
  return Math.max(lo, Math.min(hi, n));
}

/** Söze uygun hareket (pose'a göre ayakta / otururken; yürüyorsa null). */
export function gestureForTone(c, tone) {
  if (!c || c.waypoints || c.mood?.grief) return null;
  const spec = TALK_GESTURES[tone] ?? TALK_GESTURES.warm;
  if (c.pose === 'sit') return spec.sit ?? null;
  if (c.pose === 'stand') return spec.stand ?? null;
  return null;
}

/** Şablondaki yer tutucuları doldurur ve 45 harf sınırına uyarlar. */
export function fillTemplate(tpl, vars = {}) {
  let out = String(tpl ?? '');
  for (const [k, v] of Object.entries(vars)) {
    if (v === undefined || v === null) continue;
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return clampSpeech(out, TALK_RULES.maxChars);
}

/** İsim değişkenlerini turkish.js ekleriyle üretir. */
function personVars(who, other = null) {
  const vars = {};
  if (who) {
    vars.who = who.name;
    vars.gen = genitive(who.name);
    vars.dat = dative(who.name);
    vars.acc = accusative(who.name);
    vars.abl = ablative(who.name);
  }
  if (other) {
    vars.other = other.name;
    vars.gen2 = genitive(other.name);
    vars.acc2 = accusative(other.name);
  }
  return vars;
}

function shortWantText(w) {
  if (!w) return '';
  const def = WANTS[w.key];
  if (!def) return '';
  const txt = def.name.replace('{who}', w.whoName ?? 'biri');
  if (txt.length <= 20) return txt.toLocaleLowerCase('tr');
  const cut = txt.slice(0, 20);
  const sp = cut.lastIndexOf(' ');
  return (sp > 10 ? cut.slice(0, sp) : cut).toLocaleLowerCase('tr');
}

function shortItem(name, max = 14) {
  const s = String(name ?? '').trim();
  if (s.length <= max) return s;
  const words = s.split(/\s+/);
  // Türkçede tamlamanın adı sondadır ("İşlemeli Kadeh" -> "Kadeh", "Kusursuz Zırh" -> "Zırh")
  const last = words[words.length - 1];
  return words.length > 1 && last.length <= max ? last : s.slice(0, max);
}

// -----------------------------------------------------------------------------
// 53 konunun gerçek durum koşulları ve ağırlıkları (koşulu olmayan konu çıkmaz!)
// -----------------------------------------------------------------------------

function evaluateTopic(topic, ctx) {
  const { state, world, a, b, score, newsMatch } = ctx;
  const day = state.time?.day ?? 1;
  const hour = state.time?.hour ?? 12;
  const chars = state.characters ?? [];
  const bldgs = state.buildings ?? [];
  const baseVars = { name: b.name };

  switch (topic.id) {
    // --- Aile 1: Kendi yaşadığı ---
    case 'self_work': {
      if (a.isChild) return null;
      const sk = primarySkill(a);
      const wp = a.workplaceId !== null ? bldgs.find((x) => x.id === a.workplaceId) : null;
      if (!sk && !wp) return null;
      const job = sk ? sk.def.name.toLocaleLowerCase('tr') : (wp?.name?.toLocaleLowerCase('tr') ?? 'atölye');
      return { weight: 14 + (hasTrait(a, 'hardworking') ? 4 : 0), vars: { ...baseVars, job: shortItem(job, 12) } };
    }
    case 'self_apprentice': {
      if (a.apprenticeship) {
        const master = chars.find((x) => x.id === a.apprenticeship.masterId);
        return {
          weight: 22,
          vars: { ...baseVars, ...(master ? personVars(master) : { who: 'ustam' }) },
          openIdx: [0, 1, ...(master ? [3] : [])],
        };
      }
      const pupil = chars.find((x) => x.apprenticeship?.masterId === a.id);
      if (!pupil) return null;
      return { weight: 22, vars: { ...baseVars, ...personVars(pupil) }, openIdx: [0, 2, 3] };
    }
    case 'self_masterwork': {
      const piece = (state.masterworks?.items ?? []).find((i) => i.makerId === a.id);
      const mem = !piece ? (a.memories ?? []).find((m) => m.kind === 'masterwork') : null;
      if (!piece && !mem) return null;
      const pieceName = piece ? (MASTERPIECES[piece.type]?.name ?? piece.name ?? null) : null;
      return {
        weight: 20,
        vars: { ...baseVars, item: shortItem(pieceName ?? 'Usta işi eser', 14) },
        openIdx: pieceName ? [0, 1, 2] : [1, 2],
      };
    }
    case 'self_new_home': {
      if (a.homeId === null || a.isChild) return null;
      const home = bldgs.find((x) => x.id === a.homeId);
      if (!home) return null;
      const recentWed = a.married && Number.isFinite(a.marriedAt) && (state.totalMinutes - a.marriedAt) < 5 * 1440;
      const recentArr = (a.memories ?? []).some((m) => m.kind === 'arrival' && day - m.day <= 4);
      const stone = Boolean(home.upgraded);
      if (!stone && !recentWed && !recentArr) return null;
      return { weight: 16, vars: baseVars, openIdx: stone ? [0, 1, 2, 3] : [0, 2, 3] };
    }
    case 'self_birth': {
      const baby = chars.find((c) => c.parentIds?.includes(a.id) && c.isChild && (c.ageInDays ?? 99) <= 5);
      if (!baby) return null;
      return { weight: 32, vars: { ...baseVars, ...personVars(baby) } };
    }
    case 'self_child': {
      const kid = chars.find((c) => c.parentIds?.includes(a.id) && c.id !== b.id);
      if (!kid) return null;
      return { weight: 18, vars: { ...baseVars, ...personVars(kid) } };
    }
    case 'self_marriage': {
      if (!a.married || a.partnerId === null || a.partnerId === b.id) return null;
      const spouse = chars.find((c) => c.id === a.partnerId);
      if (!spouse) return null;
      return { weight: 18, vars: { ...baseVars, ...personVars(spouse) } };
    }
    case 'self_recovery': {
      const vigor = (a.buffs?.vigor ?? -1) > state.totalMinutes;
      const recentHeal = (a.memories ?? []).some((m) => m.kind === 'health' && day - m.day <= 5);
      if (!vigor && !recentHeal) return null;
      return { weight: 22, vars: baseVars };
    }
    case 'self_want_done': {
      const m = (a.moodlets ?? []).find((x) => x.key === 'wish_come_true');
      const w = (a.wantLog ?? []).find((x) => x.outcome === 'fulfilled' && day - x.day <= 2);
      if (!m && !w) return null;
      return { weight: 19, vars: baseVars };
    }
    case 'self_want_open': {
      if (a.isChild || !(a.wants?.length > 0)) return null;
      const w = a.wants[0];
      const want = shortWantText(w);
      if (!want) return null;
      return { weight: 17, vars: { ...baseVars, want } };
    }
    case 'self_mood_good': {
      if (a.mood?.tone !== 'positive' || a.mood?.grief) return null;
      return { weight: 17, vars: baseVars };
    }
    case 'self_mood_hard': {
      if (a.mood?.grief || a.illness) return null;
      const low = a.mood?.tone === 'negative' || (a.needs?.fun ?? 50) < 38 || (a.needs?.energy ?? 50) < 38;
      if (!low) return null;
      return { weight: 20, vars: baseVars };
    }
    case 'self_hobby': {
      if (a.isChild || (!a.quirk && !a.club && !a.university)) return null;
      return { weight: 15, vars: baseVars };
    }

    // --- Aile 2: İkisinin arasındaki ---
    case 'bond_meetup': {
      if (score < 25) return null;
      const activeMeet = a.task?.activity === 'meetup' || a.task?.dateWithId === b.id;
      return { weight: activeMeet ? 20 : 14, vars: baseVars };
    }
    case 'bond_gift': {
      const hasGift = (state.stall?.gifts ?? []).some((g) => g[0] === a.id || g[0] === b.id);
      const celebrated = (a.moodlets ?? []).some((m) => m.key === 'celebrated' && m.whoId === b.id);
      const treat = hasTag(a, b.id, 'grateful') || hasTag(b, a.id, 'grateful');
      if (!hasGift && !celebrated && !treat) return null;
      return { weight: 20, vars: baseVars };
    }
    case 'bond_old_quarrel': {
      if (a.isChild || b.isChild) return null;
      const hadFeud = feudCount(a, b, state.totalMinutes) > 0;
      const rec = (a.memories ?? []).some((m) => m.kind === 'reconcile' && m.text.includes(b.name));
      if (!hadFeud && !rec) return null;
      return { weight: 24, vars: baseVars };
    }
    case 'bond_grateful': {
      if (!hasTag(a, b.id, 'grateful')) return null;
      return { weight: 22, vars: baseVars };
    }
    case 'bond_admire': {
      if (!hasTag(a, b.id, 'admiration')) return null;
      return { weight: 21, vars: baseVars };
    }
    case 'bond_jealous': {
      if (!hasTag(a, b.id, 'jealous')) return null;
      return { weight: 19, vars: baseVars };
    }
    case 'bond_love': {
      if (!arePartners(a, b)) return null;
      return { weight: 26, vars: baseVars };
    }
    case 'bond_coworker': {
      const sameWp = a.workplaceId !== null && a.workplaceId === b.workplaceId;
      const sameTask = a.task?.workBuildingId && a.task.workBuildingId === b.task?.workBuildingId;
      const craft = Boolean(a.relationships?.[b.id]?.craft);
      if (!sameWp && !sameTask && !craft) return null;
      return { weight: 20, vars: baseVars };
    }
    case 'bond_kindred': {
      const isKindred = hasTag(a, b.id, 'kindred');
      if (!isKindred && score < 85) return null;
      return { weight: isKindred ? 18 : 11, vars: baseVars };
    }
    case 'bond_family': {
      const kin = isFamily(a, b);
      const mates = a.homeId !== null && a.homeId === b.homeId && !arePartners(a, b);
      if (!kin && !mates) return null;
      return { weight: 20, vars: baseVars };
    }

    // --- Aile 3: Kasabanın haberi ---
    case 'town_newcomer': {
      const news = newsMatch?.news?.k === 'arrived' ? newsMatch : null;
      const newcomer = !news ? chars.find((c) => c !== a && c !== b && !c.role && (c.memories ?? []).some((m) => m.kind === 'arrival' && m.text.includes('göçmen') && day - m.day <= 4)) : null;
      if (!news && !newcomer) return null;
      const whoName = news?.news?.a ?? newcomer.name;
      return { weight: news?.learned ? 34 : 18, vars: { ...baseVars, who: whoName }, news };
    }
    case 'town_fire': {
      const news = newsMatch?.news?.k === 'fire' ? newsMatch : null;
      const recent = (state.crisis?.fires ?? 0) > 0 && state.crisis?.lastFireDay !== null && day - state.crisis.lastFireDay <= 5;
      if (!news && !recent) return null;
      return { weight: news?.learned ? 36 : 20, vars: { ...baseVars, place: shortItem(news?.news?.a ?? 'Atölye', 11) }, news };
    }
    case 'town_raid': {
      const news = newsMatch?.news?.k === 'raid' ? newsMatch : null;
      const recent = Boolean(state.crisis?.raid) || (state.crisis?.log ?? []).some((l) => day - l.day <= 5 && /haydut|baskın/i.test(l.text ?? ''));
      if (!news && !recent) return null;
      return { weight: news?.learned ? 36 : 20, vars: baseVars, news };
    }
    case 'town_court': {
      const news = newsMatch?.news?.k === 'verdict' ? newsMatch : null;
      const recentCase = (state.justice?.cases?.length ?? 0) > 0 || (state.justice?.log ?? []).some((l) => day - (l.day ?? 0) <= 5);
      if (!news && !recentCase) return null;
      const harsh = news?.news?.p === 'harsh' || news?.news?.p === 'cruel';
      return { weight: news?.learned ? 34 : 19, vars: baseVars, news, openIdx: harsh ? [0, 1, 3] : [0, 1, 2] };
    }
    case 'town_building': {
      const news = newsMatch?.news?.k === 'built' ? newsMatch : null;
      const bldg = !news ? bldgs.find((x) => x.functional && !x.underConstruction && !x.starter && !x.definition?.brush && x.type !== 'berryBush') : null;
      if (!news && (!bldg || (state.stats?.buildingsCompleted ?? 0) <= 0)) return null;
      const place = shortItem(news?.news?.a ?? bldg?.name ?? 'yapı', 13);
      return { weight: news?.learned ? 32 : 15, vars: { ...baseVars, place }, news };
    }
    case 'town_festival': {
      const news = newsMatch?.news?.k === 'festivalStar' ? newsMatch : null;
      const past = state.festivalScene?.past?.at(-1) ?? null;
      const held = Object.keys(state.seasonFestival?.held ?? {}).length > 0;
      if (!news && !past && !held) return null;
      const starName = news?.news?.a ?? past?.name ?? null;
      return {
        weight: news?.learned ? 32 : 16,
        vars: { ...baseVars, ...(starName ? { who: starName } : {}) },
        news,
        openIdx: starName ? [0, 1, 2] : [0, 2],
      };
    }
    case 'town_year_wish': {
      const news = newsMatch?.news?.k === 'yearWish' ? newsMatch : null;
      const chosen = state.yearbook?.wish?.chosen ?? null;
      if (!news && !chosen) return null;
      const wishKey = news?.news?.a ?? chosen;
      const wishLabel = shortItem(YEAR_WISHES[wishKey]?.name ?? wishKey ?? 'dilek', 16);
      return { weight: news?.learned ? 32 : 17, vars: { ...baseVars, item: wishLabel }, news };
    }
    case 'town_tax': {
      const news = newsMatch?.news?.k === 'tax' ? newsMatch : null;
      const rate = state.tax?.rate ?? 'standard';
      const recentCol = (state.tax?.collections ?? 0) > 0 && state.tax?.last && day - state.tax.last.day <= 2;
      if (!news && rate === 'standard' && !recentCol) return null;
      const openIdx = rate === 'heavy' ? [0, 1, 3] : (rate === 'exempt' || rate === 'low') ? [0, 2] : [0, 1];
      return { weight: news?.learned ? 34 : 18, vars: baseVars, news, openIdx };
    }
    case 'town_petition': {
      const news = newsMatch?.news?.k === 'petition' ? newsMatch : null;
      const hasOpen = (state.petitions?.list?.length ?? 0) > 0;
      const lastLog = (state.petitions?.log ?? []).at(-1);
      const recentLog = lastLog && day - (lastLog.day ?? 0) <= 3;
      if (!news && !hasOpen && !recentLog) return null;
      const outcome = news?.news?.p ?? lastLog?.outcome ?? null;
      const openIdx = outcome === 'fulfilled' ? [0, 1] : (outcome === 'rejected' || outcome === 'expired') ? [0, 2] : [0];
      const whoName = news?.news?.a ?? lastLog?.name ?? state.petitions?.list?.[0]?.name ?? 'komşu';
      return { weight: news?.learned ? 32 : 17, vars: { ...baseVars, gen: genitive(whoName) }, news, openIdx };
    }
    case 'town_caravan': {
      const news = newsMatch?.news?.k === 'caravan' ? newsMatch : null;
      const live = Boolean(state.tradePost?.ship || state.events?.merchant?.present || state.trade?.boat);
      if (!news && !live) return null;
      return { weight: news?.learned ? 32 : 20, vars: baseVars, news };
    }
    case 'town_abundance': {
      const perHead = foodSupply(state) / Math.max(1, chars.length);
      const rich = Boolean(state.currentFeast) || (a.moodlets ?? []).some((m) => m.key === 'rich_table');
      if (perHead < 5 && !rich) return null;
      return { weight: 15, vars: baseVars };
    }
    case 'town_scarcity': {
      const perHead = foodSupply(state) / Math.max(1, chars.length);
      if (perHead >= 2.5 && !state.heating?.cold) return null;
      return { weight: 22, vars: baseVars };
    }
    case 'town_tier': {
      const news = newsMatch?.news?.k === 'tierUp' ? newsMatch : null;
      const tier = state.town?.tier ?? 1;
      if (!news && tier < 2) return null;
      const tierName = news?.news?.a ?? TOWN_TIERS[Math.min(tier - 1, TOWN_TIERS.length - 1)]?.name ?? 'Kasaba';
      return { weight: news?.learned ? 34 : 15, vars: { ...baseVars, place: tierName }, news };
    }

    // --- Aile 4: Üçüncü kişi (gerçek, iyi niyetli) ---
    case 'third_baker_cook': {
      const who = chars.find((c) => {
        if (c === a || c === b || c.role || c.isChild) return false;
        const wp = c.workplaceId !== null ? bldgs.find((x) => x.id === c.workplaceId) : null;
        if (wp && (wp.type === 'mill' || wp.type === 'bakery' || wp.type === 'inn')) return true;
        const sk = primarySkill(c);
        return sk && (sk.key === 'baking' || sk.key === 'cooking') && sk.level.level >= 2;
      });
      if (!who) return null;
      return { weight: 17, vars: { ...baseVars, ...personVars(who) } };
    }
    case 'third_masterwork': {
      const item = (state.masterworks?.items ?? []).find((i) => i.makerId !== a.id && i.makerId !== b.id);
      if (!item) return null;
      const maker = chars.find((c) => c.id === item.makerId);
      if (!maker) return null;
      const pieceName = MASTERPIECES[item.type]?.name ?? item.name ?? 'usta işi';
      return { weight: 17, vars: { ...baseVars, ...personVars(maker), item: shortItem(pieceName, 14) } };
    }
    case 'third_newlyweds': {
      const c1 = chars.find((c) => c !== a && c !== b && !c.role && c.married && c.partnerId !== null && c.partnerId !== a.id && c.partnerId !== b.id);
      if (!c1) return null;
      const c2 = chars.find((c) => c.id === c1.partnerId);
      if (!c2) return null;
      return { weight: 16, vars: { ...baseVars, ...personVars(c1, c2) } };
    }
    case 'third_healer': {
      const healer = chars.find((c) => {
        if (c === a || c === b || c.role || c.isChild) return false;
        const wp = c.workplaceId !== null ? bldgs.find((x) => x.id === c.workplaceId) : null;
        return wp?.type === 'healerHut' || (c.skills?.herbalism ?? 0) >= 480;
      });
      if (!healer) return null;
      return { weight: 17, vars: { ...baseVars, ...personVars(healer) } };
    }
    case 'third_elder': {
      const elder = chars.find((c) => c !== a && c !== b && !c.role && c.lifeStage === 'elder');
      if (!elder) return null;
      return { weight: 16, vars: { ...baseVars, ...personVars(elder) } };
    }
    case 'third_new_child': {
      const kid = chars.find((c) => c !== a && c !== b && !c.role && c.isChild);
      if (!kid) return null;
      return { weight: 16, vars: { ...baseVars, ...personVars(kid) } };
    }
    case 'third_pet_friend': {
      const pet = (state.animals ?? []).find((x) => typeof x.name === 'string' && x.name);
      const lover = chars.find((c) => c !== a && c !== b && !c.role && c.quirk === 'animalLover');
      if (!pet || !lover) return null;
      return { weight: 17, vars: { ...baseVars, ...personVars(lover, pet) } };
    }

    // --- Aile 5: Gündelik ---
    case 'daily_weather': {
      const w = WEATHER_WORDS[state.weather?.type ?? 'sunny'] ?? 'açık';
      return { weight: 14 + (state.weather?.type !== 'sunny' ? 4 : 0), vars: { ...baseVars, weather: w } };
    }
    case 'daily_season': {
      const s = getSeason(day).name.toLocaleLowerCase('tr');
      return { weight: 14, vars: { ...baseVars, season: s } };
    }
    case 'daily_food': {
      const hasInn = bldgs.some((x) => x.functional && x.type === 'inn');
      const hasBread = (state.resources?.bread ?? 0) > 0;
      const hasSherbet = (state.resources?.sherbet ?? 0) > 0;
      const openIdx = [3];
      if (hasInn) openIdx.unshift(0);
      if (hasBread) openIdx.push(1);
      if (hasSherbet) openIdx.push(2);
      return { weight: 14 + (hasTrait(a, 'glutton') ? 6 : 0), vars: baseVars, openIdx };
    }
    case 'daily_animals': {
      const pet = (state.animals ?? []).find((x) => typeof x.name === 'string' && x.name);
      const hasPen = bldgs.some((x) => x.functional && ['sheepPen', 'chickenCoop', 'goatPen', 'cowBarn'].includes(x.type));
      if (!pet && !hasPen) return null;
      return {
        weight: 15 + (a.quirk === 'animalLover' ? 6 : 0),
        vars: { ...baseVars, pet: pet?.name ?? 'kedi' },
        openIdx: pet ? [0, 1, 2, ...(hasPen ? [3] : [])] : [2, 3],
      };
    }
    case 'daily_tired': {
      if ((a.needs?.energy ?? 80) >= 65 && hour < 17 && hour >= 6) return null;
      return { weight: 15 + ((a.needs?.energy ?? 80) < 40 ? 5 : 0), vars: baseVars };
    }
    case 'daily_plan': {
      if (a.isChild) return null;
      return { weight: 14 + (hasTrait(a, 'ambitious') ? 4 : 0), vars: baseVars };
    }
    case 'daily_elder_memory': {
      if (a.lifeStage !== 'elder') return null;
      return { weight: 20, vars: baseVars };
    }
    case 'daily_child_question': {
      if (!a.isChild) return null;
      return { weight: 25, vars: baseVars };
    }
    case 'daily_craft_nature': {
      const hasDecor = (state.landscape?.score ?? 0) > 0 || bldgs.some((x) => x.functional && ['lantern', 'bench', 'tree', 'fountain', 'gazebo'].includes(x.type));
      if (!hasDecor) return null;
      return { weight: 14 + (hasTrait(a, 'natureLover') ? 5 : 0), vars: baseVars };
    }
    case 'daily_evening': {
      if (hour > 10 && hour < 17) return null;
      const openIdx = hour <= 10 ? [2, 3] : [0, 1, 3];
      return { weight: 14, vars: baseVars, openIdx };
    }
    default:
      return null;
  }
}

/** Verilen iki sakin için tüm uygun konuları puanlayıp sıralar (testlerde de kullanılır). */
export function eligibleTopicsFor(state, world, a, b, opts = {}) {
  const score = getFriendship(state, a, b);
  const pk = pairKey(a.id, b.id);
  const newsMatch = newsForPair(state, a, b);
  const ctx = { state, world, a, b, score, newsMatch };
  const out = [];
  for (let i = 0; i < TALK_TOPIC_LIST.length; i++) {
    const topic = TALK_TOPIC_LIST[i];
    if (opts.onlyTopicId && topic.id !== opts.onlyTopicId) continue;
    if (!opts.ignoreHistory && pairDiscussedRecently(state, pk, topic.id)) continue;
    const hit = evaluateTopic(topic, ctx);
    if (!hit) continue;
    // Zarsız çeşitlilik kayması: farklı çiftler farklı konuları öne çıkarır
    const tie = (deterministicIndex(state, a, b, i + (opts.salt ?? 0)) % 9);
    out.push({ topic, ...hit, total: hit.weight + tie });
  }
  out.sort((x, y) => y.total - x.total || x.topic.id.localeCompare(y.topic.id));
  return out;
}

/**
 * Kuralla (zarsız) tam bir sohbet senaryosu üretir:
 * Dönüş: { topicId, family, tone, memorable, news?, learned?, turns: [{ who, to, text, tone }] } ya da null.
 */
export function buildConversation(state, world, a, b, { kind = 'social', speed = 1, third = null, salt = 0, onlyTopicId = null, ignoreHistory = false } = {}) {
  if (!state || !a || !b || a === b) return null;
  if (kind === 'pass') return buildPassBy(state, a, b, salt);

  const candidates = eligibleTopicsFor(state, world, a, b, { salt, onlyTopicId, ignoreHistory });
  if (candidates.length === 0) return null;

  const targetLen = targetTurnsFor(speed, kind, a, b, Boolean(third), salt);
  const score = getFriendship(state, a, b);

  for (const cand of candidates) {
    const built = realizeTopic(state, cand, a, b, third, targetLen, score, salt);
    if (built) return built;
  }
  return null;
}

function pickFromIndices(state, who, arr, allowedIdx, vars, start) {
  const pool = Array.isArray(allowedIdx) && allowedIdx.length ? allowedIdx.map((i) => arr[i]).filter(Boolean) : arr;
  return pickFreshLine(state, who, pool, start, (s) => fillTemplate(s, vars));
}

function realizeTopic(state, cand, a, b, third, targetLen, score, salt) {
  const { topic, vars, news, openIdx } = cand;
  // Haber paylaşımında bilenden bilmeyene konuşma yönünü hizala
  let speaker = a;
  let listener = b;
  let isHeardNews = false;
  let listenerAlreadyKnew = false;
  if (news) {
    if (news.learned) {
      speaker = news.teller;
      listener = news.listener;
      isHeardNews = true;
    } else {
      isHeardNews = true;
      listenerAlreadyKnew = true;
    }
  }
  const vSpeaker = { ...vars, name: listener.name };
  const vListener = { ...vars, name: speaker.name };
  const idx = deterministicIndex(state, speaker, listener, salt + topic.id.length);

  // 1. Söz: açılış + konu
  const openPool = isHeardNews && topic.heardOpen?.length ? topic.heardOpen : topic.open;
  const openText = pickFromIndices(state, speaker, openPool, isHeardNews ? null : openIdx, vSpeaker, idx);
  if (!openText) return null;

  // 2. Söz: dinleyicinin ruh hâli ya da kişiliğine göre karşılık
  const lowMood = !isHeardNews && isLowMood(listener);
  const voice = listenerVoice(listener);
  let replyText = null;
  let replyTone = topic.tone;
  if (lowMood) {
    const moodPool = (listener.needs?.energy ?? 50) < 28 ? LOW_MOOD_REPLIES.tired : LOW_MOOD_REPLIES.quiet;
    replyText = pickFreshLine(state, listener, moodPool, idx + 1, (s) => fillTemplate(s, vListener));
    replyTone = 'gentle';
  } else if (isHeardNews) {
    const group = listenerAlreadyKnew ? topic.knownReply : topic.unawareReply;
    const pool = group?.[voice] ?? group?.default ?? topic.reply?.[voice] ?? topic.reply?.default;
    replyText = pickFreshLine(state, listener, pool, idx + 1, (s) => fillTemplate(s, vListener));
    replyTone = listenerAlreadyKnew ? 'think' : 'cheer';
  } else {
    const pool = topic.reply?.[voice] ?? topic.reply?.default ?? [];
    replyText = pickFreshLine(state, listener, pool, idx + 1, (s) => fillTemplate(s, vListener));
    if (voice === 'grumpy') replyTone = 'sulk';
    else if (voice === 'cheerful' || voice === 'child') replyTone = 'laugh';
    else if (voice === 'elder') replyTone = 'gentle';
  }
  if (!replyText) return null;

  const turns = [
    { who: speaker.id, to: listener.id, text: openText, tone: topic.tone },
    { who: listener.id, to: speaker.id, text: replyText, tone: replyTone },
  ];
  const usedThisChat = new Set([openText, replyText]);
  const freshNotDup = (who, pool, v, s0) => {
    if (!pool?.length) return null;
    for (let k = 0; k < pool.length; k++) {
      const raw = pool[(s0 + k) % pool.length];
      const txt = fillTemplate(raw, v);
      if (!usedThisChat.has(txt) && canSayLine(state, who, txt)) {
        usedThisChat.add(txt);
        return txt;
      }
    }
    return null;
  };

  // Ruh hâli düşük dinleyici + dost: dostu onu fark eder ve ilgilenir!
  const friendNoticed = lowMood && score >= 25 && targetLen >= 3;
  if (friendNoticed) {
    const t3 = freshNotDup(speaker, LOW_MOOD_REPLIES.friendNotice, vSpeaker, idx + 2);
    if (t3) turns.push({ who: speaker.id, to: listener.id, text: t3, tone: 'gentle' });
    if (targetLen >= 4) {
      const t4 = freshNotDup(listener, LOW_MOOD_REPLIES.confideBack, vListener, idx + 3);
      if (t4) turns.push({ who: listener.id, to: speaker.id, text: t4, tone: 'gentle' });
    }
    if (targetLen >= 5) {
      const t5 = freshNotDup(speaker, LOW_MOOD_REPLIES.friendComfort, vSpeaker, idx + 4);
      if (t5) turns.push({ who: speaker.id, to: listener.id, text: t5, tone: 'warm' });
    }
  } else {
    // 3. Söz: gelişme (veya 3 kişilik sohbette üçüncünün katılımı)
    if (targetLen >= 3) {
      if (third && targetLen === 3) {
        const tv = listenerVoice(third);
        const t3 = freshNotDup(third, TALK_THIRD_CHIMES[tv] ?? TALK_THIRD_CHIMES.default, { name: speaker.name }, idx + 2);
        if (t3) turns.push({ who: third.id, to: speaker.id, text: t3, tone: 'warm' });
      } else {
        const t3 = freshNotDup(speaker, topic.follow, vSpeaker, idx + 2);
        if (t3) turns.push({ who: speaker.id, to: listener.id, text: t3, tone: topic.tone });
      }
    }
    // 4. Söz: üçüncü kişi veya dinleyicinin devamı
    if (targetLen >= 4 && turns.length >= 3) {
      if (third) {
        const tv = listenerVoice(third);
        const t4 = freshNotDup(third, TALK_THIRD_CHIMES[tv] ?? TALK_THIRD_CHIMES.default, { name: listener.name }, idx + 3);
        if (t4) turns.push({ who: third.id, to: listener.id, text: t4, tone: 'warm' });
      } else {
        const t4 = freshNotDup(listener, topic.react, vListener, idx + 3);
        if (t4) turns.push({ who: listener.id, to: speaker.id, text: t4, tone: replyTone });
      }
    }
    // 5. Söz: kapanışa geçiş
    if (targetLen >= 5 && turns.length >= 4) {
      const closeVoice = closingVoiceOf(speaker);
      const t5 = freshNotDup(speaker, TALK_CLOSINGS[closeVoice] ?? TALK_CLOSINGS.warm, vSpeaker, idx + 4);
      if (t5) turns.push({ who: speaker.id, to: listener.id, text: t5, tone: 'wave' });
    }
    // 6. Söz: son karşılık kapanışı
    if (targetLen >= 6 && turns.length >= 5) {
      const closeVoice = closingVoiceOf(listener);
      const t6 = freshNotDup(listener, TALK_CLOSINGS[closeVoice] ?? TALK_CLOSINGS.warm, vListener, idx + 5);
      if (t6) turns.push({ who: listener.id, to: speaker.id, text: t6, tone: 'wave' });
    }
  }

  return {
    topicId: topic.id,
    family: topic.family,
    tone: friendNoticed ? 'confide' : topic.tone,
    memorable: Boolean(topic.memorable || friendNoticed),
    news: news?.news ?? null,
    learnedBy: news?.learned ? listener.id : null,
    speakerId: speaker.id,
    listenerId: listener.id,
    thirdId: third?.id ?? null,
    turns,
  };
}

export function closingVoiceOf(c) {
  if (c.isChild) return 'child';
  if (c.lifeStage === 'elder') return 'elder';
  if (hasTrait(c, 'grumpy')) return 'grumpy';
  if (hasTrait(c, 'introvert')) return 'introvert';
  if (hasTrait(c, 'cheerful') || hasTrait(c, 'socialButterfly')) return 'cheerful';
  return 'warm';
}

/** Yolda karşılaşma: en çok 2 söz (açılış + kısa karşılık). */
export function buildPassBy(state, a, b, salt = 0) {
  const score = getFriendship(state, a, b);
  let bucket = 'acquaintance';
  if (arePartners(a, b)) bucket = 'partner';
  else if (a.isChild && b.isChild) bucket = 'childPeer';
  else if (a.isChild && !b.isChild) bucket = 'child';
  else if (a.lifeStage === 'elder') bucket = 'elder';
  else if (state.weather?.type === 'rainy' || state.weather?.type === 'thunderstorm') bucket = 'rain';
  else if (state.heating?.cold || getSeason(state.time?.day ?? 1).cold) bucket = 'cold';
  else if (hasTrait(a, 'grumpy')) bucket = 'grumpy';
  else if (score >= 40) bucket = 'friend';

  const pool = TALK_PASS_PAIRS[bucket] ?? TALK_PASS_PAIRS.acquaintance;
  const base = deterministicIndex(state, a, b, salt + 19);
  for (let i = 0; i < pool.length; i++) {
    const [rawA, rawB] = pool[(base + i) % pool.length];
    const textA = fillTemplate(rawA, { name: b.name });
    const textB = fillTemplate(rawB, { name: a.name });
    if (canSayLine(state, a, textA) && canSayLine(state, b, textB)) {
      return {
        topicId: `pass_${bucket}`,
        family: 'daily',
        tone: 'wave',
        memorable: false,
        news: null,
        learnedBy: null,
        speakerId: a.id,
        listenerId: b.id,
        thirdId: null,
        turns: [
          { who: a.id, to: b.id, text: textA, tone: 'wave' },
          { who: b.id, to: a.id, text: textB, tone: 'wave' },
        ],
      };
    }
  }
  return null;
}

/** Acele kapanış sözü (iş, uyku ya da açlık vakti gelince sohbet yarıda kalmasın). */
export function hurryClosingLine(state, c, other, reason) {
  const pool = reason === 'work' ? TALK_CLOSINGS.workHurry
    : reason === 'bed' ? TALK_CLOSINGS.bedHurry
    : reason === 'sendOff' ? TALK_CLOSINGS.sendOff
    : TALK_CLOSINGS.hungryHurry;
  const idx = deterministicIndex(state, c, other, 97);
  return pickFreshLine(state, c, pool, idx, (s) => fillTemplate(s, { name: other?.name ?? '' }));
}
