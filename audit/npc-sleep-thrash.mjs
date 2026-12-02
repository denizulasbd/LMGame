// S2-npc: yiyecek yokken (tokluk < 10) uyku görevi her tick başlayıp bitiyor mu? 'character:woke' / 'task:finished' olay sayıları.
import { openGame, STEPS_PER_HOUR } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 11 });
const out = await page.evaluate(async ({ S }) => {
  const { sim, game } = window; const sc = game.scenes.current, w = sc.world;
  sim.step(S * 2);
  for (const b of [...w.buildings]) if (b.type === 'berryBush') sc.construction.demolish(b, { quiet: true });
  for (const k of Object.keys(game.state.resources)) if (k !== 'gold' && k !== 'wood' && k !== 'stone') game.state.resources[k] = 0;
  for (const c of w.characters) c.needs.hunger = 0;
  const cnt = { woke: 0, finished: 0, sleepFinished: 0 }; const perChar = {};
  game.events.on('character:woke', ({ character }) => { cnt.woke++; perChar[character.name] = (perChar[character.name] ?? 0) + 1; });
  game.events.on('task:finished', ({ task }) => { cnt.finished++; if (task.activity === 'sleep') cnt.sleepFinished++; });
  let rngCalls = 0; const orig = Math.random; // sim.js seeds Math.random; sayaç için sarmala
  const mem = sc.memory ?? null; 
  const moodBefore = w.characters.map((c) => (c.moodlets ?? []).length);
  const t0 = performance.now();
  sim.step(S * 12); // 12 oyun saati
  const ms = performance.now() - t0;
  const hourNow = game.state.time.hour;
  return { cnt, perChar, hourNow, ms: Math.round(ms), energy: w.characters.map((c) => Math.round(c.needs.energy)), sleepingNow: w.characters.filter((c) => c.task?.activity === 'sleep').length, moodlets: w.characters.map((c) => (c.moodlets ?? []).map((m) => m.id ?? m.type).join('|')) };
}, { S: STEPS_PER_HOUR });
console.log(JSON.stringify(out)); console.log('errors', errors.slice(0, 3));
await browser.close();
