import { openGame, runHours } from '../../../tools/sim/lib.mjs';
const { browser, page } = await openGame({ seed: 42, life: 42 });
await runHours(page, 24*3);
console.log(await page.evaluate(() => { const s = window.sim.scene(); const b = s.world.getBuildingsOfType('berryBush'); return { chars: s.world.characters.length, bushes: b.length, withBerries: b.filter(x => x.berries > 0).length, mapW: s.map.width }; }));
await browser.close();
