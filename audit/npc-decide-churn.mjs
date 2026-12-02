// S2-npc: görevi olmayan (task=null) sakin her tick Brain.decide çağırıyor mu? findPath çağrı sayısı ve süresi (kıtlık senaryosu ve normal).
import { openGame, STEPS_PER_HOUR } from '../tools/sim/lib.mjs';
const scenario = process.argv[2] ?? 'starve';
const { browser, page, errors } = await openGame({ seed: 11 });
const out = await page.evaluate(async ({ S, scenario }) => {
  const { sim, game } = window; const sc = game.scenes.current, w = sc.world;
  sim.step(S * 2);
  if (scenario === 'starve') {
    for (const b of [...w.buildings]) if (b.type === 'berryBush') sc.construction.demolish(b, { quiet: true });
    for (const k of Object.keys(game.state.resources)) if (k !== 'gold' && k !== 'wood' && k !== 'stone') game.state.resources[k] = 0;
    for (const c of w.characters) c.needs.hunger = 0;
  }
  const beh = sc.behavior ?? sc.systems?.find((s) => s.brain);
  const brain = beh.brain;
  let decides = 0, paths = 0, nullPaths = 0, pathMs = 0;
  const od = brain.decide.bind(brain); brain.decide = (...a) => { decides++; return od(...a); };
  const of = w.findPath.bind(w); w.findPath = (...a) => { paths++; const t = performance.now(); const r = of(...a); pathMs += performance.now() - t; if (!r) nullPaths++; return r; };
  const planCounts = {};
  const ods = beh.startPlan.bind(beh); beh.startPlan = (c, plan, hour) => { const k = plan?.activity ?? 'null'; planCounts[k] = (planCounts[k] ?? 0) + 1; return ods(c, plan, hour); };
  const nullRun = {}; let maxNullRun = 0; const who = {};
  const hours = 24;
  const t0 = performance.now();
  for (let h = 0; h < hours; h++) {
    for (let i = 0; i < S; i++) {
      game.update(1 / 60);
      if (i % 15 === 0) for (const c of w.characters) { if (!c.task && c.visible) { nullRun[c.id] = (nullRun[c.id] ?? 0) + 1; if (nullRun[c.id] > maxNullRun) { maxNullRun = nullRun[c.id]; who.name = c.name; } } else nullRun[c.id] = 0; }
    }
  }
  return { ms: Math.round(performance.now() - t0), steps: hours * S, decides, paths, nullPaths, pathMs: Math.round(pathMs), planCounts, maxNullRunSamples: maxNullRun, who };
}, { S: STEPS_PER_HOUR, scenario });
console.log(scenario, JSON.stringify(out)); console.log('errors', errors.slice(0, 3));
await browser.close();
