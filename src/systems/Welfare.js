// (51) Refahın saf hesabı: sayılar data/welfare.js'te; durumu toplayan TownStatus.welfareBreakdown'dır.
//   heartPoints(loyalty)   : sadakat ortalamasından puan (Sakin ve üstünde düşüş yok)
//   softTop(raw, needs)    : %85'in üstünü giderek zorlaştırır (azalmayan, en çok 100); zirveyi ihtiyaç ortalaması açar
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

export function softTop(raw, needs, T = WELFARE.top) {
  if (raw <= T.from) return raw;
  const open = clamp((needs - T.needsFrom) / (T.needsFull - T.needsFrom), 0, 1) ** T.curve;
  return T.from + (100 - T.from) * open * (1 - Math.exp(-(raw - T.from) / T.scale));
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
  const eased = softTop(raw, needs);
  const change = points > 0 ? Math.min(points, 100 - eased) : -Math.min(-points, Math.max(0, eased - WELFARE.heart.floor));
  const mixed = old + (eased + change - old) * share;
  const value = Math.max(0, mixed - late);
  const heart = share * change;
  const lateLoss = value - mixed;
  return { value, parts: { needs, beauty, bonus, golden, heart, top: mixed - raw - heart, late: lateLoss } };
}
