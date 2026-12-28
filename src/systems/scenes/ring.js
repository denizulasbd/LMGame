// (53, 54.0'da ayrıldı) Halay perdesi: el ele dönen halka ya da salınan dizi. Perde türlerinin ortak arayüzü: scenes/index.js.
import { SCENES, SCENE_RULES as R, SCENE_LABELS } from '../../data/festivalScenes.js';
import { BEAT_SECONDS } from '../../data/gestures.js';
import { PALETTE, CHARACTER_COLORS } from '../../art/palette.js';
import { gestureClock } from '../../rendering/Gestures.js';
import { ringsFor, rowsFor, centerOf } from '../StageLayout.js';
import { atOdds, leaderOf, ringOrder } from '../FestivalScene.js';
import { FACE, joinGrumpies } from './common.js';

const T = 16;
const CYCLE = BEAT_SECONDS * 4; // halayın dört adımı: halka bir karo ilerler

export const ring = {
  reserve: true, // yoldakinin yeri de baştan ayrılır

  setUp(sys, run, stage, { ready, main, coming }) {
    const share = ready.length ? main.length / ready.length : 0.75;
    stage.rings = halayFor(sys, stage, Math.max(main.length, Math.round(coming * share)));
    const lead = leaderOf(sys.state, main);
    if (lead && SCENES[run.k].big && !main.some((c) => c.id === run.lead)) run.lead = lead.id;
    const head = main.find((c) => c.id === run.lead) ?? lead;
    const { order, left } = ringOrder(sys.state, main, head);
    for (const c of order) if (!seatRing(sys, c, stage, false)) left.push(c);
    for (const c of left) if (!seatRing(sys, c, stage, true)) sys.parts.set(c.id, { role: 'edge' });
    for (const [id, p] of sys.parts) if (p.role === 'edge') sys.place(sys.world.getCharacter(id), p, stage);
  },

  turn(sys, run, stage) {
    turnRings(sys, stage);
    joinGrumpies(sys, stage, (c) => seatRing(sys, c, stage, true));
  },

  late: (sys, c, stage) => seatRing(sys, c, stage, true),
  leave: (sys, part) => part.ring && leaveRing(sys, part.ring, part.slot),
  wait: (sys, part) => (part.ring ? ringTile(sys, part.ring, part.slot) : null),

  play(sys, c, part, stage, run, tick) {
    if (!part.ring) return false;
    playRing(sys, c, part, stage, tick);
    return true;
  },

  draw(sys, stage, run, queue) {
    for (const { members } of stage.rings) {
      for (let i = 1; i < members.length; i++) {
        const a = sys.parts.get(members[i - 1])?.held ? sys.world.getCharacter(members[i - 1]) : null;
        const b = sys.parts.get(members[i])?.held ? sys.world.getCharacter(members[i]) : null;
        if (a?.gesture && b?.gesture) queue.addCall(Math.max(a.y, b.y) - 0.02, drawHands, a, b);
      }
    }
  },
};

/**
 * Halayın biçimi: herkesi alan görünür halka(lar); yetmezse çeşmenin çevresindeki iç halka + önünde ve caddede diziler ya da yalnızca
 * diziler (hangisi daha çok kişi alıyorsa). Dönüş: [{ loop } ya da { row }, n: ilk dizilişte kişi, max: en çok].
 */
export function halayFor(sys, stage, people) {
  const free = (x, y) => stage.has(x, y) && !stage.book.has(x, y);
  const total = (list) => list.reduce((n, r) => n + r.n, 0);
  const loops = (list) => list.map((loop) => ({ loop, n: loop.tiles.length - 1, max: loop.tiles.length - 1 }));
  const rows = (test, n) => rowsFor(test, stage.win, stage.box, n).map((row) => ({ row, n: row.n, max: row.max }));
  let form = loops(ringsFor(free, stage.zone, stage.venue, people));
  if (total(form) < people) {
    const inner = form.filter((r) => r.loop.distance <= R.ring.single && Math.abs(r.loop.cx - stage.cx) + Math.abs(r.loop.cy - stage.cy) < 4).slice(0, 1);
    const taken = new Set(inner.flatMap((r) => r.loop.tiles.map((t) => `${t.x},${t.y}`)));
    const mixed = [...inner, ...rows((x, y) => free(x, y) && !taken.has(`${x},${y}`), people - total(inner))];
    const lines = rows(free, people);
    for (const other of [mixed, lines]) if (total(other) > total(form)) form = other;
  }
  for (const r of form) {
    r.members = [];
    r.from = null;
    for (const t of r.loop ? r.loop.tiles : Array.from({ length: r.row.max + r.row.amp * 2 }, (_, i) => ({ x: r.row.x - r.row.amp + i, y: r.row.y }))) {
      stage.book.take(t.x, t.y);
      stage.core.add(`${t.x},${t.y}`);
    }
  }
  return form;
}

