// Hata yutma denemesi: her adım hata veren sistem ve fırlatan olay dinleyicisi. LMGAME_URL=http://localhost:8090 node audit/perf-errors.mjs
import fs from 'fs';
import { openGame, runHours } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 42, life: 42 });
const out = {};
// 0) sağlıklı 10 günlük koşu: hata ve uyarı var mı
await page.evaluate(() => { window.sim.give({ wood: 999, stone: 999, food: 999, gold: 999 }); for (const t of ['cabin', 'cabin', 'lumberHut', 'garden', 'well']) window.sim.place(t); });
await runHours(page, 24 * 10);
out.healthy10d = { consoleErrorsOrWarnings: errors.length, sample: errors.slice(0, 5), loopStats: await page.evaluate(async () => ({ ...(await import('/src/core/Safety.js')).loopErrorStats })) };
errors.length = 0;
// 1) her adım hata veren sistem
await page.evaluate(() => { const s = window.sim.scene().systems.find((x) => x.constructor.name === 'NeedsSystem'); window.__needs0 = JSON.stringify(window.game.state.characters.map((c) => c.needs)); s.update = () => { throw new Error('deneme: NeedsSystem her adım hata verir'); }; });
await runHours(page, 24 * 3);
out.throwingSystem3d = { consoleLines: errors.length, lines: errors.map((e) => e.slice(0, 110)), loopStats: await page.evaluate(async () => ({ ...(await import('/src/core/Safety.js')).loopErrorStats })), needsChangedAnyway: await page.evaluate(() => window.__needs0 !== JSON.stringify(window.game.state.characters.map((c) => c.needs))), uiErrorBanner: await page.evaluate(() => /hata|error/i.test(document.getElementById('ui')?.innerText ?? document.body.innerText)) };
errors.length = 0;
// 2) olay dinleyicisi fırlatırsa (EventBus.emit try/catch yok)
const r2 = await page.evaluate(() => {
  const ev = window.game.events; const seen = { before: 0, after: 0 }; let sceneSteps = 0;
  ev.on('time:hour', () => { seen.before++; }); ev.on('time:hour', () => { throw new Error('deneme: dinleyici fırlattı'); }); ev.on('time:hour', () => { seen.after++; });
  const sys = window.sim.scene().systems[0]; const u = sys.update; sys.update = function (t) { sceneSteps++; return u.call(this, t); };
  for (let i = 0; i < 225 * 5; i++) window.game.update(1 / 60);
  return { hoursElapsed: 5, listenerBeforeThrower: seen.before, listenerAfterThrower: seen.after, stepsWhereSystemsRan: sceneSteps, stepsTotal: 225 * 5 };
});
out.throwingListener = { ...r2, consoleLines: errors.length, lines: errors.map((e) => e.slice(0, 110)) };
console.log(JSON.stringify(out, null, 1)); fs.writeFileSync('audit/out/perf/errors.json', JSON.stringify(out, null, 1)); await browser.close();
