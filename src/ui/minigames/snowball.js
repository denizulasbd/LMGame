// (58.0) Kış oyunu. Kartopu: oyuncu yardım ettiği kişinin siperinden nişan alıp atar; karşı taraftakiler siperden başını çıkarır
// (ne kadar yukarıda kaldığı kişiliğinden: uykucu geç eğilir, çocuk çabuk saklanır). Kardan adamın şapkası iki sayılır. Kartopu
// oynanamayan yıl saklambaç: oyuncu arayanla birlikte saklananları bulur. Zar yok: kim ne zaman çıkar belli bir sırayla işler.
import { SNOWBALL as D } from '../../data/minigames/snowball.js';
import { throwSkill, heroOf } from '../../systems/FestivalGames.js';
import { W, clamp, scatter, rect, shadow, label, freshOf, drawBackdrop, drawWeather, drawPerson, createTalk } from './stage.js';

export const snowball = {
  key: 'snowball',
  data: D,
  create(ctx) {
    return ctx.session.mode === 'hide' ? hideGame(ctx) : snowGame(ctx);
  },
};

// ------------------------------------------------------------------------------------------------------------------ kartopu
const FAR_Y = 104;    // karşı siperin üstü
const NEAR_Y = 150;   // bizim siperin üstü
const AIM_Y = 90;
const HAT = { x: 178, y: 70 };

const dodgeType = (p) => (p.child ? 'child' : p.traits.includes('sleepyhead') || p.quirk === 'sleepy' ? 'sleepyhead' : p.elder ? 'elder' : p.traits.includes('grumpy') ? 'grumpy' : p.traits.includes('cheerful') ? 'cheerful' : 'base');

