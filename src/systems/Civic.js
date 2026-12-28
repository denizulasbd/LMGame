// (37.0) Halk ve Krallık penceresi ve üst çubuğun SAF özet hesapları.
// Durum değiştirmez, olay yaymaz, DOM bilmez; yalnızca systems/ ve data/ içe aktarır (ui/ içe aktarmaz).
import { BUILDINGS } from '../data/buildings.js';
import { TOWN_BUFFS } from '../data/town.js';
import { LATE_GAME } from '../data/lateGame.js';
import { REVOLT } from '../data/citizens.js';
import { NEEDS, NEED_KEYS } from '../data/characters.js';
import { DISCONTENT } from '../data/loyalty.js';
import { RENOWN_DRIFT } from '../data/renown.js';
import { CIVIC_UI, CIVIC_TEXT, PULSE_ARROWS, PULSE_ARROW_TEXT, RENOWN_ARROWS } from '../data/civic.js';
import { townHappiness, happinessOf, happinessLevel, townHappinessBonus, activeBuffs, welfareBreakdown } from './TownStatus.js';
import { lateGameActive, missingLuxuries, lateExpectation } from './LateGame.js';
import { trustValue, trustLevel, isRioter } from './Citizens.js';
import { engineOn } from './Engines.js';
import { renownLevelOf } from './Renown.js';
import { pulseStats, pulseFace, pulseDirection, topReasons } from './Loyalty.js';
import { taxRateOf } from './Crown.js';
import { securityCard } from './Security.js';
import { WELFARE } from '../data/welfare.js'; // (51)

/** İşlev gören Belediye Konağı; yoksa meydan havuzu; ikisi de yoksa null. */
export function hallOf(state) {
  return state.buildings.find((x) => x.functional && BUILDINGS[x.type].civic)
    ?? state.buildings.find((x) => x.functional && x.type === 'fountain')
    ?? null;
}

/** İşlev gören Belediye Konağı; yoksa null. */
export function townHallOf(state) {
  return state.buildings.find((x) => x.functional && BUILDINGS[x.type]?.civic) ?? null;
}

/** Küsuratlı puanları tam sayıya yuvarlar; toplam, toplamın yuvarlanmışına eşit kalır (en büyük küsurat önce). */
function roundParts(parts, total) {
  const out = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.floor(v + 1e-9)]));
  const order = Object.keys(parts).sort((a, b) => parts[b] - Math.floor(parts[b] + 1e-9) - (parts[a] - Math.floor(parts[a] + 1e-9)));
  let left = total - Object.values(out).reduce((a, b) => a + b, 0);
  for (const k of order) if (left > 0) { out[k] += 1; left -= 1; }
  return out;
}

/** (51) Halkın gönlünün nedenleri: Halkın Nabzı'nın son iki günündeki aynı yönlü en büyük nedenler. */
export function heartReasons(state, sign) {
  return topReasons(state.pulse?.reasons ?? [], state.time?.day ?? 1, Infinity)
    .filter((r) => Math.sign(r.points) === sign)
    .slice(0, WELFARE.reasons)
    .map((r) => r.name);
}

/** (51) Dökümün satırları (tam sayı puanlar): toplamları ekranda gösterilen refahtır. */
export function welfarePoints(state) {
  const { value, parts, capped } = welfareBreakdown(state);
  const points = roundParts(parts, Math.round(value));
  return { value: Math.round(value), points, capped, heartCauses: points.heart ? heartReasons(state, Math.sign(points.heart)) : [] };
}

/** Refahın "Neyden oluşuyor?" dökümü (saf veri). */
export function welfareReasons(state) {
  const people = state.characters;
  const avg = people.length ? Math.round(people.reduce((sum, c) => sum + happinessOf(c), 0) / people.length) : 0;
  const bonus = Math.round(townHappinessBonus(state) * 10) / 10;
  const aestheticPct = state.landscape?.percent ?? 0;
  const aestheticScore = Math.round(state.landscape?.score ?? 0);
  const late = lateGameActive(state);
  const missing = late ? missingLuxuries(state).map((k) => ({ key: k, name: LATE_GAME.luxuries[k].name })) : [];
  const missingLoss = missing.length * LATE_GAME.perMissing;
  const exp = lateExpectation(state); // (40.3)
  const buffs = activeBuffs(state)
    .filter((b) => TOWN_BUFFS[b.key]?.happiness)
    .map((b) => ({ key: b.key, name: b.name, happiness: TOWN_BUFFS[b.key].happiness }));
  return { ...welfarePoints(state), avg, bonus, aestheticPct, aestheticScore, missing, missingLoss, bonusMult: exp.multiplier, expectationCauses: exp.causes, expectationHints: exp.hints ?? [], buffs }; // (43.1) hints: Kasaba'da eksiğin tek cümlesi
}

