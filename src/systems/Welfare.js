// (51) Refahın saf hesabı: sayılar data/welfare.js'te; durumu toplayan TownStatus.welfareBreakdown'dır.
//   heartPoints(loyalty)   : sadakat ortalamasından puan (Sakin ve üstünde düşüş yok)
//   softTop(raw, needs)    : %85'in üstünü giderek zorlaştırır (azalmayan, en çok 100); zirveyi ihtiyaç ortalaması açar
//   supportCap(needs)      : bonusların refahı ihtiyaç ortalamasının en çok kaç puan üstüne çıkarabileceği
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

export function supportCap(needs, S = WELFARE.support) {
  return Math.max(S.min, S.max - Math.max(0, S.fullFrom - needs) * S.shrink);
}

/** state.town.heartAt: yeni payın tümüyle yerine oturduğu oyun dakikası (yeni oyunda 0; eski kayıtta yükleme anı + settleMinutes). */
export function settleShare(state) {
  const at = state.town?.heartAt;
  if (!Number.isFinite(at)) return 1;
  return clamp(1 - (at - (state.totalMinutes ?? 0)) / WELFARE.settleMinutes, 0, 1);
}

/**
 * needs: sakinlerin ihtiyaç ortalaması · beauty: güzelliğin puanı · bonus: yapı ve olay bonusları · golden: Altın Çağ çarpanının puanı ·
 * Güzellik, bonus ve Altın Çağ toplamı supportCap'i aşarsa parts.bonus yalnızca sayılan kısımdır (beauty ve golden onun içinde, capped: true).
 * loyalty: yetişkinlerin sadakat ortalaması · late: eksik lüks puanı (kırpmadan SONRA düşer) · share: settleShare.
 */
export function composeWelfare({ needs, beauty = 0, bonus = 0, golden = 0, loyalty = 0, late = 0, share = 1 }) {
  const extra = beauty + bonus + golden;
  const raw = needs + extra;
  const cap = supportCap(needs);
  const capped = extra > cap;
  const counted = capped ? cap : extra;
  const old = Math.min(100, raw); // 50'ye kadarki kural: düz kırpma
  const points = heartPoints(loyalty);
  const eased = Math.min(needs + counted, softTop(raw, needs));
  const change = points > 0 ? Math.min(points, 100 - eased) : -Math.min(-points, Math.max(0, eased - WELFARE.heart.floor));
  const mixed = old + (eased + change - old) * share;
  const value = Math.max(0, mixed - late);
  const heart = share * change;
  const lateLoss = value - mixed;
  const support = capped ? { beauty: 0, bonus: counted, golden: 0 } : { beauty, bonus, golden };
  return { value, capped, parts: { needs, ...support, heart, top: mixed - needs - counted - heart, late: lateLoss } };
}
