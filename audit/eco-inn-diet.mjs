// ECO-lead check: do innMeal meals emit meal:eaten / feed DietSystem? Run: LMGAME_URL=http://localhost:8090 node audit/eco-inn-diet.mjs
import { openGame } from '../tools/sim/lib.mjs';
const seed = Number(process.argv[2] ?? 42);
const { browser, page } = await openGame({ seed, life: seed });
try {
  const out = await page.evaluate(async () => {
    const g = window.game, sim = window.sim, s = g.state;
    const ev = { mealEaten: 0, innMeal: 0, kitchenCooked: 0, mealGroups: {} };
    g.events.on('meal:eaten', ({ groups }) => { ev.mealEaten++; for (const x of groups) ev.mealGroups[x] = (ev.mealGroups[x] ?? 0) + 1; });
    g.events.on('citizen:innMeal', () => ev.innMeal++);
    g.events.on('kitchen:cooked', () => ev.kitchenCooked++);
    sim.give({ wood: 400, stone: 300, food: 300 });
    sim.place('inn'); sim.place('cabin'); sim.place('cabin'); sim.place('garden');
    const rows = [];
    g.events.on('time:newDay', (d) => rows.push({ day: d, yesterday: JSON.stringify(s.diet?.yesterday), ...ev }));
    for (let h = 0; h < 24 * 5; h++) { sim.step(225); if (h % 24 === 12) sim.give({ food: Math.max(s.resources.food, 200) }); }
    return { rows, final: { eatenCounter: g.scenes.current.economy.eaten, kitchenFoodSpent: ev.kitchenCooked * 1, homeMealFoodValue: ev.mealEaten * 3, ...ev, diet: s.diet, innMeals: s.buildings.filter(b => b.type === 'inn').map(b => ({ meals: b.meals, produced: b.producedToday })) } };
  });
  console.log(JSON.stringify(out.final, null, 1)); console.log(out.rows.map((r) => `d${r.day} yesterday=${r.yesterday}`).join(" | "));
} finally { await browser.close(); }
