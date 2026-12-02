// S2-npc: gelişmiş kasabada (elle kurulmuş yapılar + toplama emirleri) N gün; gerçek oyun saatinde (duraklama hariç) konum/görev örneği.
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/npc-stuck2.mjs [seed] [days]
import fs from 'fs';
import { openGame, STEPS_PER_HOUR } from '../tools/sim/lib.mjs';
const seed = Number(process.argv[2] ?? 21), days = Number(process.argv[3] ?? 12);
const { browser, page, errors } = await openGame({ seed });
const res = await page.evaluate(async ({ days, S }) => {
  const { sim, game } = window; const sc = game.scenes.current, w = sc.world;
  sim.give({ wood: 300, stone: 300, food: 300, gold: 300 });
  const placed = [];
  for (const t of ['storage', 'lumberHut', 'garden', 'garden', 'quarry', 'inn', 'cabin', 'cabin', 'workshop', 'mill', 'healerHut', 'market', 'fishingPier']) {
    sim.give({ wood: 300, stone: 300, gold: 300 });
    const b = sim.place(t, { instant: true }); placed.push(`${t}:${b ? 'ok' : 'x'}`);
  }
  // toplama emri: yakın ağaç ve kayalar
  let orders = 0; const pl = w.landmarks.plaza;
  for (let dy = -14; dy <= 14 && orders < 25; dy++) for (let dx = -14; dx <= 14 && orders < 25; dx++) { if (sc.jobs.designate(pl.centerX + dx, pl.centerY + dy)) orders++; }
  const track = new Map(); const flags = []; const acts = {}; const needZero = {}; let lastKey = -1; const pops = [];
  let sampled = 0; const total = days * 24; let guard = 0;
  while (sampled < total && guard++ < total * 4) {
    const before = game.state.time.hour + game.state.time.day * 24;
    sim.step(S);
    const key = game.state.time.hour + game.state.time.day * 24;
    if (key === before) { continue; } // duraklama (karar penceresi vb.)
    sampled++;
    for (const c of w.characters) {
      if (c.away) continue;
      const act = c.task?.activity ?? 'NONE', ph = c.task?.phase ?? '-';
      acts[act] = (acts[act] ?? 0) + 1;
      const p = track.get(c.id);
      const same = p && Math.abs(p.x - c.x) < 0.05 && Math.abs(p.y - c.y) < 0.05 && p.act === act && p.ph === ph && p.id === (c.task?.jobId ?? c.task?.buildingId ?? null);
      const e = same ? { ...p, n: p.n + 1 } : { x: c.x, y: c.y, act, ph, n: 0, id: c.task?.jobId ?? c.task?.buildingId ?? null };
      track.set(c.id, e);
      const limit = ph === 'travel' ? 2 : act === 'NONE' ? 3 : act === 'sleep' ? 14 : act === 'wait' ? 3 : 8;
      if (e.n === limit) flags.push({ day: game.state.time.day, hour: game.state.time.hour, name: c.name, act, ph, n: e.n, job: c.task?.jobId, wp: c.waypoints?.length ?? 0, idx: c.waypointIndex, tile: [c.tileX, c.tileY], needs: Object.fromEntries(Object.entries(c.needs).map(([k, v]) => [k, Math.round(v)])), blocked: !w.map.isWalkable(c.tileX, c.tileY), reachable: w.isReachable(c.tileX, c.tileY) });
      for (const k of ['hunger', 'energy', 'fun', 'social']) if (c.needs[k] <= 0.5) needZero[k] = (needZero[k] ?? 0) + 1;
    }
    pops.push(w.characters.length);
  }
  return { sampled, placed, orders, flags: flags.slice(0, 40), nFlags: flags.length, acts, needZero, popRange: [Math.min(...pops), Math.max(...pops)], day: game.state.time.day, res: { wood: game.state.resources.wood, stone: game.state.resources.stone, food: game.state.resources.food } };
}, { days, S: STEPS_PER_HOUR });
fs.writeFileSync(`audit/out/npc/stuck2-${seed}.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ ...res, flags: undefined }));
for (const f of res.flags.slice(0, 20)) console.log(JSON.stringify(f));
console.log('errors', errors.slice(0, 5));
await browser.close();
