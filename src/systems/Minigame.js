// (58.0) Şenlik oyunlarının SAF hesapları (durum değiştirmez, zar yok): hangi şenlikte hangi oyun, yarışma bitti mi, davet açık mı,
// oyuncu kime yardım edecek. Durumu değiştiren kısım MinigameSystem.js'te.
//
// Sonuç kaydı run.play (isteğe bağlı, FestivalScene.js temizler): { w: galibin kimliği, g: 0 hiç basmadı | 1 orta | 2 iyi,
//   n?: sayı (çiçek, isabet), s?: halatta kazanan taraf, h?: oyuncunun yardım ettiği kişi, m?: [birlikte oynayanlar] }
import { SCENES, SCENE_RULES, familyOf } from '../data/festivalScenes.js';
import { MINIGAME_GAMES } from '../data/minigame.js';
import { actAt, actSpans, pastOf } from './FestivalScene.js';

/** Bu sahnenin oyunu: 'flower' | ... | null (sıradan akşam şenliğinde oyun yok). */
export const gameKeyFor = (kind) => (SCENES[kind]?.big ? MINIGAME_GAMES[familyOf(kind)] ?? null : null);

export const contestIndex = (kind) => SCENES[kind]?.acts.findIndex((a) => a.contest) ?? -1;

const finishOf = (stage) => SCENE_RULES[stage]?.finish ?? 0.76;

/** Yarışmanın ilan edildiği (davetin kalktığı) dakika. */
export function contestEnd(run) {
  const i = contestIndex(run.k);
  const { start, end } = actSpans(run)[i];
  return start + (end - start) * finishOf(SCENES[run.k].acts[i].stage);
}

/** Yarışma bitti mi (ilan edildi, oyunu oynandı ya da payı geçti)? */
export function contestOver(run, now) {
  if (!run || run.star || run.play) return true;
  const i = contestIndex(run.k);
  const info = actAt(run, now);
  if (i < 0 || !info) return true;
  return info.i > i || (info.i === i && info.t >= finishOf(info.act.stage));
}

/** Şu an davet açık mı? */
export function canJoin(state) {
  const run = state.festivalScene?.run;
  return Boolean(run && !run.miss && gameKeyFor(run.k) && state.events.festival.active && !contestOver(run, state.totalMinutes));
}

/**
 * Oyuncunun yardım edeceği kişi: önce hiç kazanmamışlar, son iki yılın galibi en sona; aynı adaylardan her yıl sıradaki.
 * ids: yarışmaya katılanlar.
 */
export function pickHelped(state, family, ids, year) {
  if (!ids.length) return null;
  const past = pastOf(state, family).map((p) => p.star);
  const recent = past.slice(-2);
  const never = ids.filter((id) => !past.includes(id));
  const fresh = ids.filter((id) => !recent.includes(id));
  const pool = never.length ? never : fresh.length ? fresh : ids;
  const list = [...pool].sort((a, b) => a - b);
  return list[(year - 1 + list.length) % list.length];
}
