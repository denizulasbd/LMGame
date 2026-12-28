// (51) Refahın saf hesabı: sayılar data/welfare.js'te; durumu toplayan TownStatus.welfareBreakdown'dır.
//   heartPoints(loyalty)   : sadakat ortalamasından puan (Sakin ve üstünde düşüş yok)
//   softTop(raw)           : %85'in üstünü giderek zorlaştırır (azalmayan, en çok 100)
//   settleShare(state)     : eski kayıtta yeni payın bugüne dek yerine oturan kısmı (0-1)
//   composeWelfare(...)    : { value, parts } — parts'ın toplamı her zaman value'dur
import { WELFARE } from '../data/welfare.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function heartPoints(loyalty, H = WELFARE.heart) {
  const v = clamp(Number(loyalty) || 0, -100, 100);
  if (v > 0) return H.maxGain * Math.min(1, v / H.gainAt);
  if (v >= H.calmAt) return 0;
  return -H.maxLoss * ((H.calmAt - v) / (H.calmAt + 100)) ** H.lossCurve;
}

export function softTop(raw, T = WELFARE.top) {
  if (raw <= T.from) return raw;
  const left = Math.max(0, 1 - (raw - T.from) / (T.full - T.from));
  return 100 - (100 - T.from) * left ** T.curve;
}

/** state.town.heartAt: yeni payın tümüyle yerine oturduğu oyun dakikası (yeni oyunda 0; eski kayıtta yükleme anı + settleMinutes). */
export function settleShare(state) {
  const at = state.town?.heartAt;
  if (!Number.isFinite(at)) return 1;
  return clamp(1 - (at - (state.totalMinutes ?? 0)) / WELFARE.settleMinutes, 0, 1);
}

/**
 * needs: sakinlerin ihtiyaç ortalaması · beauty: güzelliğin puanı · bonus: yapı ve olay bonusları · golden: Altın Çağ çarpanının puanı ·
 * loyalty: yetişkinlerin sadakat ortalaması · late: eksik lüks puanı (kırpmadan SONRA düşer) · share: settleShare.
 */
export function composeWelfare({ needs, beauty = 0, bonus = 0, golden = 0, loyalty = 0, late = 0, share = 1 }) {
  const raw = needs + beauty + bonus + golden;
  const old = Math.min(100, raw); // 50'ye kadarki kural: düz kırpma
  const points = heartPoints(loyalty);
  const eased = softTop(raw + Math.max(0, points));
  const drop = Math.min(Math.max(0, -points), Math.max(0, eased - WELFARE.heart.floor));
  const mixed = old + (eased - drop - old) * share;
  const value = Math.max(0, mixed - late);
  const heart = share * (points > 0 ? points : -drop);
  const lateLoss = value - mixed;
  return { value, parts: { needs, beauty, bonus, golden, heart, top: mixed - raw - heart, late: lateLoss } };
}
