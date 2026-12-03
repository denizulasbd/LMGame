// (38.0) Sakin Kartı için saf görüntü hesapları.
// Durum değiştirmez, olay yaymaz, DOM bilmez; yalnızca data/ ve systems/ içe aktarır.
import { CARD_TEXT } from '../data/cardUi.js';
import { SATISFACTION } from '../data/wants.js';
import { LIFE_STAGES } from '../data/lifeStages.js';
import { satisfactionTier } from './Wants.js';
import { daysToNextAge } from './LifeStages.js';
import { daysToBirthday } from './Rites.js';

/**
 * Yaşam doyumu kademesinin gerçek etkilerinden tek cümlelik oyuncu hükmü türetir.
 * @param {string} name Sakin adı
 * @param {number|object} satisfactionOrTier Yaşam doyumu değeri ya da kademe nesnesi
 */
export function satisfactionVerdict(name, satisfactionOrTier) {
  const tier =
    typeof satisfactionOrTier === 'object' && satisfactionOrTier
      ? satisfactionOrTier
      : satisfactionTier(satisfactionOrTier);
  const resolved = SATISFACTION.tiers.find((t) => t.key === tier.key) ?? tier;
  const eff = resolved.effects ?? {};
  const parts = [];
  const T = CARD_TEXT.inner;
  if (Number.isFinite(eff.workMul) && eff.workMul !== 1) {
    const p = Math.round(Math.abs(eff.workMul - 1) * 100);
    parts.push(eff.workMul < 1 ? T.verdictWorkSlow(p) : T.verdictWorkFast(p));
  }
  if (Number.isFinite(eff.joyRateMul) && eff.joyRateMul !== 1) {
    const p = Math.round(Math.abs(eff.joyRateMul - 1) * 100);
    parts.push(eff.joyRateMul > 1 ? T.verdictJoyFast(p) : T.verdictJoySlow(p));
  }
  if (Number.isFinite(eff.quarrelMul) && eff.quarrelMul !== 1) {
    const p = Math.round(Math.abs(eff.quarrelMul - 1) * 100);
    parts.push(eff.quarrelMul > 1 ? T.verdictQuarrelHigh(p) : T.verdictQuarrelLow(p));
  }
  if (Number.isFinite(eff.xpMul) && eff.xpMul !== 1) {
    const p = Math.round(Math.abs(eff.xpMul - 1) * 100);
    parts.push(eff.xpMul > 1 ? T.verdictXpFast(p) : T.verdictXpSlow(p));
  }
  const phrase = T.verdictTiers[resolved.key] ?? resolved.name.toLocaleLowerCase('tr');
  if (!parts.length) return T.verdictBalanced(name, phrase);
  return T.verdictEffects(name, phrase, parts);
}

/** Yaşam evresi rozeti ve yaş satırı için saf özet. */
export function stageSummary(character) {
  const key = LIFE_STAGES[character.lifeStage] ? character.lifeStage : character.isChild ? 'child' : 'adult';
  const stage = LIFE_STAGES[key];
  const note =
    key === 'elder'
      ? character.retired
        ? 'Emekli · ağır işlerden muaf'
        : 'Gönüllü usta · kasabada çalışan el az'
      : key === 'youth'
        ? 'Çevik ve hevesli'
        : null;
  const title = `${stage.description} Bir sonraki doğum gününe ${daysToBirthday(character)} gün var.`;
  const ageTip = `Sakinler her mevsim bir yaş alır. Bir sonraki yaşa ${daysToNextAge(character.ageInDays)} gün var.`;
  return { key, stage, note, title, ageTip };
}
