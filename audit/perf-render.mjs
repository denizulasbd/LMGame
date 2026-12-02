// Katman başına çizim ms, arayüz bileşeni başına render ms ve DOM değişim sayısı (60 sakin). LMGAME_URL=http://localhost:8090 node audit/perf-render.mjs
import fs from 'fs';
import { openGame } from '../tools/sim/lib.mjs';
const { browser, page } = await openGame({ seed: 42, life: 42 });
const res = await page.evaluate(async () => {
  const sim = window.sim, scene = sim.scene(), game = window.game;
  sim.unlockAllParcels(); sim.give({ wood: 99999, stone: 99999, food: 99999, gold: 99999, planks: 9999, bricks: 9999 });
  let g = 0; while (game.state.characters.length < 60 && g++ < 400) { if (!scene.population.findHome()) { if (!sim.place('cabin', { maxRadius: 60 })) break; continue; } scene.population.spawnNewcomer(0); }
  for (const t of ['lumberHut', 'garden', 'field', 'quarry', 'inn', 'workshop', 'mill', 'market', 'storage', 'well']) sim.place(t, { maxRadius: 60 });
  for (let i = 0; i < 225 * 6; i++) game.update(1 / 60);
  // kamerayı kasabaya odakla
  const out = {};
  const layers = {}; const lf = scene.layer.bind(scene);
  scene.layer = (name, space, draw) => { const t = performance.now(); lf(name, space, draw); layers[name] = (layers[name] ?? 0) + performance.now() - t; };
  const N = 30; for (let i = 0; i < N; i++) game.scenes.render(game.renderer, 0);
  out.layersMsPerFrame = Object.entries(layers).map(([k, v]) => [k, +(v / N).toFixed(2)]).sort((a, b) => b[1] - a[1]).slice(0, 8);
  // UI
  const comps = {}; let muts = 0;
  const mo = new MutationObserver((l) => { muts += l.length; }); mo.observe(document.getElementById('ui') ?? document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  for (const c of game.ui.components) { if (!c.render) continue; const t = performance.now(); for (let i = 0; i < 20; i++) c.render(game); comps[c.constructor.name] = +((performance.now() - t) / 20).toFixed(3); }
  out.uiComponents = Object.entries(comps).sort((a, b) => b[1] - a[1]).slice(0, 6);
  await new Promise((r) => setTimeout(r, 50)); muts = 0;
  for (let i = 0; i < 60; i++) game.ui.render();
  await new Promise((r) => setTimeout(r, 50));
  out.domMutationsPer60UiRenders_idle = muts;
  // bina paneli açıkken
  const b = game.state.buildings.find((x) => x.type === 'inn'); game.events.emit('building:selected', b?.id ?? null);
  const t0 = performance.now(); for (let i = 0; i < 60; i++) game.ui.render(); out.uiRenderMsWithBuildingPanel = +((performance.now() - t0) / 60).toFixed(2);
  await new Promise((r) => setTimeout(r, 50)); muts = 0; for (let i = 0; i < 60; i++) game.ui.render(); await new Promise((r) => setTimeout(r, 50)); out.domMutationsPer60UiRenders_buildingOpen = muts;
  const c0 = game.state.characters[0]; game.events.emit('character:selected', c0.id); game.events.emit('building:selected', null);
  await new Promise((r) => setTimeout(r, 50)); muts = 0; const t1 = performance.now(); for (let i = 0; i < 60; i++) game.ui.render(); out.uiRenderMsWithCharPanel = +((performance.now() - t1) / 60).toFixed(2); await new Promise((r) => setTimeout(r, 50)); out.domMutationsPer60UiRenders_charOpen = muts;
  out.domNodes = document.querySelectorAll('*').length;
  return out;
});
console.log(JSON.stringify(res, null, 1)); fs.writeFileSync('audit/out/perf/render.json', JSON.stringify(res, null, 1)); await browser.close();
