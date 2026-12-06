// (30.4b, ENGINES.midgame) Orta oyun karar olaylarının SAF yardımcıları: kişili olayların hedef seçimi, metin yer tutucuları ve
// seçenek açıklamaları. Hiçbiri zar çekmez; eşitlikte küçük kimlik kazanır. Durum değiştiren kısım DilemmaSystem'dedir.
import { SKILL_KEYS } from '../data/skills.js';
import { COST_SCALE } from '../data/dilemmas.js';
import { RESOURCES } from '../data/resources.js';
import { HEIRLOOMS } from '../data/heirloom.js';
import { skillLevel } from './SkillSystem.js';
import { getFriendship } from './RelationshipSystem.js';
import { hasTag } from './Chemistry.js';

/** Olaya konu olabilecek yetişkin: çocuk, rolsüz (tüccar...), seferde ya da yolda olmayan. */
export const isAdultResident = (c) => !c.isChild && !c.role && !c.away && !c.emigrating;

const totalXp = (c) => SKILL_KEYS.reduce((a, s) => a + (c.skills?.[s] ?? 0), 0);
const bestLevel = (c) => SKILL_KEYS.reduce((m, s) => Math.max(m, skillLevel(c, s).level), 0);

/** Şehirden teklif gelen: Usta (3. seviye) bir çalışan; en çok toplam deneyimli, eşitlikte küçük kimlik. */
export function pickMaster(state) {
  const list = state.characters.filter((c) => isAdultResident(c) && !c.newcomer && bestLevel(c) >= 3);
  list.sort((a, b) => totalXp(b) - totalXp(a) || a.id - b.id);
  return list[0] ?? null;
}

/** Husumetli çift: ilişkisi en kötü (≤ maxScore) iki yetişkin; who = küçük kimlik. */
export function pickFeud(state, maxScore = -10) {
  const adults = state.characters.filter(isAdultResident).sort((a, b) => a.id - b.id);
  let best = null;
  for (let i = 0; i < adults.length; i++) {
    for (let j = i + 1; j < adults.length; j++) {
      const score = getFriendship(state, adults[i], adults[j]);
      if (score <= maxScore && (!best || score < best.score)) best = { score, a: adults[i], b: adults[j] };
    }
  }
  return best ? { who: best.a, who2: best.b } : null;
}

/** En küçük çocuk (gün cinsinden yaşı en küçük; eşitlikte küçük kimlik). */
export function pickSmallestChild(state) {
  const alive = (id) => state.characters.some((x) => x.id === id);
  const all = state.characters.filter((c) => c.isChild && !c.away && !c.emigrating);
  // ebeveyni hayatta olan çocuk önce (olayın etkisi ebeveynlere yöneliktir)
  const kids = all.some((c) => c.parentIds?.some(alive)) ? all.filter((c) => c.parentIds?.some(alive)) : all;
  kids.sort((a, b) => (a.ageInDays ?? 0) - (b.ageInDays ?? 0) || a.id - b.id);
  return kids[0] ?? null;
}

const famNameOf = (state, fid, fallback = 'Kasaba Ocağı') => state.lineage?.families?.[fid]?.name ?? fallback;

function pickExiledAncestor(state, seenSet) {
  const adults = state.characters.filter(isAdultResident).sort((a, b) => a.id - b.id);
  if (!adults.length) return null;
  const exiles = Object.values(state.lineage?.ancestors ?? {})
    .filter((a) => a && a.neden === 'sürgün')
    .sort((a, b) => (a.day ?? 0) - (b.day ?? 0) || a.id - b.id);
  for (const anc of exiles) {
    const subjectKey = `exiled_return:${anc.id}`;
    if (seenSet?.has(subjectKey)) continue;
    const who = adults.find((c) => c.familyId === anc.familyId) ?? adults[0];
    return { who, who2: null, subjectKey, names: { who: who.name, ancestor: anc.name, hearth: famNameOf(state, anc.familyId) } };
  }
  return null;
}

