// (54.0) Halat çekme: iki dengeli takım karşılıklı ipe asılır, ip gidip gelir; perdenin sonuna doğru bir taraf devrilir, herkes güler.
// Takımlar ve sonuç FestivalGames.js'te (zarsız). Kayıttan dönünce sonuç belliyse yarış tekrarlanmaz.
import { SCENE_RULES, SCENE_LABELS } from '../../data/festivalScenes.js';
import { gestureClock } from '../../rendering/Gestures.js';
import { ropeRow } from '../SceneGeometry.js';
import { tugTeams, tugWinner, pullPower, heroOf, judgeOf } from '../FestivalGames.js';
import { T, announce, claim, crowdAround, freeIn, joinable, playedHero, reach } from './common.js';

const R = SCENE_RULES.tug;
const L = SCENE_LABELS.tug;

export const tug = {
  crowd: 'crowd',

  setUp(sys, run, stage, { ready, main, here, coming }) {
    const side = Math.max(1, Math.min(R.side[1], Math.round(coming * 0.24)));
    const row = ropeRow(freeIn(stage), stage.win, stage.box, Math.ceil(((side - 1) * R.step + R.gap + R.drag + 2) / 8));
    if (!row) return;
    const max = Math.max(1, Math.min(R.side[1], Math.floor((row.n * 8 - R.drag - 1 - R.gap) / R.step) + 1));
    stage.rope = { cx: (row.x + row.n / 2) * T, y: row.y * T + 12, row, max, off: 0, teams: [[], []], from: null, fallAt: null, won: null };
    stage.focus = { x: stage.rope.cx, y: stage.rope.y - 4 };
    claim(stage, Array.from({ length: row.n }, (_, i) => ({ x: row.x + i, y: row.y })));
    crowdAround(stage, row.x + row.n / 2, row.y + 0.5, row.n / 2 + 1.2, 1.75);
    const elder = judgeOf(ready.filter((c) => here(c) && c.isElder));
    if (elder) sys.parts.set(elder.id, { role: 'referee' });
    if (elder) sys.place(elder, sys.parts.get(elder.id), stage);
    if (run.star) return; // sonuç belli: kalan sürede kutlama
    const { teams } = tugTeams(sys.state, main.filter(here), max);
    teams.forEach((team, s) => team.forEach((c) => seat(sys, stage, c, s)));
  },

  late(sys, c, stage) {
    const { rope } = stage;
    if (!rope || sys.state.festivalScene.run.star || !joinable(stage, R.joinUntil) || c.isInjured || c.illness) return null;
    const count = rope.teams.map((t) => t.filter(Boolean).length);
    const s = count[0] <= count[1] ? 0 : 1;
    if (count[s] >= rope.max || (c.isChild && count[s] >= 2)) return null;
    return seat(sys, stage, c, s);
  },

  /** (58.0) Oyun için iki takım. */
  lineup(sys, run, stage) {
    const teams = stage.rope?.teams.map((t) => t.filter(Boolean));
    if (!teams || !teams[0].length || !teams[1].length || (teams.flat().length < 4 && stage.info.t < 0.2)) return null;
    return { players: teams.flat(), teams };
  },

  leave(sys, part) {
    if (part.tug) sys.stage.rope.teams[part.tug.side][part.tug.k] = null;
  },

  turn(sys, run, stage) {
    const { rope } = stage;
    const { t } = stage.info;
    if (!rope) return;
    // Takımlar dengesizse (biri ayrıldı, yolda kaldı) seyirciden biri ipe geçer
    if (!run.star && (rope.from === null || stage.born > 0.05) && joinable(stage, R.joinUntil)) for (const [id, p] of [...sys.parts]) {
      const c = p.role === 'crowd' && p.on ? sys.world.getCharacter(id) : null;
      const count = rope.teams.map((team) => team.filter(Boolean).length);
      if (!c || c.isChild || (count[0] === count[1] && count[0] >= 2) || count[0] + count[1] >= rope.max * 2) continue;
      const next = this.late(sys, c, stage);
      if (!next) continue;
      if (p.spot) stage.book.drop(p.spot.x, p.spot.y);
      Object.assign(next, { on: true, since: 0, real: 0 });
    }
    const pullers = rope.teams.flat().filter(Boolean);
    const held = pullers.filter((id) => sys.parts.get(id)?.held).length;
    if (rope.from === null && pullers.length > 1 && (t >= R.ready || (t > 0.1 && held >= pullers.length * R.arrive))) rope.from = gestureClock.t;
    if (!run.star && t >= R.finish && (run.play || (rope.from !== null && gestureClock.t - rope.from > 1.2))) this.finish(sys, run, stage);
    const u = rope.from === null ? 0 : gestureClock.t - rope.from;
    if (rope.fallAt !== null) {
      const f = Math.min(1, (gestureClock.t - rope.fallAt) / 0.5);
      rope.off = rope.offAt + ((rope.won ? 1 : -1) * R.drag - rope.offAt) * f;
    } else if (rope.from !== null) {
      const grow = Math.min(1, u / 2);
      rope.last = rope.off;
      rope.off = grow * (Math.sin(u * 1.5) * R.swing[0] + Math.sin(u * 3.7 + 1) * R.swing[1]);
      rope.pull = rope.off > rope.last ? 1 : 0; // ip şu an kimin tarafına kayıyor
    }
  },

  finish(sys, run, stage) {
    const { rope } = stage;
    const teams = rope.teams.map((team) => team.filter(Boolean).map((id) => sys.world.getCharacter(id)).filter((c) => c && sys.parts.get(c.id)?.held));
    const played = playedHero(sys, run); // (58.0) oyunda belirlenen taraf ve pehlivan
    if (!played && (!teams[0].length || !teams[1].length)) return;
    rope.won = played ? run.play.s ?? 0 : tugWinner(sys.state, teams);
    rope.fallAt = gestureClock.t;
    rope.offAt = rope.off;
    for (const c of teams.flat()) run.race[c.id] = 1;
    announce(sys, run, played ?? heroOf(sys.state, 'sun', teams[rope.won], pullPower), Math.max(2, teams.flat().length));
  },

  play(sys, c, part, stage, run) {
    if (!part.tug) return false;
    const { rope } = stage;
    const { side, k } = part.tug;
    const dir = side ? 1 : -1;
    const base = rope.cx + dir * (R.gap + k * R.step);
    c.activityLabel = L.ready;
    if (!reach(sys, c, part, { x: base, y: rope.y }, { x: Math.floor(base / T), y: rope.row.y })) {
      c.gesture = null;
      return true;
    }
    c.pose = 'gather';
    c.facing = side ? 'left' : 'right';
    c.x = base + rope.off;
    c.y = rope.y;
    if (rope.fallAt === null) {
      // İpi alan taraf adım adım asılır, kaptıran taraf topuklarını dayayıp geriye yatar
      c.gesture = rope.from === null ? 'grip' : rope.pull === side ? 'pull' : 'strain';
      if (rope.from !== null) c.activityLabel = L.pull;
      return true;
    }
    const f = gestureClock.t - rope.fallAt;
    const won = side === rope.won;
    c.activityLabel = run.star?.id === c.id ? L.star : won ? L.won : L.down;
    if (won) {
      c.gesture = f < 0.35 ? 'pull' : f % 3 < 1.9 ? 'cheer' : 'laugh';
      if (f > 0.8) c.facing = 'down';
    } else {
      c.gesture = f < 1.68 ? 'tumble' : f < 1.68 + R.fallSeconds ? 'sitlaugh' : f % 3 < 1.6 ? 'laugh' : 'clap';
      if (f > 0.5) c.facing = 'down';
    }
    return true;
  },

  tags(sys, c, part, stage) {
    if (!part.tug) return [];
    if (stage.rope.fallAt !== null) return part.tug.side === stage.rope.won ? [] : ['down'];
    return part.held ? ['puller'] : [];
  },

  draw(sys, stage, run, queue) {
    const { rope } = stage;
    if (!rope || (run.star && rope.fallAt === null)) return;
    const xs = rope.teams.flat().filter(Boolean).map((id) => sys.world.getCharacter(id)).filter((c) => c && sys.parts.get(c.id)?.held).map((c) => c.x);
    const half = R.gap + (Math.max(1, ...rope.teams.map((t) => t.length)) - 1) * R.step + 4;
    const x0 = Math.min(rope.cx - half + rope.off, ...xs.map((x) => x - 3));
    const x1 = Math.max(rope.cx + half + rope.off, ...xs.map((x) => x + 3));
    const taut = rope.from !== null && (rope.fallAt === null || gestureClock.t - rope.fallAt < 0.45);
    queue.addCall(rope.y - 30, drawMark, rope);
    rope.taut = taut;
    queue.addCall(taut ? rope.y + 0.06 : rope.y - 0.5, drawRope, rope, x0, x1);
    if (rope.fallAt !== null && gestureClock.t - rope.fallAt < 1.4) queue.addCall(rope.y + 0.2, drawDust, rope, (gestureClock.t - rope.fallAt) / 1.4);
  },
};

