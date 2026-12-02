// S2-npc: ihtiyaç dağılımı: hangi ihtiyaç hiç eşiğin altına inmiyor (karar vermiyor)? 8 gün, saatlik örnek, gelişmiş kasaba.
import { openGame, STEPS_PER_HOUR } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 21 });
const out = await page.evaluate(async ({ S }) => {
  const { sim, game } = window; const sc = game.scenes.current, w = sc.world;
  for (const t of ['storage', 'lumberHut', 'garden', 'garden', 'quarry', 'inn', 'cabin', 'cabin']) { sim.give({ wood: 300, stone: 300, gold: 300 }); sim.place(t, { instant: true }); }
  const pl = w.landmarks.plaza; for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) sc.jobs.designate(pl.centerX + dx, pl.centerY + dy);
  const keys = ['hunger', 'energy', 'fun', 'social']; const st = Object.fromEntries(keys.map((k) => [k, { sum: 0, n: 0, min: 100, belowThr: 0, below20: 0 }]));
  let sampled = 0; let guard = 0;
  while (sampled < 8 * 24 && guard++ < 1000) {
    const b = game.state.time.hour; const bd = game.state.time.day; sim.step(S); if (b === game.state.time.hour && bd === game.state.time.day) continue; sampled++;
    for (const c of w.characters) for (const k of keys) { const s = st[k]; const v = c.needs[k]; s.sum += v; s.n++; s.min = Math.min(s.min, v); if (v < c.profile.thresholds[k]) s.belowThr++; if (v < 20) s.below20++; }
  }
  return Object.fromEntries(keys.map((k) => [k, { mean: +(st[k].sum / st[k].n).toFixed(1), min: Math.round(st[k].min), pctBelowThreshold: +(100 * st[k].belowThr / st[k].n).toFixed(1), pctBelow20: +(100 * st[k].below20 / st[k].n).toFixed(1) }]));
}, { S: STEPS_PER_HOUR });
console.log(JSON.stringify(out)); console.log('errors', errors.slice(0, 3));
await browser.close();