/** Dört kartın (Refah, Halkın Nabzı, Yönetim Güveni, Krallık İtibarı) ortak görüntü modeli. */
export function civicSummary(state, discontent = null) {
  // 1. Refah
  const happiness = Math.round(townHappiness(state));
  const hapLevel = happinessLevel(happiness);
  const welfareCard = {
    key: 'welfare',
    name: CIVIC_TEXT.cards.welfare.name,
    icon: CIVIC_UI.welfareIcon,
    value: happiness,
    valueText: `%${happiness}`,
    statusText: hapLevel.name,
    status: hapLevel.key, // good | ok | bad
    arrow: '',
    arrowDir: 'flat',
    barPct: happiness,
    off: false,
    hidden: false,
  };

  // 2. Halkın Nabzı
  const pulseOn = engineOn('discontent');
  let pulseCard;
  if (!pulseOn) {
    pulseCard = {
      key: 'pulse',
      name: CIVIC_TEXT.cards.pulse.name,
      icon: DISCONTENT.faces.calm.icon,
      value: 0,
      valueText: CIVIC_TEXT.pulse.offStatus,
      statusText: '',
      status: 'off',
      arrow: '',
      arrowDir: 'flat',
      barPct: 0,
      off: true,
      hidden: false,
    };
  } else {
    let p;
    if (discontent) {
      p = discontent.summary();
    } else {
      const st = pulseStats(state);
      const face = pulseFace(st.avg);
      const ref = state.pulse?.daily?.at(-1);
      p = {
        avg: st.avg,
        face,
        name: DISCONTENT.faces[face].name,
        icon: DISCONTENT.faces[face].icon,
        dir: pulseDirection(st.avg, ref),
      };
    }
    const pulseStatus = p.face === 'angry' ? 'bad' : p.face === 'grumbling' ? 'warn' : p.face === 'pleased' || p.face === 'grateful' ? 'good' : 'ok';
    pulseCard = {
      key: 'pulse',
      name: CIVIC_TEXT.cards.pulse.name,
      icon: p.icon,
      value: Math.round(p.avg),
      valueText: p.name,
      statusText: PULSE_ARROW_TEXT[p.dir],
      status: pulseStatus,
      face: p.face,
      arrow: PULSE_ARROWS[p.dir],
      arrowDir: p.dir,
      barPct: Math.max(0, Math.min(100, (p.avg + 100) / 2)),
      off: false,
      hidden: false,
    };
  }

  // 3. Yönetim Güveni
  const trust = Math.round(trustValue(state));
  const revolt = Boolean(state.trust?.revolt);
  const tl = trustLevel(trust);
  const trustStatus = revolt || trust < REVOLT.critical ? 'danger' : trust < CIVIC_UI.trustWarnBelow ? 'warn' : tl.key === 'good' ? 'good' : 'ok';
  const trustCard = {
    key: 'trust',
    name: CIVIC_TEXT.cards.trust.name,
    icon: revolt ? 'torch' : 'trust',
    value: trust,
    valueText: `%${trust}`,
    statusText: revolt ? CIVIC_TEXT.trust.revoltCard : tl.name,
    status: trustStatus,
    arrow: '',
    arrowDir: 'flat',
    barPct: trust,
    markPct: REVOLT.critical,
    revolt,
    off: false,
    hidden: false,
  };

  // 4. Krallık İtibarı
  const repRaw = state.crown?.reputation ?? 50;
  const repVal = Math.round(repRaw);
  const repLevel = renownLevelOf(repRaw);
  const day = state.time?.day ?? 1;
  const prev = (state.history ?? []).find((h) => h.day === day - 1 && Number.isFinite(h.reputation));
  const ref = prev ? prev.reputation : state.renown?.drift?.from;
  const d = Number.isFinite(ref) ? repRaw - ref : 0;
  const repDir = d >= 1 ? 'up' : d <= -1 ? 'down' : 'flat';
  const repStatus = repLevel.key === 'favored' || repLevel.key === 'good' ? 'good' : repLevel.key === 'ok' ? 'ok' : 'bad';
  const renownCard = {
    key: 'renown',
    name: CIVIC_TEXT.cards.renown.name,
    icon: 'crown',
    value: repVal,
    valueText: `%${repVal}`,
    statusText: repLevel.name,
    status: repStatus,
    arrow: RENOWN_ARROWS[repDir],
    arrowDir: repDir,
    barPct: repVal,
    off: false,
    hidden: !engineOn('renown'),
    minDay: RENOWN_DRIFT.minDay,
  };

  // 5. Sakinler (liste bölümü; çubuğu yoktur)
  const people = (state.characters ?? []).filter((c) => !c.visitor);
  const attentionCount = people.filter((c) => residentAttention(state, c)).length;
  const residentsCard = {
    key: 'residents',
    name: CIVIC_TEXT.cards.residents.name,
    icon: CIVIC_UI.windowIcon,
    value: people.length,
    valueText: `${people.length} kişi`,
    statusText: attentionCount > 0 ? `${attentionCount} dikkat` : '',
    status: attentionCount > 0 ? 'warn' : 'ok',
    arrow: '',
    arrowDir: 'flat',
    barPct: 0,
    noBar: true,
    off: false,
    hidden: false,
  };

  // 6. Belediye (iç vergi, Krallık fermanı ve Belediye Konağı; çubuğu yoktur)
  const taxRate = taxRateOf(state);
  const taxStatus = state.tax?.rate === 'heavy' ? 'bad' : state.tax?.rate === 'exempt' ? 'good' : 'ok';
  const crownUrgent = state.crown?.notice ? 'Tahsildar' : state.crown?.decree ? 'Ferman' : '';
  const hallCard = {
    key: 'hall',
    name: CIVIC_TEXT.cards.hall.name,
    icon: CIVIC_UI.hallIcon,
    value: taxRate.percent,
    valueText: `${taxRate.short} · %${taxRate.percent}`,
    statusText: crownUrgent,
    status: crownUrgent && taxStatus === 'ok' ? 'warn' : taxStatus,
    arrow: '',
    arrowDir: 'flat',
    barPct: 0,
    noBar: true,
    off: false,
    hidden: false,
  };

  return [welfareCard, pulseCard, trustCard, renownCard, residentsCard, hallCard, securityCard(state, CIVIC_TEXT.cards.security.name)]; // (47.2)
}