function snowGame(ctx) {
  const { session, people, calm } = ctx;
  const side = Math.max(0, session.teams.findIndex((t) => t.includes(session.helped)));
  const team = (s) => session.teams[s].map((id) => people.get(id)).filter(Boolean);
  const mine = team(side).sort((a, b) => Number(b.id === session.helped) - Number(a.id === session.helped));
  const theirs = team(1 - side).slice(0, 4);
  const helped = mine[0];
  const rival = [...freshOf(theirs, session.past)].sort((a, b) => throwSkill(b.c) - throwSkill(a.c) || a.id - b.id)[0];
  const need = clamp(Math.round(throwSkill(rival.c) * 0.55) + (session.year % 2), ...D.need);
  const roles = { helped: helped.id, rival: rival.id, target: rival.id };
  const talk = createTalk(D.lines, [...mine, ...theirs], roles, session.year);
  const novelty = D.novelty[(session.year - 1) % D.novelty.length];
  const gap = Math.min(38, 140 / theirs.length);
  const xOf = (i) => Math.round(22 + gap / 2 + i * gap);
  const slots = [...theirs.map((_, i) => xOf(i)), HAT.x];
  const heads = theirs.map(() => ({ from: -9, until: -9, hitAt: -9 }));
  const balls = [];
  const sfx = [];
  let t = 0;
  let hits = 0;
  let thrown = 0;
  let misses = 0;
  let ease = 0;
  let aim = Math.floor(slots.length / 2);
  let ready = 0;
  let turn = 0;
  let nextUp = 0.5;
  let nextBack = D.returnEvery;
  let back = null;
  let hatAt = -9;
  let lateSaid = false;
  let startSaid = false;
  let keys = false;
  let throwAt = -9;

  const upFor = (p) => D.up[dodgeType(p)] + ease * D.easeUp;
  const isUp = (i) => t >= heads[i].from && t < heads[i].until && heads[i].hitAt < heads[i].from;
  const radius = () => D.radius + ease * D.easeRadius;
  const hatThere = () => t - hatAt > 4;

  function throwAt_(x, y) {
    if (sim.over || t < ready) return;
    ready = t + D.cooldown;
    throwAt = t;
    thrown++;
    balls.push({ x, y, at: t });
    sfx.push('throw');
  }

  function land(b) {
    const i = theirs.findIndex((_, k) => isUp(k) && Math.abs(b.x - xOf(k)) <= radius() && b.y > AIM_Y - 30 && b.y < FAR_Y + 6);
    if (i >= 0) {
      heads[i].hitAt = t;
      heads[i].until = t + 0.5;
      hits++;
      misses = 0;
      ease = Math.max(0, ease - 0.25);
      roles.target = theirs[i].id;
      sfx.push('hit');
      talk.say(dodgeType(theirs[i]) === 'sleepyhead' ? 'sleepy' : 'hit', t, { by: dodgeType(theirs[i]) === 'sleepyhead' ? theirs[i].id : null });
    } else if (hatThere() && Math.hypot(b.x - HAT.x, b.y - HAT.y) <= radius()) {
      hatAt = t;
      hits += 2;
      misses = 0;
      sfx.push('good');
      talk.say('hat', t, { force: true });
    } else {
      misses++;
      if (misses >= 3) ease = Math.min(1, ease + 0.34);
      sfx.push('thud');
      talk.say('miss', t);
    }
  }

  const sim = {
    data: D,
    over: false,
    talk,
    sfx,
    get t() { return t; },
    get debug() { return { hits, need, thrown, ease, aim, hat: hatThere() ? HAT : null, up: theirs.map((_, i) => (isUp(i) ? { x: xOf(i), y: AIM_Y, left: heads[i].until - t } : null)).filter(Boolean), radius: radius() }; },
    hint: (input) => (input === 'mouse' ? D.mouse : D.hint[input]),
    note: D.novelHint[novelty],
    buttons: () => [],
    press() {},
    pointer(type, x, y) {
      if (type !== 'down') return;
      keys = false;
      throwAt_(clamp(x, 6, W - 6), clamp(y, 40, FAR_Y));
    },
    key(code, down) {
      if (!down) return;
      if (code === 'ArrowLeft' || code === 'ArrowRight') { keys = true; aim = clamp(aim + (code === 'ArrowRight' ? 1 : -1), 0, slots.length - 1); }
      else if (code === 'Space') { keys = true; throwAt_(slots[aim], aim === slots.length - 1 ? HAT.y : AIM_Y); }
    },

    step(dt) {
      if (sim.over) return;
      t += dt;
      if (!startSaid && t >= 0.25) startSaid = Boolean(talk.say('start', t, { force: true })) || true;
      if (t >= nextUp && theirs.length) {
        const free = theirs.map((_, i) => i).filter((i) => t >= heads[i].until + 0.4);
        if (free.length) {
          const i = free[Math.floor(scatter(turn * 11 + session.year + session.day) * free.length)];
          heads[i].from = t;
          heads[i].until = t + upFor(theirs[i]);
          turn++;
        }
        nextUp = t + D.every;
      }
      for (let k = balls.length - 1; k >= 0; k--) if (t - balls[k].at >= D.flight) land(balls.splice(k, 1)[0]);
      if (t >= nextBack && t < D.seconds - 1) {
        back = { at: t, from: turn % theirs.length };
        nextBack = t + D.returnEvery;
      }
      if (back && t - back.at >= 0.6) { back = null; sfx.push('thud'); talk.say('back', t, { force: true }); }
      if (!lateSaid && t > D.seconds - 5) lateSaid = Boolean(talk.say('late', t));
      if (t >= D.seconds) sim.over = true;
    },

    anchor(id) {
      const i = theirs.findIndex((p) => p.id === id);
      if (i >= 0) return { x: xOf(i), y: 62 };
      const j = mine.findIndex((p) => p.id === id);
      return { x: 30 + Math.max(0, j) * 36, y: 170 };
    },

    result() {
      const good = thrown > 0 && hits >= need;
      const winner = good ? helped : rival;
      const g = !thrown ? 0 : good && hits >= need + D.goodExtra ? 2 : 1;
      const count = good ? hits : Math.max(need, hits + 1);
      const play = { w: winner.id, g, n: Math.min(99, count), h: helped.id, m: mine.map((p) => p.id) };
      const tell = !thrown ? D.tell.idle(helped, rival) : good ? (g === 2 ? D.tell.good(helped) : D.tell.mid(helped)) : D.tell.lose(helped, rival);
      talk.bubbles.length = 0;
      const say = (on, by) => talk.say(on, t, { force: true, by });
      const reactions = [say(good ? 'win' : 'lose', helped.id), say(good ? 'win' : 'lose', rival.id), say(good ? 'win' : 'lose', null)];
      return { play, tell, reactions: reactions.filter(Boolean), winner: winner.id };
    },

    draw(g) {
      drawBackdrop(g, { ...session, calm }, t, 66);
      // bayraklar siperin arkasında: başını çıkaranın yüzünü kapatmaz
      if (novelty === 'flags') for (const x of [14, 152]) { rect(g, x, FAR_Y - 16, 1, 16, '#5b3b22'); rect(g, x + 1, FAR_Y - 16, 8, 5, '#e8463c'); }
      theirs.forEach((p, i) => {
        const h = heads[i];
        const up = t >= h.from && t < h.until;
        const k = up ? clamp(Math.min((t - h.from) / 0.15, (h.until - t) / 0.15), 0, 1) : 0;
        const hit = t - h.hitAt < 0.5;
        const y = FAR_Y + 36 - k * 28;
        const type = dodgeType(p);
        drawPerson(g, p, xOf(i), y, { pose: hit ? 'laugh' : up && type === 'cheerful' ? 'wave' : up && type === 'sleepyhead' && t - h.from < 0.8 ? 'stand' : up ? 'cheer' : 'stand', scale: 2, t: t + i * 0.3, rate: 3, clipBelow: FAR_Y });
        if (up && type === 'sleepyhead' && !hit) label(g, 'z', xOf(i) + 12, y - 38, { size: 10 });
        if (hit) for (let d = 0; d < 7; d++) rect(g, xOf(i) - 10 + d * 3, y - 30 + ((d * 7) % 11), 3, 3, '#ffffff');
      });
      snowWall(g, 8, FAR_Y, 152, 12, session.year);
      snowman(g, HAT.x, FAR_Y + 12, hatThere(), t - hatAt, novelty === 'scarf');
      if (novelty === 'dog') dog(g, ((t * 30) % 250) - 25, 122, t);
      // karşıdan gelen kartopu
      if (back) {
        const q = (t - back.at) / 0.6;
        const x0 = xOf(back.from);
        ball(g, x0 + (34 - x0) * q, AIM_Y + (NEAR_Y - 22 - AIM_Y) * q - Math.sin(q * Math.PI) * 24, 2 + q * 3);
      }
      // bizim attıklarımız
      for (const b of balls) {
        const q = clamp((t - b.at) / D.flight, 0, 1);
        ball(g, 100 + (b.x - 100) * q, NEAR_Y - 6 + (b.y - NEAR_Y + 6) * q - Math.sin(q * Math.PI) * 14, 5 - q * 2);
      }
      if (keys && !sim.over) crosshair(g, slots[aim], aim === slots.length - 1 ? HAT.y : AIM_Y);
      // bizim siper ve arkasındakiler
      mine.slice(0, 4).forEach((p, j) => {
        const x = 30 + j * 36 + (j > 1 ? 40 : 0);
        const me = j === 0;
        shadow(g, x, NEAR_Y + 3, 16);
        drawPerson(g, p, x, NEAR_Y + 4, { pose: me && t - throwAt < 0.35 ? 'throw' : back ? 'bend' : j ? 'carry' : 'stand', facing: me ? 'right' : 'down', scale: 2, t: t + j * 0.5, rate: me ? 6 : 2, clipBelow: NEAR_Y + 6 });
      });
      snowWall(g, 0, NEAR_Y, W, 18, session.year + 3);
      ball(g, 100, NEAR_Y - 2, t >= ready ? 5 : 2);
      // sayaç: kartopu simgeleri (dolu: isabet)
      const count = Math.max(need, hits);
      const step = Math.min(9, 136 / count); // çok isabette sayaç süre çubuğunun altına taşmaz
      for (let i = 0; i < count; i++) {
        const x = 6 + i * step;
        ball(g, x + 3, 10, Math.min(3.5, step / 2.6), i < hits ? '#ffffff' : 'rgba(255,255,255,0.28)');
        if (i === need - 1) rect(g, Math.round(x + step - 1), 5, 1, 10, '#1b1423');
      }
      const left = clamp(1 - t / D.seconds, 0, 1);
      rect(g, 150, 8, 44, 4, '#1b1423');
      rect(g, 151, 9, 42 * left, 2, '#f2e4c4');
      drawWeather(g, { ...session, calm }, t);
    },
  };
  return sim;
}

