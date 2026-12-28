// (54.2) Kardan adamı sakinler yapar: kar yuvarlanır (top yol aldıkça büyür), üst üste konur, sonunda havuç ve şapka takılır.
// Aşama run.snow'dadır (1 gövde, 2 orta, 3 baş, 4 havuç ve şapka) ve var olan üç aşamalı görselle (SNOWMAN_STAGES) uyumludur; mevsim
// şenliğinde kardan adam süslerin arasındadır, panayırda bu perde kendi yerini seçer.
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { T, claim, freeIn, scatter, trailOf } from './common.js';

const R = SCENE_RULES.snowman;
const L = SCENE_LABELS.snowman;
const SIZES = [5.4, 4.4, 3.4];

export const snowman = {
  crowd: 'front',

  setUp(sys, run, stage) {
    const sf = sys.state.seasonFestival;
    const decor = sf?.stage === 'active' ? sf.decor.find((d) => d.kind === 'snowman') : null;
    const free = freeIn(stage);
    const room = (t) => { let n = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (stage.has(t.x + x, t.y + y)) n++; return n; };
    const spot = decor ? { x: decor.tx, y: decor.ty } : stage.zone.filter((t) => free(t.x, t.y) && t.gap >= 1.4).sort((a, b) => room(b) - room(a) || a.gap - b.gap || a.y - b.y || a.x - b.x)[0];
    if (!spot) return;
    if (!decor) claim(stage, [spot]);
    stage.snowSpot = spot;
    stage.core.add(`${spot.x},${spot.y}`);
    stage.focus = { x: spot.x * T + 8, y: spot.y * T + 6 };
    const d = (t) => Math.hypot(t.x - spot.x, t.y - spot.y);
    stage.seat = { walk: 0.4, fits: (t) => d(t) >= 1.4, cost: (t) => Math.abs(d(t) - 2) * 1.3 + (t.y > spot.y ? 0.4 : 0), spread: 0.3 };
    const placed = Math.min(3, run.snow ?? 0);
    const far = stage.zone.filter((t) => d(t) >= R.from[0] && d(t) <= R.from[1] && free(t.x, t.y));
    stage.balls = [];
    for (let i = placed; i < 3; i++) {
      // Toplar başka başka yönlerden gelir
      const from = [...(far.length ? far : stage.zone)].sort((a, b) => score(b, i) - score(a, i))[0];
      if (!from) break;
      far.splice(0, far.length, ...far.filter((t) => Math.hypot(t.x - from.x, t.y - from.y) > 2));
      stage.balls.push({ i, from, crew: [], r: 1.5, x: from.x * T + 8, y: from.y * T + 11, on: false });
    }
    function score(t, i) { return d(t) * 0.3 + Math.cos(Math.atan2(t.y - spot.y, t.x - spot.x) - i * 2.1) * 2 + scatter(t.x * 7 + t.y) * 0.2; }
  },

  /** Topların başına geçenler: gelenlerden topa yakın, çevik olanlar (şenliğe yeni gelinirken perde boyunca tamamlanır). */
  recruit(sys, stage) {
    const { t } = stage.info;
    for (const ball of stage.balls ?? []) {
      if (ball.on || ball.crew.length >= R.rollers || t > R.by[ball.i] - 0.12) continue;
      const fit = [...sys.parts].filter(([, p]) => p.role === 'front' && p.on).map(([id]) => sys.world.getCharacter(id)).filter((c) => c && !c.isElder && !c.isInjured);
      const c = fit.sort((a, b) => far(a) - far(b) || a.id - b.id)[0];
      if (!c) return;
      const old = sys.parts.get(c.id);
      if (old.spot) stage.book.drop(old.spot.x, old.spot.y);
      ball.crew.push(c.id);
      sys.parts.set(c.id, { role: 'roller', fixed: true, ball, k: ball.crew.length - 1, step: 'go', on: true, since: 0, real: 0 });
      function far(o) { return Math.hypot(o.tileX - ball.from.x, o.tileY - ball.from.y) - (o.isChild ? 3 : 0) - (o.isYouth ? 1 : 0); }
    }
  },

  leave(sys, part) {
    if (!part.ball) return;
    part.ball.crew = part.ball.crew.filter((id) => sys.parts.get(id)?.ball === part.ball);
    part.ball.crew.forEach((id, k) => { sys.parts.get(id).k = k; });
  },

  turn(sys, run, stage) {
    const { t } = stage.info;
    this.recruit(sys, stage);
    const has = run.snow ?? 0;
    // Yetişmeyen top da en geç zamanında yerine konur; havuç ve şapka en sonda
    for (let i = has; i < 3; i++) if (t >= R.by[i]) run.snow = i + 1;
    if ((run.snow ?? 0) === 3 && t >= R.hat) run.snow = 4;
    for (const b of stage.balls ?? []) if (!b.on && (run.snow ?? 0) > b.i) { b.on = true; b.r = SIZES[b.i]; }
  },

  play(sys, c, part, stage, run) {
    if (part.role === 'front') {
      const done = (run.snow ?? 0) >= 4;
      const hat = !done && (run.snow ?? 0) === 3 && stage.info.t > R.hat - 0.07 && this.dresser(sys, stage) === c.id;
      sys.stand(c, part, stage, done ? (Math.floor(c.id + stage.info.t * 40) % 2 ? 'cheer' : 'clap') : hat ? 'adorn' : sys.cycle(c, stage, 'front'), done ? L.done : hat ? L.hat : L.front);
      if (hat && c.gesture) c.prop = 'carrot';
      return true;
    }
    if (!part.ball) return false;
    const { ball } = part;
    const { t } = stage.info;
    c.gesture = null;
    c.activityLabel = L.roll;
    if (ball.on) {
      const next = { role: 'front', on: true, since: 0, real: 0 };
      sys.parts.set(c.id, next);
      sys.place(c, next, stage);
      return true;
    }
    const lead = part.k === 0 ? part : sys.parts.get(ball.crew[0]);
    const boss = sys.world.getCharacter(ball.crew[0]);
    if (part.k > 0) {
      if (!lead?.ball || !boss) return true;
      if (lead.step === 'go' || lead.step === 'start') {
        const p = sys.world.standPoint(ball.from.x, ball.from.y);
        const side = stage.has(ball.from.x + 1, ball.from.y) ? 1 : stage.has(ball.from.x - 1, ball.from.y) ? -1 : 0;
        if (sys.walk(c, part, { x: p.x + side * 13, y: p.y }, { x: ball.from.x + side, y: ball.from.y })) { c.pose = 'gather'; c.gesture = 'bend'; c.facing = side < 0 ? 'right' : 'left'; }
        return true;
      }
      const p = trailOf(lead, boss, 9);
      if (c.waypoints) c.clearPath();
      const nx = c.x + (p.x - c.x) * 0.4;
      const ny = c.y + (p.y - c.y) * 0.4;
      const open = sys.world.map.isWalkable(Math.floor(nx / T), Math.floor(ny / T)); // (54.1) uzaktan yetişirken evin köşesinden geçmesin
      c.x = open ? nx : p.x;
      c.y = open ? ny : p.y;
      c.pose = 'gather';
      c.facing = boss.facing;
      c.gesture = lead.step === 'roll' ? 'roll' : 'clap';
      return true;
    }
    if (part.step === 'go') {
      if (!sys.walk(c, part, sys.world.standPoint(ball.from.x, ball.from.y), ball.from)) return true;
      part.step = 'start';
    }
    if (part.step === 'start') {
      c.pose = 'gather';
      c.gesture = 'bend';
      ball.r = Math.min(2.6, ball.r + 0.01);
      if (t < R.start[ball.i]) return true;
      part.step = 'roll';
      part.trail = null;
      part.total = Math.max(1, Math.hypot(stage.focus.x - c.x, stage.focus.y - c.y));
      const near = [[-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [0, -1]].map(([dx, dy]) => ({ x: stage.snowSpot.x + dx, y: stage.snowSpot.y + dy })).filter((s) => stage.has(s.x, s.y));
      part.dock = near.sort((a, b) => Math.hypot(a.x - ball.from.x, a.y - ball.from.y) - Math.hypot(b.x - ball.from.x, b.y - ball.from.y))[0] ?? ball.from;
    }
    if (part.step === 'roll') {
      c.hurry = R.speed;
      trailOf(part, c, 9);
      c.gesture = 'roll';
      const there = sys.walk(c, part, sys.world.standPoint(part.dock.x, part.dock.y), part.dock);
      const k = 1 - Math.min(1, Math.hypot(stage.focus.x - c.x, stage.focus.y - c.y) / part.total);
      ball.r = 2.6 + (SIZES[ball.i] - 2.6) * Math.min(1, k * 1.25);
      const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[c.facing];
      ball.x = c.x + dx * (5 + ball.r);
      ball.y = c.y + dy * (3 + ball.r * 0.5) + (dy < 0 ? -1 : 1);
      if (!there) return true;
      part.step = 'wait';
    }
    // Sırası gelince top yerine konur (önce gövde, sonra orta, sonra baş)
    c.pose = 'gather';
    c.facing = stage.focus.x < c.x ? 'left' : 'right';
    c.activityLabel = L.wait;
    c.gesture = 'clap';
    if ((run.snow ?? 0) !== ball.i) return true;
    c.gesture = 'duo';
    part.until ??= sys.state.totalMinutes + 3;
    if (sys.state.totalMinutes >= part.until) run.snow = ball.i + 1;
    return true;
  },

  /** Havucu takan: kardan adama en yakın duran, varsa çocuk. */
  dresser(sys, stage) {
    if (stage.dresser && sys.parts.get(stage.dresser)?.role === 'front') return stage.dresser;
    const list = [...sys.parts].filter(([, p]) => p.role === 'front' && p.spot && p.on).map(([id, p]) => ({ id, kid: sys.world.getCharacter(id)?.isChild, d: Math.hypot(p.spot.x - stage.snowSpot.x, p.spot.y - stage.snowSpot.y) }));
    list.sort((a, b) => Number(b.kid) - Number(a.kid) || a.d - b.d || a.id - b.id);
    return (stage.dresser = list[0]?.id ?? null);
  },

  tags: (sys, c, part) => (part.ball && c.gesture === 'roll' ? ['roller'] : []),

  draw(sys, stage, run, queue) {
    for (const b of stage.balls ?? []) if (!b.on) queue.addCall(b.y + 1, drawBall, b.x, b.y, b.r);
  },
};

/** Yuvarlanan top: büyüdükçe üstündeki iz çizgileri döner. */
export function drawBall(renderer, x, y, r) {
  const cx = Math.round(x);
  const by = Math.round(y);
  const R0 = Math.max(1, Math.round(r));
  for (let dy = -R0; dy <= R0; dy++) {
    const w = Math.round(Math.sqrt(Math.max(0, (R0 + 0.4) * (R0 + 0.4) - dy * dy)));
    renderer.fillRect(cx - w, by - R0 + dy, w * 2 + 1, 1, '#3b4a6b');
    if (w > 1 && Math.abs(dy) < R0) renderer.fillRect(cx - w + 1, by - R0 + dy, w * 2 - 1, 1, dy > R0 * 0.35 ? '#c4d4ea' : '#f4f8ff');
  }
  const roll = Math.floor((x + y) / 2) % 4;
  if (R0 > 2) renderer.fillRect(cx - 1 + (roll % 2), by - R0 - 1 + roll, 2, 1, '#c4d4ea');
}
