// S2-npc: inşaat / yıkım / iptal uç durumları. Kaynak, iş ve işçi durumunu önce-sonra karşılaştırır.
// Kullanım: LMGAME_URL=http://localhost:8090 node audit/npc-construction-edge.mjs
import { openGame, STEPS_PER_HOUR } from '../tools/sim/lib.mjs';
const { browser, page, errors } = await openGame({ seed: 7 });
const out = await page.evaluate(async ({ S }) => {
  const { sim, game } = window;
  const sc = game.scenes.current, w = sc.world, c = sc.construction, jobs = sc.jobs;
  const res = () => ({ ...game.state.resources });
  const diff = (a, b) => Object.fromEntries(Object.keys(b).filter((k) => b[k] !== a[k]).map((k) => [k, b[k] - a[k]]));
  const log = [];
  const L = (name, data) => log.push({ name, ...data });
  sim.give({ wood: 90, stone: 90, food: 90, gold: 90 }); // depo sınırı 100: sim.give sınırı aşarsa iade add() içinde sessizce kaybolur
  sim.step(S);
  const nonWorld = () => w.characters.filter((ch) => ch.task && ((ch.task.jobId && !jobs.getJob(ch.task.jobId)) || (ch.task.buildingId && !w.getBuilding(ch.task.buildingId)) || (ch.task.workBuildingId && !w.getBuilding(ch.task.workBuildingId)))).map((ch) => `${ch.name}:${ch.task.activity}/${ch.task.phase}`);

  // T1: yerleştir + hemen iptal
  let r0 = res(); const spot = sim.findSpot('cabin');
  let p = c.placeSite('cabin', spot.x, spot.y); const afterPlace = res();
  const jobCount = jobs.jobs.filter((j) => j.buildingId === p.building.id).length;
  const d = c.demolishAt(spot.x, spot.y);
  L('T1 hemen iptal', { placeSpent: diff(r0, afterPlace), jobsOpened: jobCount, demolish: d.ok, finalDiff: diff(r0, res()), jobsLeft: jobs.jobs.filter((j) => j.buildingId === p.building.id).length, bldLeft: Boolean(w.getBuilding(p.building.id)) });

  // T2: 0 kaynak
  const spot2 = sim.findSpot('cabin');
  game.state.resources.wood = 0; game.state.resources.stone = 0; r0 = res();
  const z = c.placeSite('cabin', spot2.x, spot2.y);
  L('T2 sıfır kaynak', { ok: z.ok, reason: z.reason, diff: diff(r0, res()), checkPlacement: c.checkPlacement('cabin', spot2.x, spot2.y).ok });
  sim.give({ wood: 90, stone: 90 });

  // T3: inşaat yarısında iptal
  r0 = res(); const spot3 = sim.findSpot('cabin');
  p = c.placeSite('cabin', spot3.x, spot3.y); const bid = p.building.id;
  let h = 0, workers = 0;
  for (; h < 12; h++) { sim.step(S / 2); const j = jobs.jobs.find((x) => x.buildingId === bid); if (j && j.progress > 0 && j.assignees.length) { workers = j.assignees.length; break; } }
  const job = jobs.jobs.find((x) => x.buildingId === bid);
  const assigneeIds = job ? [...job.assignees] : [];
  const prog = job?.progress;
  const taskOf = assigneeIds.map((id) => { const ch = w.getCharacter(id); return `${ch.name}:${ch.task?.activity}/${ch.task?.phase}/job${ch.task?.jobId}`; });
  const afterPlaceSpent = diff(r0, res());
  const dem = c.demolishAt(spot3.x, spot3.y);
  const stale0 = nonWorld();
  sim.step(2);
  const stale1 = nonWorld();
  sim.step(S);
  L('T3 yarıda iptal', { progress: prog, workers, taskOf, demolish: dem.ok, ratio: dem.ratio, net: diff(r0, res()), jobsLeft: jobs.jobs.filter((j) => j.buildingId === bid).length, assigneesStillHold: jobs.jobs.filter((j) => j.assignees.some((id) => assigneeIds.includes(id) && !jobs.isValid(j))).length, staleRightAfter: stale0, staleAfter2: stale1, staleAfter1h: nonWorld(), afterTasks: assigneeIds.map((id) => { const ch = w.getCharacter(id); return `${ch.name}:${ch.task?.activity}/${ch.task?.phase}`; }) });

  // T4: dolu ev yıkım
  const home = w.getCompleted('cabin').find((b) => w.getResidents(b).length > 0);
  if (home) { const r = c.demolishAt(home.tileX, home.tileY); L('T4 dolu ev', { ok: r.ok, reason: r.reason, still: Boolean(w.getBuilding(home.id)) }); }

  // T5: çalışılan işyeri yıkımı (oduncu)
  const hut = sim.place('lumberHut', { instant: true });
  let worker = null;
  for (let i = 0; i < 40 && !worker; i++) { sim.step(S / 4); worker = w.characters.find((ch) => ch.task?.workBuildingId === hut?.id && ch.task.phase === 'perform'); }
  if (hut) {
    const wid = worker?.id; const before = res();
    const r = c.demolishAt(hut.tileX, hut.tileY);
    sim.step(1);
    L('T5 işyeri yıkım (çalışırken)', { workerFound: Boolean(worker), ok: r.ok, reason: r.reason, wTask: worker && `${worker.task?.activity}/${worker.task?.phase}`, visible: worker?.visible, inside: worker?.insideBuildingId, workerIdsAfter: hut.workerIds.size, wpId: worker?.workplaceId, stale: nonWorld(), refund: diff(before, res()) });
    sim.step(S);
    L('T5b 1 saat sonra', { wTask: worker && `${worker.task?.activity}/${worker.task?.phase}`, stale: nonWorld() });
  }

  // T6: hasarlı yapıda onarım başlat + yık: yükseltme iadesi?
  const ln = sim.place('lumberHut', { instant: true });
  game.state.resources.wood = 90; game.state.resources.stone = 90;
  ln.isDamaged = true; ln.damageKind = 'storm';
  const before6 = res();
  const sp = c.startProject(ln); const afterStart = res();
  const dm = c.demolish(ln); const after6 = res();
  L('T6 mend+yık iade', { startProject: sp.ok, spent: diff(before6, afterStart), net: diff(before6, after6), upgradeCost: window.__buildingsData?.BUILDINGS?.lumberHut?.upgrade?.cost ?? 'wood20/stone20' });

  // T7: yükseltme başlat, sonra hasar, iptal -> yanlış iade?
  const lh = sim.place('lumberHut', { instant: true });
  const b7 = res(); const s7 = c.startProject(lh); const a7 = res();
  lh.isDamaged = true; lh.damageKind = 'fire';
  const cp = c.cancelProject(lh); const f7 = res();
  L('T7 upgrade başlat -> hasar -> iptal', { start: s7.ok, spent: diff(b7, a7), refundedNet: diff(b7, f7), projectNow: lh.project?.kind, cancelOk: cp.ok });

  // T8: depo doluyken iptal iadesi kaybı
  const spot8 = sim.findSpot('cabin'); const p8 = c.placeSite('cabin', spot8.x, spot8.y);
  const cap = game.scenes.current.economy.limit('wood');
  game.state.resources.wood = cap;
  const w8 = res(); c.demolishAt(spot8.x, spot8.y);
  L('T8 depo dolu iptal', { cap, woodBefore: w8.wood, woodAfter: game.state.resources.wood, expectedRefund: 25 });

  // T9: karakterin üstüne şantiye
  const spot9 = sim.findSpot('cabin'); const ch = w.characters.find((x) => x.visible && !x.task?.workBuildingId);
  const pt = w.standPoint(spot9.x, spot9.y); ch.x = pt.x; ch.y = pt.y; ch.clearPath?.();
  const p9 = c.placeSite('cabin', spot9.x, spot9.y); sim.step(30);
  const inside = w.map.getOccupant(ch.tileX, ch.tileY);
  L('T9 karakterin üstüne şantiye', { placed: p9.ok, charTile: [ch.tileX, ch.tileY], occupantUnderChar: inside, bid: p9.building?.id, task: ch.task?.activity });
  c.demolishAt(spot9.x, spot9.y);

  // T10: duraklatılmışken komut
  game.state.time.speed = 0; const spot10 = sim.findSpot('cabin');
  let ex = null; let p10 = null;
  try { p10 = c.placeSite('cabin', spot10.x, spot10.y); sim.step(S); const jb = jobs.jobs.find((j) => j.buildingId === p10.building.id); c.demolishAt(spot10.x, spot10.y); } catch (e) { ex = String(e); }
  game.state.time.speed = 4;
  L('T10 duraklatılmışken', { ex, placed: p10?.ok });
  return log;
}, { S: STEPS_PER_HOUR });
for (const o of out) console.log(JSON.stringify(o));
console.log('errors', errors.slice(0, 5));
await browser.close();