function ball(g, x, y, r, color = '#ffffff') {
  g.fillStyle = '#5a6b85';
  g.beginPath();
  g.arc(x, y, r + 1, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function snowWall(g, x, y, w, h, seed) {
  rect(g, x, y, w, h, '#f7fbff');
  rect(g, x, y + h - 3, w, 3, '#c9d8ee');
  for (let i = 0; i < w; i += 10) {
    const r = 3 + Math.floor(scatter(i + seed) * 3);
    rect(g, x + i + 1, y - r + 2, 8, r, '#f7fbff');
    rect(g, x + i + 2, y + 5 + Math.floor(scatter(i * 3 + seed) * (h - 9)), 4, 1, '#c9d8ee');
  }
}

function snowman(g, x, base, hat, since, scarf) {
  ball(g, x, base - 10, 11);
  ball(g, x, base - 27, 8);
  ball(g, x, base - 40, 6);
  rect(g, x - 3, base - 42, 2, 2, '#1b1423');
  rect(g, x + 2, base - 42, 2, 2, '#1b1423');
  rect(g, x - 1, base - 39, 5, 2, '#e88a2e');
  if (scarf) { rect(g, x - 7, base - 35, 14, 4, '#c23b4e'); rect(g, x + 3, base - 31, 4, 8, '#c23b4e'); }
  const up = hat ? 0 : Math.min(1, since / 0.5);
  if (!hat && since > 0.8) return;
  const hx = x + up * 14;
  const hy = base - 45 - up * 20;
  rect(g, hx - 8, hy - 2, 16, 3, '#2b2136');
  rect(g, hx - 5, hy - 11, 10, 9, '#2b2136');
  rect(g, hx - 5, hy - 5, 10, 2, '#e8463c');
}

function dog(g, x, y, t) {
  const step = Math.floor(t * 6) % 2;
  rect(g, x, y - 8, 13, 6, '#b5773c');
  rect(g, x + 11, y - 12, 6, 6, '#b5773c');
  rect(g, x + 11, y - 14, 2, 3, '#7a4c22');
  rect(g, x - 3, y - 11, 3, 4, '#b5773c');
  rect(g, x + 1 + step, y - 2, 2, 4, '#7a4c22');
  rect(g, x + 9 - step, y - 2, 2, 4, '#7a4c22');
  rect(g, x + 15, y - 10, 1, 1, '#1b1423');
}

function crosshair(g, x, y) {
  for (const [dx, dy, w, h] of [[-9, -1, 6, 2], [3, -1, 6, 2], [-1, -9, 2, 6], [-1, 3, 2, 6]]) {
    rect(g, x + dx - 1, y + dy - 1, w + 2, h + 2, '#1b1423');
    rect(g, x + dx, y + dy, w, h, '#ffd24a');
  }
}

// ------------------------------------------------------------------------------------------------------------------ saklambaç
const SPOTS = [[32, 92], [100, 84], [168, 94], [42, 142], [110, 146], [170, 140]];

function hideGame(ctx) {
  const { session, people, calm } = ctx;
  const H_ = D.hide;
  const seeker = people.get(session.seeker);
  const hiders = session.hidden.map((id) => people.get(id)).filter(Boolean).slice(0, SPOTS.length);
  const kinds = SPOTS.map((_, i) => H_.spots[(i + session.year) % H_.spots.length]);
  const order = SPOTS.map((_, i) => i).sort((a, b) => scatter(a * 17 + session.year + session.day) - scatter(b * 17 + session.year + session.day));
  const spots = SPOTS.map(([x, y], i) => ({ x, y, kind: kinds[i], who: hiders[order.indexOf(i)] ?? null, found: false, seen: -9, peek: -9 }));
  const roles = { helped: seeker.id, hider: hiders[0].id, winner: hiders[0].id };
  const talk = createTalk(H_.lines, [seeker, ...hiders], roles, session.year);
  const sfx = [];
  let t = 0;
  let cursor = 1;
  let looking = null;
  let looks = 0;
  let found = 0;
  let last = null;
  let empties = 0;
  let ease = 0;
  let nextPeek = 0.8;
  let turn = 0;
  let endAt = null;
  let startSaid = false;
  let keys = false;

  function look(i) {
    if (sim.over || looking || endAt !== null || spots[i].found) return;
    cursor = i;
    looking = { i, at: t };
    looks++;
    sfx.push('tap');
  }

  function open(i) {
    const s = spots[i];
    s.seen = t;
    if (s.who) {
      s.found = true;
      found++;
      last = s.who;
      empties = 0;
      roles.hider = s.who.id;
      sfx.push('catch');
      talk.say('found', t, { by: s.who.id });
    } else {
      empties++;
      if (empties >= 2) ease = Math.min(1, ease + 0.5);
      sfx.push('off');
      talk.say('empty', t);
    }
    if (found === hiders.length) endAt = t + 0.9;
  }

  const sim = {
    data: H_,
    over: false,
    talk,
    sfx,
    get t() { return t; },
    get debug() { return { spots: spots.map((s) => ({ x: s.x, y: s.y, has: Boolean(s.who), found: s.found, peek: t < s.peek })), found, looks, cursor }; },
    hint: (input) => (input === 'mouse' ? H_.mouse : H_.hint[input]),
    note: '',
    buttons: () => [],
    press() {},
    pointer(type, x, y) {
      if (type !== 'down') return;
      keys = false;
      const i = spots.findIndex((s) => Math.abs(x - s.x) <= 26 && Math.abs(y - (s.y - 10)) <= 26);
      if (i >= 0) look(i);
    },
    key(code, down) {
      if (!down) return;
      if (code === 'ArrowLeft' || code === 'ArrowRight') { keys = true; cursor = (cursor + (code === 'ArrowRight' ? 1 : spots.length - 1)) % spots.length; }
      else if (code === 'ArrowUp' || code === 'ArrowDown') { keys = true; cursor = (cursor + 3) % spots.length; }
      else if (code === 'Space') { keys = true; look(cursor); }
    },

    step(dt) {
      if (sim.over) return;
      t += dt;
      if (!startSaid && t >= 0.25) startSaid = Boolean(talk.say('start', t, { force: true })) || true;
      if (t >= nextPeek) {
        const left = spots.filter((s) => s.who && !s.found);
        if (left.length) {
          const s = left[turn % left.length];
          s.peek = t + H_.peekSeconds + ease * H_.easePeek;
          turn++;
          roles.hider = s.who.id;
          if (turn % 2 === 0) talk.say('peek', t, { by: s.who.id });
        }
        nextPeek = t + H_.peekEvery;
      }
      if (looking && t - looking.at >= H_.look) { const { i } = looking; looking = null; open(i); }
      if (endAt !== null && t >= endAt) sim.over = true;
      if (t >= H_.seconds) sim.over = true;
    },

    anchor(id) {
      const s = spots.find((x) => x.who?.id === id);
      return s ? { x: s.x, y: s.y - 44 } : { x: 100, y: 114 };
    },

    result() {
      const unfound = spots.filter((s) => s.who && !s.found).map((s) => s.who);
      const pool = unfound.length ? unfound : [last];
      const pick = heroOf({ festivalScene: { past: session.past } }, 'lights', pool.map((p) => p.c), (c) => hiders.findIndex((p) => p.id === c.id));
      const winner = people.get(pick.id);
      const g = !looks ? 0 : !unfound.length ? 2 : 1;
      const play = { w: winner.id, g, h: seeker.id, m: hiders.map((p) => p.id) };
      const tell = !looks ? H_.tell.idle(winner) : unfound.length ? H_.tell.some(winner) : H_.tell.all(winner);
      talk.bubbles.length = 0;
      roles.winner = winner.id;
      const say = (on, by) => talk.say(on, t, { force: true, by });
      const reactions = [say(unfound.length ? 'win' : 'last', winner.id), say('win', seeker.id), say('win', null)];
      return { play, tell, reactions: reactions.filter(Boolean), winner: winner.id };
    },

    draw(g) {
      drawBackdrop(g, { ...session, calm }, t, 56);
      spots.forEach((s, i) => {
        const peek = t < s.peek && !s.found;
        shadow(g, s.x, s.y + 1, 30);
        if (s.who && s.found) drawPerson(g, s.who, s.x + 14, s.y + 6, { pose: 'laugh', scale: 2, t, rate: 3 });
        else if (peek) drawPerson(g, s.who, s.x + (i % 2 ? -13 : 13), s.y - 4, { pose: 'stand', scale: 2, t });
        const shake = looking?.i === i && !calm ? Math.round(Math.sin(t * 40) * 1.5) : peek && !calm ? Math.round(Math.sin(t * 22)) : 0;
        hideSpot(g, s.kind, s.x + shake, s.y);
        if (peek) { rect(g, s.x - 1, s.y - 36, 2, 5, '#1b1423'); rect(g, s.x - 1, s.y - 29, 2, 2, '#1b1423'); }
        if (!s.who && t - s.seen < 1.2) label(g, H_.empty, s.x, s.y - 30, { size: 10, color: '#ffd7a0' });
        if (keys && cursor === i && !sim.over) crosshair(g, s.x, s.y - 12);
      });
      const at = looking ? spots[looking.i] : spots[cursor];
      drawPerson(g, seeker, looking ? at.x - 18 : 100, looking ? at.y + 6 : 120, { pose: looking ? 'bend' : 'stand', facing: looking ? 'right' : 'down', scale: 2, t, rate: 3 });
      // bulunanlar sayacı
      hiders.forEach((_, i) => {
        const x = 8 + i * 11;
        rect(g, x - 1, 5, 9, 9, '#1b1423');
        rect(g, x, 6, 7, 7, i < found ? '#baf28a' : '#e9d9bd');
        if (i < found) { rect(g, x + 1, 9, 2, 2, '#1b1423'); rect(g, x + 3, 10, 1, 2, '#1b1423'); rect(g, x + 4, 8, 2, 2, '#1b1423'); }
      });
      const left = clamp(1 - t / H_.seconds, 0, 1);
      rect(g, 150, 8, 44, 4, '#1b1423');
      rect(g, 151, 9, 42 * left, 2, '#f2e4c4');
      drawWeather(g, { ...session, calm }, t);
    },
  };
  return sim;
}

function hideSpot(g, kind, x, y) {
  if (kind === 'barrel') { rect(g, x - 11, y - 24, 22, 24, '#8a5a30'); for (const dy of [-21, -6]) rect(g, x - 12, y + dy, 24, 3, '#5b5f6b'); rect(g, x - 2, y - 24, 1, 24, '#6b4220'); rect(g, x - 11, y - 27, 22, 4, '#f7fbff'); }
  else if (kind === 'bush') { rect(g, x - 16, y - 16, 32, 16, '#3f7a46'); rect(g, x - 11, y - 23, 22, 9, '#3f7a46'); for (const dx of [-14, -4, 8]) rect(g, x + dx, y - 22, 7, 4, '#f7fbff'); }
  else if (kind === 'tree') { rect(g, x - 5, y - 20, 10, 20, '#6b4220'); rect(g, x - 16, y - 34, 32, 16, '#2f6b52'); rect(g, x - 10, y - 44, 20, 12, '#2f6b52'); rect(g, x - 16, y - 34, 32, 3, '#f7fbff'); rect(g, x - 10, y - 44, 20, 3, '#f7fbff'); }
  else if (kind === 'cart') { rect(g, x - 17, y - 22, 34, 15, '#a9733f'); rect(g, x - 17, y - 24, 34, 3, '#f7fbff'); for (const dx of [-13, 7]) { rect(g, x + dx, y - 8, 8, 8, '#3a2416'); rect(g, x + dx + 3, y - 5, 2, 2, '#c8945a'); } }
  else if (kind === 'hay') { rect(g, x - 15, y - 20, 30, 20, '#d9b45a'); rect(g, x - 10, y - 25, 20, 6, '#d9b45a'); for (const dx of [-10, -2, 7]) rect(g, x + dx, y - 16, 1, 12, '#a9852f'); rect(g, x - 10, y - 26, 20, 2, '#f7fbff'); }
  else { rect(g, x - 13, y - 22, 26, 22, '#b9894c'); rect(g, x - 13, y - 22, 26, 3, '#7a4c22'); rect(g, x - 13, y - 3, 26, 3, '#7a4c22'); rect(g, x - 2, y - 22, 4, 22, '#7a4c22'); rect(g, x - 13, y - 25, 26, 4, '#f7fbff'); }
}