function pickDeceasedMasterPupil(state, seenSet) {
  const livingIds = new Set(state.characters.filter((c) => !c.role).map((c) => c.id));
  const ancestors = state.lineage?.ancestors ?? {};
  const adults = state.characters.filter(isAdultResident).sort((a, b) => a.id - b.id);
  for (const c of adults) {
    const fm = c.formerMaster;
    if (!fm?.name) continue;
    const dead = (fm.id !== null && fm.id !== undefined && !livingIds.has(fm.id)) || Boolean(ancestors[fm.id]);
    if (!dead) continue;
    const subjectKey = `master_legacy:${fm.id ?? c.id}`;
    if (seenSet?.has(subjectKey)) continue;
    return { who: c, who2: null, subjectKey, names: { who: c.name, ancestor: fm.name, hearth: famNameOf(state, c.familyId) } };
  }
  const deadAncs = Object.values(ancestors)
    .filter((a) => a && a.neden === 'vefat')
    .sort((a, b) => (a.day ?? 0) - (b.day ?? 0) || a.id - b.id);
  for (const anc of deadAncs) {
    const subjectKey = `master_legacy:${anc.id}`;
    if (seenSet?.has(subjectKey)) continue;
    const who = adults.find((c) => c.familyId === anc.familyId) ?? adults.find((c) => bestLevel(c) >= 1) ?? adults[0];
    if (!who) continue;
    return { who, who2: null, subjectKey, names: { who: who.name, ancestor: anc.name, hearth: famNameOf(state, who.familyId) } };
  }
  return null;
}

function pickHeirloomDescendant(state, seenSet) {
  const holders = state.characters
    .filter((c) => !c.isChild && !c.role && !c.away && !c.emigrating)
    .map((c) => ({ c, slot: (c.inventory ?? []).find((s) => s && HEIRLOOMS[s.kind]) }))
    .filter((x) => Boolean(x.slot))
    .sort((a, b) => (b.c.generation ?? 1) - (a.c.generation ?? 1) || a.c.id - b.c.id);
  for (const { c, slot } of holders) {
    const subjectKey = `heirloom_sale:${c.id}`;
    if (seenSet?.has(subjectKey)) continue;
    const itemName = slot.name ?? HEIRLOOMS[slot.kind]?.noun ?? 'yadigâr';
    return { who: c, who2: null, subjectKey, names: { who: c.name, hearth: famNameOf(state, c.familyId), ancestor: itemName } };
  }
  return null;
}

function pickFeudChildren(state, seenSet) {
  const residents = state.characters.filter((c) => !c.role && !c.away && !c.emigrating).sort((a, b) => a.id - b.id);
  const adults = residents.filter((c) => !c.isChild);
  const youths = residents.filter((c) => c.isChild || (c.generation ?? 1) >= 2);
  const candidates = youths.length >= 2 ? youths : residents;
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const x = candidates[i];
      const y = candidates[j];
      if (x.familyId === y.familyId || getFriendship(state, x, y) < 5) continue;
      const elderOf = (kid) => {
        const pids = new Set([...(kid.parentIds ?? []), ...(kid.parents ?? [])]);
        return adults.find((a) => a !== kid && pids.has(a.id)) ?? adults.find((a) => a !== kid && a.familyId === kid.familyId) ?? null;
      };
      const p1 = elderOf(x);
      const p2 = elderOf(y);
      if (!p1 || !p2 || p1 === p2 || p1 === y || p2 === x) continue;
      const feud = getFriendship(state, p1, p2) <= -10 || hasTag(p1, p2.id, 'resentful') || hasTag(p2, p1.id, 'resentful');
      if (!feud) continue;
      const a = p1.id < p2.id ? p1 : p2;
      const b = p1.id < p2.id ? p2 : p1;
      const subjectKey = `feud_children:${a.id}-${b.id}`;
      if (seenSet?.has(subjectKey)) continue;
      return { who: a, who2: b, subjectKey, names: { who: a.name, who2: b.name, kid: x.name, kid2: y.name } };
    }
  }
  return null;
}

function pickFirstWedding(state, seenSet) {
  const day = state.time?.day ?? 1;
  const adults = state.characters.filter(isAdultResident).sort((a, b) => a.id - b.id);
  const byId = new Map(adults.map((c) => [c.id, c]));
  const couples = [];
  for (const a of adults) {
    if (!a.married || a.partnerId === null || a.partnerId <= a.id) continue;
    const b = byId.get(a.partnerId);
    if (!b || !b.married || b.partnerId !== a.id) continue;
    const wed = a.weddingDay ?? (Number.isFinite(a.marriedAt) ? Math.floor(a.marriedAt / 1440) + 1 : 1);
    if (day - wed < 14) continue;
    couples.push({ a, b, wed });
  }
  couples.sort((x, y) => x.wed - y.wed || x.a.id - y.a.id);
  for (const { a, b } of couples) {
    const subjectKey = `wedding_anniversary:${a.id}-${b.id}`;
    if (seenSet?.has(subjectKey)) continue;
    return { who: a, who2: b, subjectKey, names: { who: a.name, who2: b.name, hearth: famNameOf(state, a.familyId) } };
  }
  return null;
}

