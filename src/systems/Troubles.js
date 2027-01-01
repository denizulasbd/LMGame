// (57.1) Komşunun Gönlü'nün SAF kuralları: kim hangi dertle gelir, seçim kimde nasıl biter, pencerede ne yazar, kayıt temizliği.
// Durum değiştirmez ve zar çekmez: dert sakinin o anki gerçek durumundan doğar, sonucu kişiliği belirler.
//   state.echoes.t = { n: sıradaki dert günü, h: [[dert, kimlik, gün, öteki?]] (son 28 gün),
//                      c?: bekleyen { k, w, w2?, d (ilk gün), v (biten geliş), l (bugünkü gelişin günü; 0: ertelendi) } }
import { TROUBLE as R, TROUBLES, TROUBLE_KEYS, TROUBLE_TEXT } from '../data/troubles.js';
import { PROFESSIONS } from '../data/apprenticeship.js';
import { SKILLS } from '../data/skills.js';
import { lifeSeedOf } from '../utils/lifeSeed.js';
import { getFriendship, isFamily } from './Friendship.js';
import { canRomance } from './RelationshipSystem.js';
import { chemistryBreakdown, chemistryLevel, stepOldEnough } from './Chemistry.js';
import { ROMANCE } from '../data/relationships.js';
import { canApprentice, acceptsApprentice } from './Apprenticeship.js';
import { dominantSkillOf } from './Lineage.js';
import { fillVars, effectOf, hasYoung } from './Echoes.js';
import { PETS } from '../data/animals.js';

const has = (c, t) => Boolean(c?.traits?.includes(t));
const byId = (state, id) => (Number.isInteger(id) ? state.characters.find((c) => c.id === id) ?? null : null);
const lower = (s) => s.toLocaleLowerCase('tr');

/** Kasabada, sözü dinlenebilecek sakin. */
export const inTown = (c) => Boolean(c) && !c.role && !c.away && !c.emigrating && !c.newcomer && !c.sentence?.exile;
const grownUps = (state) => state.characters.filter((c) => inTown(c) && !c.isChild);
const parentsIn = (state, c) => (c.parentIds ?? []).map((id) => byId(state, id)).filter(inTown);

