// Kayıt (serialize + stringify) maliyeti ve boyutu, nüfusa göre. LMGAME_URL=http://localhost:8090 node audit/perf-save.mjs
import fs from 'fs';
import { openGame, runHours } from '../tools/sim/lib.mjs';
const { browser, page } = await openGame({ seed: 42, life: 42 });
const out = [];
await page.evaluate(() => { window.sim.unlockAllParcels(); window.sim.give({ wood: 99999, stone: 99999, food: 99999, gold: 99999, planks: 9999, bricks: 9999 }); });
for (const target of [6, 60, 120]) {
  out.push(await page.evaluate((target) => {
    const sim = window.sim, scene = sim.scene(), game = window.game; let g = 0;
    while (game.state.characters.length < target && g++ < 400) { if (!scene.population.findHome()) { if (!sim.place('cabin', { maxRadius: 60 })) break; continue; } scene.population.spawnNewcomer(0); }
    for (let i = 0; i < 225 * 24; i++) game.update(1 / 60);
    const ser = () => scene.saves.snapshot();
    const t = performance.now(); let json; for (let i = 0; i < 5; i++) json = JSON.stringify(ser());
    return { residents: game.state.characters.length, bytes: json.length, msPerSave: +((performance.now() - t) / 5).toFixed(1) };
  }, target));
}
console.log(JSON.stringify(out)); fs.writeFileSync('audit/out/perf/save.json', JSON.stringify(out)); await browser.close();