function pickShrinkingFounderHearth(state, seenSet) {
  const families = Object.entries(state.lineage?.families ?? {}).sort((a, b) => Number(a[0]) - Number(b[0]));
  const ancestors = Object.values(state.lineage?.ancestors ?? {});
  for (const [fidStr, fam] of families) {
    const fid = Number(fidStr);
    if ((Number(fam?.since) || 1) > 15) continue;
    const members = state.characters.filter((c) => !c.role && !c.away && !c.emigrating && c.familyId === fid);
    if (members.length !== 1 || members[0].isChild) continue;
    const hasHistory = members[0].id !== fam.founderId || members[0].lifeStage === 'elder' || ancestors.some((a) => a?.familyId === fid);
    if (!hasHistory) continue;
    const subjectKey = `founder_hearth_quiet:${fid}`;
    if (seenSet?.has(subjectKey)) continue;
    return { who: members[0], who2: null, subjectKey, names: { who: members[0].name, hearth: fam.name, ancestor: fam.founderName ?? 'Kurucular' } };
  }
  return null;
}

function pickMultiGenHearth(state, seenSet) {
  const families = Object.entries(state.lineage?.families ?? {}).sort((a, b) => Number(a[0]) - Number(b[0]));
  const matches = [];
  for (const [fidStr, fam] of families) {
    const fid = Number(fidStr);
    const members = state.characters.filter((c) => !c.role && !c.away && !c.emigrating && c.familyId === fid);
    if (members.length < 2) continue;
    const gens = members.map((m) => m.generation ?? 1);
    const maxGen = Math.max(...gens);
    if (maxGen < 2 || new Set(gens).size < 2) continue;
    const subjectKey = `three_gen_gathering:${fid}`;
    if (seenSet?.has(subjectKey)) continue;
    const byOld = [...members].sort((a, b) => (a.generation ?? 1) - (b.generation ?? 1) || (b.ageInDays ?? 0) - (a.ageInDays ?? 0) || a.id - b.id);
    const byYoung = [...members].sort((a, b) => (b.generation ?? 1) - (a.generation ?? 1) || (a.ageInDays ?? 0) - (b.ageInDays ?? 0) || a.id - b.id);
    const who = byOld[0];
    const who2 = byYoung.find((m) => m !== who) ?? null;
    if (!who || !who2) continue;
    matches.push({ maxGen, fid, who, who2, subjectKey, names: { who: who.name, who2: who2.name, hearth: fam.name } });
  }
  matches.sort((a, b) => b.maxGen - a.maxGen || a.fid - b.fid);
  if (!matches.length) return null;
  const { who, who2, subjectKey, names } = matches[0];
  return { who, who2, subjectKey, names };
}

/** Hedef kuralı -> { who, who2, subjectKey?, names? } (kural karşılanmıyorsa null). */
export function pickTargets(state, rule, seenSet = null) {
  if (rule === 'master') {
    const who = pickMaster(state);
    return who ? { who, who2: null } : null;
  }
  if (rule === 'feud') return pickFeud(state);
  if (rule === 'smallestChild') {
    const who = pickSmallestChild(state);
    return who ? { who, who2: null } : null;
  }
  if (rule === 'exiledAncestor') return pickExiledAncestor(state, seenSet);
  if (rule === 'deceasedMasterPupil') return pickDeceasedMasterPupil(state, seenSet);
  if (rule === 'heirloomDescendant') return pickHeirloomDescendant(state, seenSet);
  if (rule === 'feudChildren') return pickFeudChildren(state, seenSet);
  if (rule === 'firstWedding') return pickFirstWedding(state, seenSet);
  if (rule === 'shrinkingFounderHearth') return pickShrinkingFounderHearth(state, seenSet);
  if (rule === 'multiGenHearth') return pickMultiGenHearth(state, seenSet);
  return null;
}

/** {who} / {who2} / {hearth} / {ancestor} / {kid} / {kid2} yer tutucularını doldurur. */
export function fillNames(text, names = {}) {
  return String(text ?? '')
    .replaceAll('{who2}', names.who2 ?? 'biri')
    .replaceAll('{who}', names.who ?? 'biri')
    .replaceAll('{hearth}', names.hearth ?? 'eski ocak')
    .replaceAll('{ancestor}', names.ancestor ?? 'eski bir usta')
    .replaceAll('{kid2}', names.kid2 ?? 'diğer genç')
    .replaceAll('{kid}', names.kid ?? 'bir genç');
}

const sign = (n) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);
const resName = (r) => (RESOURCES[r]?.name ?? r).toLocaleLowerCase('tr');
const SCOPE = { all: 'herkes', target: '{who}', target2: '{who2}', both: '{who} ve {who2}', friendsOfTarget: '{who}\'ın dostları', parentsOfTarget: 'ebeveynler', elders: 'yaşlılar' };
const SCOPE_PLAIN = { friendsOfTarget: 'dostları', parentsOfTarget: 'ebeveynler' };

