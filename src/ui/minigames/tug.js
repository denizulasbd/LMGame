// (58.0) Halat çekme oyunu: oyuncu yardım ettiği kişinin takımının temposunu tutar. Halka daireye değdiği an "Asıl!". İyi tempoda
// takım birlikte asılır (yüzlerinden belli olur). Kazanmak için gereken tam vuruş sayısı iki takımın gerçek gücünden (yaş, enerji,
// huy, meslek: pullPower) gelir. Zar yok.
import { TUG as D } from '../../data/minigames/tug.js';
import { heroOf, pullPower } from '../../systems/FestivalGames.js';
import { H, W, clamp, rect, shadow, label, drawBackdrop, drawWeather, drawPerson, createTalk } from './stage.js';

const ROPE_Y = 112;
const FEET = 130;

export const tug = {
  key: 'tug',
  data: D,

  create(ctx) {
    const { session, people, calm } = ctx;
    const side = Math.max(0, session.teams.findIndex((t) => t.includes(session.helped)));
    const team = (s) => session.teams[s].map((id) => people.get(id)).filter(Boolean);
    const mine = team(side).sort((a, b) => Number(b.id === session.helped) - Number(a.id === session.helped));
    const theirs = team(1 - side);
    const power = (list) => list.reduce((n, p) => n + pullPower(p.c), 0) || 1;
    const need = clamp(Math.round(D.need + ((power(theirs) - power(mine)) / power(mine)) * D.powerWeight), ...D.needRange);
    const helped = mine[0];
    const rival = [...theirs].sort((a, b) => pullPower(b.c) - pullPower(a.c) || a.id - b.id)[0];
    const mate = mine[1] ?? helped;
    const talk = createTalk(D.lines, [...mine, ...theirs], { helped: helped.id, rival: rival.id, mate: mate.id }, session.year);
    const novelty = D.novelty[(session.year - 1) % D.novelty.length];
    const beats = Array.from({ length: D.beats }, (_, i) => D.first + i * D.period);
    const judged = beats.map(() => null);
    const last = beats.at(-1);
    const sfx = [];
    let t = 0;
    let good = 0;
    let passed = 0;
    let ease = 0;
    let misses = 0;
    let pressed = false;
    let word = null;
    let off = 0;
    let mood = { kind: 'stand', until: 0 };
    let won = null;
    let lateSaid = false;
    let startSaid = false;
    const window_ = () => D.window + ease * D.easeWindow;

    function settle(i, verdict) {
      judged[i] = verdict;
      passed++;
      if (verdict === 'hit') {
        good++;
        misses = 0;
        ease = Math.max(0, ease - 0.25);
        mood = { kind: 'pull', until: t + 0.8 };
        sfx.push('good');
        talk.say('hit', t);
      } else {
        misses++;
        if (misses >= 2) ease = Math.min(1, ease + 0.34);
        mood = { kind: 'off', until: t + 0.8 };
        if (verdict !== 'none') sfx.push('off');
        talk.say('off', t);
      }
      word = { key: verdict, until: t + 0.75 };
    }

    function press() {
      if (sim.over || won !== null) return;
      const i = beats.findIndex((b) => t >= b - D.period / 2 && t < b + D.period / 2);
      if (i < 0 || judged[i] !== null) return;
      pressed = true;
      const err = t - beats[i];
      settle(i, Math.abs(err) <= window_() ? 'hit' : err < 0 ? 'early' : 'late');
    }

    const sim = {
      data: D,
      over: false,
      talk,
      sfx,
      get t() { return t; },
      get debug() { return { good, need, passed, judged: [...judged], beats, ease, won, off }; },
      hint: (input) => (input === 'mouse' ? D.mouse : D.hint[input]),
      note: D.novelHint[novelty],
      buttons: () => [{ id: 'pull', label: D.pull }],
      press,
      pointer(type) {
        if (type === 'down') press();
      },
      key(code, down) {
        if (down && (code === 'Space' || code === 'ArrowLeft' || code === 'ArrowDown')) press();
      },

      step(dt) {
        if (sim.over) return;
        t += dt;
        if (!startSaid && t >= 0.25) startSaid = Boolean(talk.say('start', t, { force: true })) || true;
        beats.forEach((b, i) => { if (judged[i] === null && t > b + window_()) settle(i, 'none'); });
        if (!lateSaid && t > last - 4) lateSaid = Boolean(talk.say('late', t));
        if (won === null && t >= last + 0.7) {
          won = pressed && good >= need;
          mood = { kind: 'end', until: 99 };
          sfx.push('thud');
        }
        const score = good - (need * passed) / D.beats;
        const goal = won === null ? clamp(-score * D.perBeat + (calm ? 0 : Math.sin(t * 5) * 1.5), -12, 12) : won ? -14 : 14;
        off += (goal - off) * Math.min(1, dt * (won === null ? 5 : 8));
        if (t >= D.seconds) sim.over = true;
      },

      anchor(id) {
        const i = mine.findIndex((p) => p.id === id);
        // sözler ayakların altında: tempo halkasını ve "Tam!" yazısını örtmez
        if (i >= 0) return { x: clamp(82 + off - i * 15, 20, 180), y: H - 2 };
        const j = theirs.findIndex((p) => p.id === id);
        return { x: clamp(118 + off + Math.max(0, j) * 15, 20, 180), y: H - 2 };
      },

      result() {
        const victory = won ?? (pressed && good >= need);
        const winners = victory ? mine : theirs;
        const hero = heroOf({ festivalScene: { past: session.past } }, 'sun', winners.map((p) => p.c), pullPower);
        const g = !pressed ? 0 : victory && good >= need + D.goodExtra ? 2 : 1;
        const play = { w: hero.id, g, s: victory ? side : 1 - side, h: helped.id, m: mine.map((p) => p.id) };
        const w = people.get(hero.id);
        const tell = !pressed ? D.tell.idle(helped, w) : victory ? (g === 2 ? D.tell.good(helped, w) : D.tell.mid(helped, w)) : D.tell.lose(helped, w);
        talk.bubbles.length = 0;
        const say = (on, by) => talk.say(on, t, { force: true, by });
        const reactions = victory ? [say('win', helped.id), say('win', rival.id), mate !== helped && say('win', mate.id)] : [say('lose', helped.id), say('lose', rival.id), mate !== helped && say('lose', mate.id)];
        return { play, tell, reactions: reactions.filter(Boolean), winner: hero.id };
      },

      draw(g) {
        drawBackdrop(g, { ...session, calm }, t, 62);
        // Seyirci sıraları yerine: tebeşir çizgisi, küçük yenilik
        if (novelty === 'puddle') { rect(g, 86, FEET + 2, 28, 5, '#6d5634'); rect(g, 90, FEET + 3, 18, 2, '#9db7c9'); }
        if (novelty === 'goat') drawGoat(g, 100, 74, t);
        if (novelty === 'drum') drawDrum(g, 100, 74, beats.some((b) => Math.abs(t - b) < 0.12));
        rect(g, 99, FEET - 10, 2, 18, 'rgba(255,255,255,0.8)');
        const end = won !== null;
        const draw = (list, mineSide) => {
          const dir = mineSide ? -1 : 1;
          const facing = mineSide ? 'right' : 'left';
          const lost = end && (won ? !mineSide : mineSide);
          // iki sıra: arkadakiler biraz yukarıda (yüzler görünsün); önce arka sıra çizilir
          [1, 3, 0, 2, 4].forEach((i) => {
            const p = list[i];
            if (!p) return;
            const x = 100 + off + dir * (18 + i * 15);
            const base = FEET - (i % 2 ? 17 : 0);
            shadow(g, x, base, 14);
            let pose = 'stand';
            if (end) pose = lost ? (i % 2 ? 'fall' : 'tumble') : 'cheer';
            else if (mineSide) pose = mood.until > t && mood.kind === 'pull' ? 'pull' : mood.until > t && mood.kind === 'off' ? 'strain' : t > D.first - 0.5 ? 'carry' : 'stand';
            else pose = t > D.first - 0.5 ? (Math.floor(t / D.period * 2) % 2 ? 'pull' : 'carry') : 'stand';
            drawPerson(g, p, x, base + (end && lost ? 2 : 0), { scale: 2, pose, facing: end && !lost ? 'down' : facing, t: t + (mineSide ? 0 : i * 0.2), rate: pose === 'strain' ? 6 : 3 });
            if (mineSide && mood.kind === 'off' && mood.until > t && !calm && i < 2) rect(g, x + 5, base - 38 + ((t * 20) % 6), 2, 3, '#bfe6ff');
          });
        };
        draw(mine, true);
        draw(theirs, false);
        // İp ve ortasındaki kurdele
        const x0 = 100 + off - (18 + (Math.min(5, mine.length) - 1) * 15) - 8;
        const x1 = 100 + off + (18 + (Math.min(5, theirs.length) - 1) * 15) + 8;
        const slack = end ? 3 : 0;
        for (let x = Math.round(x0); x <= x1; x++) {
          const y = ROPE_Y + Math.round(Math.sin(x * 0.2) * slack);
          rect(g, x, y, 1, 3, '#3a2416');
          rect(g, x, y, 1, 2, x % 4 < 2 ? '#e6c98a' : '#b98d4c');
        }
        const m = Math.round(100 + off);
        rect(g, m - 3, ROPE_Y - 2, 6, 10, '#3a1420');
        rect(g, m - 2, ROPE_Y - 1, 4, 8, '#e8463c');
        rect(g, m - 2, ROPE_Y + 2, 4, 2, '#ffffff');
        label(g, D.mine, clamp(100 + off - 46, 34, 70), FEET + 14, { size: 8, color: '#fff2c4' });
        if (!end) drawBeat(g);
        if (word && word.until > t) label(g, D.word[word.key], 100, 66, { size: 13, color: word.key === 'hit' ? '#baf28a' : '#ffd7a0' });
        drawWeather(g, { ...session, calm }, t);
      },
    };

    /** Halka: sabit daireye doğru daralan halka; tam üstüne geldiği an vuruş. */
    function drawBeat(g) {
      const cx = 100;
      const cy = 46;
      const R = 11;
      const i = beats.findIndex((b) => t >= b - D.lead && t <= b + window_());
      const now = i >= 0 && Math.abs(t - beats[i]) <= window_();
      ring(g, cx, cy, R, '#1b1423', 4);
      ring(g, cx, cy, R, now ? '#ffffff' : '#ffe9a8', now ? 3 : 2);
      if (i >= 0 && judged[i] === null) {
        const k = clamp((beats[i] - t) / D.lead, 0, 1);
        const r = R + k * 24;
        ring(g, cx, cy, r, '#1b1423', 3);
        ring(g, cx, cy, r, '#ff8a5c', 1.5);
      }
      if (t < D.first - D.lead) label(g, D.ready, cx, cy, { size: 9 });
      else if (now && judged[i] === null) label(g, D.pull, cx, cy, { size: 9 });
      // kaçıncı vuruştayız: küçük düğümler (dolu: tam, boş: kaçan)
      beats.forEach((_, k) => {
        const x = W / 2 - (beats.length * 7) / 2 + k * 7;
        rect(g, x, 3, 5, 5, '#1b1423');
        rect(g, x + 1, 4, 3, 3, judged[k] === 'hit' ? '#baf28a' : judged[k] ? '#5a4a5e' : '#e9d9bd');
        if (judged[k] && judged[k] !== 'hit') rect(g, x + 2, 5, 1, 1, '#ffffff');
      });
    }
    return sim;
  },
};

function ring(g, x, y, r, color, width) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
}

function drawGoat(g, x, y, t) {
  const bob = Math.floor(t * 1.5) % 4 === 0 ? 1 : 0;
  rect(g, x - 8, y - 8, 14, 7, '#f4efe2');
  rect(g, x - 7, y - 1, 2, 5, '#6b5a4a');
  rect(g, x + 3, y - 1, 2, 5, '#6b5a4a');
  rect(g, x + 5, y - 13 + bob, 6, 7, '#f4efe2');
  rect(g, x + 6, y - 16 + bob, 1, 3, '#6b5a4a');
  rect(g, x + 9, y - 16 + bob, 1, 3, '#6b5a4a');
  rect(g, x + 9, y - 11 + bob, 1, 1, '#1b1423');
}

function drawDrum(g, x, y, beat) {
  rect(g, x - 9, y - 10, 18, 12, '#b5482e');
  rect(g, x - 9, y - 12, 18, 3, '#f2e4c4');
  for (let i = -8; i < 9; i += 4) rect(g, x + i, y - 8, 1, 10, '#f2c14e');
  if (beat) { rect(g, x - 14, y - 16, 2, 4, '#ffffff'); rect(g, x + 12, y - 16, 2, 4, '#ffffff'); }
}