function hashOf(...parts) {
  let h = 2166136261;
  for (const ch of parts.join('|')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
export const gapOf = (state, day) => R.gap[0] + (hashOf(lifeSeedOf(state), 'ara', day) % (R.gap[1] - R.gap[0] + 1));

/** Sakinin ağzı: çocuk, bilge, huysuz, içine kapanık, dışa dönük. */
export function voiceOf(c) {
  if (!c) return 'default';
  if (c.isChild) return 'child';
  if (has(c, 'grumpy')) return 'grumpy';
  if (has(c, 'introvert')) return 'introvert';
  if (c.lifeStage === 'elder') return 'elder';
  if (has(c, 'socialButterfly') || has(c, 'cheerful')) return 'social';
  return 'default';
}
const lineFor = (bank, c) => (bank ? bank[voiceOf(c)] ?? bank.default ?? Object.values(bank)[0] : null);

// Kayıtlı kimya yoksa hesaplanır (yazmadan): aşk yalnızca uyumlu çiftlerde
const chemOk = (state, a, b) => chemistryLevel(a.relationships?.[b.id]?.chemistry ?? chemistryBreakdown(lifeSeedOf(state), a, b).total).romance > 0;

const friendOf = (state, c, list, min) => list.filter((o) => o !== c && getFriendship(state, c, o) >= min);
const dayIn = (c, day) => {
  const m = (c.memories ?? []).find((x) => x.kind === 'arrival' || x.kind === 'birth');
  return m ? day - m.day : day;
};
const homeOf = (state, c) => state.buildings.find((b) => b.id === c.homeId) ?? null;
const residentsOf = (state, home) => state.characters.filter((c) => c.homeId === home.id && !c.role);
const freeIn = (state, home) => Math.max(0, (home.capacity ?? 0) - residentsOf(state, home).length);
const homeDistance = (a, b) => Math.max(Math.abs(a.tileX - b.tileX), Math.abs(a.tileY - b.tileY)); // karo

/** Yatağı boş evlerden taşınacaklara yeteni (en yakını). */
export function homeFor(state, from, count, skipIds = []) {
  return state.buildings
    .filter((b) => b.functional && b.capacity && b.id !== from?.id && !skipIds.includes(b.id) && freeIn(state, b) >= count)
    .sort((a, b) => (from ? homeDistance(a, from) - homeDistance(b, from) : 0) || a.id - b.id)[0] ?? null;
}

/** Taşınanlar: konuşan, aynı evdeki eşi ve kendi küçük çocukları. */
export function moversOf(state, who) {
  return state.characters.filter((c) => c.homeId === who.homeId && (c === who || c.id === who.partnerId || (c.isChild && c.parentIds?.includes(who.id))));
}

/** Gencin yolu: { parent, own (istediği yapı), family (aile ocağının yapısı), trade (aile becerisi) } ya da null. */
export function pathOf(state, youth) {
  if (!canApprentice(youth)) return null;
  const open = state.buildings.filter((b) => PROFESSIONS[b.type] && acceptsApprentice(state, b));
  const skillOf = (b) => PROFESSIONS[b.type].skill;
  // Ailenin mesleğinde çırak yeri olmalı: yoksa "aile ocağında dene" boş söz olur
  const parent = parentsIn(state, youth).filter((p) => !p.isChild).sort((a, b) => a.id - b.id).find((p) => open.some((b) => skillOf(b) === dominantSkillOf(state, p)));
  if (!parent) return null;
  const trade = dominantSkillOf(state, parent);
  const xp = (b) => youth.skills?.[skillOf(b)] ?? 0;
  const own = open.filter((b) => skillOf(b) !== trade).sort((a, b) => xp(b) - xp(a) || hashOf(youth.id, a.type) - hashOf(youth.id, b.type))[0];
  if (!own) return null;
  return { parent, own, trade, family: open.find((b) => skillOf(b) === trade) };
}

/** Yorgunun yanına verilebilecek genç ve yapı. */
export function helperFor(state, who) {
  const building = state.buildings.find((b) => b.id === who.workplaceId);
  if (!building || !PROFESSIONS[building.type] || !acceptsApprentice(state, building)) return null;
  const youth = grownUps(state).filter((c) => c !== who && canApprentice(c)).sort((a, b) => getFriendship(state, who, b) - getFriendship(state, who, a) || a.id - b.id)[0];
  return youth ? { youth, building } : null;
}

const hostFor = (state, who) => grownUps(state)
  .filter((c) => c !== who && !isFamily(c, who) && c.lifeStage !== 'youth')
  .sort((a, b) => Number(has(b, 'socialButterfly')) - Number(has(a, 'socialButterfly')) || Number(has(b, 'cheerful')) - Number(has(a, 'cheerful')) || a.id - b.id)[0] ?? null;

/** Boş iş yeri olan yapı (en yakın işyeri). hasSlot: BehaviorSystem'in sabitleme kuralı. */
export function jobFor(state, who) {
  return state.buildings
    .filter((b) => b.functional && b.workerSlots > 0 && b.id !== who.workplaceId && state.characters.filter((c) => c.workplaceId === b.id && !c.retired).length < b.workerSlots)
    .sort((a, b) => a.id - b.id)[0] ?? null;
}

const cooks = (c) => has(c, 'glutton') || has(c, 'cheerful') || (c.skills?.cooking ?? 0) > 0 || (c.skills?.baking ?? 0) > 0;

/** (57.1) Oyunun sevgili olma kuralı: ikisi en az ROMANCE.minFriendDays gündür dost. */
export const readyForLove = (state, a, b) => getFriendship(state, a, b) >= R.shy && stepOldEnough(a, b, 'friend', ROMANCE.minFriendDays, state.totalMinutes);

/** (57.1) "Günlerdir yorgun" sayımı, günde bir kez (tiredHour): { d: gün, m: [[kimlik, üst üste yorgun gün]] }. */
export function tiredSample(state, prev) {
  const day = state.time.day;
  if (prev?.d === day) return prev;
  const before = new Map(prev?.d === day - 1 ? prev.m : []);
  const m = grownUps(state).filter((c) => (has(c, 'hardworking') || has(c, 'ambitious')) && c.workplaceId !== null && !c.retired && (c.needs?.energy ?? 100) < R.tiredAt)
    .sort((a, b) => a.needs.energy - b.needs.energy || a.id - b.id).slice(0, R.tiredKeep)
    .map((c) => [c.id, Math.min(R.tiredDays, (before.get(c.id) ?? 0) + 1)]);
  return { d: day, m };
}
const tiredDaysOf = (state, c) => {
  const y = state.echoes?.t?.y;
  return y && state.time.day - y.d <= 1 ? y.m.find(([id]) => id === c.id)?.[1] ?? 0 : 0;
};

// ------------------------------------------------------------------------------------------------- kim, neden gelir

/** Her dert için o anki adaylar: [{ w, w2 }], ilki en uygunu. */
export const FINDERS = {
  shy(state) {
    const list = grownUps(state).filter((c) => c.partnerId === null);
    const out = [];
    if (state.time.day <= R.shyFirstDay) return out;
    for (const a of list) {
      if (has(a, 'socialButterfly')) continue;
      for (const b of list) {
        if (a === b || !canRomance(a, b)) continue;
        const f = getFriendship(state, a, b);
        if (!readyForLove(state, a, b) || !chemOk(state, a, b)) continue;
        out.push({ w: a.id, w2: b.id, s: (has(a, 'introvert') ? 200 : 0) + f });
      }
    }
    return out.sort((x, y) => y.s - x.s || x.w - y.w || x.w2 - y.w2);
  },
  night(state) {
    const list = grownUps(state);
    const out = [];
    for (const owl of list.filter((c) => has(c, 'nightOwl'))) {
      const home = homeOf(state, owl);
      if (!home) continue;
      for (const c of list) {
        const near = homeOf(state, c);
        if (c === owl || has(c, 'nightOwl') || !near || c.partnerId === owl.id || isFamily(c, owl)) continue;
        const d = near === home ? 0 : homeDistance(near, home);
        if (d <= 5) out.push({ w: c.id, w2: owl.id, s: 20 - d + (has(c, 'sleepyhead') ? 20 : 0) });
      }
    }
    return out.sort((x, y) => y.s - x.s || x.w - y.w);
  },
  tired(state) {
    return grownUps(state)
      .filter((c) => (has(c, 'hardworking') || has(c, 'ambitious')) && c.workplaceId !== null && !c.retired && !c.illness && tiredDaysOf(state, c) >= R.tiredDays)
      .sort((a, b) => a.needs.energy - b.needs.energy || a.id - b.id)
      .map((c) => ({ w: c.id, w2: helperFor(state, c)?.youth.id ?? null }));
  },
  lonely(state) {
    const day = state.time.day;
    const list = grownUps(state);
    return list
      .filter((c) => c.partnerId === null && c.lifeStage !== 'elder' && dayIn(c, day) >= 3 && !friendOf(state, c, list.filter((o) => !isFamily(o, c)), R.friend).length)
      .sort((a, b) => dayIn(a, day) - dayIn(b, day) || a.id - b.id)
      .map((c) => ({ w: c.id, w2: hostFor(state, c)?.id ?? null }))
      .filter((x) => x.w2 !== null);
  },
  path(state) {
    return grownUps(state).filter(canApprentice).sort((a, b) => a.id - b.id)
      .map((c) => ({ w: c.id, w2: pathOf(state, c)?.parent.id ?? null }))
      .filter((x) => x.w2 !== null);
  },
  crowded(state) {
    const out = [];
    for (const home of state.buildings.filter((b) => b.functional && b.capacity).sort((a, b) => a.id - b.id)) {
      const people = residentsOf(state, home);
      if (people.length < 2 || people.length < home.capacity) continue;
      if (!people.some((c) => c.married || c.isChild)) continue;
      if (!homeFor(state, home, 1)) continue;
      const adults = people.filter((c) => inTown(c) && !c.isChild);
      // Önce çocuksuz bekâr ev arkadaşı; yoksa evli / çocuklu olan
      const single = adults.filter((c) => c.partnerId === null && !people.some((k) => k.isChild && k.parentIds?.includes(c.id)));
      const who = [...single, ...adults].find((c) => homeFor(state, home, moversOf(state, c).length));
      if (who) out.push({ w: who.id, w2: null, s: people.length - home.capacity });
    }
    return out.sort((x, y) => y.s - x.s || x.w - y.w);
  },
  pup(state) {
    if ((state.animals ?? []).filter((a) => a.kind === 'cat' || a.kind === 'dog').length >= R.pets) return [];
    return state.characters.filter((c) => inTown(c) && c.isChild && (c.age ?? 0) >= R.pupAge).sort((a, b) => a.id - b.id)
      .map((c) => ({ w: c.id, w2: parentsIn(state, c)[0]?.id ?? null }))
      .filter((x) => x.w2 !== null);
  },
  purse(state) {
    const list = grownUps(state);
    return list
      .filter((c) => (c.coins ?? 0) < R.poor)
      .sort((a, b) => (a.coins ?? 0) - (b.coins ?? 0) || a.id - b.id)
      .map((c) => ({ w: c.id, w2: friendOf(state, c, list, R.friend).filter((o) => (o.coins ?? 0) >= R.rich && o.id !== c.partnerId).sort((a, b) => getFriendship(state, c, b) - getFriendship(state, c, a) || a.id - b.id)[0]?.id ?? null }))
      .filter((x) => x.w2 !== null);
  },
  soup(state) {
    const list = grownUps(state).filter(cooks).sort((a, b) => (b.skills?.cooking ?? 0) - (a.skills?.cooking ?? 0) || Number(has(b, 'glutton')) - Number(has(a, 'glutton')) || a.id - b.id);
    const out = [];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      if (!isFamily(list[i], list[j]) && list[i].partnerId !== list[j].id) out.push({ w: list[i].id, w2: list[j].id });
      if (out.length > 12) return out;
    }
    return out;
  },
  retired(state) {
    return grownUps(state).filter((c) => c.retired && c.lifeStage === 'elder' && !c.illness).sort((a, b) => a.id - b.id).map((c) => ({ w: c.id, w2: null }));
  },
};

/** Bekleyen dert hâlâ geçerli mi? (barıştılar, taşındı, gitti, vefat etti: sessizce kapanır) */
export function stillValid(state, cur) {
  const who = byId(state, cur.w);
  const who2 = byId(state, cur.w2);
  if (!inTown(who) || (cur.w2 !== null && cur.w2 !== undefined && !inTown(who2))) return false;
  switch (cur.k) {
    case 'shy': return canRomance(who, who2);
    case 'night': return Boolean(who.homeId !== null && who2.homeId !== null) && who.partnerId !== who2.id && homeDistance(homeOf(state, who) ?? { tileX: 0, tileY: 0 }, homeOf(state, who2) ?? { tileX: 99, tileY: 99 }) <= 5;
    case 'tired': return who.workplaceId !== null && !who.retired && !who.illness;
    case 'lonely': return !friendOf(state, who, grownUps(state).filter((o) => !isFamily(o, who)), R.friend).length && who.partnerId === null;
    case 'path': return Boolean(pathOf(state, who));
    case 'crowded': { const home = homeOf(state, who); return Boolean(home) && residentsOf(state, home).length >= home.capacity && Boolean(homeFor(state, home, moversOf(state, who).length)); }
    case 'pup': return who.isChild && (who.age ?? 0) >= R.pupAge;
    case 'purse': return (who.coins ?? 0) < R.poor;
    case 'soup': return true;
    case 'retired': return Boolean(who.retired);
    default: return false;
  }
}

/** Son 28 günün kaydı. */
const recent = (state) => (state.echoes?.t?.h ?? []).filter(([, , d]) => state.time.day - d < R.coolDays);

/**
 * Bugün kapını kim çalsın? { k, w, w2 } ya da null. Aynı dert ve aynı kişi 28 gün tekrar gelmez; 28 günde en çok R.perWindow dert;
 * en uzun süredir gelmeyen dert öne geçer (eşitlikte kasabaya göre değişen sıra).
 */
export function pickTrouble(state, free = () => true) {
  const past = recent(state);
  if (past.length >= R.perWindow) return null;
  const usedKeys = new Set(past.map(([k]) => k));
  const usedPeople = new Set(past.flatMap(([, id, , id2]) => [id, id2]).filter(Number.isInteger));
  const seed = lifeSeedOf(state);
  const order = TROUBLE_KEYS.filter((k) => !usedKeys.has(k)).sort((a, b) => hashOf(seed, a, Math.floor(state.time.day / R.coolDays)) - hashOf(seed, b, Math.floor(state.time.day / R.coolDays)));
  for (const k of order) {
    const hit = FINDERS[k](state).find((x) => !usedPeople.has(x.w) && !usedPeople.has(x.w2 ?? -1) && free(byId(state, x.w), k));
    if (hit) return { k, w: hit.w, w2: hit.w2 ?? null };
  }
  return null;
}

// ------------------------------------------------------------------------------------------------- pencere

export const petKindOf = (id) => (id % 2 ? 'cat' : 'dog');

/** Yavrunun adı: kasabada olmayan ilk ad. */
export function petNameFor(state, id) {
  const def = PETS[petKindOf(id)];
  const taken = new Set((state.animals ?? []).map((a) => a.name));
  return def.names.find((n) => !taken.has(n)) ?? `Küçük ${def.name}`;
}

/** Pencere ve sahne yer tutucuları. petName: TroubleSystem'in seçtiği ad. */
export function varsFor(state, cur, petName = null) {
  const who = byId(state, cur.w);
  const who2 = byId(state, cur.w2);
  const path = cur.k === 'path' && who ? pathOf(state, who) : null;
  return {
    who: who?.name, who2: who2?.name, other: who2?.name ?? null, pet: petName, town: state.townName,
    craft: path ? lower(PROFESSIONS[path.own.type].name) : null,
    Craft: path ? PROFESSIONS[path.own.type].name : null, // cümle başında
    trade: path ? lower(SKILLS[path.trade].name) : null,
    ...(state.characters.some((c) => c.isChild) ? { kids: 'çocuklar', Kids: 'Çocuklar' } : { kids: 'gençler', Kids: 'Gençler' }),
  };
}

/** Bu seçim bu kişilerde ters mi gider? Kişilik belirler. */
export function goesBad(state, k, o, who, who2) {
  const key = `${k}.${o}`;
  switch (key) {
    case 'shy.tell': return has(who2, 'introvert') || has(who2, 'grumpy') || !readyForLove(state, who, who2);
    case 'shy.table': return has(who2, 'socialButterfly');
    case 'night.quiet': return has(who2, 'grumpy');
    case 'night.move': return getFriendship(state, who, who2) >= R.friend;
    case 'tired.rest': return has(who, 'ambitious');
    case 'lonely.host': return has(who, 'introvert');
    case 'path.own': return has(who2, 'grumpy') || has(who2, 'ambitious');
    case 'path.family': return has(who, 'ambitious') || has(who, 'grumpy');
    case 'crowded.move': return has(who, 'introvert') || who.lifeStage === 'elder';
    case 'pup.keep': return has(who2, 'grumpy') || has(who, 'sleepyhead');
    case 'pup.forest': return !has(who, 'natureLover') && who.quirk !== 'natureEnthusiast';
    case 'purse.tell': return has(who, 'introvert') || has(who, 'ambitious');
    case 'soup.a': return has(who2, 'ambitious') || has(who2, 'grumpy');
    case 'soup.b': return has(who, 'ambitious') || has(who, 'grumpy');
    case 'soup.both': return has(who, 'ambitious') || has(who2, 'ambitious');
    case 'retired.tales': return has(who, 'introvert');
    case 'retired.garden': return !has(who, 'natureLover') && who.quirk !== 'natureEnthusiast';
    default: return false;
  }
}

/** Seçeneğin açık olup olmadığı: { ok, reason }. */
function gate(state, cur, opt) {
  const who = byId(state, cur.w);
  const no = (reason) => ({ ok: false, reason });
  switch (opt.requires) {
    case 'helper': return helperFor(state, who) ? { ok: true } : no(TROUBLE_TEXT.noHelper);
    case 'slot': return jobFor(state, who) ? { ok: true } : no(TROUBLE_TEXT.noSlot);
    case 'enroll': return pathOf(state, who) ? { ok: true } : no(TROUBLE_TEXT.noEnroll);
    case 'family': return pathOf(state, who)?.family ? { ok: true } : no(TROUBLE_TEXT.noEnroll);
    case 'bed': {
      if (cur.k === 'night') return homeFor(state, homeOf(state, who), 1, [byId(state, cur.w2)?.homeId]) ? { ok: true } : no(TROUBLE_TEXT.noBed);
      return homeFor(state, homeOf(state, who), moversOf(state, who).length) ? { ok: true } : no(TROUBLE_TEXT.noBed);
    }
    default: return { ok: true };
  }
}

/** Karar penceresinin tanımı: derdi olan kendi ağzından, öteki taraf bir cümle; seçeneklerde ipucu. */
export function windowDef(state, cur, petName = null) {
  const def = TROUBLES[cur?.k];
  if (!def) return null;
  const who = byId(state, cur.w);
  const who2 = byId(state, cur.w2);
  if (!who) return null;
  const vars = varsFor(state, cur, petName);
  const text = fillVars(def.text, vars);
  const say = fillVars(lineFor(def.say, who), vars);
  if (!text || !say) return null;
  const other = def.other && who2 ? fillVars(lineFor(def.other, who2), vars) : null;
  const options = def.opts.map((o) => {
    const bad = goesBad(state, cur.k, o.id, who, who2);
    const hint = Array.isArray(o.hint) ? o.hint[bad ? 0 : 1] : o.hint;
    const g = gate(state, cur, o);
    const alone = o.noYoung && !hasYoung(state) ? o.noYoung : null; // kasabada genç yok: komşularla
    const label = fillVars(alone?.label ?? o.label, vars) ?? o.label;
    const soon = cur.k === 'shy' && o.id === 'tell' && who2 && !readyForLove(state, who, who2);
    const result = alone?.ok ?? (soon ? o.soon : bad ? o.bad ?? o.ok : o.ok);
    return {
      id: o.id, label, detail: fillVars(hint, vars) ?? '', default: Boolean(o.default), cost: o.cost, bad,
      ok: g.ok, reason: g.reason ?? null, result: fillVars(result, vars) ?? '', effect: effectOf({ who: bad ? 0 : 2 }),
    };
  });
  const views = [{ id: who.id, t: say }, ...(other ? [{ id: who2.id, t: other }] : [])];
  return { id: cur.k, title: def.name, icon: def.icon, text, options, views };
}

/** Sakin kendi çözerse: kısa kart metni. */
export function selfText(state, cur, petName = null) {
  return fillVars(TROUBLES[cur.k].selfText, varsFor(state, cur, petName));
}
