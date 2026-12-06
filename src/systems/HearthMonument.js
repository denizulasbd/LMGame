// (45.2, Bölüm 5) Ocak Çeşmesi için saf kurallar ve hesaplar (durum değiştirmez, döngüsüz modül).
import { BUILDINGS } from '../data/buildings.js';
import { HEARTH_MONUMENT, HEARTH_MONUMENT_TEXT } from '../data/hearthMonument.js';
import { TOWN_TIERS } from '../data/town.js';

/** Kasabada (taşıma şantiyesi hariç) mevcut Ocak Çeşmeleri. */
export function monumentsInTown(state, { functionalOnly = false } = {}) {
  return (state?.buildings ?? []).filter(
    (b) => b.type === 'hearthMonument' && (b.moveFor === null || b.moveFor === undefined) && (!functionalOnly || (!b.underConstruction && b.condition !== 'ruined'))
  );
}

/** Dikilecek sıradaki Ocak Çeşmesi bedeli (ilkinde baseCost, sonrakilerde her anıtta 1,5 katı). */
export function monumentCost(state, existingCount = null) {
  const n = existingCount ?? monumentsInTown(state).length;
  const factor = Math.pow(HEARTH_MONUMENT.costStep, n);
  const out = {};
  for (const [res, amt] of Object.entries(HEARTH_MONUMENT.baseCost)) {
    out[res] = Math.round(amt * factor);
  }
  return out;
}

/** Bir ocağın ulaştığı en yüksek kuşak (yaşayan sakinler ve ata arşivi dahil). */
export function hearthMaxGen(state, hearthId) {
  if (hearthId === null || hearthId === undefined) return 0;
  let maxGen = 0;
  for (const c of state?.characters ?? []) {
    if (!c.role && c.familyId === hearthId) {
      const g = c.generation ?? 1;
      if (g > maxGen) maxGen = g;
    }
  }
  for (const a of Object.values(state?.lineage?.ancestors ?? {})) {
    if (a?.familyId === hearthId) {
      const g = a.generation ?? 1;
      if (g > maxGen) maxGen = g;
    }
  }
  return maxGen;
}

/** Bu ocak adına dikilmiş (veya şantiyesi kurulmuş) Ocak Çeşmesi varsa döndürür. */
export function monumentOfHearth(state, hearthId, { functionalOnly = false } = {}) {
  if (hearthId === null || hearthId === undefined) return null;
  return monumentsInTown(state, { functionalOnly }).find((b) => b.hearthId === hearthId) ?? null;
}

/** Gelişmiş Şehir koşulunun ötesinde çeşme dikilebilecek (3.+ kuşak, yaşayan ferdi olan, henüz anıtı olmayan) ocaklar. */
export function eligibleHearths(state) {
  const families = state?.lineage?.families ?? {};
  const out = [];
  for (const [key, fam] of Object.entries(families)) {
    const id = Number(key);
    if (!fam || !Number.isFinite(id)) continue;
    const livingCount = (state?.characters ?? []).filter((c) => !c.role && c.familyId === id).length;
    if (livingCount <= 0) continue;
    const maxGen = hearthMaxGen(state, id);
    if (maxGen < HEARTH_MONUMENT.minGen) continue;
    if (monumentOfHearth(state, id)) continue;
    out.push({ id, name: fam.name, maxGen, livingCount });
  }
  out.sort((a, b) => b.maxGen - a.maxGen || b.livingCount - a.livingCount || a.id - b.id);
  return out;
}

function anyGen3Hearth(state) {
  const families = state?.lineage?.families ?? {};
  for (const [key, fam] of Object.entries(families)) {
    const id = Number(key);
    if (!fam || !Number.isFinite(id)) continue;
    const livingCount = (state?.characters ?? []).filter((c) => !c.role && c.familyId === id).length;
    if (livingCount > 0 && hearthMaxGen(state, id) >= HEARTH_MONUMENT.minGen) return true;
  }
  return false;
}

/** Konumdan bağımsız kilit nedeni (seviye / 3. kuşak ocak / tüm ocakların dikilmiş olması / seçili ocak) ya da null. */
export function monumentBlock(state, hearthId = null) {
  if ((state?.town?.tier ?? 1) < HEARTH_MONUMENT.minTier) {
    return `${TOWN_TIERS[HEARTH_MONUMENT.minTier - 1].name} seviyesine ulaşınca açılır`;
  }
  if (hearthId !== null && hearthId !== undefined) {
    if (monumentOfHearth(state, hearthId)) return HEARTH_MONUMENT_TEXT.hearthAlready;
    if (!eligibleHearths(state).some((h) => h.id === hearthId)) return HEARTH_MONUMENT_TEXT.hearthIneligible;
    return null;
  }
  if (!anyGen3Hearth(state)) return HEARTH_MONUMENT_TEXT.needGen3;
  if (eligibleHearths(state).length === 0) return HEARTH_MONUMENT_TEXT.allBuilt;
  return null;
}

/** Bir Ocak Çeşmesi'nin nearRadius (6 karo) yakınındaki işleyen evler. */
export function nearbyHomesOfMonument(state, monument) {
  if (!monument || monument.underConstruction || monument.condition === 'ruined') return [];
  const mSize = BUILDINGS.hearthMonument?.size ?? { w: 2, h: 2 };
  const mx = monument.tileX + mSize.w / 2;
  const my = monument.tileY + mSize.h / 2;
  const r = HEARTH_MONUMENT.nearRadius;
  return (state?.buildings ?? []).filter((b) => {
    if (b.underConstruction || b.condition === 'ruined' || (b.moveFor !== null && b.moveFor !== undefined)) return false;
    const def = BUILDINGS[b.type];
    const cap = b.capacity ?? def?.capacity ?? 0;
    if (cap <= 0) return false;
    const s = def?.size ?? { w: 2, h: 2 };
    const bx = b.tileX + s.w / 2;
    const by = b.tileY + s.h / 2;
    return Math.hypot(bx - mx, by - my) <= r;
  });
}

/** Tamamlanmış Ocak Çeşmeleri'nin yakındaki evlere verdiği küçük kalıcı refah katkısı (en çok +1,5). */
export function monumentWelfareBonus(state) {
  const monuments = monumentsInTown(state, { functionalOnly: true });
  if (monuments.length === 0) return 0;
  const homeIds = new Set();
  for (const m of monuments) {
    for (const h of nearbyHomesOfMonument(state, m)) homeIds.add(h.id);
  }
  return Math.min(HEARTH_MONUMENT.maxWelfareBonus, homeIds.size * HEARTH_MONUMENT.welfarePerHome);
}
