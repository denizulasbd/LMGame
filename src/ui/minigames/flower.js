// (58.0) Çiçek yarışı oyunu: oyuncu yarışan sakinin sepetini tutar. Rüzgârda süzülen çiçekler sepete düşerse sayılır; arı konmuş
// çiçeğe dokunursa arı sakini kovalar. Rakip, yarışın gerçek en iyisidir (yaşı, enerjisi, huyu: flowersFor). Zar yok: çiçeklerin
// yeri yıla ve kişiye göre sabittir.
import { FLOWER as D } from '../../data/minigames/flower.js';
import { getFestivalProp } from '../../art/sprites/index.js';
import { flowersFor } from '../../systems/FestivalScene.js';
import { W, H, clamp, scatter, rect, shadow, drawBackdrop, drawWeather, drawPerson, createTalk, freshOf } from './stage.js';

const CATCH_Y = 119;
const GROUND_Y = 160;
const BASKET_Y = 130; // sepet başın üstünde tutulur: yüz görünür
const PETALS = ['#ff9ac1', '#ffd25e', '#b48cff', '#ff8a6b', '#ffffff'];

export const flower = {
  key: 'flower',
  data: D,

  create(ctx) {
    const { session, people, calm } = ctx;
    const helped = people.get(session.helped);
    const others = session.players.map((id) => people.get(id)).filter((p) => p && p.id !== helped.id);
    const rival = [...freshOf(others, session.past)].sort((a, b) => flowersFor(b.c) - flowersFor(a.c) || a.id - b.id)[0] ?? null;
    const need = rival ? D.need + flowersFor(rival.c) + (session.year % 2) : D.need + flowersFor(helped.c);
    const roles = { helped: helped.id, ...(rival ? { rival: rival.id } : {}) };
    const cast = [helped, ...(rival ? [rival] : []), ...others.filter((p) => p !== rival)].slice(0, 7);
    const talk = createTalk(D.lines, cast, roles, session.year);
    const novelty = D.novelty[(session.year - 1) % D.novelty.length];
    const wind = session.weather === 'rainy' ? 1.7 : session.weather === 'cloudy' ? 1.35 : 1;
    const crowd = others.filter((p) => p !== rival).slice(0, 4);

    // Çiçeklerin sırası: her biri bir öncekinden yetişilecek uzaklıkta düşer
    const count = Math.floor((D.seconds - D.fallSeconds - 0.6) / D.spawnEvery);
    let px = 100;
    const plan = Array.from({ length: count }, (_, i) => {
      const k = session.year * 31 + helped.id * 7 + i * 11;
      px = clamp(px + (scatter(k) - 0.5) * 130, 24, 176);
      if (Math.abs(px - (rival ? 176 : 100)) < 4) px -= 18;
      return { at: 0.5 + i * D.spawnEvery, x: px, phase: scatter(k + 3) * 6.28, color: i % PETALS.length, bee: i % D.beeEvery === D.beeEvery - 2, gold: novelty === 'golden' && i === Math.floor(count * 0.6) };
    });

    let t = 0;
    let ease = 0;
    let next = 0;
    let x = 100;
    let target = null;
    let dir = 0;
    let touched = false;
    let stunned = 0;
    let caught = 0;
    let dragging = false;
    let lateSaid = false;
    const air = [];
    const fallen = [];
    const puffs = [];
    const held = { ArrowLeft: false, ArrowRight: false };
    const sfx = [];
    const half = () => D.half + ease * D.easeHalf;

    const sim = {
      data: D,
      over: false,
      talk,
      sfx,
      get t() { return t; },
      get progress() { return t / D.seconds; },
      get debug() { return { x, caught, need, ease, touched, air: air.map((f) => ({ x: f.now, y: f.y, bee: f.bee })), half: half() }; },
      hint: (input) => (input === 'mouse' ? D.mouse : D.hint[input]),
      note: D.novelHint[novelty],
      buttons: () => [],
      press() {},

      pointer(type, mx) {
        if (type === 'down') dragging = true;
        if (type === 'up') dragging = false;
        if (type === 'down' || (type === 'move' && dragging)) {
          target = clamp(mx, 14, 186);
          touched = true;
        }
      },

      key(code, down) {
        if (!(code in held)) return;
        held[code] = down;
        dir = (held.ArrowRight ? 1 : 0) - (held.ArrowLeft ? 1 : 0);
        if (down) {
          target = null;
          touched = true;
        }
      },

      step(dt) {
        if (sim.over) return;
        t += dt;
        if (t >= 0.25 && t - dt < 0.25) talk.say('start', t, { force: true });
        if (!lateSaid && t > D.seconds * 0.72) lateSaid = Boolean(talk.say('late', t));
        if (stunned > 0) stunned -= dt;
        else if (dir) x = clamp(x + dir * D.speed * dt, 14, 186);
        else if (target !== null) x += clamp(target - x, -260 * dt, 260 * dt);
        while (next < plan.length && t >= plan[next].at) {
          const p = plan[next++];
          air.push({ ...p, y: -6, age: 0, now: p.x });
        }
        const speed = ((CATCH_Y + 6) / D.fallSeconds) * (1 - D.easeSlow * ease);
        for (let i = air.length - 1; i >= 0; i--) {
          const f = air[i];
          const before = f.y;
          f.age += dt;
          f.y += speed * dt;
          f.now = clamp(f.x + Math.sin(f.age * 2.1 + f.phase) * 7 * wind, 6, 194);
          if (before < CATCH_Y && f.y >= CATCH_Y && touched && stunned <= 0 && Math.abs(f.now - x) <= half()) {
            air.splice(i, 1);
            if (f.bee) {
              stunned = D.beeSeconds;
              caught = Math.max(0, caught - 1);
              sfx.push('bee');
              talk.say('bee', t, { force: true });
            } else {
              const n = f.gold ? 2 : 1;
              caught += n;
              ease = Math.max(0, ease - 0.12);
              sfx.push('catch');
              puffs.push({ x: f.now, y: CATCH_Y - 2, t: 0, color: f.gold ? '#ffd25e' : PETALS[f.color] });
              talk.say(f.gold ? 'golden' : 'catch', t, { force: f.gold });
            }
            continue;
          }
          if (f.y >= GROUND_Y) {
            air.splice(i, 1);
            fallen.push({ x: f.now, color: f.color, t: 0 });
            if (!f.bee && touched) {
              ease = Math.min(1, ease + 0.2);
              talk.say('miss', t);
            }
          }
        }
        for (const f of fallen) f.t += dt;
        for (const p of puffs) p.t += dt;
        if (puffs.length && puffs[0].t > 0.5) puffs.shift();
        if (t >= D.seconds) sim.over = true;
      },

      /** Rakibin o ana dek topladığı (son çiçekte tam `need`). */
      rivalCount: () => (rival ? Math.floor(need * clamp(t / (D.seconds - 1), 0, 1)) : 0),

      anchor(id) {
        if (id === helped.id) return { x, y: 108 };
        if (rival && id === rival.id) return { x: 180, y: 54 };
        const i = crowd.findIndex((p) => p.id === id);
        return i >= 0 ? { x: 22 + i * 26, y: 54 } : { x: 100, y: 50 };
      },

      result() {
        const won = !rival || (touched && caught >= need);
        const g = !touched ? 0 : won && caught >= need + D.goodExtra ? 2 : 1;
        const winner = won ? helped : rival;
        const n = won ? Math.max(1, caught) : Math.max(need, caught + 1);
        const play = { w: winner.id, g, n, h: helped.id, m: [helped.id, ...others.map((p) => p.id)] };
        let tell;
        if (!rival) tell = D.tell.solo(helped);
        else if (!touched) tell = D.tell.idle(helped, rival);
        else if (won) tell = g === 2 ? D.tell.good(helped) : D.tell.mid(helped);
        else tell = D.tell.lose(helped, rival);
        talk.bubbles.length = 0;
        const say = (on, by) => talk.say(on, t, { force: true, by });
        const reactions = won
          ? [say('win', helped.id), rival && say('win', rival.id), say('win', null)]
          : [say('lose', helped.id), say('lose', rival.id), say('lose', null)];
        return { play, tell, reactions: reactions.filter(Boolean), winner: winner.id };
      },

      draw(g) {
        drawBackdrop(g, { ...session, calm }, t, 64);
        // Arkada öteki yarışmacılar (küçük) ve çiçekli çalılar
        crowd.forEach((p, i) => drawPerson(g, p, 22 + i * 26, 80, { scale: 1, pose: sim.over ? 'cheer' : 'clap', t: t + i * 0.3 }));
        for (let i = 0; i < 12; i++) {
          const bx = (i * 37 + 9) % W;
          const by = 82 + ((i * 29) % 30);
          rect(g, bx, by, 3, 2, '#4f8a45');
          rect(g, bx + 1, by - 1, 1, 1, PETALS[i % PETALS.length]);
        }
        const basket = getFestivalProp('basket').sprite;
        if (rival) {
          // rakip geride, yamaçta: senin sakinin sağa gittiğinde üst üste binmez
          shadow(g, 180, 98, 20);
          drawPerson(g, rival, 180, 98, { scale: 2, pose: sim.over ? 'cheer' : 'bend', t, rate: 2 });
          drawBasket(g, basket, 163, 98, sim.rivalCount(), 2);
        }
        for (const f of fallen) if (f.t < 4) drawFlower(g, f.x, GROUND_Y + 1, PETALS[f.color], 0, f.t > 3 ? 0.4 : 0.8);
        const chase = stunned > 0;
        const hx = chase && !calm ? x + Math.sin(t * 14) * 10 : x;
        shadow(g, hx, 166, 24);
        drawPerson(g, helped, hx, 166, { scale: 2, pose: chase ? 'walk' : sim.over ? 'cheer' : 'carry', facing: chase ? (Math.cos(t * 14) > 0 ? 'right' : 'left') : 'down', t, rate: 7 });
        if (!chase) drawBasket(g, basket, x, touched ? BASKET_Y : 166, caught, 3);
        if (!sim.over) {
          for (const f of air) {
            drawFlower(g, f.now, f.y, f.gold ? '#ffd23f' : PETALS[f.color], calm ? 0 : f.age * 3, 1);
            if (f.gold) { rect(g, f.now - 5, f.y - 6, 1, 1, '#fff6c0'); rect(g, f.now + 5, f.y - 3, 1, 1, '#fff6c0'); }
            if (f.bee) drawBee(g, f.now + 2, f.y - 4, t);
          }
        }
        if (chase) drawBee(g, hx + Math.cos(t * 9) * 14, 126 + Math.sin(t * 11) * 5, t);
        for (const p of puffs) for (let i = 0; i < 6; i++) rect(g, p.x + Math.cos(i) * p.t * 26, p.y + Math.sin(i) * p.t * 14, 2, 2, p.color);
        if (novelty === 'butterfly' && !calm) drawButterfly(g, (t * 26) % 240 - 20, 88 + Math.sin(t * 3) * 12, t);
        if (novelty === 'petals' && !calm) for (let i = 0; i < 14; i++) rect(g, (scatter(i) * W + t * 20 * wind) % W, (scatter(i + 40) * H + t * 26) % H, 2, 2, 'rgba(255, 170, 200, 0.7)');
        drawWeather(g, { ...session, calm }, t);
        if (!touched && !sim.over) drawHandle(g, x, 158, t, calm);
      },
    };
    return sim;
  },
};

