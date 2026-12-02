import { openGame } from '../../../tools/sim/lib.mjs';
const { browser, page } = await openGame({ seed: 7 });
console.log(JSON.stringify(await page.evaluate(() => { const {sim,game}=window; const sc=game.scenes.current; sim.give({wood:400,stone:400}); const pl=sc.world.landmarks.plaza; const r=[]; for(let d=3;d<8;d++) r.push(sc.construction.checkPlacement('cabin',pl.centerX+d,pl.centerY+2)); return {r, bl: game.state.buildings.map(b=>b.type), res: game.state.resources, chars: sc.world.characters.length}; })));
await browser.close();
