// (54.0) Perde dosyalarının ortak yardımcıları.
import { SCENE_RULES as R, SCENE_STARS, familyOf } from '../../data/festivalScenes.js';
import { isMoody } from '../FestivalScene.js';

export const T = 16;

/** Bakış yönü: hedefe giden fark (piksel) -> 'left' | 'right' | 'up' | 'down'. */
export const FACE = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');

/** (58.0) Oyuncunun şenlik oyununda belirlenen galip (run.play); oynanmadıysa ya da o kişi artık yoksa null. */
export const playedHero = (sys, run) => (run.play ? sys.world.getCharacter(run.play.w) ?? null : null);

/** Yarışmanın galibi ilan edilir: kayda yazılır (yüklemede tekrarlanmaz), günlük / Yıllık / bildirim haber alır. */
export function announce(sys, run, hero, n) {
  const family = familyOf(run.k);
  const def = SCENE_STARS[family];
  run.star = { id: hero.id, n: hero.name, f: n };
  hero.celebrate();
  sys.events.emit('festival:star', { character: hero, flowers: n, family });
  if (!sys.attract) sys.events.emit('toast', { text: def.toast(hero.name, n), tone: 'success', icon: def.icon });
}

/** Keyfi yerindeki huysuzlar perdenin son üçte birinde "hatır için" katılır. seat(c): yer verir (parts'a yazar), yer yoksa null. */
export function joinGrumpies(sys, stage, seat) {
  const now = sys.state.totalMinutes;
  if (stage.info.t < R.grumpyJoin || now < (stage.grumpyAt ?? 0)) return;
  stage.grumpyAt = now + 3;
  for (const [id, part] of [...sys.parts]) {
    if (part.role !== 'grumpy' || !part.on) continue;
    const c = sys.world.getCharacter(id);
    if (!c || isMoody(c) || c.needs.fun < R.joinFun) continue;
    const next = seat(c);
    if (!next) continue;
    if (part.spot) stage.book.drop(part.spot.x, part.spot.y);
    Object.assign(next, { on: true, since: 0, real: 0, joiner: true });
    stage.joiner ??= id;
  }
}

/** Yarışmaya hâlâ girilebilir mi? limit: perdenin payı; perde ortasında kurulan sahnede (kayıttan dönüş, yapı değişikliği) süre uzar. */
export const joinable = (stage, limit) => stage.info.t <= (stage.born > 0.05 ? Math.max(limit, Math.min(0.9, stage.born + 0.35)) : limit);

/** Sahnenin görünür, tutulmamış karosu mu? */
export const freeIn = (stage) => (x, y) => stage.has(x, y) && !stage.book.has(x, y);

/** Karoları tutar (ve sahnenin çekirdeğine katar: seyirciler onlara bakar, ışık onlara düşer). */
export function claim(stage, tiles, core = true) {
  for (const t of tiles) {
    stage.book.take(t.x, t.y);
    if (core) stage.core.add(`${t.x},${t.y}`);
  }
}

/** Seyirci düzeni: odağın çevresindeki basık halka (rx, ry karo); içine girilmez, arkası önünden iyidir (önde duran sahneyi örter). */
export function crowdAround(stage, fx, fy, rx, ry) {
  const d = (t) => Math.hypot((t.x + 0.5 - fx) / rx, (t.y + 0.5 - fy) / ry);
  stage.seat = { walk: 0.4, fits: (t) => d(t) >= 1, cost: (t, c, part) => (d(t) - 1) * Math.min(rx, ry) * 1.3 + (t.y + 0.5 > fy ? 0.5 : 0) + (part.role === 'referee' ? Math.abs(t.x + 0.5 - fx) * 0.8 + (t.y + 0.5 > fy ? 3 : 0) : 0) };
}

/** Kişinin son adımlarının izi: arkasından gelen (iki kişilik yük) aynı karolardan geçer. Dönüş: `back` piksel gerideki nokta. */
export function trailOf(part, c, back) {
  const trail = (part.trail ??= []);
  const last = trail.at(-1);
  if (!last || Math.hypot(last.x - c.x, last.y - c.y) >= 1) trail.push({ x: c.x, y: c.y });
  if (trail.length > 60) trail.splice(0, trail.length - 60);
  for (let i = trail.length - 1; i >= 0; i--) if (Math.hypot(trail[i].x - c.x, trail[i].y - c.y) >= back) return trail[i];
  return trail[0];
}

/** Yere varana dek yürür, sonra (part.held) tam yerinde durur: goal piksel, tile karo. */
export function reach(sys, c, part, goal, tile) {
  if (!part.held) part.held = sys.walk(c, part, goal, tile);
  return part.held;
}

/** Küçük, sabit bir "dağılım" (0..1): aynı girdi hep aynı sonucu verir (zar değildir). */
export const scatter = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
