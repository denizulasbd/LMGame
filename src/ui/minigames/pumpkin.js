// (58.0) Kabak yarışı oyunu: oyuncu hakemdir. Kabağa dokunup yaylı tartıya alır; yayın ne kadar uzadığı ve sahibinin nasıl
// taşıdığı ağırlığı belli eder (ağırlık gerçek: pumpkinSize). İri görünen ağır olmayabilir. Seçtiği kabak yarışı kazanır.
import { PUMPKIN as D } from '../../data/minigames/pumpkin.js';
import { getFestivalProp } from '../../art/sprites/index.js';
import { heroOf } from '../../systems/FestivalGames.js';
import { W, clamp, scatter, rect, shadow, label, drawBackdrop, drawWeather, drawPerson, createTalk } from './stage.js';

const TABLE_Y = 136;
const PIVOT = { x: 100, y: 14 };
const PAN_Y = 44; // boş tartının kefesi

export const pumpkin = {
  key: 'pumpkin',
  data: D,

  create(ctx) {
    const { session, people, calm } = ctx;
    // Masadaki sıra her yıl karışır: en ağır kabak hep aynı yerde durmasın (ağırlıkla ilgisiz bir anahtar)
    const weights = session.players.map((id, i) => ({ id, w: session.weights[i], size: session.sizes[i], key: scatter(id * 31 + session.year * 7 + session.day) }))
      .filter((x) => people.get(x.id)).sort((a, b) => a.key - b.key);
    const owners = weights.map((x) => people.get(x.id));
    const max = Math.max(...weights.map((x) => x.w));
    const min = Math.min(...weights.map((x) => x.w));
    const ratio = (i) => (max - min > 1e-9 ? (weights[i].w - min) / (max - min) : 0.5);
    const sagOf = (i) => D.sag[0] + ratio(i) * (D.sag[1] - D.sag[0]);
    const best = owners[weights.findIndex((x) => x.w >= max - 1e-9)];
    const roles = { best: best.id, chosen: null };
    const talk = createTalk(D.lines, owners, roles, session.year);
    const novelty = D.novelty[(session.year - 1) % D.novelty.length];
    const special = Math.floor(scatter(session.year * 13 + owners.length) * owners.length);
    const gap = Math.min(40, 184 / owners.length);
    const xOf = (i) => Math.round(100 + (i - (owners.length - 1) / 2) * gap);
    // Görünen irilik ağırlıktan bağımsız: yalnızca çeşni
    const look = owners.map((p) => 1 + ((p.id * 7 + session.year) % 3));
    const sfx = [];
    let t = 0;
    let cursor = 0;
    let lifted = null;
    let liftAt = 0;
    let lifts = 0;
    let chosen = null;
    let chosenAt = 0;
    let acted = false;
    let seen = 0;
    let catAt = null;
    let lateSaid = false;
    let startSaid = false;
    let reacted = false;

    function lift(i) {
      if (chosen !== null || sim.over || i < 0 || i >= owners.length) return;
      cursor = i;
      if (lifted === i) return;
      acted = true;
      lifted = i;
      liftAt = t;
      lifts++;
      reacted = false;
      sfx.push('tap');
      if (novelty === 'cat' && i === special && catAt === null) catAt = t;
    }
    function choose() {
      if (lifted === null || chosen !== null || sim.over) return;
      chosen = lifted;
      chosenAt = t;
      roles.chosen = owners[chosen].id;
      sfx.push('good');
    }

    const sim = {
      data: D,
      over: false,
      talk,
      sfx,
      get t() { return t; },
      get debug() { return { lifted, chosen, weights: weights.map((x) => x.w), sags: owners.map((_, i) => sagOf(i)), xs: owners.map((_, i) => xOf(i)) }; },
      hint: (input) => (input === 'mouse' ? D.mouse : D.hint[input]),
      note: D.novelHint[novelty],
      buttons: () => (chosen === null ? [{ id: 'choose', label: D.choose, disabled: lifted === null }] : []),
      press(id) {
        if (id === 'choose') choose();
      },
      pointer(type, x, y) {
        if (type !== 'down' || y < 72) return;
        const i = owners.findIndex((_, k) => Math.abs(x - xOf(k)) <= gap / 2);
        if (i >= 0) lift(i);
      },
      key(code, down) {
        if (!down) return;
        if (code === 'ArrowLeft' || code === 'ArrowRight') lift(lifted === null ? cursor : clamp(cursor + (code === 'ArrowRight' ? 1 : -1), 0, owners.length - 1));
        else if (code === 'ArrowUp') lift(cursor);
        else if (code === 'Space') (lifted === null ? lift(cursor) : choose());
      },

      step(dt) {
        if (sim.over) return;
        t += dt;
        if (!startSaid && t >= 0.25) startSaid = Boolean(talk.say('start', t, { force: true })) || true;
        if (lifted !== null && !reacted && t - liftAt >= D.liftSeconds) {
          reacted = true;
          seen = Math.max(seen, sagOf(lifted));
          const r = ratio(lifted);
          talk.say(r > 0.66 ? 'heavy' : r < 0.34 ? 'light' : 'mid', t, { by: owners[lifted].id });
        }
        if (catAt !== null && t - catAt > 1.6 && t - dt - catAt <= 1.6) talk.say('cat', t, { force: true });
        if (!lateSaid && t > D.seconds * 0.65 && chosen === null) lateSaid = Boolean(talk.say('late', t));
        if (chosen !== null && t - chosenAt > 1.3) sim.over = true;
        if (t >= D.seconds) sim.over = true;
      },

      anchor(id) {
        const i = owners.findIndex((p) => p.id === id);
        return { x: xOf(Math.max(0, i)), y: 170 }; // masanın altında: tartıyı ve yüzleri kapatmasın
      },

      result() {
        const pick = chosen ?? lifted;
        const winner = pick !== null ? owners[pick] : people.get(heroOf({ festivalScene: { past: session.past } }, 'harvest', owners.map((p) => p.c), (c) => weights[owners.findIndex((p) => p.c === c)].w).id);
        const index = owners.findIndex((p) => p.id === winner.id);
        const right = weights[index].w >= max - 1e-9;
        const g = !acted ? 0 : right ? 2 : 1;
        const play = { w: winner.id, g, n: weights[index].size + 1, m: owners.map((p) => p.id) };
        const tell = !acted ? D.tell.idle(winner) : right ? D.tell.good(winner) : D.tell.lose(winner, best);
        talk.bubbles.length = 0;
        roles.chosen = winner.id;
        const say = (on, by) => talk.say(on, t, { force: true, by });
        const reactions = [say('win', winner.id), acted && right ? say('right', null) : !right ? say('protest', best.id) : say('win', null)];
        return { play, tell, reactions: reactions.filter(Boolean), winner: winner.id };
      },

      draw(g) {
        drawBackdrop(g, { ...session, calm }, t, 70);
        const done = chosen !== null;
        // Tartı: askı, yay, cetvel ve kefe
        const k = lifted === null ? 0 : clamp((t - liftAt) / D.liftSeconds, 0, 1);
        const bounce = lifted === null || calm ? 0 : Math.sin((t - liftAt) * 14) * 4 * Math.max(0, 1 - (t - liftAt) / 1.4);
        const cat = catAt !== null && lifted === special && t - catAt < 1.4;
        const sag = lifted === null ? 0 : sagOf(lifted) * k + bounce * k + (cat ? 7 : 0);
        const panY = PAN_Y + sag;
        rect(g, PIVOT.x - 30, PIVOT.y - 7, 60, 4, '#5b3b22');
        rect(g, PIVOT.x - 30, PIVOT.y - 7, 3, TABLE_Y - 60, '#5b3b22');
        rect(g, PIVOT.x + 27, PIVOT.y - 7, 3, TABLE_Y - 60, '#5b3b22');
        const coils = 8;
        for (let i = 0; i < coils; i++) {
          const y = PIVOT.y - 3 + ((panY - 16 - (PIVOT.y - 3)) * i) / coils;
          rect(g, PIVOT.x + (i % 2 ? -4 : -1), y, 6, 2, '#c9ced8');
        }
        rect(g, PIVOT.x - 18, panY, 36, 3, '#8b93a3');
        rect(g, PIVOT.x - 16, panY - 16, 2, 16, '#8b93a3');
        rect(g, PIVOT.x + 14, panY - 16, 2, 16, '#8b93a3');
        // Cetvel: kefenin indiği yer; en ağır tartının çentiği
        for (let y = PAN_Y; y <= PAN_Y + D.sag[1] + 8; y += 6) rect(g, PIVOT.x + 31, y, 5, 1, '#1b1423');
        rect(g, PIVOT.x + 31, PAN_Y, 2, D.sag[1] + 8, '#1b1423');
        if (lifted !== null) { rect(g, PIVOT.x + 34, panY - 1, 9, 3, '#e8463c'); }
        if (seen && (t > D.notchAfter || lifts >= 3)) { rect(g, PIVOT.x + 33, PAN_Y + seen - 2, 14, 4, '#1b1423'); rect(g, PIVOT.x + 34, PAN_Y + seen - 1, 12, 2, '#ffffff'); }
        label(g, D.scale, PIVOT.x - 46, 14, { size: 9 });
        // Sahipler masanın arkasında
        owners.forEach((p, i) => {
          const on = lifted === i && !done;
          const heavy = on && reacted && ratio(i) > 0.66;
          const pose = done ? (chosen === i ? 'cheer' : 'clap') : on ? (k < 1 ? 'carry' : heavy ? 'brush' : ratio(i) < 0.34 ? 'wave' : 'stand') : 'stand';
          drawPerson(g, p, xOf(i), TABLE_Y - 16, { scale: 2, pose, t: t + i * 0.4, rate: 3, clipBelow: TABLE_Y - 8 });
          if (heavy && !calm) for (let d = 0; d < 2; d++) rect(g, xOf(i) + 10 + d * 3, 86 + ((t * 18 + d * 5) % 10), 2, 3, '#bfe6ff');
        });
        // Masa
        rect(g, 4, TABLE_Y - 8, W - 8, 8, '#a9733f');
        rect(g, 4, TABLE_Y - 8, W - 8, 2, '#c8945a');
        for (const x of [10, 186]) rect(g, x, TABLE_Y, 5, 14, '#5b3b22');
        owners.forEach((p, i) => {
          const sprite = getFestivalProp(`pumpkin${look[i]}`).sprite;
          const w = sprite.width * 2;
          const h = sprite.height * 2;
          let x = xOf(i);
          let y = TABLE_Y - 2;
          if (lifted === i) {
            x += (PIVOT.x - x) * k;
            y += (panY + 1 - y) * k - Math.sin(k * Math.PI) * 14;
          } else shadow(g, x, TABLE_Y - 1, w - 4);
          g.drawImage(sprite, Math.round(x - w / 2), Math.round(y - h), w, h);
          if (novelty === 'hat' && i === special) { rect(g, x - 8, y - h + 1, 16, 2, '#d9b45a'); rect(g, x - 4, y - h - 3, 8, 4, '#e8c873'); }
          if (cat && lifted === i) drawCat(g, x, y - h + 2);
          if (catAt !== null && i === special && t - catAt >= 1.4 && t - catAt < 2.2) drawCat(g, x + (t - catAt - 1.4) * 60, y - h + 2 + (t - catAt - 1.4) * 40);
          if (chosen === i) { const r = getFestivalProp('rosette').sprite; g.drawImage(r, Math.round(x - r.width), Math.round(y - h / 2), r.width * 2, r.height * 2); }
          if (!done && cursor === i && lifted !== null) { rect(g, xOf(i) - 12, TABLE_Y + 3, 24, 3, '#ffffff'); }
        });
        if (novelty === 'mouse') { const mx = ((t * 22) % 260) - 30; rect(g, mx, 152, 7, 4, '#8a8078'); rect(g, mx + 6, 150, 3, 3, '#8a8078'); rect(g, mx - 5, 154, 5, 1, '#8a8078'); }
        if (!acted) for (let i = 0; i < owners.length; i++) if (calm || Math.floor(t * 2 + i) % 2 === 0) { rect(g, xOf(i) - 1, TABLE_Y + 8, 2, 8, '#ffffff'); rect(g, xOf(i) - 4, TABLE_Y + 8, 8, 2, '#ffffff'); }
        if (!done) { const left = clamp(1 - t / D.seconds, 0, 1); rect(g, 10, 164, 180, 2, '#1b1423'); rect(g, 10, 164, 180 * left, 2, '#f2e4c4'); }
        drawWeather(g, { ...session, calm }, t);
      },
    };
    return sim;
  },
};

function drawCat(g, x, y) {
  rect(g, x - 6, y - 6, 11, 6, '#6b5a4a');
  rect(g, x + 3, y - 11, 6, 6, '#6b5a4a');
  rect(g, x + 3, y - 13, 2, 2, '#6b5a4a');
  rect(g, x + 7, y - 13, 2, 2, '#6b5a4a');
  rect(g, x + 5, y - 9, 1, 1, '#ffe14a');
  rect(g, x - 9, y - 9, 3, 5, '#6b5a4a');
}
