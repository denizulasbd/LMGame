// (25.4) Aile Kütüğü'nün saf yardımcıları: soy verisinin kurulması ve temizlenmesi, kuşak adı, birinci derece kan bağı denetimi,
// ocak reisi ve kayıttaki sayaçlar. Durum değiştirmez (yalnızca kurulum yardımcıları sakinin soy alanlarını yazar), rastgelelik yoktur.
import { GENERATION_NAMES, familyName, LINEAGE_UNLOCK } from '../data/lineage.js';
import { SKILLS, SKILL_KEYS, ACTIVITY_SKILLS } from '../data/skills.js';
import { PROFESSIONS } from '../data/apprenticeship.js';
import { BUILDINGS } from '../data/buildings.js';

/** (45.2) Sakinin (ya da ata kaydının) baskın meslek becerisi (yoksa null). */
export function dominantSkillOf(state, c) {
  if (!c) return null;
  if (typeof c.skill === 'string' && SKILLS[c.skill]) return c.skill;
  if (c.apprenticeship?.profession && PROFESSIONS[c.apprenticeship.profession]) return PROFESSIONS[c.apprenticeship.profession].skill;
  if (c.grandmasterProfession && PROFESSIONS[c.grandmasterProfession]) return PROFESSIONS[c.grandmasterProfession].skill;
  let best = null;
  let bestXp = 0;
  for (const k of SKILL_KEYS) {
    const xp = c.skills?.[k] ?? 0;
    if (xp > bestXp) {
      bestXp = xp;
      best = k;
    }
  }
  if (best) return best;
  if (c.workplaceId !== null && c.workplaceId !== undefined) {
    const b = state?.buildings?.find((x) => x.id === c.workplaceId);
    const sk = ACTIVITY_SKILLS[BUILDINGS[b?.type]?.workActivity];
    if (sk) return sk;
  }
  return null;
}

/** (45.1) Yeni Yuva ve aile yadigârı Altın Çağ yerine Kasaba (kademe 3) ile açılır. */
export function lineageUnlocked(state) {
  return (state?.town?.tier ?? 1) >= LINEAGE_UNLOCK.minTier || Boolean(state?.goldenAge?.since);
}

/** Birinci derece kan bağı: ebeveyn-çocuk ya da en az bir ortak ebeveyni olan kardeşler (doğum kaydıyla; ebeveyn köyden ayrılsa da). */
export function closeKin(a, b) {
  if (!a || !b || a === b) return false;
  const pa = new Set([...(a.parents ?? []), ...(a.parentIds ?? [])]);
  const pb = new Set([...(b.parents ?? []), ...(b.parentIds ?? [])]);
  if (pa.has(b.id) || pb.has(a.id)) return true;
  for (const id of pa) if (pb.has(id)) return true;
  return false;
}

/** Kartta kuşak adı. */
export function generationName(state, c) {
  const g = c.generation ?? 1;
  if (g <= 1) return (state.chronicle?.founders ?? []).some((f) => f.id === c.id) ? GENERATION_NAMES.founder : GENERATION_NAMES.settler;
  return g === 2 ? GENERATION_NAMES.second : GENERATION_NAMES.later(g);
}

/** Kayıttaki kütük: ocaklar { id: { name, founderId, founderName, since } }, sıradaki ocak kimliği, ocak reisleri, sayaçlar. */
export function emptyLineage() {
  return { nextFamilyId: 1, families: {}, heads: {}, newHomes: 0, extended: 0, petitions: 0, handovers: 0, gen2Weddings: 0 };
}