/** Halayda sıradaki yer: önce boşalanlar (yanındakiler uygunsa), sonra kuyruk. late: sonradan gelen, dizinin yedek yerlerini de alır. */
export function seatRing(sys, c, stage, late) {
  for (const ring of stage.rings ?? []) {
    const { members } = ring;
    const max = late ? ring.max : ring.n;
    const fits = (i) => [members[i - 1], members[i + 1]].every((id) => { const o = id ? sys.world.getCharacter(id) : null; return !o || !atOdds(sys.state, c, o); });
    let slot = -1;
    if (late) for (let i = 0; i < members.length && slot < 0; i++) if (!members[i] && fits(i)) slot = i;
    // Kuyruktakiyle küsse araya bir boşluk girer
    for (let i = members.length; slot < 0 && i < Math.min(max, members.length + (late ? 2 : 1)); i++) if (fits(i)) slot = i;
    if (slot < 0) continue;
    members[slot] = c.id;
    const part = { ...(sys.parts.get(c.id)?.on ? { on: true } : {}), role: slot === 0 ? 'lead' : 'ring', ring, slot };
    sys.parts.set(c.id, part);
    return part;
  }
  return null;
}

/** Halka döner, dizi salınır: ezginin dört vuruşunda bir karo; üç adım yürür, dördüncüde diz kalkar. */
export function turnRings(sys, stage) {
  for (const ring of stage.rings) {
    if (ring.from === null) {
      const seated = ring.members.filter(Boolean);
      const there = seated.filter((id) => sys.parts.get(id)?.held).length;
      if (!there || (there < seated.length * R.ringReady && stage.info.t < R.ringWait)) continue;
      ring.from = Math.ceil(gestureClock.t / CYCLE);
    }
    const u = Math.max(0, gestureClock.t / CYCLE - ring.from);
    const f = Math.min(1, (u - Math.floor(u)) / 0.75);
    const ease = f * f * (3 - 2 * f);
    if (ring.row) {
      // Dizi birkaç adım sağa, birkaç adım sola gider: 0, 1, .. amp, .. 0, -1, .. -amp, .. 0
      const { amp } = ring.row;
      const at = (k) => { const m = k % (amp * 4); return m <= amp ? m : m <= amp * 3 ? amp * 2 - m : m - amp * 4; };
      const k = Math.floor(u);
      ring.shift = at(k) + (at(k + 1) - at(k)) * ease;
      ring.moved = u;
    } else ring.shift = Math.floor(u) + ease;
  }
}

/** Halkadaki yerin şu anki noktası (kuyruk halaybaşını izler). */
export function ringPoint(sys, ring, slot) {
  if (ring.row) {
    const x = ring.row.x + slot * (ring.style?.step ?? 1) + (ring.shift ?? 0);
    const f = x - Math.floor(x);
    return { x: (Math.abs(f - 0.5) < 0.02 ? Math.floor(x) + 0.48 : x) * T + T / 2, y: ring.row.y * T + T / 2 };
  }
  const { tiles } = ring.loop;
  const n = tiles.length;
  const at = (ring.shift ?? 0) - slot;
  const base = Math.floor(at);
  let f = at - base;
  if (Math.abs(f - 0.5) < 0.02) f = 0.48; // tam karo sınırında iki kişi aynı karoya düşmesin
  const a = centerOf(tiles[((base % n) + n) % n]);
  const b = centerOf(tiles[(((base + 1) % n) + n) % n]);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}

/** Halaydaki yerin şu anki karosu. */
export function ringTile(sys, ring, slot) {
  if (ring.style) return { x: Math.round(ring.row.x + slot * ring.style.step + (ring.shift ?? 0)), y: ring.row.y };
  const shift = Math.round(ring.shift ?? 0);
  if (ring.row) return { x: ring.row.x + slot + shift, y: ring.row.y };
  const n = ring.loop.tiles.length;
  return ring.loop.tiles[(((shift - slot) % n) + n) % n];
}