function drawFlower(g, x, y, color, spin, alpha) {
  g.save();
  g.globalAlpha = alpha;
  const a = Math.round(Math.sin(spin) * 1);
  rect(g, x - 2 + a, y - 5, 4, 3, color);
  rect(g, x - 2 - a, y + 2, 4, 3, color);
  rect(g, x - 5, y - 2 - a, 3, 4, color);
  rect(g, x + 2, y - 2 + a, 3, 4, color);
  rect(g, x - 2, y - 2, 4, 4, '#ffe14a');
  rect(g, x - 1, y - 1, 2, 2, '#b5561c');
  g.restore();
}

/** Arı: çizgili gövde ve iki kanat (biçimiyle de belli; yalnızca renge bağlı değil). */
function drawBee(g, x, y, t) {
  const up = Math.floor(t * 14) % 2;
  rect(g, x - 4, y - 6 + up, 3, 3, '#ffffff');
  rect(g, x + 1, y - 6 + up, 3, 3, '#ffffff');
  rect(g, x - 6, y - 3, 11, 7, '#2a1a10');
  rect(g, x - 5, y - 2, 2, 5, '#ffcf33');
  rect(g, x - 1, y - 2, 2, 5, '#ffcf33');
  rect(g, x + 5, y - 1, 2, 2, '#2a1a10');
}

