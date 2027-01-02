// (55) "Söz Sözü Açar" SAF kural motoru: durum değiştirmez, zar çekmez.
// Konu uygunluğu (yalnızca gerçek olaylar ve gerçek sistem alanları), puanlama, kişilik/ruh hâline göre karşılık seçimi,
// hız uyumlu sohbet uzunluğu, yürüyüş selamları ve sessizlik koşulları burada hesaplanır.
import {
  TALK_RULES,
  TALK_GESTURES,
  TALK_CLOSINGS,
  TALK_PASS_PAIRS,
  TALK_THIRD_CHIMES,
  TALK_CHILD_REACT,
  LOW_MOOD_FEELS,
  LOW_MOOD_REPLIES,
  SILENT_ACTIVITIES,
} from '../data/talk.js';
import { TALK_TOPIC_LIST } from '../data/talkTopics/index.js';
import { WANTS } from '../data/wants.js';
import { seasonOf } from '../data/seasons.js';
import { fireflyIntensity } from '../data/weather.js';
import { TOWN_TIERS } from '../data/town.js';
import { YEAR_WISHES } from '../data/yearWishes.js';
import { MASTERPIECES } from '../data/masterpieces.js';
import { genitive, dative, accusative, ablative, clitic } from '../utils/turkish.js';
import { getFriendship, isFamily, pairKey } from './Friendship.js';
import { hasTag } from './Chemistry.js';
import { feudCount } from './Grudge.js';
import { primarySkill } from './SkillSystem.js';
import { foodSupply } from './TownStatus.js';
import {
  canSayLine,
  canUseTemplate,
  recordTemplate,
  clampSpeech,
  pickFreshLine,
  topicCountToday,
  familyShareToday,
  charTopicCountToday,
  charNewsCountToday,
} from './SpeechFilter.js';
import { newsForPair, pairDiscussedRecently } from './TalkNews.js';
import { DECISION_LOW } from '../data/troubleStory.js';
import { talkEcho } from './Echoes.js'; // (57)

const FLOWER_TYPES = new Set(['flowerBed', 'flowerFence', 'flowerCart', 'planter', 'royalRoseGarden']);
const LANTERN_TYPES = new Set(['lantern', 'ironLantern', 'goldenLantern', 'ancientTorch']);
const TREE_TYPES = new Set(['cherryTree', 'birchTree', 'oakTree', 'pineTree']);
const SEATING_TYPES = new Set(['bench', 'logBench', 'parkBench', 'marbleDoubleBench', 'fountain', 'marbleFountain', 'peaceFountain', 'gazebo', 'vinePergola']);
const FOUNTAIN_TYPES = new Set(['fountain', 'marbleFountain', 'peaceFountain', 'ancientFountain']);
const PEN_TYPES = new Set(['sheepFarm', 'chickenCoop', 'goatPen', 'cowBarn']);

// Her dilek türü (src/data/wants.js -> WANTS) için yarıda kesilmeyen, özel adları koruyan kısa söz parçaları
const WANT_OPEN_PHRASES = {
  see_pupil_master: '{who} ustalaşsın',
  pass_heirloom: 'yadigârımı devretmek',
  see_grandchild: 'bir torun sevmek',
  get_married: '{who} ile evlenmek',
  have_child: 'bir evladımız olması',
  find_love: 'gönlüme göre bir eş',
  craft_masterwork: 'usta işi eser yapmak',
  level_up_skill: 'mesleğimde ilerlemek',
  chat_kindred: '{who} ile dertleşmek',
  make_friend: 'yeni bir dost edinmek',
  reconcile: '{who} ile barışmak',
  sherbet_with_spouse: '{who} ile şerbet içmek',
  family_dinner: 'ailece sofraya oturmak',
  feast_meal: 'güzel bir ziyafet',
  quiet_day: 'biraz kafamı dinlemek',
  treat_self: 'kendime bir şey almak',
  go_expedition: 'keşif seferine çıkmak',
  be_heard: 'dilekçemin duyulması',
};

const WANT_DONE_PHRASES = {
  see_pupil_master: '{who} ustalaştı',
  pass_heirloom: 'yadigârımı devrettim',
  see_grandchild: 'torun sevdim',
  get_married: '{who} ile evlendik',
  have_child: 'evlat sahibi olduk',
  find_love: 'gönlüme göre eş buldum',
  craft_masterwork: 'usta işi eser yaptım',
  level_up_skill: 'mesleğimde ilerledim',
  chat_kindred: '{who} ile dertleştik',
  make_friend: 'yeni bir dost edindim',
  reconcile: '{who} ile barıştık',
  sherbet_with_spouse: '{who} ile şerbet içtik',
  family_dinner: 'ailece sofraya oturduk',
  feast_meal: 'ağız tadıyla doyduk',
  quiet_day: 'kafamı dinledim',
  treat_self: 'kendime hediye aldım',
  go_expedition: 'sefere çıkıp döndüm',
  be_heard: 'dilekçem kabul gördü',
};

// Her yıl dileği (src/data/yearWishes.js -> YEAR_WISHES) için 45 harfe rahat sığan kısa ad
const YEAR_WISH_SHORT = {
  fountain: 'çeşmeye yeni taşlar',
  woodpile: 'yaşlılara odun yığını',
  ploughs: 'yeni saban demirleri',
  scarves: 'herkese yün atkı',
  caravan: 'komşu köye ekmek',
  banners: 'meydana renkli örtü',
  heard: 'üç dileğin duyulması',
  wedding: 'bu yıl bir düğün',
  flowers: 'sokakların süslenmesi',
  warmWinter: 'hiç sönmeyen ocaklar',
};

const arePartners = (a, b) => a.partnerId !== null && a.partnerId === b.id && b.partnerId === a.id;
const hasTrait = (c, t) => Array.isArray(c.traits) && c.traits.includes(t);
const isUsable = (b) => b && b.functional && !b.underConstruction && !b.damaged;

/** Zarsız deterministik döndürme dizini: gün, saat, kimlikler ve sayaçla doğal dağılım. */
export function deterministicIndex(state, a, b, salt = 0) {
  const day = state?.time?.day ?? 1;
  const slot = Math.floor((state?.totalMinutes ?? 0) / 10);
  const h = ((day * 73 + slot * 31 + a.id * 17 + (b?.id ?? 0) * 13 + salt * 41) >>> 0);
  return h;
}