export function playRing(sys, c, part, stage, tick) {
  const { ring, slot } = part;
  const labels = ring.style?.labels ?? SCENE_LABELS.ring;
  c.activityLabel = slot === 0 ? labels.lead : part.joiner ? SCENE_LABELS.ring.joiner : labels.ring;
  const p = ringPoint(sys, ring, slot);
  if (!part.held) {
    const gap = Math.hypot(p.x - c.x, p.y - c.y);
    const tile = ringTile(sys, ring, slot);
    if (gap < 14) {
      c.clearPath();
      part.held = true;
    } else {
      // Dönen halkada hedef karo değiştikçe yol yenilenir (her adımda değil)
      if (!part.tile || !c.waypoints || ((part.tile.x !== tile.x || part.tile.y !== tile.y) && gestureClock.t > (part.repath ?? 0))) {
        part.tile = tile;
        part.repath = gestureClock.t + 0.5;
      }
      c.gesture = null;
      const there = sys.walk(c, part, centerOf(part.tile), part.tile);
      if (there && part.stuck) { // halkaya yol yok: kenardan izler
        leaveRing(sys, ring, slot);
        sys.parts.set(c.id, { role: 'edge', on: true, since: 0 });
        sys.place(c, sys.parts.get(c.id), stage);
      }
      return;
    }
  }
  const gap = Math.hypot(p.x - c.x, p.y - c.y);
  const step = Math.max(1, tick.simDt * 50);
  const k = gap <= step || gap < 1 ? 1 : step / gap;
  c.x += (p.x - c.x) * k;
  c.y += (p.y - c.y) * k;
  if (k === 1) part.seated = true; // yerine tam oturdu
  c.pose = 'gather';
  c.gesture = ring.style?.gesture ?? (slot === 0 ? 'lead' : 'halay');
  if (slot === 0 && !ring.style) c.prop = 'mendil';
  c.facing = ring.row ? 'down' : FACE(ring.loop.cx - c.x, (ring.loop.cy - c.y) * 1.05); // dizide yüzler bize dönük
}

/** Halaydan biri ayrıldı: dizide yanındakiler bir adım kayıp el ele tutuşur (küsler yan yana gelecekse boşluk kalır); halkada yeri boş kalır. */
export function leaveRing(sys, ring, slot) {
  const { members } = ring;
  members[slot] = null;
  const at = (i) => (members[i] ? sys.world.getCharacter(members[i]) : null);
  const [left, right] = [at(slot - 1), at(slot + 1)];
  if (!ring.row || (left && right && atOdds(sys.state, left, right))) return;
  members.splice(slot, 1);
  for (let i = slot; i < members.length; i++) {
    const p = sys.parts.get(members[i]);
    if (!p) continue;
    p.slot = i;
    p.role = i === 0 ? 'lead' : 'ring';
    p.seated = false;
  }
}

/** Halkada iki komşunun el ele tutuşması: elleri birbirine yetişmiyorsa araya kol çizilir (köşelerde ve iki yanda). */
function drawHands(renderer, a, b) {
  let best = null;
  for (const p of handsOf(a)) for (const q of handsOf(b)) {
    const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (!best || d < best.d) best = { p, q, d };
  }
  if (best.d < 2.5 || best.d > 20) return;
  const { p, q } = best;
  const n = Math.ceil(best.d);
  const skin = CHARACTER_COLORS.skin[a.appearance.skin]?.[0] ?? CHARACTER_COLORS.skin.light[0];
  for (const [color, r] of [[PALETTE.K, 1], [skin, 0]]) {
    for (let i = 0; i <= n; i++) renderer.fillRect(Math.round(p[0] + ((q[0] - p[0]) * i) / n) - r, Math.round(p[1] + ((q[1] - p[1]) * i) / n) - r, 1 + r * 2, 1 + r * 2, color);
  }
}

/** Halay karesinde ellerin yeri (gestureFrames.js halay / lead kollarının ucu). Halaybaşının boştaki eli sayılmaz. */
function handsOf(c) {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  if (c.facing === 'down') return c.gesture === 'lead' ? [[x + 7, y - 6]] : [[x - 8, y - 6], [x + 7, y - 6]];
  if (c.facing === 'up') return c.gesture === 'lead' ? [[x - 8, y - 6]] : [[x - 8, y - 6], [x + 7, y - 6]];
  const s = c.facing === 'left' ? -1 : 1;
  if (c.gesture === 'lead') return [[x - s * 6, y - 6]];
  return [[x + s * 5, y - 14], [x + s * 4, y - 1]];
}