export function restoreLineage(data) {
  const out = emptyLineage();
  if (!data || typeof data !== 'object') return out;
  out.nextFamilyId = Math.max(1, Math.floor(Number(data.nextFamilyId) || 1));
  for (const [id, f] of Object.entries(data.families ?? {})) {
    if (!Number.isFinite(Number(id)) || !f || typeof f.name !== 'string') continue;
    out.families[id] = { name: f.name, founderId: Number.isFinite(f.founderId) ? f.founderId : null, founderName: typeof f.founderName === 'string' ? f.founderName : null, since: Number.isFinite(f.since) ? f.since : 1 };
    out.nextFamilyId = Math.max(out.nextFamilyId, Number(id) + 1);
  }
  for (const [home, head] of Object.entries(data.heads ?? {})) if (Number.isFinite(Number(home)) && Number.isFinite(head)) out.heads[home] = head;
  for (const key of ['newHomes', 'extended', 'petitions', 'handovers', 'gen2Weddings']) out[key] = Math.max(0, Math.floor(Number(data[key]) || 0));
  // (45.1) isteğe bağlı ata özeti arşivi: yalnızca varsa eklenir (eski kayıtlarla uyumlu)
  if (data.ancestors && typeof data.ancestors === 'object' && !Array.isArray(data.ancestors)) {
    const ancestors = {};
    for (const [key, raw] of Object.entries(data.ancestors)) {
      const id = Number(raw?.id ?? key);
      if (!Number.isInteger(id) || id <= 0 || typeof raw?.name !== 'string' || !raw.name) continue;
      const neden = raw.neden === 'sürgün' || raw.reason === 'exile' ? 'sürgün' : 'vefat';
      const skill = typeof raw.skill === 'string' && SKILLS[raw.skill] ? raw.skill : null;
      ancestors[id] = {
        id,
        name: raw.name.slice(0, 40),
        generation: Math.max(1, Math.floor(Number(raw.generation) || 1)),
        parents: Array.isArray(raw.parents) ? raw.parents.filter((p) => Number.isInteger(p) && p > 0 && p !== id).slice(0, 2) : [],
        familyId: Number.isFinite(raw.familyId) ? raw.familyId : null,
        day: Math.max(1, Math.floor(Number(raw.day) || 1)),
        neden,
        ...(skill ? { skill } : {}),
      };
    }
    if (Object.keys(ancestors).length > 0) out.ancestors = ancestors;
  }
  return out;
}

/** (45.1, 45.2) Vefat ya da sürgünde kısa ata özetini (ve varsa ana mesleğini) state.lineage.ancestors içine kaydeder. */
export function recordAncestor(lineage, c, day, neden = 'vefat') {
  if (!lineage || !c || c.role || !Number.isInteger(c.id)) return null;
  lineage.ancestors ??= {};
  const skill = dominantSkillOf(null, c);
  const entry = {
    id: c.id,
    name: String(c.name ?? '').slice(0, 40),
    generation: Math.max(1, Math.floor(Number(c.generation) || 1)),
    parents: [...new Set([...(c.parents ?? []), ...(c.parentIds ?? [])])].filter((p) => Number.isInteger(p) && p > 0 && p !== c.id).slice(0, 2),
    familyId: Number.isFinite(c.familyId) ? c.familyId : null,
    day: Math.max(1, Math.floor(Number(day) || 1)),
    neden: neden === 'sürgün' ? 'sürgün' : 'vefat',
    ...(skill ? { skill } : {}),
  };
  lineage.ancestors[c.id] = entry;
  return entry;
}

/**
 * (45.1) Sakinin yaşayan ve ata arşivindeki ebeveyn / dede-nine listesini döndürür.
 * Ölü / sürgün ebeveyn hiçbir zaman yaşayan sayılmaz.
 */
export function familyTreeOf(state, c) {
  const byId = new Map((state.characters ?? []).map((x) => [x.id, x]));
  const ancestors = state.lineage?.ancestors ?? {};
  const parentIds = [...new Set([...(c.parents ?? []), ...(c.parentIds ?? [])])].filter((id) => id !== c.id);
  const livingParents = [];
  const ancestorParents = [];
  let unknownGone = 0;
  for (const id of parentIds) {
    const live = byId.get(id);
    if (live) livingParents.push(live);
    else if (ancestors[id]) ancestorParents.push(ancestors[id]);
    else unknownGone++;
  }
  const gpIds = new Set();
  for (const p of livingParents) for (const id of [...(p.parents ?? []), ...(p.parentIds ?? [])]) gpIds.add(id);
  for (const a of ancestorParents) for (const id of a.parents ?? []) gpIds.add(id);
  gpIds.delete(c.id);
  for (const id of parentIds) gpIds.delete(id);
  const livingGrandparents = [];
  const ancestorGrandparents = [];
  for (const id of gpIds) {
    const live = byId.get(id);
    if (live) livingGrandparents.push(live);
    else if (ancestors[id]) ancestorGrandparents.push(ancestors[id]);
  }
  return { livingParents, ancestorParents, livingGrandparents, ancestorGrandparents, unknownGone };
}

