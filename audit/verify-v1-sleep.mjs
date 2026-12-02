// V1 item4 detail: per-character task transitions while starving with no food (own script)
import { openGame } from '../tools/sim/lib.mjs';
const { browser, page } = await openGame({ seed: 11, life: 11 });
try {
  const out = await page.evaluate(async () => {
    const g = window.game, sim = window.sim, sc = g.scenes.current, s = g.state, w = sc.world;
    sim.give({ wood: 200, stone: 200 }); for (const t of ['cabin', 'cabin', 'cabin']) sim.place(t);
    sim.step(225 * 2);
    for (const b of [...w.buildings]) if (['berryBush', 'garden', 'farm'].includes(b.type)) sc.construction.demolish(b, { quiet: true });
    for (const k of Object.keys(s.resources)) if (!['gold', 'wood', 'stone'].includes(k)) s.resources[k] = 0;
    for (const c of w.characters) c.needs.hunger = 0;
    const target = w.characters[0]; const seq = []; let last = '';
    const bh = sc.behavior; const orig = bh.startPlan.bind(bh); const starts = { sleep: 0, other: {} }; const startsByHour = {};
    bh.startPlan = (c, plan, hour) => { if (plan) { const h = Math.floor(s.totalMinutes / 60); if (plan.activity === 'sleep') { starts.sleep++; startsByHour[h] = (startsByHour[h] ?? 0) + 1; } else starts.other[plan.activity] = (starts.other[plan.activity] ?? 0) + 1; } return orig(c, plan, hour); };
    for (let i = 0; i < 225 * 6; i++) {
      sim.step(1);
      const k = `${target.task?.activity}/${target.task?.phase}`;
      if (k !== last) { seq.push([+(s.totalMinutes / 60 % 24).toFixed(2), k, Math.round(target.needs.hunger), Math.round(target.needs.energy)]); last = k; }
    }
    return { chars: w.characters.length, starts, startsByGameHour: startsByHour, targetTransitions: seq.length, firstTransitions: seq.slice(0, 40), lastTransitions: seq.slice(-10), energy: w.characters.map((c) => Math.round(c.needs.energy)), hunger: w.characters.map((c) => Math.round(c.needs.hunger)), health: w.characters.map((c) => c.health ?? null) };
  });
  console.log(JSON.stringify(out, null, 1));
} finally { await browser.close(); }
