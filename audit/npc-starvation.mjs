// S2-npc: yiyecek = 0 iken sakinler ne yapar? Ölüm / hastalık / terk / takılma var mı? Kaynak ve berry çalıları da boşaltılır.
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/npc-starvation.mjs [seed] [days]
import { openGame, STEPS_PER_HOUR } from '../tools/sim/lib.mjs';
const seed = Number(process.argv[2] ?? 11), days = Number(process.argv[3] ?? 8);
const { browser, page, errors } = await openGame({ seed });
const out = await page.evaluate(async ({ S, days }) => {
  const { sim, game } = window; const sc = game.scenes.current, w = sc.world;
  sim.step(S * 6);
  const FOOD = ['food', 'bread', 'vegetables', 'fruit', 'meat', 'egg', 'milk', 'goatMilk', 'cowCheese', 'goatCheese', 'pastirma', 'barley', 'grapes'];
  const zeroFood = () => { for (const k of FOOD) game.state.resources[k] = 0; for (const b of w.buildings) { if (b.type === 'berryBush') b.berries = 0; if (b.type === 'inn') b.meals = 0; } };
  zeroFood();
  let deaths = 0, left = 0, ill = 0;
  game.events.on('population:died', () => deaths++); game.events.on('population:left', () => left++); game.events.on('health:fellIll', () => ill++);
  const rows = []; const act = {};
  for (let h = 0; h < days * 24; h++) {
    zeroFood(); // her saat: çalılar yeniden büyüse de kıtlık sürer
    sim.step(S);
    for (const c of w.characters) { const k = (c.task?.activity ?? 'NONE') + '/' + (c.task?.phase ?? '-'); act[k] = (act[k] ?? 0) + 1; }
    if (h % 24 === 23) rows.push({ day: game.state.time.day, pop: w.characters.length, hunger: w.characters.map((c) => Math.round(c.needs.hunger)).join(','), minEnergy: Math.min(...w.characters.map((c) => Math.round(c.needs.energy))), ill: w.characters.filter((c) => c.illness).length, deaths, left, illCum: ill, trust: game.state.trust?.value ?? null, happiness: sc.townStatus?.happiness ?? null });
  }
  return { rows, act };
}, { S: STEPS_PER_HOUR, days });
for (const r of out.rows) console.log(JSON.stringify(r));
console.log(JSON.stringify(out.act));
console.log('errors', errors.slice(0, 5));
await browser.close();
