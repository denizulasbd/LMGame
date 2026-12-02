// S5-progression: uç durumlar: duraklatma, nüfus 0, yetersiz altın, kıt yiyecek, sefer üyesi ölü, her ikilem seçeneği.
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/prog-edge.mjs
import fs from 'fs';
import { openGame } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 31 });
const out = await page.evaluate(async () => {
  const { sim, game } = window; const S = game.state; const scene = game.scenes.current;
  const R = {}; const T = (k, fn) => { try { R[k] = fn(); } catch (e) { R[k] = 'THROW ' + String(e.stack ?? e).split('\n').slice(0, 3).join(' | '); } };
  S.town.tier = 4; sim.give({ wood: 800, stone: 800, iron: 500, food: 400, bread: 100, wool: 300, gold: 3000, cloth: 20, sherbet: 10 });
  for (const t of ['cabin', 'cabin', 'cabin', 'cabin', 'cabin', 'cabin', 'lumberHut', 'garden', 'garden', 'sheepFarm', 'healerHut', 'inn', 'market', 'workshop', 'mill', 'academy', 'well', 'guardTower', 'townHall', 'harbor', 'courthouse']) sim.place(t, { instant: true });
  sim.step(225 * 12);
  const { immigrationStatus } = await import('/src/systems/TownStatus.js');
  // 1) duraklatma: olaylar ilerlemez
  S.time.paused = true; const before = { m: S.totalMinutes, d: S.time.day, ev: S.dilemma.nextDay };
  S.dilemma.storm = { kind: 'storm', at: S.totalMinutes + 30, fortified: false, watchChance: 0 };
  const dmgBefore = S.buildings.filter((b) => b.damaged).length;
  sim.step(2000);
  R.paused = { minutesAdvanced: S.totalMinutes - before.m, stormStillPending: Boolean(S.dilemma.storm), newDamaged: S.buildings.filter((b) => b.damaged).length - dmgBefore };
  S.time.paused = false; S.dilemma.storm = null;
  // 2) parsel: altın yetersiz
  T('parcelNoGold', () => { const sys = scene.parcelSystem ?? scene.parcels; const list = scene.parcelSystem?.buyable?.() ?? []; const before = S.parcels.length; const gold = S.resources.gold; S.resources.gold = 0; if (list.length) game.events.emit('ui:buyParcel', { id: list[0].parcel.id }); const r = { buyable: list.length, parcelsAfter: S.parcels.length - before, goldAfter: S.resources.gold }; S.resources.gold = gold; return r; });
  // 3) ziyafet: yiyecek 0
  T('feastZeroFood', () => { S.currentFeast = null; const saved = { ...S.resources }; S.resources.food = 0; S.resources.bread = 0; scene.feastSystem.setTable(); const f = S.currentFeast; const r = { tier: f?.tier, contrib: f?.contributions, foodAfter: S.resources.food, breadAfter: S.resources.bread }; S.currentFeast = null; Object.assign(S.resources, saved); return r; });
  // 4) araştırma/ferman yetersiz kaynak: maliyet harcanmadan reddedilir
  T('researchNoRes', () => { const w = S.resources.wood; S.resources.wood = 0; const r = scene.research.start('gears'); S.resources.wood = w; return { ok: r.ok, reason: r.reason, active: S.research.active }; });
  T('civicNoRes', () => { const w = S.resources.wood; S.resources.wood = 0; const r = scene.civic.decree('storehouse'); S.resources.wood = w; return { ok: r.ok, reason: r.reason }; });
  // 5) ikilemler: her seçenek
  const { DILEMMAS } = await import('/src/data/dilemmas.js');
  const dil = scene.dilemmas; const everOpened = new Set(); const thrown = []; let applied = 0;
  R.popForDilemmas = S.characters.length;
  for (const day of [22, 26]) {
    S.time.day = day; // yaz (22) ve sonbahar (26); bütün minDay koşulları sağlanır
    for (const [id, def] of Object.entries(DILEMMAS)) {
      for (const opt of def.options) {
        S.dilemma.active = null; S.dilemma.history = {}; S.dilemma.recent = []; S.dilemma.storm = null; S.dilemma.expedition = null; sim.give({ food: 400, wood: 800, stone: 800, iron: 500, gold: 3000, bread: 100, wool: 300 });
        let opened = false;
        try { opened = dil.maybeStart(id); } catch (e) { thrown.push(`${id}/${opt.id} open: ${e.message}`); continue; }
        if (!opened) continue;
        everOpened.add(id);
        try { dil.choose(opt.id, false); applied++; } catch (e) { thrown.push(`${id}/${opt.id}: ${String(e.stack).split('\n').slice(0, 2).join(' | ')}`); }
        S.dilemma.active = null; S.time.paused = false;
        try { sim.step(60); } catch (e) { thrown.push(`${id}/${opt.id} step: ${e.message}`); }
      }
    }
  }
  const ineligible = Object.keys(DILEMMAS).filter((id) => !everOpened.has(id));
  R.dilemmas = { total: Object.keys(DILEMMAS).length, optionsApplied: applied, ineligibleInRichTown: ineligible, thrown };
  S.time.paused = false; S.dilemma.active = null;
  // 6) sefer üyesi ölü
  T('expeditionDeadMember', () => {
    S.dilemma.expedition = null; const ex = scene.expeditions;
    const ok = ex.launch('big', 3, 'dilemma'); const exp = S.dilemma.expedition; if (!ok || !exp) return { launched: ok };
    const victimId = exp.members[0]; const victim = S.characters.find((c) => c.id === victimId);
    game.events.emit('life:fatalAccident', { character: victim, cause: 'expedition' });
    return { launched: ok, members: exp.members.length, victimStillInState: S.characters.includes(victim), membersResolved: ex.members(exp).length };
  });
  let expErr = null; try { sim.step(225 * 36); } catch (e) { expErr = String(e.stack).split('\n').slice(0, 3).join(' | '); }
  let extra = 0; while (S.dilemma.expedition && extra < 6) { try { sim.step(225 * 24); } catch (e) { expErr = String(e.stack).split('\n').slice(0, 3).join(' | '); break; } extra++; }
  R.expeditionAfter = { err: expErr, stillActive: Boolean(S.dilemma.expedition), extraDaysNeeded: extra, pendingWindow: S.dilemma.active?.id ?? null, log: S.exploration.log.slice(-1) };
  S.dilemma.active = null; S.time.paused = false;
  // 7) nüfus 0: göç, yangın, baskın
  const saved = S.characters.slice();
  const world = scene.world;
  T('pop0_immigration', () => { const keep = S.characters; S.characters = []; const st = immigrationStatus(S); S.characters = keep; return { ok: st.ok, checks: st.checks.map((c) => `${c.key}:${c.ok}`).join(',') }; });
  return R;
});
console.log(JSON.stringify(out, null, 1));
console.log('errors', errors.length ? errors.slice(0, 5).join('\n') : 'none');
fs.mkdirSync(new URL('./out/prog/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('./out/prog/edge.json', import.meta.url), JSON.stringify({ out, errors }, null, 1));
await browser.close();
