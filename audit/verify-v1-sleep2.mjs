// V1 item4: night-time measurement (22:00-24:00) with starving residents and no food
import { openGame } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 11, life: 11 });
try {
  const out = await page.evaluate(async () => {
    const g = window.game, sim = window.sim, sc = g.scenes.current, s = g.state, w = sc.world;
    sim.give({ wood: 200, stone: 200 }); for (const t of ['cabin', 'cabin', 'cabin']) sim.place(t);
    while (s.time.hour !== 21) sim.step(30);
    for (const b of [...w.buildings]) if (['berryBush', 'garden', 'farm'].includes(b.type)) sc.construction.demolish(b, { quiet: true });
    for (const k of Object.keys(s.resources)) if (!['gold', 'wood', 'stone'].includes(k)) s.resources[k] = 0;
    for (const c of w.characters) { c.needs.hunger = 0; c.needs.energy = 30; }
    const bh = sc.behavior; const orig = bh.startPlan.bind(bh); let sleep = 0; const perChar = {};
    bh.startPlan = (c, plan, hour) => { if (plan?.activity === 'sleep') { sleep++; perChar[c.name] = (perChar[c.name] ?? 0) + 1; } return orig(c, plan, hour); };
    const e0 = w.characters.map((c) => Math.round(c.needs.energy)); const t0 = s.totalMinutes;
    sim.step(225 * 3);
    return { hourNow: s.time.hour, gameMinutes: s.totalMinutes - t0, chars: w.characters.length, sleepStarts: sleep, perChar, energyBefore: e0, energyAfter: w.characters.map((c) => Math.round(c.needs.energy)), hungerAfter: w.characters.map((c) => Math.round(c.needs.hunger)) };
  });
  console.log(JSON.stringify(out)); console.log('errors', errors.slice(0, 2));
} finally { await browser.close(); }