/** Etkiyi { cost: [...], gain: [...] } parçalarına açar (olumsuz parçalar bedel sayılır). Metinler yer tutucusuz (isimler doldurulmuş). */
export function effectPieces(effect = {}, names = {}) {
  const out = [];
  const put = (text, value) => out.push({ text: fillNames(text, names), value });
  const who = (k) => fillNames(SCOPE[k] ?? k, names);
  if (effect.gold) put(`altın ${sign(effect.gold)}`, effect.gold);
  for (const [r, v] of Object.entries(effect.resources ?? {})) put(`${resName(r)} ${sign(v)}`, v);
  for (const [k, v] of Object.entries(effect.loyalty ?? {})) {
    if (k === 'lowest') put(`en düşük sadakatli ${v[0]} sakin sadakat ${sign(v[1])}`, v[1]);
    else if (k === 'friendsOfTarget') put(`${names.who ?? 'biri'} dostları sadakat ${sign(v)}`, v);
    else put(`${who(k)} sadakat ${sign(v)}`, v);
  }
  if (effect.trust) put(`güven ${sign(effect.trust)}`, effect.trust);
  for (const [k, v] of Object.entries(effect.satisfaction ?? {})) put(`${who(k)} doyum ${sign(v)}`, v);
  if (effect.fun) put(`herkes keyif ${sign(effect.fun)}`, effect.fun);
  if (effect.energy) put(`herkes enerji ${sign(effect.energy)}`, effect.energy);
  if (effect.reputation) put(`krallık itibarı ${sign(effect.reputation)}`, effect.reputation);
  if (effect.relation?.pair) put(`ilişki ${sign(effect.relation.pair)}`, effect.relation.pair);
  if (effect.tag) put(`${fillNames(SCOPE[effect.tag.from] ?? '', names)} kırgın olur`, -1);
  if (effect.moodlet) put('ruh hali etkisi', effect.moodlet.key === 'shaken' ? -1 : 1);
  if (effect.sick) put(`${effect.sick} sakin hastalanır`, -1);
  if (effect.quarantine) put(`${effect.quarantine} gün ticaret ve göç yok`, -1);
  if (effect.leave) put(`${names.who ?? 'biri'} ayrılır`, -1);
  return out;
}

/** Seçeneğin görünür bedeli var mı? (cost ya da olumsuz bir etki parçası) */
export function hasVisibleCost(option) {
  if (Object.keys(option.cost ?? {}).length) return true;
  return effectPieces(option.effect ?? {}, {}).some((p) => p.value < 0);
}

/** "Bedel: altın 60 · Etki: {who} sadakat +15" biçiminde, sadakat etkisi dahil yazılı açıklama. */
export function describeOption(option, names = {}) {
  const costs = Object.entries(option.cost ?? {}).map(([r, v]) => `${resName(r)} ${v}`);
  const pieces = effectPieces(option.effect ?? {}, names);
  const bad = [...costs, ...pieces.filter((p) => p.value < 0).map((p) => p.text)];
  const good = pieces.filter((p) => p.value >= 0).map((p) => p.text);
  const parts = [];
  parts.push(`Bedel: ${bad.length ? bad.join(', ') : '—'}`);
  if (good.length) parts.push(`Etki: ${good.join(', ')}`);
  return parts.join(' · ');
}

/** (30.6) Kasaba seviyesine göre ölçek (1 = yazılı sayı). */
export const costScaleFor = (tier) => COST_SCALE.byTier[Math.max(1, Math.min(4, tier || 1))] ?? 1;

const scaleNum = (v, k) => Math.max(1, Math.round(v * k));

/**
 * (30.6) Seçeneğin kasaba seviyesine göre ölçeklenmiş kopyası: cost'taki altın / erzak ve etkideki altın / erzak EKSİLTMELERİ
 * (resources: { food: -35 }) ölçeklenir; kazançlar, odun / taş bedelleri ve ötesi aynen kalır. Girdiyi değiştirmez.
 */
export function scaledOption(option, tier) {
  const k = costScaleFor(tier);
  if (k === 1) return option;
  const cost = {};
  for (const [r, v] of Object.entries(option.cost ?? {})) cost[r] = COST_SCALE.resources.includes(r) ? scaleNum(v, k) : v;
  const out = { ...option, cost };
  if (option.effect?.resources) {
    const resources = {};
    for (const [r, v] of Object.entries(option.effect.resources)) resources[r] = v < 0 && COST_SCALE.resources.includes(r) ? -scaleNum(-v, k) : v;
    out.effect = { ...option.effect, resources };
  }
  return out;
}
