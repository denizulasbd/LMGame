// ECO: do the mechanics change numbers? Calls the real systems in a live game and prints before/after. Run: LMGAME_URL=http://localhost:8090 node audit/eco-mechanics.mjs
import { openGame } from '../tools/sim/lib.mjs';
const { browser, page } = await openGame({ seed: 42, life: 42 });
try {
  const out = await page.evaluate(async () => {
    const g = window.game, s = g.state, sc = g.scenes.current, sim = window.sim, R = s.resources;
    const res = {};
    sim.give({ wood: 800, stone: 800, food: 200, iron: 0 });
    s.town.tier = 3;
    const garden = sim.place('garden'), hut = sim.place('lumberHut'), coop = sim.place('chickenCoop'), dairy = sim.place('dairy'), cow = sim.place('cowBarn');
    // 1) seasons: efficiency of garden / hut per season start day
    const seasonEff = {};
    for (const [name, day] of [['spring', 1], ['summer', 5], ['autumn', 9], ['winter', 13]]) {
      s.time.day = day; sim.step(5);
      seasonEff[name] = { garden: +garden.efficiency.toFixed(2), hut: +hut.efficiency.toFixed(2), coop: +coop.efficiency.toFixed(2) };
    }
    res.seasonEff = seasonEff;
    // 2) upgrade
    s.time.day = 5; sim.step(5); const before = hut.efficiency; hut.level = 2; sim.step(5); res.upgradeHut = { before: +before.toFixed(2), after: +hut.efficiency.toFixed(2), workers: hut.stat('workers', 1) };
    // 3) feed
    s.time.day = 5; R.food = 100; R.barley = 0; const f1 = sc.herds.feed(coop, 4); const left1 = R.food;
    R.food = 0; R.barley = 0; const f2 = sc.herds.feed(coop, 4);
    R.barley = 10; const f3 = sc.herds.feed(coop, 4); res.feed = { withFood: { fed: f1, foodAfter: left1 }, noFeed: f2, barley: { fed: f3, barleyAfter: R.barley }, feedShort: coop.feedShort };
    R.food = 5; sim.step(1); res.feedGuard = { food: 5, pop: s.characters.length, guardOk: sc.herds.guardOk() };
    // 4) spoilage
    R.milk = 40; const spoil1 = sc.granary.spoil(1); R.milk = 0; R.goatMilk = 0; const spoil0 = sc.granary.spoil(1);
    res.spoil = { milk40: spoil1, zeroStock: spoil0, milkAfter: R.milk };
    // 5) auto recipe
    const { activeRecipe } = await import('/src/systems/Recipes.js');
    dairy.recipe = 'auto'; R.milk = 3; R.goatMilk = 12; const a1 = activeRecipe(dairy, R); R.milk = 12; R.goatMilk = 3; const a2 = activeRecipe(dairy, R); R.milk = 0; R.goatMilk = 0; const a3 = activeRecipe(dairy, R);
    res.autoRecipe = { milk3_goat12: a1, milk12_goat3: a2, none: a3 };
    // 6) pasture
    res.pasture = { factors: { pasture: +cow.factors?.pasture?.toFixed(2), trees: +hut.factors?.trees?.toFixed(2) } };
    // 7) capacity: add beyond cap
    R.wood = 0; const cap = sc.economy.limit('wood'); const added = sc.economy.add('wood', cap + 500); res.cap = { cap, added, wood: R.wood };
    // 8) spend with insufficient resources
    R.stone = 3; const okSpend = sc.economy.spend({ stone: 5 }); res.spendShort = { ok: okSpend, stone: R.stone };
    // 9) consumeFood with 0 food and 0 pop edge
    R.food = 0; R.bread = 0; s.pantry.credit = 0; res.consume0 = sc.economy.consumeFood(3);
    // 10) tax with zero characters
    const saved = s.characters.slice(); s.characters.length = 0; try { res.tax0 = sc.tax.collect(); } catch (e) { res.tax0 = 'ERR ' + e.message; } s.characters.push(...saved);
    return res;
  });
  console.log(JSON.stringify(out, null, 1));
} finally { await browser.close(); }
