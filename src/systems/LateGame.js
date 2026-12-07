// (28.4) Geç Oyun Beklentisi'nin saf hesapları (durum değiştirmez). Sayılar data/lateGame.js'te.
//   lateGameActive(state)      : kasaba Gelişmiş Şehir (seviye 4) ya da Altın Çağ'da mı
//   lateDecayMultiplier(state) : Keyif / Sosyallik azalma çarpanı (aktifken 1,3; değilse 1)
//   luxuryChecks(state)        : { sherbet, cloth, hotMeal } kalemleri şu an karşılanıyor mu
//   lateDiscontent(state)      : refahtan düşen puan (eksik lüks sayısı x perMissing; aktif değilse 0)
import { LATE_GAME, LATE_GAME_KEYS, LATE_GAME_TEXT } from '../data/lateGame.js';
import { isGoldenAge } from './GoldenAge.js';
import { dietVariety } from './Diet.js'; // (40.3)

export function lateGameActive(state) {
  return (state.town?.tier ?? 1) >= LATE_GAME.minTier || isGoldenAge(state);
}

/** Keyif ve Sosyallik ihtiyaçlarının azalma çarpanı. */
export function lateDecayMultiplier(state) {
  return lateGameActive(state) ? LATE_GAME.decay : 1;
}

export function luxuryChecks(state) {
  const inns = state.buildings.filter((b) => b.type === 'inn' && b.functional);
  return {
    sherbet: (state.resources.sherbet ?? 0) >= 1 || inns.some((b) => (b.sherbet ?? 0) >= 1),
    cloth: (state.resources.cloth ?? 0) >= 1 || state.characters.some((c) => (c.inventory ?? []).some((s) => s.kind === 'garment' && s.qty > 0)),
    hotMeal: inns.some((b) => (b.meals ?? 0) >= 1),
  };
}

export function missingLuxuries(state) {
  const checks = luxuryChecks(state);
  return LATE_GAME_KEYS.filter((k) => !checks[k]);
}

export function lateDiscontent(state) {
  return lateGameActive(state) ? missingLuxuries(state).length * LATE_GAME.perMissing : 0;
}

/**
 * (40.3) Yükselen Beklenti: Gelişmiş Şehir / Altın Çağ'da Sofra Çeşidi < 3 veya Han/Giysi akışı
 * aksarsa kalıcı refah bonuslarının katkısı geçici olarak azalır (alt sınır 0,5; akış düzelince 1).
 */
export function lateExpectation(state) {
  if (!lateGameActive(state)) return townExpectation(state);
  const exp = LATE_GAME.expectation;
  const causes = [];
  let mult = 1;
  if (dietVariety(state) < exp.minDiet) {
    mult *= exp.dietFactor;
    causes.push(exp.dietLabel);
  }
  const checks = luxuryChecks(state);
  if (!checks.cloth || !checks.hotMeal) {
    mult *= exp.flowFactor;
    causes.push(exp.flowLabel);
  }
  return { multiplier: Math.max(exp.minMultiplier, mult), causes };
}

/**
 * (43.1) Kasaba'da (kademe 3) hafif Yükselen Beklenti: Han/Giysi akışı (kumaş ya da handa sıcak yemek) aksarsa kalıcı refah
 * bonusları data/lateGame.js -> townExpectation.flowFactor ile kısılır (alt sınır minMultiplier). Sofra aranmaz; -6'lık
 * eksik lüks puanı yoktur. Dönüş: { multiplier, causes, hints } (hints: eksik olanın tek cümlesi).
 */
export function townExpectation(state) {
  const te = LATE_GAME.townExpectation;
  if ((state.town?.tier ?? 1) !== te.tier) return { multiplier: 1, causes: [], hints: [] };
  const checks = luxuryChecks(state);
  const hints = [];
  if (!checks.cloth) hints.push(LATE_GAME_TEXT.townHint.cloth);
  if (!checks.hotMeal) hints.push(LATE_GAME_TEXT.townHint.hotMeal);
  if (!hints.length) return { multiplier: 1, causes: [], hints: [] };
  return { multiplier: Math.max(te.minMultiplier, te.flowFactor), causes: [LATE_GAME.expectation.flowLabel], hints };
}

export function lateBonusMultiplier(state) {
  return lateExpectation(state).multiplier;
}
