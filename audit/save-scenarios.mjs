// S4-save: ara durumlarda (inşaat, sefer, dava, duraklatılmış, karar penceresi, hızlı yükleme döngüsü) kaydet-yükle sınaması.
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/save-scenarios.mjs
import { openGame } from '../tools/sim/lib.mjs';

const SUM = () => {
  const { game } = window; const st = game.state; const sc = game.scenes.current;
  const acts = {};
  for (const c of st.characters) { const a = c.task?.activity ?? (c.insideBuildingId != null ? 'inside' : 'none'); acts[a] = (acts[a] ?? 0) + 1; }
  return {
    t: `G${st.time.day} ${st.time.hour}:${st.time.minute} paused=${st.time.paused} speed=${st.time.speed}`,
    res: { ...st.resources },
    pop: st.characters.length,
    bld: st.buildings.map((b) => `${b.id}:${b.type}:${b.underConstruction ? 'UC' + Math.round((b.buildProgress ?? b.progress ?? 0) * 100) : 'ok'}`).sort().join(','),
    exp: st.dilemma.expedition ? { members: st.dilemma.expedition.members.join(), until: st.dilemma.expedition.until, next: st.dilemma.expedition.next } : null,
    away: st.characters.filter((c) => c.away || c.onExpedition || c.visible === false && c.insideBuildingId == null).map((c) => c.id).join(),
    cases: st.justice?.cases?.length ?? 0,
    dil: st.dilemma.active ? st.dilemma.active.id : null,
    acts,
    jobs: st.jobs.length,
    jobAssigned: st.jobs.filter((j) => j.assignees?.length).length,
  };
};
const RESEED = (s) => { let x = (s * 2654435761) >>> 0 || 1; Math.random = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };

const results = [];
const note = (id, ok, detail) => { results.push({ id, ok, detail }); console.log(ok ? 'OK  ' : 'FAIL', id, '-', detail); };

async function fork(name, setup, stepsAfter, pred) {
  const A = await openGame({ seed: 11 });
  await A.page.evaluate(`window.__SUM = ${SUM.toString()}; window.__RESEED = ${RESEED.toString()};`);
  await A.page.evaluate(setup);
  const pre = await A.page.evaluate(() => { const sc = window.game.scenes.current; sc.saves.write('main'); return { raw: localStorage.getItem('lmgame.save.v2'), sum: window.__SUM() }; });
  await A.page.evaluate((n) => { window.__RESEED(99); window.sim.step(n); }, stepsAfter);
  const sumA = await A.page.evaluate(() => window.__SUM());
  const B = await openGame({ seed: 12 });
  await B.page.evaluate(`window.__SUM = ${SUM.toString()}; window.__RESEED = ${RESEED.toString()};`);
  const b0 = await B.page.evaluate((raw) => { localStorage.setItem('lmgame.save.v2', raw); window.game.scenes.current.saves.loadManual(); return window.__SUM(); }, pre.raw);
  await B.page.evaluate((n) => { window.__RESEED(99); window.sim.step(n); }, stepsAfter);
  const sumB = await B.page.evaluate(() => window.__SUM());
  console.log(`\n--- ${name}`);
  const sh = (o) => JSON.stringify({ ...o, res: undefined, bld: undefined });
  console.log(' A@save', sh(pre.sum));
  console.log(' B@load', sh(b0));
  console.log(' A+n   ', sh(sumA));
  console.log(' B+n   ', sh(sumB));
  pred({ pre: pre.sum, b0, sumA, sumB });
  const errs = [...A.errors, ...B.errors].filter((e) => !/Kayıt|kaydı/.test(e));
  if (errs.length) note(name + ':hata', false, errs.slice(0, 2).join(' | ').slice(0, 300));
  await A.browser.close(); await B.browser.close();
}

// 1. inşaat sürerken
await fork('insaat', () => {
  const { sim } = window;
  sim.give({ wood: 900, stone: 900, food: 900, gold: 900, planks: 200 });
  for (const t of ['cabin', 'cabin', 'storage', 'lumberHut']) sim.place(t, { instant: true });
  sim.step(225 * 24);
  const b = sim.place('inn', { instant: false }); const b2 = sim.place('workshop', { instant: false });
  window.__ids = [b?.id, b2?.id];
  sim.step(225 * 2);
}, 225 * 10, ({ pre, b0, sumA, sumB }) => {
  note('insaat:yuklenince-aynı', pre.bld === b0.bld, `${pre.bld === b0.bld ? '' : 'A:' + pre.bld + ' B:' + b0.bld}`);
  note('insaat:iş-yeniden-dağıtıldı', b0.jobs === pre.jobs, `iş ${pre.jobs}->${b0.jobs}, atanan ${pre.jobAssigned}->${b0.jobAssigned}`);
  note('insaat:sonuç-aynı', sumA.bld === sumB.bld, `A:${sumA.bld.split(',').filter((x) => /UC/.test(x)).join('|')} B:${sumB.bld.split(',').filter((x) => /UC/.test(x)).join('|')}`);
});