/** Gerçek hava, mevsim ve saate göre hava kanalı (güneşli, açık gece, bulutlu, yağmurlu, fırtınalı, sisli, karlı, soğuk). */
export function weatherBucket(state) {
  const season = seasonOf(state);
  const wt = state?.weather?.type ?? 'sunny';
  const hour = state?.time?.hour ?? 12;
  const cold = Boolean(state?.heating?.cold || season.cold);
  if (wt === 'thunderstorm') return 'storm';
  if (wt === 'rainy') return season.cold ? 'snow' : 'rain';
  if (wt === 'mist') return 'mist';
  if (cold) return 'cold';
  if (wt === 'cloudy') return 'cloudy';
  if (hour >= 20 || hour < 6) return 'clearNight';
  return 'sunny';
}

/** Kasabadaki gerçek yapılar, hava, mevsim, saat ve konu değişkenlerinden doğruluk bayrakları üretir. */
export function buildEnv(state, a, b, vars = {}, extra = {}) {
  const season = seasonOf(state);
  const wb = weatherBucket(state);
  const hour = state?.time?.hour ?? 12;
  const bldgs = state?.buildings ?? [];
  const chars = state?.characters ?? [];
  const hasAny = (pred) => bldgs.some((x) => isUsable(x) && pred(x));

  const isRainOrStorm = wb === 'rain' || wb === 'storm' || wb === 'snow';
  const isSunnyDay = wb === 'sunny' && hour >= 6 && hour < 19;
  const isClearSky = wb === 'sunny' || wb === 'clearNight';
  const isCold = Boolean(state?.heating?.cold || season.cold);
  const hasHealerBldg = hasAny((x) => x.type === 'healerHut');
  const hasHealerChar = chars.some((c) => !c.role && !c.isChild && (c.skills?.herbalism ?? 0) >= 480);

  return {
    sunny: wb === 'sunny',
    sunnyDay: isSunnyDay,
    clearSky: isClearSky,
    noRain: !isRainOrStorm,
    noCold: !isCold,
    noWinter: !season.cold,
    day: hour >= 6 && hour < 18,
    morning: hour >= 5 && hour <= 10,
    afternoon: hour >= 13 && hour <= 20,
    evening: hour >= 17 || hour < 6,
    fireflies: Boolean(season.fireflies > 0 && fireflyIntensity(state?.weather, hour) > 0.05),

    inn: hasAny((x) => x.type === 'inn'),
    bakery: hasAny((x) => x.type === 'mill' || x.type === 'bakery'),
    tower: hasAny((x) => x.type === 'guardTower'),
    well: hasAny((x) => x.type === 'well'),
    healer: hasHealerBldg || hasHealerChar,
    campfire: hasAny((x) => x.type === 'campfire'),
    gazebo: hasAny((x) => x.type === 'gazebo' || x.type === 'vinePergola'),
    school: hasAny((x) => x.type === 'academy'),
    market: hasAny((x) => x.type === 'market'),
    courthouse: hasAny((x) => x.type === 'courthouse'),
    fountain: hasAny((x) => FOUNTAIN_TYPES.has(x.type)),
    flowers: hasAny((x) => FLOWER_TYPES.has(x.type)),
    lantern: hasAny((x) => LANTERN_TYPES.has(x.type)),
    trees: hasAny((x) => TREE_TYPES.has(x.type)),
    roads: (state?.landscape?.roadsPainted ?? 0) > 0,
    seating: hasAny((x) => SEATING_TYPES.has(x.type)),
    landscape: (state?.landscape?.score ?? 0) > 0,
    pen: hasAny((x) => PEN_TYPES.has(x.type)),
    pet: (state?.animals ?? []).some((x) => typeof x.name === 'string' && x.name),
    bread: (state?.resources?.bread ?? 0) > 0,
    sherbet: (state?.resources?.sherbet ?? 0) > 0,

    married: Boolean(a?.married && a?.partnerId !== null),
    hasPlace: Boolean(vars.place),
    hasWho: Boolean(vars.who),
    hasGen: Boolean(vars.gen),
    hasItem: Boolean(vars.item),
    hasWantDone: Boolean(vars.wantDone),
    ...extra,
  };
}

/** Bir sözün tüm önkoşulları (req) bu oyun durumunda sağlanıyor mu? */
export function checkReq(req, env) {
  if (!req) return true;
  if (Array.isArray(req)) return req.every((k) => Boolean(env[k]));
  return Boolean(env[req]);
}

/** Kasaba genelinde sohbet düzeni susmalı mı (şenlik sahnesi, yangın, isyan/baskın)? */
export function isTownTalkSilenced(state) {
  if (!state) return true;
  if (state.festivalScene?.run || state.events?.festival?.active || state.seasonFestival?.stage === 'active') return true;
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
  if (c.task?.act || c._inMahalle) return true; // şenlik ya da mahalle sahnesinde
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
    if (kind === 'work' || hasTrait(a, 'introvert') || hasTrait(b, 'introvert')) return 2;
    return hasThird || hasTrait(a, 'socialButterfly') || hasTrait(b, 'cheerful') ? 3 : (salt % 2 === 0 ? 3 : 2);
  }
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