function seat(sys, stage, c, side) {
  const team = stage.rope.teams[side];
  let k = team.findIndex((id) => id === null);
  if (k < 0) k = team.length;
  if (k >= stage.rope.max) return null;
  team[k] = c.id;
  const part = { role: 'puller', fixed: true, tug: { side, k } };
  sys.parts.set(c.id, part);
  return part;
}

/** Yerdeki tebeşir çizgisi: ipin ortası buradan ne kadar uzaklaştı? */
function drawMark(renderer, rope) {
  renderer.fillRect(Math.round(rope.cx) - 1, rope.y - 3, 2, 8, 'rgba(255, 255, 255, 0.75)');
  for (const d of [-14, 14]) renderer.fillRect(Math.round(rope.cx) + d, rope.y - 1, 1, 5, 'rgba(255, 255, 255, 0.45)');
}

function drawRope(renderer, rope, x0, x1) {
  const { taut } = rope;
  const n = Math.round(x1 - x0);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0) + i;
    const y = taut ? rope.y - 5 + (Math.sin(gestureClock.t * 40 + i * 0.7) > 0.85 ? 1 : 0) : rope.y + 1 + Math.round(Math.sin(i * 0.22) * 1.6);
    renderer.fillRect(x, y, 1, 3, '#3a2416');
    renderer.fillRect(x, y, 1, 2, i % 4 < 2 ? '#e6c98a' : '#b98d4c');
  }
  // Ortadaki kırmızı kurdele
  const m = Math.round(rope.cx + rope.off);
  const y = taut ? rope.y - 5 : rope.y + 1;
  renderer.fillRect(m - 2, y - 2, 4, 9, '#3a1420');
  renderer.fillRect(m - 1, y - 1, 2, 7, '#e8463c');
}

/** Devrilenlerin kaldırdığı toz. */
function drawDust(renderer, rope, k) {
  const dir = rope.won ? -1 : 1;
  for (let i = 0; i < 14; i++) {
    const x = Math.round(rope.cx + dir * (8 + (i * 17) % 90) + Math.sin(i * 5) * 4);
    const y = Math.round(rope.y + 2 - k * (4 + (i % 4) * 2));
    const s = k < 0.4 ? 2 : 3;
    renderer.fillRect(x, y, s, s, `rgba(226, 206, 160, ${(0.7 * (1 - k)).toFixed(2)})`);
  }
}
