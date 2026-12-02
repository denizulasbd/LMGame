// S2-npc: oyuncu müdahalesiz N gün koş; her saat her karakterin konum/görev/ihtiyaç durumunu izle.
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/npc-stuck.mjs [seed] [days]
import fs from 'fs';
import { openGame, STEPS_PER_HOUR } from '../tools/sim/lib.mjs';
const seed = Number(process.argv[2] ?? 42), days = Number(process.argv[3] ?? 12);
const { browser, page, errors } = await openGame({ seed });
const res = await page.evaluate(async ({ days, STEPS_PER_HOUR }) => {
  const { sim, game } = window;
  const world = game.scenes.current.world;
  const hist = new Map(); // id -> {x,y,act,phase,sinceHour,...}
  const flags = [];
  const zero = new Map();
  const stats = { hours: 0, minPop: 1e9, maxPop: 0, deaths: 0, births: 0, taskNullHours: 0, charHours: 0 };
  const actHours = {};
  let lastIds = new Set(world.characters.map((c) => c.id));
  game.events.on('character:died', () => stats.deaths++);
  const total = days * 24;
  for (let h = 0; h < total; h++) {
    sim.step(STEPS_PER_HOUR);
    stats.hours++;
    const pop = world.characters.length;
    stats.minPop = Math.min(stats.minPop, pop); stats.maxPop = Math.max(stats.maxPop, pop);
    for (const c of world.characters) {
      if (c.away) continue;
      stats.charHours++;
      const key = c.id;
      const act = c.task?.activity ?? 'NONE', phase = c.task?.phase ?? '-';
      if (!c.task) stats.taskNullHours++;
      actHours[act] = (actHours[act] ?? 0) + 1;
      const prev = hist.get(key);
      const same = prev && Math.abs(prev.x - c.x) < 0.05 && Math.abs(prev.y - c.y) < 0.05 && prev.act === act && prev.phase === phase;
      const e = same ? { ...prev, n: prev.n + 1 } : { x: c.x, y: c.y, act, phase, n: 0, startH: h };
      hist.set(key, e);
      // aynı konum + aynı görev + travel fazı => takılma; ya da 12+ saat NONE
      if ((phase === 'travel' && e.n >= 2) || (act === 'NONE' && e.n >= 6)) {
        flags.push({ h, day: game.state.time.day, name: c.name, id: c.id, act, phase, n: e.n, x: +c.x.toFixed(1), y: +c.y.toFixed(1), wp: c.waypoints?.length ?? 0, hour: game.state.time.hour });
      }
      // same activity for a very long time (non-sleep/work)
      for (const k of ['hunger', 'energy', 'fun', 'social']) {
        if (c.needs[k] <= 0.5) { const z = zero.get(c.id + k) ?? 0; zero.set(c.id + k, z + 1); } else zero.set(c.id + k, 0);
        if (zero.get(c.id + k) === 6) flags.push({ h, day: game.state.time.day, name: c.name, kind: 'needZero6h', need: k, act, phase });
      }
    }
  }
  const dedup = {};
  for (const f of flags) { const k = (f.kind ?? 'stuck') + f.id + f.act + f.phase + (f.need ?? ''); if (!dedup[k] || dedup[k].n < f.n) dedup[k] = f; }
  return { stats, actHours, flags: Object.values(dedup).slice(0, 60), nFlags: flags.length, finalPop: world.characters.length, state: { day: game.state.time.day, res: { ...game.state.resources } } };
}, { days, STEPS_PER_HOUR });
fs.writeFileSync(`audit/out/npc/stuck-${seed}.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ stats: res.stats, finalPop: res.finalPop, nFlags: res.nFlags, state: res.state }, null, 1));
console.log(res.flags.slice(0, 25));
console.log('errors', errors.slice(0, 5));
await browser.close();