/**
 * Bir sakinin dikkat gerektirip gerektirmediğini öncelik sırasıyla döndürür:
 * 1 isyancı > 2 hasta > 3 yaralı > 4 kritik ihtiyaç (<25) > 5 açık dilekçe > 6 yasta.
 * Hiçbiri yoksa null.
 */
export function residentAttention(state, c) {
  if (!c) return null;
  const A = CIVIC_TEXT.residents.attention;
  if (isRioter(state, c)) return { key: 'rioter', ...A.rioter };
  if (c.illness) return { key: 'ill', ...A.ill };
  if (c.isInjured) return { key: 'injured', ...A.injured };
  let lowKey = null;
  let lowVal = Infinity;
  for (const k of NEED_KEYS) {
    const v = c.needs?.[k] ?? 100;
    if (v < lowVal) {
      lowVal = v;
      lowKey = k;
    }
  }
  if (lowKey && lowVal < CIVIC_UI.criticalNeedBelow) {
    return {
      key: 'need',
      name: A.need.name(NEEDS[lowKey].name),
      icon: A.need.iconFor(lowKey),
      rank: A.need.rank,
    };
  }
  if (state.petitions?.list?.some((p) => p.characterId === c.id)) {
    return { key: 'petition', ...A.petition };
  }
  if ((c.moodlets ?? []).some((m) => m.key === 'mourning')) {
    return { key: 'mourning', ...A.mourning };
  }
  return null;
}
