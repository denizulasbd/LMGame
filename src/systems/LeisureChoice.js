// (36.2, NPC-08) Kişiliğe ve kurala bağlı boş zaman / davet / flört kararları.
// Saf hesaplar: durum değiştirmez, olay yaymaz, rastgele sayı üreteci (rng) kullanmaz.
// Sayılar src/data/social.js (DATING, LEISURE_CHOICE) ve src/data/characters.js (TRAITS -> c.profile.leisure) içindedir.
import { DATING, LEISURE_CHOICE } from '../data/social.js';

const PHI = 0.6180339887498949; // düşük tutarsızlıklı sıra (2+ yer arasında ağırlığa orantılı ve tekdüze olmayan dönüş)

function clampRange(value, [lo, hi]) {
  return Math.max(lo, Math.min(hi, value));
}

function hasTrait(c, key) {
  return Array.isArray(c?.traits) && c.traits.includes(key);
}

/**
 * Şanssız, ağırlık payına bağlı sıra seçimi (Bresenham / Beatty dizisi).
 * - share = 0.5 iken her iki ardışık kararda iki seçenek sırayla döner; eşitlikte başlangıç sırası kimlikten (id % 2).
 * - share = 0.75 iken 10 kararda 7-8 kez true, 2-3 kez false döner (kişilik baskın, ama tekdüze değil).
 */
export function pickByShare(share, step = 0, id = 0) {
  const k = Math.max(0, Math.floor(Number(step) || 0));
  const p = Math.max(0, Math.min(1, Number(share) || 0));
  if (p <= 0) return false;
  if (p >= 1) return true;
  const phase = Math.abs(Math.floor(Number(id) || 0)) % 2 === 0 ? 0.5 : 0;
  return Math.floor((k + 1) * p + phase) > Math.floor(k * p + phase);
}

/**
 * 1. Çardağa davet (Brain.planSocial): sevgili/eş müsaitse her zaman çardak; değilse çiçek/doğa eğilimi,
 * içine dönük/sosyal kişilik ve davet edilecek dostla ilişki puanından çardak payı hesaplanır.
 */
export function chooseGazeboInvite(c, { hasAvailableLover = false, partnerScore = 0, step = 0 } = {}) {
  if (hasAvailableLover) return true;
  const cfg = LEISURE_CHOICE.gazebo;
  const flowers = c?.profile?.leisure?.flowers ?? 1;
  const gazeboW =
    flowers *
    (hasTrait(c, 'introvert') ? cfg.introvertMul : 1) *
    (c?.profile?.elder ? cfg.elderMul : 1) *
    (partnerScore >= cfg.closeBondScore ? cfg.closeBondMul : 1);
  const otherW =
    cfg.otherBase *
    (hasTrait(c, 'socialButterfly') ? cfg.socialOtherMul : 1) *
    (hasTrait(c, 'introvert') ? cfg.introvertOtherMul : 1);
  const share = clampRange(gazeboW / (gazeboW + otherW), cfg.shareRange);
  return pickByShare(share, step, c?.id ?? 0);
}

/**
 * 2. Müzisyen yeri (Brain.planMusic): han mı meydan havuzu mu?
 * Sosyal/neşeli ve han eğilimli sakinler hanı, içine dönük ve doğa sever sakinler meydan havuzunu daha sık seçer;
 * eşitlikte iki yer arasında sırayla döner.
 */
export function chooseMusicVenue(c, { hasInn = true, hasFountain = true, step = 0 } = {}) {
  if (!hasInn && !hasFountain) return null;
  if (!hasFountain) return 'inn';
  if (!hasInn) return 'fountain';
  const cfg = LEISURE_CHOICE.music;
  const innW =
    (c?.profile?.leisure?.inn ?? 1.5) *
    (hasTrait(c, 'socialButterfly') ? cfg.socialInnMul : 1) *
    (hasTrait(c, 'cheerful') ? cfg.cheerfulInnMul : 1) *
    (hasTrait(c, 'introvert') ? cfg.introvertInnMul : 1);
  const fountainW =
    cfg.fountainBase *
    (hasTrait(c, 'introvert') ? cfg.introvertFountainMul : 1) *
    (hasTrait(c, 'natureLover') ? cfg.natureFountainMul : 1);
  const innShare = clampRange(innW / (innW + fountainW), cfg.shareRange);
  return pickByShare(innShare, step, c?.id ?? 0) ? 'inn' : 'fountain';
}