/** Yeni bir ocak açar (kurucu ya da ocaksız eski sakin için). Ocak kimliği. */
export function openFamily(lineage, founder, day) {
  const id = lineage.nextFamilyId++;
  lineage.families[id] = { name: familyName(founder.name), founderId: founder.id, founderName: founder.name, since: day };
  return id;
}

/**
 * Bütün sakinlerin soy verisini tamamlar ve tutarlı kılar (yüklemede ve yeni kasabada; deterministik, kimlik sırasıyla):
 *   parents: yoksa parentIds'ten; generation: ebeveyni kayıtlı olanlar ebeveyninin bir fazlası, yoksa 1 (Kurucu Kuşak);
 *   familyId: yoksa ilk ebeveyninin ocağı, o da yoksa kendi adına yeni bir ocak; children: ebeveyn kayıtlarından yeniden kurulur.
 */
export function rebuildLineage(state) {
  const lineage = state.lineage;
  const people = [...state.characters].sort((a, b) => a.id - b.id);
  const byId = new Map(people.map((c) => [c.id, c]));
  const ancestors = lineage.ancestors ?? {};
  const lookup = (id) => byId.get(id) ?? ancestors[id] ?? null;
  for (const c of people) {
    if (!Array.isArray(c.parents) || c.parents.length === 0) c.parents = [...(c.parentIds ?? [])];
  }
  // Kuşak: ebeveyni kasabada ya da ata arşivinde olanlar ebeveyninin bir fazlası (birkaç geçişle; döngü yok)
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (const c of people) {
      const ps = c.parents.map(lookup).filter(Boolean);
      const want = ps.length ? Math.max(...ps.map((p) => p.generation ?? 1)) + 1 : Number.isInteger(c.generation) && c.generation >= 1 ? c.generation : 1;
      if (c.generation !== want) {
        c.generation = want;
        changed = true;
      }
    }
    if (!changed) break;
  }
  // Ocak: kuşak sırasıyla (önce ebeveynler)
  for (const c of [...people].sort((a, b) => a.generation - b.generation || a.id - b.id)) {
    if (c.familyId !== null && c.familyId !== undefined && lineage.families[c.familyId]) continue;
    const first = c.parents.map(lookup).find((p) => p && lineage.families[p.familyId]);
    c.familyId = first ? first.familyId : openFamily(lineage, c, state.time?.day ?? 1);
  }
  for (const c of people) c.children = people.filter((o) => o.parents.includes(c.id)).map((o) => o.id);
  // Ocak reisi: var olmayan ev / sakin düşer
  const homes = new Set(state.buildings.filter((b) => b.capacity).map((b) => String(b.id)));
  for (const [home, head] of Object.entries(lineage.heads)) if (!homes.has(home) || !byId.has(head)) delete lineage.heads[home];
}

/** Evin ocak reisi: devredilmiş reis ya da evdeki en yaşlı yetişkin (eşitlikte küçük kimlik). */
export function headOf(state, home) {
  if (!home) return null;
  const set = state.lineage?.heads?.[home.id];
  const residents = state.characters.filter((c) => c.homeId === home.id && !c.role);
  if (set !== undefined) {
    const c = state.characters.find((x) => x.id === set); // devredilen reislik sembolik bir tapudur: reis başka evde yaşayabilir
    if (c) return c;
  }
  const adults = residents.filter((c) => !c.isChild);
  return adults.length ? adults.reduce((best, c) => (c.ageInDays > best.ageInDays || (c.ageInDays === best.ageInDays && c.id < best.id) ? c : best)) : null;
}

/** (27.2) Ocak Devri için aday: devredebilecek sakin mi (evli, çocuk / bilge değil, köyü terk etmiyor, ziyaretçi değil)? */
function canInherit(c, elder) {
  return Boolean(c) && c !== elder && !c.role && c.married && !c.isChild && c.lifeStage !== 'elder' && !c.emigrating;
}

/**
 * (27.2) Ocak reisliğinin mirasçısı: önce evli yetişkin / genç biyolojik evlat (aynı evde yaşayan önce, eşitlikte küçük kimlik);
 * evladı yoksa aynı evde bilgeyle birlikte yaşayan evli sakin (kuşağı büyük olan önce, sonra küçük kimlik; bilgenin eşi olmaz).
 * Kimse yoksa null. Saf; rastgelelik yok.
 */