/** Şablondaki yer tutucuları ham olarak doldurur (kırpmadan); yer tutucuyla başlayan cümlede ilk harfi Türkçe büyütür. */
function rawFill(tpl, vars = {}) {
  const src = String(tpl ?? '');
  let out = src;
  for (const [k, v] of Object.entries(vars)) {
    if (v === undefined || v === null) continue;
    out = out.replaceAll(`{${k}}`, String(v));
  }
  out = out.trim();
  if (out.length > 0 && /^\s*\{/.test(src)) {
    out = out.charAt(0).toLocaleUpperCase('tr') + out.slice(1);
  }
  return out;
}

/** Şablondaki yer tutucuları doldurur ve 45 harf sınırına uyarlar. */
export function fillTemplate(tpl, vars = {}) {
  return clampSpeech(rawFill(tpl, vars), TALK_RULES.maxChars);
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

/** (57) Kararın adları, ekli hâlleriyle: {who}, {who:acc}, {dog:dat}... */
export function decisionVars(names) {
  const out = {};
  for (const [k, v] of Object.entries(names)) if (v && typeof v !== 'string') out[k] = v; else if (v) Object.assign(out, { [k]: v, [`${k}:gen`]: genitive(v), [`${k}:dat`]: dative(v), [`${k}:acc`]: accusative(v), [`${k}:abl`]: ablative(v), [`${k}:da`]: clitic(v) });
  return out;
}

function wantOpenText(w) {
  if (!w) return '';
  const tpl = WANT_OPEN_PHRASES[w.key];
  if (tpl) return tpl.replace('{who}', w.whoName ?? 'biri');
  const def = WANTS[w.key];
  if (!def) return '';
  const txt = def.name.replace('{who}', w.whoName ?? 'biri');
  return txt.charAt(0).toLocaleLowerCase('tr') + txt.slice(1);
}

function wantDoneText(w) {
  if (!w || !w.key) return '';
  const tpl = WANT_DONE_PHRASES[w.key];
  if (!tpl) return '';
  return tpl.replace('{who}', w.whoName ?? 'biri');
}

function lowerTr(s) {
  return String(s ?? '').toLocaleLowerCase('tr');
}

function extractFireFromLog(state, day) {
  const log = state.crisis?.log ?? [];
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i];
    if (!e || day - (e.day ?? 0) > 5) continue;
    if (e.kind === 'fireOut' || e.kind === 'burned') {
      const text = String(e.text ?? '');
      const name = text.replace(/\s+(yangını söndürüldü|yanıp hasar gördü).*$/, '').trim();
      return { outcome: e.kind === 'burned' ? 'burned' : 'out', place: name || null };
    }
  }
  return null;
}

function extractRaidFromLog(state, day) {
  const log = state.crisis?.log ?? [];
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i];
    if (!e || day - (e.day ?? 0) > 5) continue;
    if (e.kind === 'raid') {
      const txt = String(e.text ?? '');
      if (/haraç/i.test(txt)) return 'tribute';
      if (/hazırlıksız|çalındı/i.test(txt)) return 'caught';
      return 'defend';
    }
  }
  return null;
}

function mapCourtBand(band) {
  if (band === 'harsh' || band === 'cruel') return 'harsh';
  if (band === 'lenient' || band === 'lax') return 'lenient';
  return 'fair';
}

function mapTaxRate(rate) {
  if (rate === 'exempt' || rate === 'low') return 'low';
  if (rate === 'heavy') return 'heavy';
  return 'standard';
}

function mapPetitionOutcome(outcome) {
  if (outcome === 'fulfilled') return 'fulfilled';
  if (outcome === 'rejected' || outcome === 'expired') return 'rejected';
  return 'open';
}

function yearWishLabel(wishKey) {
  if (!wishKey) return null;
  if (YEAR_WISH_SHORT[wishKey]) return YEAR_WISH_SHORT[wishKey];
  const full = YEAR_WISHES[wishKey]?.name;
  if (full) return lowerTr(full);
  return null;
}

// -----------------------------------------------------------------------------
// 54 konunun gerçek durum koşulları ve ağırlıkları (koşulu olmayan konu çıkmaz!)
// -----------------------------------------------------------------------------

