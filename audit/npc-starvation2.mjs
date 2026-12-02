// S2-npc: bütün çalılar silinir + yiyecek 0 + tokluk 0: 10 gün boyunca ölüm / hastalık / terk / mutluluk etkisi.
import { openGame, STEPS_PER_HOUR } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 11 });
const out = await page.evaluate(async ({ S }) => {
  const { sim, game } = window; const sc = game.scenes.current, w = sc.world;
  sim.step(S * 2);
  for (const b of [...w.buildings]) if (b.type === 'berryBush') { sc.construction.demolish(b, { quiet: true }); }
  for (const k of Object.keys(game.state.resources)) if (k !== 'gold' && k !== 'wood' && k !== 'stone') game.state.resources[k] = 0;
  for (const c of w.characters) c.needs.hunger = 0;
  let deaths = 0, left = 0, ill = 0;
  game.events.on('population:died', () => deaths++); game.events.on('population:left', () => left++); game.events.on('health:fellIll', () => ill++);
  const rows = []; const act = {};
  for (let h = 0; h < 240; h++) {
    sim.step(S);
    for (const c of w.characters) { const k = (c.task?.activity ?? 'NONE'); act[k] = (act[k] ?? 0) + 1; }
    if (h % 24 === 23) rows.push({ day: game.state.time.day, pop: w.characters.length, maxHunger: Math.max(...w.characters.map((c) => Math.round(c.needs.hunger))), ill: w.characters.filter((c) => c.illness).length, expo: Math.round(Math.max(...w.characters.map((c) => c.exposure))), deaths, left, illCum: ill, trust: Math.round(game.state.trust?.value ?? -1) });
  }
  return { rows, act, food: game.state.resources.food };
}, { S: STEPS_PER_HOUR });
for (const r of out.rows) console.log(JSON.stringify(r));
console.log(JSON.stringify(out.act), 'food', out.food);
console.log('errors', errors.slice(0, 5));
await browser.close();