export function chooseHearthHeir(state, elder, home) {
  if (!elder || !home) return null;
  const kids = (elder.children ?? [])
    .map((id) => state.characters.find((x) => x.id === id))
    .filter((c) => canInherit(c, elder))
    .sort((x, y) => (y.homeId === home.id) - (x.homeId === home.id) || x.id - y.id);
  if (kids.length) return kids[0];
  const mates = state.characters
    .filter((c) => c.homeId === home.id && canInherit(c, elder) && c.id !== elder.partnerId)
    .sort((x, y) => (y.generation ?? 1) - (x.generation ?? 1) || x.id - y.id);
  return mates[0] ?? null;
}

/**
 * (27.2) Bilgenin reisi olduğu evler: kendi evi (reisi oysa) ve kütükte (lineage.heads) reis göründüğü evler; kimlik sırasıyla,
 * tekrarsız.
 */
export function hearthsOf(state, elder) {
  if (!elder) return [];
  const ids = new Set();
  if (elder.homeId !== null && elder.homeId !== undefined) ids.add(elder.homeId);
  for (const [home, head] of Object.entries(state.lineage?.heads ?? {})) if (head === elder.id) ids.add(Number(home));
  return [...ids]
    .map((id) => state.buildings.find((b) => b.id === id))
    .filter((b) => b && b.capacity && headOf(state, b) === elder)
    .sort((a, b) => (a.id === elder.homeId ? -1 : b.id === elder.homeId ? 1 : a.id - b.id));
}

/** (45.2) Sakinin yaşayan / ata ebeveynlerinin ve ocak reisinin meslek becerileri ({ parentSkills: Set, headSkill }). */
export function familySkillsOf(state, c) {
  const parentSkills = new Set();
  if (!state || !c) return { parentSkills, headSkill: null };
  const byId = new Map((state.characters ?? []).map((x) => [x.id, x]));
  const ancestors = state.lineage?.ancestors ?? {};
  const pids = [...new Set([...(c.parents ?? []), ...(c.parentIds ?? [])])].filter((id) => id !== c.id);
  for (const pid of pids) {
    const p = byId.get(pid) ?? ancestors[pid] ?? null;
    const sk = dominantSkillOf(state, p);
    if (sk) parentSkills.add(sk);
  }
  const home = c.homeId !== null && c.homeId !== undefined ? state.buildings?.find((b) => b.id === c.homeId) : null;
  const head = home ? headOf(state, home) : null;
  let headSkill = head && head !== c ? dominantSkillOf(state, head) : null;
  if (!headSkill && (c.generation ?? 1) >= 2 && c.familyId !== null && c.familyId !== undefined) {
    const fam = state.lineage?.families?.[c.familyId];
    if (fam?.founderId && fam.founderId !== c.id) {
      headSkill = dominantSkillOf(state, byId.get(fam.founderId) ?? ancestors[fam.founderId] ?? null);
    }
  }
  return { parentSkills, headSkill };
}

/** (45.2) 2.+ kuşakta ebeveyn / ata ile aynı mesleği sürdürenler için aile mesleği özeti (yoksa null). */
export function familyTradeOf(state, c) {
  if (!state || !c || (c.generation ?? 1) < 2) return null;
  const mySkill = dominantSkillOf(state, c);
  if (!mySkill) return null;
  const byId = new Map((state.characters ?? []).map((x) => [x.id, x]));
  const ancestors = state.lineage?.ancestors ?? {};
  const lookup = (id) => byId.get(id) ?? ancestors[id] ?? null;
  const depthOf = (node, seen = new Set()) => {
    if (!node || seen.has(node.id)) return 0;
    seen.add(node.id);
    const pids = [...new Set([...(node.parents ?? []), ...(node.parentIds ?? [])])].filter((id) => id !== node.id);
    let best = 0;
    for (const pid of pids) {
      const p = lookup(pid);
      if (!p) continue;
      if (dominantSkillOf(state, p) === mySkill) best = Math.max(best, 1 + depthOf(p, new Set(seen)));
    }
    return best;
  };
  const depth = depthOf(c);
  if (depth < 1) return null;
  const profKey = [c.apprenticeship?.profession, c.grandmasterProfession].find((p) => p && PROFESSIONS[p]?.skill === mySkill);
  const title = profKey ? PROFESSIONS[profKey].master : SKILLS[mySkill]?.title ?? mySkill;
  return { skill: mySkill, title, generations: 1 + depth };
}