function drawButterfly(g, x, y, t) {
  const o = Math.floor(t * 8) % 2 ? 4 : 2;
  rect(g, x - o, y - 2, o, 5, '#6fb8ff');
  rect(g, x + 1, y - 2, o, 5, '#6fb8ff');
  rect(g, x, y - 2, 1, 5, '#23233a');
}

/** Sepet ve içinde biriken çiçekler (sayı yazmaz: doluluk görünür). */
function drawBasket(g, sprite, x, y, n, scale) {
  const w = sprite.width * scale;
  const h = sprite.height * scale;
  for (let i = 0; i < Math.min(14, n); i++) {
    const fx = x - w / 2 + 4 + ((i * 7) % (w - 8));
    const fy = y - h + 4 - Math.floor(i / 5) * 3;
    rect(g, fx - 2, fy - 2, 4, 4, PETALS[i % PETALS.length]);
    rect(g, fx - 1, fy - 1, 2, 2, '#ffe14a');
  }
  g.drawImage(sprite, Math.round(x - w / 2), Math.round(y - h + 4), w, h);
}

/** İlk dokunuşa dek: sepetin iki yanında gidip gelen oklar. */
function drawHandle(g, x, y, t, calm) {
  const d = calm ? 4 : 4 + Math.sin(t * 5) * 3;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) rect(g, x + s * (24 + d + i), y - 2 - (4 - i), 1, 9 - i * 2, '#ffffff');
    rect(g, x + s * (18 + d) - 3, y - 1, 6, 3, '#ffffff');
  }
}
