// S3-social: "Gercek mi, kozmetik mi?" Bir degeri zorla (moodlet / sadakat / doyum / kimya / guven) ve ayni tohumlu kontrol kosusuyla
// oyun sonucunu karsilastir. Kullanim: LMGAME_URL=http://localhost:8090 node audit/soc-influence.mjs [seed] [days] [only,names]
import { openGame } from '../tools/sim/lib.mjs';
import fs from 'node:fs';
const seed = Number(process.argv[2] ?? 7), days = Number(process.argv[3] ?? 4);
const only = process.argv[4]?.split(',');
const SCEN = ['ctl', 'ctl2', 'mood_good', 'mood_bad', 'loyalty_min', 'loyalty_max', 'satis_0', 'satis_100', 'chem_neg', 'chem_pos', 'trust_0', 'trust_100', 'wants_off', 'memories_wipe', 'relations_wipe'].filter((s) => !only || only.includes(s) || s === 'ctl');

async function run(name) {
  const { browser, page, errors } = await openGame({ seed });
  const res = await page.evaluate(async ({ name, days }) => {
    const { sim, game } = window;
    const S = game.state;
    const scene = game.scenes.current;
    const { recomputeMood } = await import('/src/systems/Moodlets.js');
    for (const t of ['storage', 'market', 'inn', 'lumberHut', 'garden', 'garden', 'quarry', 'cabin', 'cabin', 'healerHut', 'well']) { try { sim.place(t); } catch (e) {} }
    const counts = {};
    const origEmit = game.events.emit.bind(game.events);
    game.events.emit = (ev, p) => { counts[ev] = (counts[ev] ?? 0) + 1; return origEmit(ev, p); };
    const acts = {};
    const adults = () => S.characters.filter((c) => !c.isChild && !c.role);
    const perturb = () => {
      for (const c of adults()) {
        if (name === 'mood_good') { scene.moodlets.apply(c, 'euphoric', { tier: 'critical' }); scene.moodlets.apply(c, 'flow_state', { tier: 'critical' }); }
        if (name === 'mood_bad') { scene.moodlets.apply(c, 'drudgery', { tier: 'critical' }); scene.moodlets.apply(c, 'cold_wake', { tier: 'critical' }); scene.moodlets.apply(c, 'exhausted', { tier: 'critical' }); }
        if (name === 'loyalty_min') { c.loyalty = -100; recomputeMood(c); }
        if (name === 'loyalty_max') { c.loyalty = 100; recomputeMood(c); }
        if (name === 'satis_0') { c.satisfaction = 0; recomputeMood(c); }
        if (name === 'satis_100') { c.satisfaction = 100; recomputeMood(c); }
        if (name === 'chem_neg' || name === 'chem_pos') {
          for (const o of S.characters) if (o !== c && !o.isChild) { const r = (c.relationships[o.id] ??= { chemistry: 0, craft: 0, tags: [], until: null }); r.chemistry = name === 'chem_neg' ? -2 : 3; }
        }
        if (name === 'wants_off') { c.wants = []; c.fears = []; }
        if (name === 'memories_wipe') c.memories = c.memories?.slice(0, 1) ?? [];
        if (name === 'relations_wipe') for (const k of Object.keys(c.relationships)) if (k !== '0') delete c.relationships[k];
      }
      if (name === 'trust_0') S.trust.value = 5;
      if (name === 'trust_100') S.trust.value = 100;
    };
    const world = scene.world, map = world.map, pl = world.landmarks.plaza;
    const pending = () => scene.jobs.jobs.length;
    const designateNear = (objs, count) => { let made = 0; for (let r = 2; r < 26 && made < count; r++) for (let dy = -r; dy <= r && made < count; dy++) for (let dx = -r; dx <= r && made < count; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = pl.centerX + dx, y = pl.centerY + dy; if (!objs.includes(map.getObject(x, y)) || !world.getApproachSpots(x, y).length) continue; if (scene.jobs.designate(x, y)) made++; } };
    const t0 = S.time.day;
    for (let h = 0; h < days * 24; h++) {
      perturb();
      if (S.time.hour >= 6 && S.time.hour < 17 && pending() < 6) { designateNear(['oak', 'pine'], 4); designateNear(['rock'], 2); }
      sim.step(225);
      for (const c of adults()) { const a = c.task?.activity ?? 'idle'; acts[a] = (acts[a] ?? 0) + 1; }
    }
    const A = adults();
    const sumSkills = A.reduce((s, c) => s + Object.values(c.skills ?? {}).reduce((a, b) => a + b, 0), 0);
    const res = Object.entries(S.resources).filter(([k, v]) => typeof v === 'number' && k !== 'gold').reduce((s, [, v]) => s + v, 0);
    const avg = (f) => A.reduce((s, c) => s + f(c), 0) / Math.max(1, A.length);
    return {
      pop: S.characters.length, adults: A.length, day: S.time.day - t0, xp: Math.round(sumSkills * 10) / 10, res: Math.round(res), gold: Math.round(S.resources.gold ?? 0),
      coins: A.reduce((s, c) => s + (c.coins ?? 0), 0), fun: Math.round(avg((c) => c.needs.fun)), energy: Math.round(avg((c) => c.needs.energy)), food: Math.round(avg((c) => c.needs.food ?? c.needs.hunger ?? 0)),
      trust: Math.round(S.trust.value), quarrel: counts['relationship:quarrel'] ?? 0, reconciled: counts['relationship:reconciled'] ?? 0, left: counts['population:left'] ?? 0,
      eventKinds: Object.keys(counts).length, acts,
    };
  }, { name, days });
  await browser.close();
  return { name, res, errors: errors.length };
}
const out = [];
for (const s of SCEN) { const r = await run(s); out.push(r); const x = r.res; console.log(`${s.padEnd(15)} xp=${x.xp} res=${x.res} gold=${x.gold} coins=${x.coins} fun=${x.fun} en=${x.energy} trust=${x.trust} quarrel=${x.quarrel} recon=${x.reconciled} left=${x.left} ev=${x.eventKinds} err=${r.errors}`); }
const ctl = out[0].res;
console.log('\n-- fark (senaryo - kontrol) --');
for (const r of out.slice(1)) {
  const a = r.res; const d = (k) => (a[k] - ctl[k]);
  const actDiff = Object.keys({ ...a.acts, ...ctl.acts }).map((k) => [k, (a.acts[k] ?? 0) - (ctl.acts[k] ?? 0)]).filter(([, v]) => Math.abs(v) >= 3).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 4);
  console.log(`${r.name.padEnd(15)} dXP=${d('xp').toFixed(1)} (${ctl.xp ? ((d('xp') / ctl.xp) * 100).toFixed(1) : '-'}%) dRes=${d('res')} dQuarrel=${d('quarrel')} dFun=${d('fun')} dTrust=${d('trust')} dLeft=${d('left')} acts=${JSON.stringify(actDiff)}`);
}
fs.writeFileSync(`audit/out/soc/influence-${seed}.json`, JSON.stringify(out, null, 1));
