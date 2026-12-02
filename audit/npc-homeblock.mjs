// S2-npc: evin kapı önü kapatılırsa (oyuncu çit / yapı dikerse) sakinler ne yapar? Uyuyabiliyor mu, takılma / döngü var mı?
import { openGame, STEPS_PER_HOUR } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 7 });
const out = await page.evaluate(async ({ S }) => {
  const { sim, game } = window; const sc = game.scenes.current, w = sc.world, c = sc.construction;
  sim.give({ wood: 90, stone: 90, gold: 50 });
  sim.step(S);
  const home = w.getCompleted('cabin').find((b) => w.getResidents(b).length > 0);
  const doors = w.getSpots(home).map((s) => ({ ...s }));
  const info = { home: home.id, doors };
  // Kapı önü karolarını ve çevresini çit/tabela ile kapat: 1x1 yapı türleri
  const sealed = []; const types = ['woodFence', 'bench', 'lantern', 'woodpile'];
  const ring = [];
  for (let y = home.tileY - 1; y <= home.tileY + 2; y++) for (let x = home.tileX - 1; x <= home.tileX + 2; x++) { const inside = x >= home.tileX && x < home.tileX + 2 && y >= home.tileY && y < home.tileY + 2; if (!inside) ring.push({ x, y }); }
  for (const t of ring) for (const type of types) { const chk = c.checkPlacement(type, t.x, t.y); if (chk.ok) { sim.give({ wood: 90, stone: 90 }); const r = c.placeSite(type, t.x, t.y, { quiet: true }); if (r.ok) { const j = sc.jobs.jobs.find((x) => x.buildingId === r.building.id); if (j) sc.jobs.cancel(j); c.complete(r.building); sealed.push(`${type}@${t.x},${t.y}`); break; } } }
  sim.step(1);
  info.spotsAfter = w.getSpots(home).length; info.sealed = sealed.length;
  info.reach = ring.map((t) => `${t.x},${t.y}:${w.map.isWalkable(t.x, t.y) ? (w.isReachable(t.x, t.y) ? 'R' : 'U') : 'B'}`).join(' ');
  const res = w.getResidents(home).map((ch) => ch.id);
  const rows = []; const act = {};
  for (let h = 0; h < 72; h++) {
    sim.step(S);
    for (const id of res) { const ch = w.getCharacter(id); const k = ch.task?.activity ?? 'NONE'; act[k] = (act[k] ?? 0) + 1; }
    if (h % 12 === 11) rows.push({ h, d: game.state.time.day, hr: game.state.time.hour, e: res.map((id) => Math.round(w.getCharacter(id).needs.energy)), h2: res.map((id) => Math.round(w.getCharacter(id).needs.hunger)), pos: res.map((id) => { const ch = w.getCharacter(id); return `${ch.tileX},${ch.tileY}${ch.visible ? '' : '(in)'}`; }), ill: res.map((id) => Boolean(w.getCharacter(id).illness)) });
  }
  return { info, rows, act };
}, { S: STEPS_PER_HOUR });
console.log(JSON.stringify(out.info)); for (const r of out.rows) console.log(JSON.stringify(r)); console.log(JSON.stringify(out.act)); console.log('errors', errors.slice(0, 3));
await browser.close();
