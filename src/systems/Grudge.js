// (47.1) Atışma Hafızası: SAF hesaplar ve ilişki kaydındaki `feud` listesinin tek yazıcısı. Sayılar data/grudge.js'te.
import { GRUDGE, GRUDGE_TEXT } from '../data/grudge.js';

const DAY = 1440;
const at = (list, n) => list[Math.min(n, list.length - 1)];

/** Çiftin hatırladığı atışmalar (dakikalar; eskiden yeniye). */
export function feudOf(a, b, now) {
  const list = a?.relationships?.[b?.id]?.feud;
  if (!list?.length) return EMPTY;
  const from = now - GRUDGE.windowDays * DAY;
  return list[0] > from ? list : list.filter((t) => t > from);
}
const EMPTY = Object.freeze([]);

export const feudCount = (a, b, now) => feudOf(a, b, now).length;

/** Atışmayı iki yöne yazar (ilişki kayıtları açılmış olmalı). Hatırlanan atışma sayısını döndürür. */
export function rememberQuarrel(a, b, now) {
  const list = [...feudOf(a, b, now), Math.round(now)].slice(-GRUDGE.keep);
  for (const [x, y] of [[a, b], [b, a]]) if (x.relationships?.[y.id]) x.relationships[y.id].feud = [...list];
  return list.length;
}

/** Kayıttan gelen listeyi temizler (geçersizse null). */
export function sanitizeFeud(raw) {
  if (!Array.isArray(raw)) return null;
  const list = raw.filter((t) => Number.isFinite(t) && t >= 0).map(Math.round).sort((x, y) => x - y).slice(-GRUDGE.keep);
  return list.length ? list : null;
}

function temper(c) {
  let m = 1;
  for (const t of c.traits ?? []) m *= GRUDGE.coolTraits[t] ?? 1;
  return m;
}

/** Bu çiftin öfkesi kaç dakikada soğur (hatırlanan atışma sayısı n ile uzar). */
export function coolMinutes(a, b, n, wants = false) {
  const h = GRUDGE.coolHours * Math.max(temper(a), temper(b)) * (1 + GRUDGE.coolPerQuarrel * Math.max(0, n - 1)) * (wants ? GRUDGE.wantCool : 1);
  return Math.min(GRUDGE.coolMaxHours, h) * 60;
}

/** Çift hâlâ öfkeli mi (barışmaya hazır değil)? */
export function stillAngry(a, b, now, wants = false) {
  const list = feudOf(a, b, now);
  return list.length > 0 && now - list[list.length - 1] < coolMinutes(a, b, list.length, wants);
}

export const reconcileScore = (n) => at(GRUDGE.resetTo, n);
export const peaceFactor = (n) => at(GRUDGE.peace, n);
export const gainFactor = (n) => at(GRUDGE.gain, n);
export const lossFactor = (n) => at(GRUDGE.loss, n);

/** Çift Dost ('friend') / En İyi Arkadaş ('bestFriend') basamağına çıkabilir mi: kimyası el vermeli, araları uzun süre sakin geçmeli. */
export function canStepUp(a, b, level, chemistry, now) {
  if (chemistry <= (level === 'bestFriend' ? GRUDGE.bestFriendAbove : GRUDGE.friendAbove)) return false;
  const list = feudOf(a, b, now);
  return !list.length || (list.length <= GRUDGE.friendMaxRecent && now - list[list.length - 1] >= GRUDGE.friendCalmDays * DAY);
}

/** Sakin panelinin ipucu (atışma hatırlanmıyorsa null). */
export function feudHint(a, b, now) {
  const n = feudCount(a, b, now);
  if (!n) return null;
  const rest = stillAngry(a, b, now) ? 'cooling' : n > GRUDGE.friendMaxRecent ? 'distant' : 'healing';
  return GRUDGE_TEXT.coolingTitle.replace('{days}', GRUDGE.windowDays).replace('{n}', n).replace('{rest}', GRUDGE_TEXT.rests[rest]);
}