function evaluateTopic(topic, ctx) {
  const { state, a, b, score, newsMatch } = ctx;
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
      const job = sk ? lowerTr(sk.def.name) : (wp?.name && wp.name.length <= 14 ? lowerTr(wp.name) : 'atölye');
      return { weight: 14 + (hasTrait(a, 'hardworking') ? 4 : 0), vars: { ...baseVars, job } };
    }
    case 'self_apprentice': {
      if (a.apprenticeship) {
        const master = chars.find((x) => x.id === a.apprenticeship.masterId);
        return {
          weight: 22,
          variant: 'pupil',
          vars: { ...baseVars, ...(master ? personVars(master) : {}) },
        };
      }
      const pupil = chars.find((x) => x.apprenticeship?.masterId === a.id);
      if (!pupil) return null;
      return { weight: 22, variant: 'master', vars: { ...baseVars, ...personVars(pupil) } };
    }
    case 'self_masterwork': {
      const piece = (state.masterworks?.items ?? []).find((i) => i.makerId === a.id);
      const mem = !piece ? (a.memories ?? []).find((m) => m.kind === 'masterwork') : null;
      if (!piece && !mem) return null;
      const item = piece ? (MASTERPIECES[piece.type]?.name ?? piece.name ?? null) : null;
      return {
        weight: 20,
        vars: { ...baseVars, ...(item ? { item, itemLower: lowerTr(item) } : {}) },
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
      return { weight: 16, vars: baseVars, envExtra: { stone } };
    }
    case 'self_birth': {
      const baby = chars.find((c) => c.parentIds?.includes(a.id) && c.isChild && (c.ageInDays ?? 99) <= 5);
      if (!baby) return null;
      return { weight: 32, vars: { ...baseVars, ...personVars(baby) } };
    }
    case 'self_child': {
      const kid = chars.find((c) => c.parentIds?.includes(a.id) && c.id !== b.id);
      if (!kid) return null;
      return {
        weight: 18,
        variant: kid.isChild ? 'young' : 'adult',
        vars: { ...baseVars, ...personVars(kid) },
      };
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
      const w = [...(a.wantLog ?? [])].reverse().find((x) => x.outcome === 'fulfilled' && day - x.day <= 2);
      if (!m && !w) return null;
      const wantDone = wantDoneText(w);
      return { weight: 19, vars: { ...baseVars, ...(wantDone ? { wantDone } : {}) } };
    }
    case 'self_want_open': {
      if (a.isChild || !(a.wants?.length > 0)) return null;
      const want = wantOpenText(a.wants[0]);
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
      if (a.isChild || (!a.quirk && !a.club && !a.graduate && !a.higherStudy)) return null;
      return { weight: 15, vars: baseVars };
    }

    // --- Aile 2: İkisinin arasındaki ---
    case 'bond_meetup': {
      if (score < 25) return null;
      const activeMeet = a.task?.activity === 'meetup' || a.task?.dateWithId === b.id;
      return { weight: activeMeet ? 20 : 14, vars: baseVars };
    }
    case 'bond_gift': {
      // Gerçek ikiliye ait hediye/kutlama kanıtı (stall.gifts'te g[1] eşya anahtarıdır, kişi değildir; eski 55.1 sentetik [a,b] için yalnızca tamsayıysa kabul)
      const pairStallGift = (state.stall?.gifts ?? []).some((g) => Number.isInteger(g[1]) && ((g[0] === a.id && g[1] === b.id) || (g[0] === b.id && g[1] === a.id)));
      const pairOwe = (state.stall?.open?.owe ?? []).some((r) => (r[0] === a.id && r[1] === b.id) || (r[0] === b.id && r[1] === a.id));
      const celebrated = (a.moodlets ?? []).some((m) => m.key === 'celebrated' && m.whoId === b.id);
      const giftMem = (a.memories ?? []).some((m) => m.whoId === b.id && /hediye|armağan|kutladı|ikram/i.test(m.text ?? ''));
      if (!pairStallGift && !pairOwe && !celebrated && !giftMem) return null;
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
      return { weight: news?.learned ? 24 : 13, vars: { ...baseVars, who: whoName }, news };
    }
    case 'town_fire': {
      const news = newsMatch?.news?.k === 'fire' ? newsMatch : null;
      const fromLog = !news ? extractFireFromLog(state, day) : null;
      const recent = !news && !fromLog && (state.crisis?.fires ?? 0) > 0 && state.crisis?.lastFireDay !== null && day - state.crisis.lastFireDay <= 5;
      if (!news && !fromLog && !recent) return null;
      const variant = news ? (news.news.p === 'burned' ? 'burned' : 'out') : (fromLog?.outcome ?? 'out');
      const place = news?.news?.a ?? fromLog?.place ?? null;
      return {
        weight: news?.learned ? 29 : 18,
        variant,
        vars: { ...baseVars, ...(place ? { place } : {}) },
        news,
      };
    }
    case 'town_raid': {
      const activeWarn = Boolean(state.crisis?.raid);
      let news = newsMatch?.news?.k === 'raid' ? newsMatch : null;
      // Baskın artık bittiyse eski 'warn' haberini konuşma
      if (news && news.news.p === 'warn' && !activeWarn) news = null;
      const fromLog = !news && !activeWarn ? extractRaidFromLog(state, day) : null;
      if (!news && !activeWarn && !fromLog) return null;
      let variant = 'defend';
      if (activeWarn) {
        variant = 'warn';
      } else if (news) {
        const p = news.news.p;
        variant = p === 'tribute' ? 'tribute' : p === 'caught' ? 'caught' : p === 'warn' ? 'warn' : 'defend';
      } else {
        variant = fromLog;
      }
      return { weight: news?.learned ? 29 : 18, variant, vars: baseVars, news };
    }
    case 'town_court': {
      const news = newsMatch?.news?.k === 'verdict' ? newsMatch : null;
      const recentVerdict = !news ? [...(state.justice?.log ?? [])].reverse().find((l) => l?.verdict && day - (l.closedDay ?? l.day ?? 0) <= 5) : null;
      const hasOpenCase = (state.justice?.cases?.length ?? 0) > 0;
      if (!news && !recentVerdict && !hasOpenCase) return null;
      const variant = news ? mapCourtBand(news.news.p)
        : recentVerdict ? mapCourtBand(recentVerdict.verdict?.band)
          : 'open';
      return { weight: news?.learned ? 28 : 17, variant, vars: baseVars, news };
    }
    case 'town_building': {
      const news = newsMatch?.news?.k === 'built' ? newsMatch : null;
      const bldg = !news ? bldgs.find((x) => x.functional && !x.underConstruction && !x.starter && !x.definition?.brush && x.type !== 'berryBush') : null;
      if (!news && (!bldg || (state.stats?.buildingsCompleted ?? 0) <= 0)) return null;
      const place = news?.news?.a ?? bldg?.name ?? null;
      return { weight: news?.learned ? 27 : 16, vars: { ...baseVars, ...(place ? { place } : {}) }, news };
    }
    case 'town_festival': {
      // (58.0) dün oyuncunun da katıldığı yarışma: birlikte oynayanlar anlatır
      const played = state.talk?.news?.find((n) => n.k === 'played' && day - n.d === 1 && n.seen.includes(a.id));
      if (topic.variants?.[played?.p]) return { weight: 60, vars: baseVars, variant: played.p, calm: true };
      const news = newsMatch?.news?.k === 'festivalStar' ? newsMatch : null;
      const past = state.festivalScene?.past?.at(-1) ?? null;
      const held = Object.keys(state.seasonFestival?.held ?? {}).length > 0;
      if (!news && !past && !held) return null;
      const starName = news?.news?.a ?? past?.name ?? null;
      return {
        weight: news?.learned ? 27 : 17,
        vars: { ...baseVars, ...(starName ? { who: starName } : {}) },
        news,
      };
    }
    case 'town_year_wish': {
      const news = newsMatch?.news?.k === 'yearWish' ? newsMatch : null;
      const wish = state.yearbook?.wish ?? null;
      const wishActive = wish && (wish.st === 'active' || wish.st === 'done') && wish.k;
      if (!news && !wishActive) return null;
      const wishKey = news?.news?.a ?? wish?.k ?? null;
      const variant = news ? (news.news.p === 'done' ? 'done' : 'chosen')
        : (wish.st === 'done' ? 'done' : 'chosen');
      const item = yearWishLabel(wishKey);
      return {
        weight: news?.learned ? 28 : 18,
        variant,
        vars: { ...baseVars, ...(item ? { item } : {}) },
        news,
      };
    }
    case 'town_tax': {
      const news = newsMatch?.news?.k === 'tax' ? newsMatch : null;
      const rate = state.tax?.rate ?? 'standard';
      const recentCol = (state.tax?.collections ?? 0) > 0 && state.tax?.last && day - state.tax.last.day <= 2;
      if (!news && rate === 'standard' && !recentCol) return null;
      const effectiveRate = news?.news?.p ?? rate;
      return { weight: news?.learned ? 28 : 17, variant: mapTaxRate(effectiveRate), vars: baseVars, news };
    }
    case 'town_petition': {
      const news = newsMatch?.news?.k === 'petition' ? newsMatch : null;
      const hasOpen = (state.petitions?.list?.length ?? 0) > 0;
      const lastLog = (state.petitions?.log ?? []).at(-1);
      const recentLog = lastLog && day - (lastLog.day ?? 0) <= 3;
      if (!news && !hasOpen && !recentLog) return null;
      const outcome = news?.news?.p ?? (recentLog ? lastLog.outcome : 'open');
      const variant = mapPetitionOutcome(outcome);
      const whoName = news?.news?.a ?? (recentLog ? lastLog.name : state.petitions?.list?.[0]?.name) ?? null;
      return {
        weight: news?.learned ? 27 : 17,
        variant,
        vars: { ...baseVars, ...(whoName ? { gen: genitive(whoName) } : {}) },
        news,
      };
    }
    case 'town_caravan': {
      const news = newsMatch?.news?.k === 'caravan' ? newsMatch : null;
      const ship = state.tradePost?.ship ?? null;
      const boat = state.trade?.boat ?? null;
      const merchant = Boolean(state.events?.merchant?.present);
      if (!news && !ship && !boat && !merchant) return null;
      let variant = 'caravan';
      if (news) {
        const p = news.news.p;
        variant = p === 'boat' || p === 'ship' ? 'boat' : p === 'merchant' ? 'merchant' : 'caravan';
      } else if (ship) {
        variant = ship.mode === 'caravan' ? 'caravan' : 'boat';
      } else if (boat) {
        variant = 'boat';
      } else {
        variant = 'merchant';
      }
      return { weight: news?.learned ? 28 : 18, variant, vars: baseVars, news };
    }
    case 'town_abundance': {
      const perHead = foodSupply(state) / Math.max(1, chars.length);
      const rich = Boolean(state.currentFeast) || (a.moodlets ?? []).some((m) => m.key === 'rich_table');
      if (perHead < 5 && !rich) return null;
      return { weight: 16, vars: baseVars };
    }
    case 'town_scarcity': {
      const perHead = foodSupply(state) / Math.max(1, chars.length);
      if (perHead >= 2.5 && !state.heating?.cold) return null;
      return { weight: 19, vars: baseVars };
    }
    case 'town_tier': {
      const news = newsMatch?.news?.k === 'tierUp' ? newsMatch : null;
      const tier = state.town?.tier ?? 1;
      if (!news && tier < 2) return null;
      const tierName = news?.news?.a ?? TOWN_TIERS[Math.min(tier - 1, TOWN_TIERS.length - 1)]?.name ?? 'Kasaba';
      return { weight: news?.learned ? 28 : 16, vars: { ...baseVars, place: tierName }, news };
    }
    case 'town_decision': {
      // (57) son günlerde verilen karar ya da dönüşü: yaşayanlar, beğenip beğenmediklerine göre konuşur
      const hit = talkEcho(state, a, b);
      if (!hit) return null;
      const { who, who2, dog } = hit.vars;
      return { weight: 24, variant: hit.variant, vars: { ...baseVars, ...decisionVars({ who, who2, dog }) } };
    }
    case 'town_mahalle': {
      const recent = state.mahalle?.recent ?? [];
      if (!recent.length) return null;
      // Yalnızca gerçekten yaşanmış ve konuşmacının bizzat gördüğü / katıldığı son 2 günlük sahneler
      const match = [...recent].reverse().find((r) => (
        r && day - (r.d ?? 0) <= 2
        && ((r.seen ?? []).includes(a.id) || (r.who ?? []).includes(a.id))
      ));
      if (!match) return null;
      const variant = match.k === 'neigh_musician' ? 'musician'
        : match.k === 'neigh_reconcile' ? 'reconcile'
          : match.k.startsWith('kids_') ? 'kids'
            : match.k.startsWith('mishap_') ? 'mishap'
              : 'neighbor';
      // Gerçek katılımcılardan birinin adını seç (tercihen a ve b dışında)
      const whoId = (match.who ?? []).find((id) => id !== a.id && id !== b.id) ?? (match.who ?? [])[0];
      const whoChar = whoId ? chars.find((c) => c.id === whoId) : null;
      const whoName = whoChar?.name ?? (match.names ?? []).find((n) => n !== a.name && n !== b.name) ?? match.names?.[0] ?? null;
      return {
        weight: 22,
        variant,
        vars: { ...baseVars, ...(whoName ? { who: whoName } : {}) },
      };
    }

    // --- Aile 4: Üçüncü kişi (gerçek, iyi niyetli) ---
    case 'third_baker_cook': {
      const who = chars.find((c) => {
        if (c === a || c === b || c.role || c.isChild) return false;
        const wp = c.workplaceId !== null ? bldgs.find((x) => x.id === c.workplaceId) : null;
        if (wp && (wp.type === 'mill' || wp.type === 'bakery' || wp.type === 'inn')) return true;
        const sk = primarySkill(c);
        return sk && (sk.skill === 'baking' || sk.skill === 'cooking') && sk.level.level >= 2;
      });
      if (!who) return null;
      return { weight: 17, vars: { ...baseVars, ...personVars(who) } };
    }
    case 'third_masterwork': {
      const item = (state.masterworks?.items ?? []).find((i) => i.makerId !== a.id && i.makerId !== b.id);
      if (!item) return null;
      const maker = chars.find((c) => c.id === item.makerId);
      if (!maker) return null;
      const fullName = MASTERPIECES[item.type]?.name ?? item.name ?? null;
      return {
        weight: 17,
        vars: { ...baseVars, ...personVars(maker), ...(fullName ? { item: fullName, itemLower: lowerTr(fullName) } : {}) },
      };
    }
    case 'third_newlyweds': {
      const c1 = chars.find((c) => c !== a && c !== b && !c.role && c.married && c.partnerId !== null && c.partnerId !== a.id && c.partnerId !== b.id);
      if (!c1) return null;
      const c2 = chars.find((c) => c.id === c1.partnerId);
      if (!c2) return null;
      const recentWed = Number.isFinite(c1.marriedAt) && (state.totalMinutes - c1.marriedAt) < 10 * 1440;
      return { weight: 16, vars: { ...baseVars, ...personVars(c1, c2) }, envExtra: { recentWed } };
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
      const kid = chars.find((c) => c !== a && c !== b && !c.role && c.isChild && (c.age ?? 0) < 16);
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
      const wb = weatherBucket(state);
      return { weight: 14, variant: wb, vars: baseVars };
    }
    case 'daily_season': {
      const s = seasonOf(state);
      return { weight: 14, variant: s.key, vars: { ...baseVars, season: lowerTr(s.name) } };
    }
    case 'daily_food': {
      return { weight: 14 + (hasTrait(a, 'glutton') ? 6 : 0), vars: baseVars };
    }
    case 'daily_animals': {
      const pet = (state.animals ?? []).find((x) => typeof x.name === 'string' && x.name);
      const hasPen = bldgs.some((x) => isUsable(x) && PEN_TYPES.has(x.type));
      if (!pet && !hasPen) return null;
      return {
        weight: 15 + (a.quirk === 'animalLover' ? 6 : 0),
        vars: { ...baseVars, ...(pet ? { pet: pet.name } : {}) },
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
      const env = buildEnv(state, a, b, baseVars);
      const anyOpen = (topic.open ?? []).some((e) => checkReq(typeof e === 'string' ? null : e.req, env));
      if (!anyOpen) return null;
      return { weight: 14 + (hasTrait(a, 'natureLover') ? 5 : 0), vars: baseVars };
    }
    case 'daily_evening': {
      if (hour > 10 && hour < 17) return null;
      return { weight: 14, variant: hour <= 10 ? 'morning' : 'evening', vars: baseVars };
    }
    default:
      return null;
  }
}

