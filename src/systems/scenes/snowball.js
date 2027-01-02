// (54.2) Kartopu savaşı: iki taraf küçük siperlerin arkasından kartopu atar; vurulan güler, üstünü silkeler. Atışlar ve isabetler sırayla
// hesaplanır (FestivalGames.throwHits), zar yoktur, kimse incinmez. Karşı karşıya düşen küsler sonunda barışabilir.
// Kar yoksa ya da iki tarafa yetecek kişi / yer yoksa çocukların saklambacı oynanır.
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { gestureClock } from '../../rendering/Gestures.js';
import { getSeason } from '../../data/seasons.js';
import { seeksPeace, refusesPeace } from '../FestivalScene.js';
import { snowTeams, throwHits, throwSkill, heroOf, judgeOf } from '../FestivalGames.js';
import { T, announce, claim, crowdAround, freeIn, joinable, playedHero, reach } from './common.js';
import { hide } from './hide.js';

const R = SCENE_RULES.snowball;
const L = SCENE_LABELS.snowball;
const DODGE = 6;

/** Yerde kar var mı? (Bu oyunda kış boyunca yer karlıdır.) */
export const hasSnow = (state) => getSeason(state.time.day).key === 'winter';

export const snowball = {
  crowd(sys, c, stage) { return stage.hide ? hide.crowd(sys, c, stage) : 'crowd'; },

  setUp(sys, run, stage, ctx) {
    const { ready, main, here, coming } = ctx;
    const pool = main.filter(here);
    const side = Math.max(R.side[0], Math.min(R.side[1], Math.round(Math.max(pool.length * 0.36, coming * 0.18))));
    const field = hasSnow(sys.state) || run.star ? this.field(stage, side) : null;
    if (!field || (!run.star && pool.length < 3 && coming < 5)) {
      stage.hide = true;
      hide.setUp(sys, run, stage, ctx);
      return;
    }
    stage.field = { ...field, teams: [[], []], balls: [], puffs: [], from: null };
    stage.focus = { x: field.mx * T + 8, y: field.my * T + 8 };
    claim(stage, field.spots.flat());
    crowdAround(stage, field.mx + 0.5, field.my + 0.5, field.half + 1.2, field.rows + 1.2);
    const elder = judgeOf(ready.filter((c) => here(c) && c.isElder));
    if (elder) {
      sys.parts.set(elder.id, { role: 'referee' });
      sys.place(elder, sys.parts.get(elder.id), stage);
    }
    if (run.star) return;
    snowTeams(sys.state, pool, Math.min(field.spots[0].length, field.spots[1].length)).forEach((team, s) => team.forEach((c) => this.seat(sys, stage, c, s)));
  },

  /** İki siper hattı: ortası boş, iki yanında en çok görünür karo olan yer. */
  field(stage, side) {
    const free = freeIn(stage);
    const { win } = stage;
    let best = null;
    for (let y = win.y0; y <= win.y1; y++) for (let x = win.x0 + 2; x <= win.x1 - 2; x++) {
      const spots = [-1, 1].map((dir) => {
        const list = [];
        for (let dy = -R.rows; dy <= R.rows; dy++) for (let d = R.apart[0]; d <= R.apart[1]; d++) if (free(x + dir * d, y + dy)) list.push({ x: x + dir * d, y: y + dy, v: Math.abs(dy) * 1.1 + Math.abs(d - 3) * 0.9 });
        list.sort((a, b) => a.v - b.v || a.y - b.y);
        // Siperler aralıklı: üst üste binmesin
        const out = [];
        for (const s of list) if (out.length < side && !out.some((o) => Math.abs(o.y - s.y) < 1 && Math.abs(o.x - s.x) < 2)) out.push(s);
        return out;
      });
      const n = Math.min(spots[0].length, spots[1].length);
      if (n < 1) continue;
      // Aradaki boşluk da açık olsun: toplar damların değil karın üstünden uçar
      let gap = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = 1 - R.apart[0]; dx < R.apart[0]; dx++) if (free(x + dx, y + dy)) gap++;
      const v = n * 3 + gap * 0.9 - (spots[0].slice(0, n).concat(spots[1].slice(0, n)).reduce((m, s) => m + s.v, 0) / n) * 0.35 - Math.hypot(x - stage.box.x, y - stage.box.y - 2) * 0.1;
      if (!best || v > best.v) best = { v, x, y, spots };
    }
    if (!best) return null;
    // Seyirciler siperlerin çevresinde durur: alanın gerçek ortası ve yarı boyu
    const [xs, ys] = [best.spots.flat().map((s) => s.x), best.spots.flat().map((s) => s.y)];
    Object.assign(best, { mx: (Math.min(...xs) + Math.max(...xs)) / 2, my: (Math.min(...ys) + Math.max(...ys)) / 2, half: (Math.max(...xs) - Math.min(...xs)) / 2, rows: Math.max(1, (Math.max(...ys) - Math.min(...ys)) / 2) });
    return best;
  },

  seat(sys, stage, c, side) {
    const taken = new Set(stage.field.teams[side].map((id) => sys.parts.get(id)?.wall));
    const wall = stage.field.spots[side].find((s) => !taken.has(s));
    if (!wall) return null;
    stage.field.teams[side].push(c.id);
    const part = { role: 'thrower', fixed: true, side, wall, k: 0 };
    sys.parts.set(c.id, part);
    return part;
  },

  /** (58.0) Oyun için iki siper (kartopu yoksa saklambaç). */
  lineup(sys, run, stage) {
    if (stage.hide) return hide.lineup(sys, run, stage);
    const F = stage.field;
    if (!F?.teams[0].length || !F.teams[1].length) return null;
    return { mode: 'snow', players: F.teams.flat(), teams: F.teams.map((t) => [...t]) };
  },

  late(sys, c, stage) {
    if (stage.hide) return hide.late(sys, c, stage);
    if (!stage.field || sys.state.festivalScene.run.star || !joinable(stage, R.joinUntil) || c.isInjured || c.illness) return null;
    const n = stage.field.teams.map((t) => t.length);
    return this.seat(sys, stage, c, n[0] <= n[1] ? 0 : 1);
  },

  leave(sys, part) {
    if (part.wall) for (const team of sys.stage.field.teams) { const i = team.findIndex((id) => sys.parts.get(id) === undefined || !sys.world.getCharacter(id)); if (i >= 0) team.splice(i, 1); }
  },

  turn(sys, run, stage) {
    if (stage.hide) return hide.turn(sys, run, stage);
    const F = stage.field;
    if (!F) return;
    const now = gestureClock.t;
    const { t } = stage.info;
    const crew = F.teams.map((team) => team.filter((id) => sys.parts.get(id)?.held));
    if (F.from === null && crew[0].length && crew[1].length && (t >= R.ready || crew.flat().length >= F.teams.flat().length)) F.from = now;
    if (F.from !== null && !run.star) {
      for (const [s, team] of crew.entries()) for (const id of team) {
        const part = sys.parts.get(id);
        part.nextAt ??= F.from + 0.3 + ((id * 0.37) % 1) * R.throwSeconds;
        if (now < part.nextAt || now < (part.hitUntil ?? 0) || !crew[1 - s].length) continue;
        part.k++;
        part.nextAt = now + R.throwSeconds;
        part.tossUntil = now + 0.35;
        const rivals = crew[1 - s];
        const at = rivals[(part.k * 3 + team.indexOf(id)) % rivals.length];
        F.balls.push({ by: id, at, t0: now, hit: throwHits(sys.world.getCharacter(id), part.k), n: part.k });
      }
      // Hakem "yanlışlıkla" katılır
      const ref = [...sys.parts].find(([, p]) => p.role === 'referee' && p.on);
      if (ref && t > R.elderFrom && now > (F.oopsAt ?? 0) && crew.flat().length) {
        F.oopsAt = now + 7;
        ref[1].tossUntil = now + 0.6;
        F.oops = ref[0];
        F.balls.push({ by: ref[0], at: crew.flat()[Math.floor(now) % crew.flat().length], t0: now, hit: true, n: 1 });
      }
    }
    for (const b of F.balls) if (!b.done && now - b.t0 >= R.flight) {
      b.done = true;
      const c = sys.world.getCharacter(b.at);
      const part = sys.parts.get(b.at);
      if (!c) continue;
      F.puffs.push({ x: c.x + (b.hit ? 0 : DODGE), y: c.y - (b.hit ? 9 : 1), t0: now });
      if (!b.hit || !part?.wall) continue;
      part.hitUntil = now + R.hitSeconds;
      if (sys.parts.get(b.by)?.wall) run.race[b.by] = (run.race[b.by] ?? 0) + 1;
    }
    F.balls = F.balls.filter((b) => !b.done);
    F.puffs = F.puffs.filter((p) => now - p.t0 < 0.5);
    if (!run.star && t >= R.finish) this.finish(sys, run, stage, crew);
  },

  finish(sys, run, stage, crew) {
    const people = crew.flat().map((id) => sys.world.getCharacter(id));
    const played = playedHero(sys, run); // (58.0) oyunda Usta seçilen kişi
    const hero = played ?? heroOf(sys.state, 'lights', people, (c) => (run.race[c.id] ?? 0) * 100 + throwSkill(c));
    if (!hero) return;
    if (played && run.play.n) {
      for (const id of Object.keys(run.race)) run.race[id] = Math.min(run.race[id], Math.max(0, run.play.n - 1));
      run.race[hero.id] = run.play.n;
    }
    announce(sys, run, hero, Math.max(1, run.race[hero.id] ?? 0));
    // Karşı karşıya oynayan küsler: araları soğumuşsa barışırlar (var olan barışma kuralı, bir kez)
    for (const a of crew[0]) for (const b of crew[1]) {
      const [x, y] = [a, b].map((id) => sys.world.getCharacter(id));
      if (stage.peace || !seeksPeace(sys.state, x, y) || refusesPeace(sys.state, x, y)) continue;
      sys.conflicts.reconcile(x, y, 'festival');
      (run.peace ??= []).push([a, b]);
      stage.peace = { a, b, until: gestureClock.t + 6 };
    }
  },

  play(sys, c, part, stage, run) {
    if (stage.hide) return hide.play(sys, c, part, stage, run);
    const now = gestureClock.t;
    if (part.role === 'referee' && now < (part.tossUntil ?? 0)) {
      sys.stand(c, part, stage, 'toss', L.oops);
      return true;
    }
    if (!part.wall) return false;
    c.gesture = null;
    c.activityLabel = L.throw;
    if (!reach(sys, c, part, sys.world.standPoint(part.wall.x, part.wall.y), part.wall)) return true;
    c.pose = 'gather';
    c.facing = part.side ? 'left' : 'right';
    if (run.star) {
      const p = stage.peace;
      if (p && now < p.until && (p.a === c.id || p.b === c.id)) {
        c.gesture = 'give';
        c.activityLabel = L.peace.replace('{name}', sys.world.getCharacter(p.a === c.id ? p.b : p.a)?.name ?? '');
        return true;
      }
      c.facing = 'down';
      c.activityLabel = run.star.id === c.id ? L.star : L.cheer.replace('{name}', run.star.n);
      c.gesture = run.star.id === c.id ? 'cheer' : c.id % 2 ? 'laugh' : 'clap';
      return true;
    }
    if (now < (part.hitUntil ?? 0)) {
      c.gesture = 'brush';
      c.facing = 'down';
      c.activityLabel = L.hit;
    } else if (now < (part.tossUntil ?? 0)) c.gesture = 'toss';
    else if (part.nextAt !== undefined && part.nextAt - now < 0.55) { c.gesture = 'windup'; c.prop = 'snowball'; } else c.gesture = 'bend'; // yeni topunu yoğurur
    return true;
  },

  tags(sys, c, part, stage) {
    if (stage.hide) return hide.tags(sys, c, part, stage);
    if (part.role === 'referee') return stage.field?.oops === c.id && gestureClock.t < (part.tossUntil ?? 0) ? ['referee'] : [];
    if (!part.wall) return [];
    const out = gestureClock.t < (part.hitUntil ?? 0) ? ['hit'] : part.held ? ['thrower'] : [];
    if (stage.peace?.a === c.id && gestureClock.t < stage.peace.until) out.push('peace');
    return out;
  },
  urgent(sys, stage) {
    const out = [];
    if (stage.peace && gestureClock.t < stage.peace.until) out.push([stage.peace.a, 'peace']);
    if (stage.field?.oops && gestureClock.t < (sys.parts.get(stage.field.oops)?.tossUntil ?? 0)) out.push([stage.field.oops, 'referee']);
    return out;
  },
  lineKey: (stage) => (stage.hide ? 'hide' : null),

  draw(sys, stage, run, queue, sprites) {
    if (stage.hide || !stage.field) return;
    const F = stage.field;
    const now = gestureClock.t;
    const wall = sprites.prop('snowWall').sprite;
    for (const [s, spots] of F.spots.entries()) for (const w of spots.slice(0, Math.max(2, F.teams[s].length))) {
      queue.addImage(w.y * T + 14, wall, w.x * T + 8 + (s ? -1 : 1) * 10 - (wall.width >> 1), w.y * T + 15 - wall.height);
    }
    for (const b of F.balls) {
      const a = sys.world.getCharacter(b.by);
      const c = sys.world.getCharacter(b.at);
      if (!a || !c) continue;
      const k = Math.min(1, (now - b.t0) / R.flight);
      const miss = b.hit ? 0 : DODGE;
      const x = a.x + (c.x + miss - a.x) * k;
      const y = a.y - 12 + (c.y - (b.hit ? 9 : 1) - (a.y - 12)) * k - Math.sin(k * Math.PI) * 14;
      queue.addCall(Math.max(a.y, c.y) + 20, drawFlake, x, y, 3);
    }
    for (const p of F.puffs) {
      const k = (now - p.t0) / 0.5;
      for (let i = 0; i < 7; i++) queue.addCall(p.y + 30, drawFlake, p.x + Math.cos(i * 0.9) * (2 + k * 7), p.y + Math.sin(i * 0.9) * (2 + k * 5) + k * 4, k < 0.5 ? 2 : 1);
    }
  },
};

function drawFlake(renderer, x, y, s) {
  if (s > 2) renderer.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4, '#5b6b8f');
  renderer.fillRect(Math.round(x) - (s >> 1), Math.round(y) - (s >> 1), s, s, '#ffffff');
}
