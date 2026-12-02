// V1-verifier: independent adversarial checks. Run: LMGAME_URL=http://localhost:8090 node audit/verify-v1.mjs [item...]
// items: 1 inn/diet, 3 demolish-mend, 4 sleep-thrash, 5 eventbus, 6 trust, 8 grace/raid
import fs from 'fs';
import { openGame } from '../tools/sim/lib.mjs';
const want = new Set(process.argv.slice(2));
const run = (n) => want.size === 0 || want.has(String(n));
const OUT = new URL('./out/verify/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const results = {};
async function withGame(seed, fn) {
  const { browser, page, errors } = await openGame({ seed, life: seed });
  try { return { ...(await page.evaluate(fn)), pageErrors: errors.slice(0, 5) }; } finally { await browser.close(); }
}

if (run(1)) results.item1 = await withGame(42, async () => {
  const g = window.game, sim = window.sim, sc = g.scenes.current, s = g.state;
  sim.give({ wood: 500, stone: 400, food: 400 });
  for (const t of ['inn', 'cabin', 'cabin', 'cabin', 'garden', 'storage']) sim.place(t);
  const inn = s.buildings.find((b) => b.type === 'inn');
  const tally = { innMealEntered: 0, mealEaten: 0, eatenByActivity: {} };
  const bh = sc.behavior; const orig = bh.enterIndoor.bind(bh);
  bh.enterIndoor = (c, task, b) => { const before = b?.occupants?.has?.(c.id); orig(c, task, b); if (task.activity === 'innMeal' && c.insideBuildingId === b?.id) tally.innMealEntered++; };
  const emit = g.events.emit.bind(g.events);
  g.events.emit = (ev, p) => { if (ev === 'meal:eaten') { tally.mealEaten++; const a = p.character?.task?.activity; tally.eatenByActivity[a] = (tally.eatenByActivity[a] ?? 0) + 1; } return emit(ev, p); };
  for (let h = 0; h < 72; h++) { sim.step(225); if (inn) inn.meals = Math.max(inn.meals, 15); sim.give({ food: Math.max(0, 300 - s.resources.food) }); }
  return { hasInn: Boolean(inn), tally, dietToday: s.diet?.today, dietYesterday: s.diet?.yesterday, pop: s.characters.length };
});

if (run(3)) results.item3 = await withGame(42, async () => {
  const g = window.game, sim = window.sim, sc = g.scenes.current, s = g.state, c = sc.construction;
  sim.give({ wood: 1000, stone: 1000, iron: 200, gold: 500, food: 200 });
  const res = () => ({ ...s.resources });
  const diff = (a, b) => Object.fromEntries(Object.keys(b).filter((k) => b[k] !== a[k]).map((k) => [k, b[k] - a[k]]));
  const out = {};
  for (const type of ['lumberHut', 'quarry']) {
    const A = sim.place(type), B = sim.place(type);
    for (const k of ['wood', 'stone', 'iron']) s.resources[k] = 40; // below storage cap so refunds are not clipped
    if (!A || !B) { out[type] = 'noplace'; continue; }
    const Bref = c.demolishRefund(B);
    A.isDamaged = true; A.damageKind = 'storm';
    const r0 = res(); const sp = c.startProject(A); const r1 = res();
    const Aproj = A.project?.kind;
    const Aref = c.demolishRefund(A);
    const d = c.demolish(A); const r2 = res(); const dOk = d?.ok;
    const r3 = res(); const d2 = c.demolish(B); const r4 = res();
    out[type] = { startOk: sp.ok, demolishMendingOk: dOk, demolishUndamagedOk: d2?.ok, demolishMendingRatio: d?.ratio, projectKind: Aproj, mendSpent: diff(r0, r1), refundPreviewDamagedMending: Aref, refundPreviewUndamaged: Bref, netDemolishMending: diff(r1, r2), netDemolishUndamaged: diff(r3, r4), upgradeCost: A.definition.upgrade?.cost };
  }
  return out;
});

if (run(4)) results.item4 = await withGame(11, async () => {
  const g = window.game, sim = window.sim, sc = g.scenes.current, s = g.state, w = sc.world;
  sim.give({ wood: 200, stone: 200, food: 100 });
  for (const t of ['cabin', 'cabin', 'cabin']) sim.place(t);
  sim.step(225 * 2);
  for (const b of [...w.buildings]) if (b.type === 'berryBush' || b.type === 'garden' || b.type === 'farm') sc.construction.demolish(b, { quiet: true });
  for (const k of Object.keys(s.resources)) if (!['gold', 'wood', 'stone'].includes(k)) s.resources[k] = 0;
  for (const c of w.characters) c.needs.hunger = 0;
  const bh = sc.behavior; const orig = bh.startPlan.bind(bh);
  const per = { sleepStarts: 0, otherStarts: 0, nullPlans: 0 }; const hours = {};
  bh.startPlan = (c, plan, hour) => { if (!plan) per.nullPlans++; else if (plan.activity === 'sleep') { per.sleepStarts++; hours[hour] = (hours[hour] ?? 0) + 1; } else per.otherStarts++; return orig(c, plan, hour); };
  const H = 6; const t0 = s.totalMinutes; const hungerSample = [];
  for (let h = 0; h < H; h++) { sim.step(225); for (const c of w.characters) c.needs.hunger = Math.min(c.needs.hunger, 5); } // keep them starving (no food anyway)
  return { gameHours: (s.totalMinutes - t0) / 60, chars: w.characters.length, ...per, sleepStartsPerCharPerHour: +(per.sleepStarts / w.characters.length / H).toFixed(1), byClockHour: hours, hungerNow: w.characters.map((c) => Math.round(c.needs.hunger)), alive: w.characters.length };
});

if (run(5)) results.item5 = await withGame(42, async () => {
  const g = window.game, sim = window.sim, s = g.state;
  const log = { sentinel: 0, thrower: 0 };
  g.events.on('time:hour', () => { log.thrower++; throw new Error('injected'); });
  g.events.on('time:hour', () => { log.sentinel++; });
  const h0 = s.totalMinutes;
  let thrown = 0; const onerr = () => thrown++;
  window.addEventListener('error', onerr);
  let stepThrew = 0;
  try { for (let i = 0; i < 225 * 6; i++) { try { sim.step(1); } catch { stepThrew++; } } } catch (e) { stepThrew = -1; }
  // also direct: emit custom event with three listeners
  const bus = g.events; const seen = [];
  bus.on('v1:test', () => seen.push('a')); bus.on('v1:test', () => { throw new Error('x'); }); bus.on('v1:test', () => seen.push('c'));
  let direct = 'no-throw'; try { bus.emit('v1:test', {}); } catch (e) { direct = 'emit threw: ' + e.message; }
  return { minutesAdvanced: s.totalMinutes - h0, log, stepThrew, windowErrors: thrown, directEmit: direct, directSeen: seen };
});

if (run(6)) results.item6 = await withGame(42, async () => {
  const g = window.game, sim = window.sim, sc = g.scenes.current, s = g.state;
  const ev = []; const emit = g.events.emit.bind(g.events);
  g.events.emit = (e, p) => { if (e.startsWith('trust:')) ev.push([e, p?.reason]); return emit(e, p); };
  const listeners = [...g.events.listeners.keys()].filter((k) => k.startsWith('trust:')).map((k) => [k, g.events.listeners.get(k).size]);
  s.trust.value = 60; s.trust.min = 60;
  sc.trust.adjust(-20, 'v1:adjust');
  const viaAdjust = { value: s.trust.value, min: s.trust.min, emitted: ev.slice() };
  ev.length = 0; s.trust.value = 60; s.trust.min = 60;
  // dilemma write path: invoke the real apply function if reachable
  const d = Object.values(sc).find((v) => v?.constructor?.name === 'DilemmaSystem'); const names = d ? Object.getOwnPropertyNames(Object.getPrototypeOf(d)).filter((n) => /apply|effect/i.test(n)) : 'no DilemmaSystem field';
  let viaDilemma = null;
  if (d) { try { d.applyMidgame('v1', { trust: -20 }, {}); viaDilemma = { value: s.trust.value, min: s.trust.min, emitted: ev.slice() }; } catch (e) { viaDilemma = 'threw ' + e.message; } }
  return { listenersForTrustEvents: listeners, viaAdjust, viaDilemma, dilemmaMethods: names };
});

if (run(8)) results.item8 = await withGame(42, async () => {
  const g = window.game, sim = window.sim, sc = g.scenes.current, s = g.state;
  sim.give({ wood: 300, stone: 200, food: 200 }); for (const t of ['cabin', 'cabin', 'storage']) sim.place(t);
  const cr = sc.crisis; const out = {};
  out.initialGraceMinsLeft = cr.graceUntil - s.totalMinutes;
  // control: grace cleared, day 15 -> warning should fire
  s.time.day = 15; cr.graceUntil = null; cr.crisis.nextRaidWarnAt = 0; cr.crisis.raid = null;
  cr.hourly(); out.controlRaidWarned = Boolean(cr.crisis.raid);
  // pending raid survives reload?
  sc.saves.write('main'); const raw = JSON.parse(localStorage.getItem('lmgame.save.v2'));
  out.savedRaid = raw.crisis?.raid ?? null;
  sc.saves.loadManual();
  const sc2 = g.scenes.current, cr2 = sc2.crisis;
  out.afterLoad = { raidPending: Boolean(g.state.crisis.raid), graceUntil: cr2.graceUntil, day: g.state.time.day };
  // no raid pending: grace after load blocks natural raid warning
  g.state.crisis.raid = null; g.state.crisis.nextRaidWarnAt = 0; sc2.saves.write('main'); sc2.saves.loadManual();
  const sc3 = g.scenes.current, cr3 = sc3.crisis; g.state.time.day = 15; g.state.crisis.raid = null; g.state.crisis.nextRaidWarnAt = 0;
  out.fresh = { graceMinsLeft: cr3.graceUntil === null ? null : cr3.graceUntil - g.state.totalMinutes };
  cr3.hourly(); out.warnedRightAfterLoad = Boolean(g.state.crisis.raid);
  // after 25 game hours past load, warning allowed
  cr3.graceUntil = g.state.totalMinutes - 1; cr3.hourly(); out.warnedAfterGrace = Boolean(g.state.crisis.raid);
  return out;
});

fs.writeFileSync(OUT + 'v1-results.json', JSON.stringify(results, null, 1));
console.log(JSON.stringify(results, null, 1));
