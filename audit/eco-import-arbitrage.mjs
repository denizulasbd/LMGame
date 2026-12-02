// ECO: import-price vs export-value arbitrage. Static table + runtime proof through the real TradePostSystem.buy and HarborSystem cargoValue.
// Run: LMGAME_URL=http://localhost:8090 node audit/eco-import-arbitrage.mjs
import { openGame } from '../tools/sim/lib.mjs';
import { IMPORTS } from '../src/data/tradePost.js';
import { EXPORT } from '../src/data/trade.js';
for (const [k, d] of Object.entries(IMPORTS)) {
  const [r, q] = Object.entries(d.get)[0];
  console.log(`${k}: pay ${d.give.gold}g -> ${q} ${r}; export value ${q * EXPORT.values[r]}g; margin +${q * EXPORT.values[r] - d.give.gold}g per pack x${d.stock} packs/visit`);
}
const { browser, page } = await openGame({ seed: 42, life: 42 });
try {
  const out = await page.evaluate(async () => {
    const g = window.game, s = g.state, sc = g.scenes.current;
    const { cargoValue } = await import('/src/systems/HarborSystem.js');
    s.town.tier = 3;
    window.sim.give({ wood: 300, stone: 300, iron: 60, gold: 1000 });
    const post = window.sim.place('tradingPost');
    window.sim.give({ wood: 0, stone: 0, iron: 0 });
    if (!post) return { error: 'no tradingPost spot' };
    sc.tradePost.arrive();
    const before = { gold: s.resources.gold, wood: s.resources.wood, stone: s.resources.stone, iron: s.resources.iron };
    let bought = 0;
    for (const k of ['wood', 'stone', 'iron']) for (let i = 0; i < 3; i++) if (sc.tradePost.buy(k)) bought++;
    const after = { gold: s.resources.gold, wood: s.resources.wood, stone: s.resources.stone, iron: s.resources.iron };
    const cargo = { wood: after.wood - before.wood, stone: after.stone - before.stone, iron: after.iron - before.iron };
    return { bought, spent: before.gold - after.gold, cargo, exportValue: cargoValue(cargo) };
  });
  console.log(JSON.stringify(out));
} finally { await browser.close(); }