/** Verilen iki sakin için tüm uygun konuları puanlayıp sıralar (günlük çeşitlilik ve haber sınırlarıyla; zarsız). */
export function eligibleTopicsFor(state, world, a, b, opts = {}) {
  const score = getFriendship(state, a, b);
  const pk = pairKey(a.id, b.id);
  let newsMatch = newsForPair(state, a, b);
  // Bir sakin aynı haberi aynı gün en çok 2 kişiye anlatır
  if (!opts.onlyTopicId && newsMatch?.learned && charNewsCountToday(state, newsMatch.teller.id, newsMatch.news.id) >= 2) {
    newsMatch = null;
  }
  const townShare = familyShareToday(state, 'town');
  const ctx = { state, world, a, b, score, newsMatch };
  const out = [];
  for (let i = 0; i < TALK_TOPIC_LIST.length; i++) {
    const topic = TALK_TOPIC_LIST[i];
    if (opts.onlyTopicId && topic.id !== opts.onlyTopicId) continue;
    if (!opts.ignoreHistory && pairDiscussedRecently(state, pk, topic.id)) continue;
    // Aynı kişi gün boyu aynı konuyu herkesle konuşmasın (en çok 2 kez; 1'den sonra güçlü düşüş)
    const ca = opts.onlyTopicId ? 0 : charTopicCountToday(state, a.id, topic.id);
    const cb = opts.onlyTopicId ? 0 : charTopicCountToday(state, b.id, topic.id);
    if (!opts.onlyTopicId && (ca >= 2 || cb >= 2)) continue;

    const hit = evaluateTopic(topic, ctx);
    if (!hit) continue;

    let adj = hit.weight;
    if (!opts.onlyTopicId) {
      // Kasabada bugün bu konu kaç kez konuşulduysa ağırlığı kuralla düşer (tek konu ≤ %12, farklı konu artar)
      const tc = topicCountToday(state, topic.id);
      adj -= tc * 10;
      if (tc >= 3 && townShare.total >= 8) adj -= 12;
      if (ca >= 1 || cb >= 1) adj -= 14;
      // Haber ailesi kasabada öne geçmesin (≤ %40)
      if (topic.family === 'town' && townShare.total >= 3) {
        const nextRatio = (townShare.count + 1) / (townShare.total + 1);
        if (nextRatio > 0.36) adj -= 28;
        else if (nextRatio > 0.30) adj -= 14;
      }
    }
    const tie = (deterministicIndex(state, a, b, i + (opts.salt ?? 0)) % 9);
    out.push({ topic, ...hit, total: adj + tie });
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

  // 4x veya kısa sohbette 3. kişiye söz hakkı yoksa hiç eklenmez
  const allowThird = speed < 4 ? third : null;
  const targetLen = targetTurnsFor(speed, kind, a, b, Boolean(allowThird), salt);
  const effectiveThird = targetLen >= 3 ? allowThird : null;
  const score = getFriendship(state, a, b);

  for (const cand of candidates) {
    const built = realizeTopic(state, cand, a, b, effectiveThird, targetLen, score, salt);
    if (built) return built;
  }
  return null;
}

/** Havuzdan req ve openTag'e uyan, 45 harfe sığan (bina adını kesmeden!) ve tekrar süzgecinden geçen ilk sözü seçer. */
function pickEntry(state, who, pool, env, vars, start, openTag = null, usedSet = null) {
  if (!Array.isArray(pool) || pool.length === 0) return null;
  const filtered = [];
  for (const item of pool) {
    const req = typeof item === 'string' ? null : item?.req;
    const tags = typeof item === 'string' ? null : item?.tags;
    if (!checkReq(req, env)) continue;
    if (tags && (!openTag || !tags.includes(openTag))) continue;
    filtered.push(item);
  }
  if (filtered.length === 0) return null;
  const n = filtered.length;
  const base = ((Math.floor(start) % n) + n) % n;
  for (let i = 0; i < n; i++) {
    const item = filtered[(base + i) % n];
    const raw = typeof item === 'string' ? item : item.t;
    if (!canUseTemplate(state, raw)) continue;
    const expanded = rawFill(raw, vars);
    // Tam yapı / eser / meslek / dilek adı 45 harfe sığmıyorsa kırpmak yerine adsız başka söz seç
    if (expanded.length > TALK_RULES.maxChars && /\{(place|item|itemLower|job|want|wantDone|who2?:\w+|dog(:\w+)?)\}/.test(raw)) continue;
    const text = clampSpeech(expanded, TALK_RULES.maxChars);
    if (usedSet?.has(text)) continue;
    if (canSayLine(state, who, text)) {
      recordTemplate(state, raw);
      if (usedSet) usedSet.add(text);
      return { text, tag: typeof item === 'string' ? null : (item.tag ?? null), raw };
    }
  }
  return null;
}

// (57.1) Karar sohbeti: açılış cümlesi iki gün üst üste gelmez (gün içinde aynı cümle sürebilir). Kayda yazılmaz.
const decisionOpens = new WeakMap();
function freshOpens(state, pool) {
  const used = decisionOpens.get(state);
  if (!used) return pool;
  const day = state.time.day;
  const open = pool.filter((e) => used.get(e.t ?? e) !== day - 1);
  const today = open.filter((e) => used.get(e.t ?? e) === day);
  return today.length ? today : open;
}

function realizeTopic(state, cand, a, b, third, targetLen, score, salt) {
  const { topic, vars, news, variant, envExtra } = cand;
  const decision = topic.id === 'town_decision'; // (57.1) her sözü o karara bağlı kalır
  const bound = decision || Boolean(cand.calm); // (58.1) oyun sohbeti de konusundan kopmaz
  const block = (variant && topic.variants?.[variant]) ? topic.variants[variant] : topic;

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
  const env = buildEnv(state, speaker, listener, vSpeaker, envExtra);
  const idx = deterministicIndex(state, speaker, listener, salt + topic.id.length);
  const usedThisChat = new Set();

  // 1. Söz: açılış + konu
  const openPool = isHeardNews && block.heardOpen?.length ? block.heardOpen : block.open;
  const openEntry = pickEntry(state, speaker, decision ? freshOpens(state, openPool) : openPool, env, vSpeaker, idx, null, usedThisChat);
  if (!openEntry) return null;
  if (decision) {
    if (!decisionOpens.has(state)) decisionOpens.set(state, new Map());
    decisionOpens.get(state).set(openEntry.raw, state.time.day);
  }
  const openTag = openEntry.tag;

  // 2. Söz: dinleyicinin ruh hâli ya da kişiliğine göre karşılık
  const lowMood = !isHeardNews && isLowMood(listener);
  const voice = listenerVoice(listener);
  let replyEntry = null;
  let replyTone = topic.tone;
  if (lowMood && bound) {
    // Yorgun ya da dalgın komşu da o karardan (ya da dünkü oyundan) söz ederek karşılık verir
    replyEntry = pickEntry(state, listener, decision ? DECISION_LOW[variant.split(/[.|~]/)[0]] : block.low, env, vListener, idx + 1, null, usedThisChat)
      ?? pickEntry(state, listener, block.reply?.default, env, vListener, idx + 1, openTag, usedThisChat);
    replyTone = 'gentle';
  } else if (lowMood) {
    let moodPool;
    if (topic.id === 'bond_old_quarrel') moodPool = LOW_MOOD_REPLIES.apology;
    else if (openEntry.text.includes('?')) moodPool = LOW_MOOD_REPLIES.question;
    else if (topic.family === 'town') moodPool = LOW_MOOD_REPLIES.news;
    else moodPool = (listener.needs?.energy ?? 50) < 28 ? LOW_MOOD_REPLIES.tired : LOW_MOOD_REPLIES.quiet;
    replyEntry = pickEntry(state, listener, moodPool, env, vListener, idx + 1, openTag, usedThisChat)
      ?? pickEntry(state, listener, LOW_MOOD_REPLIES.quiet, env, vListener, idx + 1, openTag, usedThisChat);
    replyTone = 'gentle';
  } else if (isHeardNews) {
    const group = listenerAlreadyKnew ? block.knownReply : block.unawareReply;
    const pool = group?.[voice] ?? group?.default ?? block.reply?.[voice] ?? block.reply?.default;
    replyEntry = pickEntry(state, listener, pool, env, vListener, idx + 1, openTag, usedThisChat)
      ?? pickEntry(state, listener, block.reply?.default, env, vListener, idx + 1, openTag, usedThisChat);
    replyTone = listenerAlreadyKnew ? 'think' : 'cheer';
  } else {
    const pool = block.reply?.[voice] ?? block.reply?.default ?? [];
    replyEntry = pickEntry(state, listener, pool, env, vListener, idx + 1, openTag, usedThisChat)
      ?? pickEntry(state, listener, block.reply?.default, env, vListener, idx + 1, openTag, usedThisChat);
    if (voice === 'grumpy') replyTone = 'sulk';
    else if (voice === 'cheerful' || voice === 'child') replyTone = 'laugh';
    else if (voice === 'elder') replyTone = 'gentle';
  }
  if (!replyEntry) return null;

  const turns = [
    { who: speaker.id, to: listener.id, text: openEntry.text, tone: topic.tone },
    { who: listener.id, to: speaker.id, text: replyEntry.text, tone: replyTone },
  ];

  // Ruh hâli düşük dinleyici: dostu fark edip ilgilenir; tanışıklığı az olan da nazikçe kısa ilgi gösterip kapatır
  const friendNoticed = lowMood && !bound && score >= 25 && targetLen >= 3;
  const politeEnd = lowMood && !bound && score < 25;
  if (friendNoticed) {
    const t3 = pickEntry(state, speaker, LOW_MOOD_REPLIES.friendNotice, env, vSpeaker, idx + 2, null, usedThisChat);
    if (t3) turns.push({ who: speaker.id, to: listener.id, text: t3.text, tone: 'gentle' });
    if (targetLen >= 4) {
      const t4 = pickEntry(state, listener, LOW_MOOD_REPLIES.confideBack, env, vListener, idx + 3, null, usedThisChat);
      if (t4) turns.push({ who: listener.id, to: speaker.id, text: t4.text, tone: 'gentle' });
    }
    if (targetLen >= 5) {
      const t5 = pickEntry(state, speaker, LOW_MOOD_REPLIES.friendComfort, env, vSpeaker, idx + 4, null, usedThisChat);
      if (t5) turns.push({ who: speaker.id, to: listener.id, text: t5.text, tone: 'warm' });
    }
  } else if (politeEnd) {
    if (targetLen >= 3) {
      const t3 = pickEntry(state, speaker, LOW_MOOD_REPLIES.politeNotice, env, vSpeaker, idx + 2, null, usedThisChat);
      if (t3) turns.push({ who: speaker.id, to: listener.id, text: t3.text, tone: 'gentle' });
    }
    if (targetLen >= 4 && turns.length >= 3) {
      const t4 = pickEntry(state, listener, LOW_MOOD_REPLIES.politeThanks, env, vListener, idx + 3, null, usedThisChat);
      if (t4) turns.push({ who: listener.id, to: speaker.id, text: t4.text, tone: 'gentle' });
    }
  } else {
    // 3 kişilik sohbette üçüncü kişi 3. sözde konuşur ki erken kapanışta bile söz hakkı boşa gitmesin
    let thirdAdded = false;
    if (targetLen >= 3) {
      if (third && !bound) {
        const tv = listenerVoice(third);
        const t3 = pickEntry(state, third, TALK_THIRD_CHIMES[tv] ?? TALK_THIRD_CHIMES.default, env, { name: speaker.name }, idx + 2, null, usedThisChat)
          ?? pickEntry(state, third, TALK_THIRD_CHIMES.default, env, { name: speaker.name }, idx + 2, null, usedThisChat);
        if (t3) {
          turns.push({ who: third.id, to: speaker.id, text: t3.text, tone: 'warm' });
          thirdAdded = true;
        }
      }
      if (!thirdAdded) {
        const t3 = pickEntry(state, speaker, block.follow, env, vSpeaker, idx + 2, openTag, usedThisChat);
        if (t3) turns.push({ who: speaker.id, to: listener.id, text: t3.text, tone: topic.tone });
      }
    }
    // 4. Söz: üçüncü kişi 3'te konuştuysa konuşanın devamı; değilse dinleyicinin devamı (çocuk çocuk gibi!)
    if (targetLen >= 4 && turns.length >= 3) {
      if (thirdAdded) {
        const t4 = pickEntry(state, speaker, block.follow, env, vSpeaker, idx + 3, openTag, usedThisChat);
        if (t4) turns.push({ who: speaker.id, to: listener.id, text: t4.text, tone: topic.tone });
      } else if (listener.isChild) {
        const childPool = block.childReact
          ?? TALK_CHILD_REACT[topic.id === 'bond_family' ? 'family' : topic.family === 'town' ? 'town' : topic.tone]
          ?? TALK_CHILD_REACT.warm;
        const t4 = pickEntry(state, listener, childPool, env, vListener, idx + 3, openTag, usedThisChat);
        if (t4) turns.push({ who: listener.id, to: speaker.id, text: t4.text, tone: 'laugh' });
      } else {
        const t4 = pickEntry(state, listener, block.react, env, vListener, idx + 3, openTag, usedThisChat);
        if (t4) turns.push({ who: listener.id, to: speaker.id, text: t4.text, tone: replyTone });
      }
    }
    const isSeriousTopic = topic.tone === 'worried'
      || topic.tone === 'confide'
      || topic.id === 'town_fire'
      || topic.id === 'town_raid'
      || topic.id === 'town_scarcity'
      || topic.id === 'self_mood_hard'
      || topic.id === 'bond_old_quarrel'
      || (topic.id === 'town_petition' && variant === 'rejected')
      || (topic.id === 'town_court' && variant === 'harsh');
    const closePoolFor = (who) => {
      if (isSeriousTopic && !who.isChild) return TALK_CLOSINGS.serious;
      const cv = closingVoiceOf(who);
      return TALK_CLOSINGS[cv] ?? TALK_CLOSINGS.warm;
    };
    // 5. Söz: üçüncü kişi eklendiyse dinleyicinin devamı, değilse kapanış
    if (targetLen >= 5 && turns.length >= 4) {
      const nextWho = turns.at(-1)?.who === speaker.id ? listener : speaker;
      const nextTo = nextWho === speaker ? listener : speaker;
      const nextVars = nextWho === speaker ? vSpeaker : vListener;
      const env5 = { ...env, listenerYounger: nextTo.lifeStage !== 'elder' };
      const t5 = pickEntry(state, nextWho, closePoolFor(nextWho), env5, nextVars, idx + 4, null, usedThisChat);
      if (t5) turns.push({ who: nextWho.id, to: nextTo.id, text: t5.text, tone: 'wave' });
    }
    // 6. Söz: son karşılık kapanışı
    if (targetLen >= 6 && turns.length >= 5) {
      const nextWho = turns.at(-1)?.who === speaker.id ? listener : speaker;
      const nextTo = nextWho === speaker ? listener : speaker;
      const nextVars = nextWho === speaker ? vSpeaker : vListener;
      const env6 = { ...env, listenerYounger: nextTo.lifeStage !== 'elder' };
      const t6 = pickEntry(state, nextWho, closePoolFor(nextWho), env6, nextVars, idx + 5, null, usedThisChat);
      if (t6) turns.push({ who: nextWho.id, to: nextTo.id, text: t6.text, tone: 'wave' });
    }
  }

  // Söz hakkı olmayan üçüncü kişi sohbete hiç eklenmez
  const actualThirdId = third && turns.some((t) => t.who === third.id) ? third.id : null;

  return {
    topicId: topic.id,
    family: topic.family,
    variant: variant ?? null,
    tone: friendNoticed ? 'confide' : topic.tone,
    memorable: Boolean(topic.memorable || friendNoticed),
    news: news?.news ?? null,
    learnedBy: news?.learned ? listener.id : null,
    speakerId: speaker.id,
    listenerId: listener.id,
    thirdId: actualThirdId,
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

/** Yolda karşılaşma: en çok 2 söz (açılış + kısa karşılık); gerçek hava/saat/yapı kurallarına uyar. */
export function buildPassBy(state, a, b, salt = 0) {
  const score = getFriendship(state, a, b);
  const wb = weatherBucket(state);
  const env = buildEnv(state, a, b);

  let bucket = 'acquaintance';
  if (arePartners(a, b)) bucket = 'partner';
  else if (a.isChild && b.isChild) bucket = 'childPeer';
  else if (a.isChild && !b.isChild) bucket = 'child';
  else if (wb === 'storm') bucket = 'storm';
  else if (wb === 'snow') bucket = 'snow';
  else if (wb === 'rain') bucket = 'rain';
  else if (wb === 'mist') bucket = 'mist';
  else if (wb === 'cold') bucket = 'cold';
  else if (a.lifeStage === 'elder') bucket = 'elder';
  else if (hasTrait(a, 'grumpy')) bucket = 'grumpy';
  else if (score >= 40) bucket = 'friend';

  const rawPool = TALK_PASS_PAIRS[bucket] ?? TALK_PASS_PAIRS.acquaintance;
  const pool = rawPool.filter((pair) => checkReq(pair[2], env));
  if (pool.length === 0) return null;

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

/** Acele kapanış sözü (iş, uyku ya da açlık vakti gelince sohbet yarıda kalmasın; sendOff yalnızca ayrılış sözünden sonra). */
export function hurryClosingLine(state, c, other, reason) {
  const pool = reason === 'work' ? TALK_CLOSINGS.workHurry
    : reason === 'bed' ? TALK_CLOSINGS.bedHurry
      : reason === 'sendOff' ? TALK_CLOSINGS.sendOff
        : reason === 'wrapUp' ? TALK_CLOSINGS.wrapUp
          : TALK_CLOSINGS.hungryHurry;
  const idx = deterministicIndex(state, c, other, 97);
  return pickFreshLine(state, c, pool, idx, (s) => fillTemplate(s, { name: other?.name ?? '' }));
}