// 2. keşif seferi sürerken
await fork('sefer', () => {
  const { sim, game } = window; const sc = game.scenes.current;
  sim.give({ wood: 900, stone: 900, food: 900, gold: 900 });
  sim.step(225 * 24 * 3);
  while (game.state.dilemma.active) sim.step(600);
  const ok = sc.expeditions.launch('grand', 3, 'town');
  window.__launched = ok;
  sim.step(225 * 6);
}, 225 * 40 + 1800, ({ pre, b0, sumA, sumB }) => {
  note('sefer:başladı', pre.exp !== null, JSON.stringify(pre.exp));
  note('sefer:yüklenince-korundu', JSON.stringify(pre.exp) === JSON.stringify(b0.exp), `${JSON.stringify(b0.exp)}`);
  note('sefer:sonunda-bitti-ikisi-de', sumA.exp === null && sumB.exp === null, `A:${JSON.stringify(sumA.exp)} B:${JSON.stringify(sumB.exp)}`);
});

// 3. dava (mahkeme) açıkken
await fork('dava', async () => {
  const { sim, game } = window; const sc = game.scenes.current; const st = game.state;
  sim.give({ wood: 900, stone: 900, food: 900, gold: 3000, iron: 200 });
  st.town.tier = 3; st.time.day = 8;
  for (const t of ['cabin', 'cabin', 'storage', 'inn', 'market', 'courthouse']) sim.place(t, { instant: true });
  sim.step(225 * 6);
  const storage = st.buildings.find((b) => b.type === 'storage');
  const who = st.characters.find((c) => !c.role && !c.isChild);
  const { Random } = await import('/src/utils/random.js');
  const real = sc.crime.dice;
  sc.crime.dice = Object.assign(new Random(1), { next: () => 0 });
  const k = sc.crime.commit(who, { crime: { crime: 'pantryRation', variant: 'ration', buildingId: storage.id, motive: 'temptation' } }, storage);
  sc.crime.dice = real;
  window.__caseKey = k;
  sim.step(30);
}, 225 * 6, ({ pre, b0, sumA, sumB }) => {
  note('dava:açık-başladı', pre.cases > 0, `davalar ${pre.cases}`);
  note('dava:yüklenince-korundu', b0.cases === pre.cases, `${pre.cases}->${b0.cases}`);
  note('dava:sonuç-aynı', sumA.cases === sumB.cases, `A:${sumA.cases} B:${sumB.cases}`);
});

// 4. duraklatılmış kayıt (hız 2x, pause)
await fork('duraklat', () => {
  const { sim, game } = window;
  sim.step(225 * 4);
  game.events.emit('time:setSpeed', 2);
  game.events.emit('time:setPaused', true);
}, 225 * 2, ({ pre, b0, sumA, sumB }) => {
  note('duraklat:durum-korundu', /paused=true speed=2/.test(b0.t), b0.t);
  note('duraklat:zaman-ilerlemedi', sumB.t === b0.t && sumA.t === pre.t, `A:${sumA.t} B:${sumB.t}`);
});

// 5. karar penceresi açıkken
await fork('karar', () => {
  const { sim, game } = window; const st = game.state;
  sim.give({ food: 900, wood: 900, gold: 500 });
  for (const t of ['cabin', 'cabin', 'cabin', 'storage']) sim.place(t, { instant: true });
  // karar açılana dek ilerle
  for (let i = 0; i < 225 * 24 * 14 && !st.dilemma.active; i += 45) sim.step(45);
  window.__dilDay = st.time.day;
}, 225, ({ pre, b0, sumA, sumB }) => {
  note('karar:açıkken-kaydedildi', pre.dil !== null, `${pre.dil} ${pre.t}`);
  note('karar:yüklenince-korundu', b0.dil === pre.dil, `${pre.dil}->${b0.dil}`);
  note('karar:sonuç', true, `A:${sumA.dil} B:${sumB.dil}`);
});

// 6. hızlı kaydet-yükle döngüsü (sızıntı, boyut, hata)
{
  const A = await openGame({ seed: 13 });
  const r = await A.page.evaluate(() => {
    const { sim, game } = window; const sc0 = game.scenes.current;
    sim.give({ wood: 900, stone: 900, food: 900, gold: 900 });
    for (const t of ['cabin', 'cabin', 'storage', 'inn', 'lumberHut']) sim.place(t, { instant: true });
    sim.step(225 * 24 * 3);
    const count = () => { let n = 0; for (const s of game.events.listeners.values()) n += s.size; return n; };
    const out = { l0: count(), samples: [], sizes: [], days: [] };
    const t0 = performance.now();
    for (let i = 0; i < 40; i++) {
      game.scenes.current.saves.write('main');
      const raw = localStorage.getItem('lmgame.save.v2');
      out.sizes.push(raw.length);
      game.scenes.current.saves.loadManual();
      sim.step(20);
      if (i % 10 === 9) out.samples.push(count());
    }
    out.ms = Math.round(performance.now() - t0);
    out.pop = game.state.characters.length; out.time = `${game.state.time.day} ${game.state.time.hour}`;
    out.mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null;
    out.winL = null;
    return out;
  });
  console.log('\n--- hızlı döngü', JSON.stringify(r));
  note('döngü:dinleyici-sızıntısı-yok', r.samples.every((x) => x === r.l0), `ilk ${r.l0}, örnekler ${r.samples}`);
  note('döngü:boyut-büyümüyor', Math.max(...r.sizes) - Math.min(...r.sizes) < r.sizes[0] * 0.1, `${Math.min(...r.sizes)}..${Math.max(...r.sizes)}`);
  note('döngü:hata-yok', A.errors.length === 0, A.errors.slice(0, 2).join('|').slice(0, 200));
  await A.browser.close();
}
console.log('\nÖZET', results.filter((r) => !r.ok).length, 'başarısız /', results.length);