/**
 * 3. Manzara yeri (Brain.planViewpoint): ağaç gölgesi mi nehir kenarı mı?
 * Sakinin profile.leisure.river (nehir) ve profile.leisure.bench (gölgede oturma) ağırlıklarına göre pay hesaplanır;
 * Doğa Sever ağırlıkla nehri, Uykucu ağaç gölgesini seçer, iki yer arasında döner.
 */
export function chooseViewpoint(c, { hasTree = true, hasRiver = true, step = 0 } = {}) {
  if (!hasTree && !hasRiver) return null;
  if (!hasRiver) return 'tree';
  if (!hasTree) return 'river';
  const cfg = LEISURE_CHOICE.viewpoint;
  const riverW = c?.profile?.leisure?.river ?? 1;
  const treeW = c?.profile?.leisure?.bench ?? 1;
  const treeShare = clampRange(treeW / (treeW + riverW), cfg.shareRange);
  return pickByShare(treeShare, step, c?.id ?? 0) ? 'tree' : 'river';
}

/** Kişiliğe bağlı randevu bekleme süresi (oyun dakikası): içine kapanık daha seyrek, sosyal daha sık. */
export function dateCooldownMinutes(c) {
  let mul = 1;
  for (const t of c?.traits ?? []) if (DATING.traitCooldown[t]) mul *= DATING.traitCooldown[t];
  return Math.round(DATING.cooldownMinutes * mul);
}

/**
 * 4. Flört kararı (Brain.planDate): bekleme süresi, ilişki puanı, sevgililik durumu ve kişilik çarpanlarıyla
 * şanssız deterministik karar.
 */
export function shouldPlanDate(c, { isPartner = false, score = 0, now = 0, step = 0 } = {}) {
  if (c?.lastDateAt !== null && c?.lastDateAt !== undefined && now - c.lastDateAt < dateCooldownMinutes(c)) return false;
  let rate = isPartner ? DATING.partnerRate : DATING.baseRate;
  const span = Math.max(1, 100 - DATING.crushScore);
  rate += Math.max(0, Math.min(1, (score - DATING.crushScore) / span)) * DATING.scoreBonus;
  for (const t of c?.traits ?? []) if (DATING.traitRate[t]) rate *= DATING.traitRate[t];
  rate = clampRange(rate, DATING.rateRange);
  return pickByShare(rate, step, c?.id ?? 0);
}

/** Randevu yeri (çardak / han / yan yana bank): kişilik ağırlıklarıyla şanssız döngüsel seçim. */
export function chooseDateVenue(c, availableVenues, step = 0) {
  if (!Array.isArray(availableVenues) || availableVenues.length === 0) return null;
  if (availableVenues.length === 1) return availableVenues[0];
  const weightOf = (v) => {
    const base = DATING.venues[v] ?? 1;
    if (v === 'gazebo') return base * (c?.profile?.leisure?.flowers ?? 1);
    if (v === 'inn') return base * ((c?.profile?.leisure?.inn ?? 1.5) / 1.5) * (hasTrait(c, 'socialButterfly') ? 1.4 : 1);
    if (v === 'bench') return base * (c?.profile?.leisure?.bench ?? 1);
    return base;
  };
  const weighted = availableVenues.map((v) => [v, Math.max(0.1, weightOf(v))]);
  const total = weighted.reduce((sum, [, w]) => sum + w, 0);
  const k = Math.max(0, Math.floor(Number(step) || 0));
  const idOffset = (Math.abs(Math.floor(Number(c?.id) || 0)) % 7) / 7;
  let cursor = (((k * PHI + idOffset) % 1) + 1) % 1 * total;
  for (const [v, w] of weighted) {
    cursor -= w;
    if (cursor < 0) return v;
  }
  return weighted[weighted.length - 1][0];
}
