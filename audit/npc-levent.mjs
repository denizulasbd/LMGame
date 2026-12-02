// Takılma incelemesi: seed 42, Levent (id 33) travel fazında 8 saat kıpırdamadı (npc-stuck.mjs).
import { openGame, STEPS_PER_HOUR } from '../tools/sim/lib.mjs';
const { browser, page } = await openGame({ seed: 42 });
const r = await page.evaluate(({ S }) => {
  const { sim, game } = window; const w = game.scenes.current.world; const out = [];
  const get = () => w.characters.find((c) => c.id === 33);
  for (let h = 0; h < 90; h++) {
    sim.step(S);
    const c = get();
    if (h >= 78 && c) out.push({ h, t: game.state.time.hour, pos: [c.x, c.y], tile: [c.tileX, c.tileY], act: c.task?.activity, phase: c.task?.phase, wi: c.waypointIndex, wp: c.waypoints?.length, nextWp: c.waypoints?.[c.waypointIndex], speedMul: w.map.getSpeedMultiplier(c.tileX, c.tileY), profSpeed: c.profile.speed, mood: c.mood?.moveMul, ill: c.illness, inj: c.isInjured, visible: c.visible, needs: c.needs });
  }
  const c = get();
  return { out, sample: { tile: w.map.getTile ? 'x' : null }, taskFull: c && JSON.stringify(c.task).slice(0, 600) };
}, { S: STEPS_PER_HOUR });
console.log(JSON.stringify(r.out.slice(0, 12), null, 0)); console.log(r.taskFull);
await browser.close();
