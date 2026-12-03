// Aşama 39.0 testi: Kervan Ustaları ve Fazla Mesai (uyarı kartı, fazla mesai, kervan ustaları, mesai giriş-çıkışı, kayıt güvenliği).
// Kullanım: node tools/sim/tests/39.0-crew.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 39.0
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const { HIRE } = await import('/src/data/hire.js');
  const { freeAdults, priceOf, crewSize, workloadOf, overtimeRisk } = await import('/src/systems/Hire.js');
  const { hasMoodlet } = await import('/src/systems/Moodlets.js');
  const { loyaltyOf } = await import('/src/systems/Loyalty.js');
  const { Entity } = await import('/src/entities/Entity.js');
  const { SaveManager } = await import('/src/state/SaveManager.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const sc = () => game.scenes.current;
  const S = 225; // 4x hızda 1 oyun saati

  // Açık alandaki ulaşılabilir ağaç karolarını bul
  function findTrees(count, skip = new Set()) {
    const world = sc().world;
    const map = world.map;
    const { x0, y0, x1, y1 } = map.openBounds;
    const plaza = world.landmarks.plaza;
    const trees = [];
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const obj = map.getObject(x, y);
        if (obj !== 'oak' && obj !== 'pine') continue;
        if (map.getOccupant(x, y) !== 0) continue;
        if (skip.has(`${x},${y}`)) continue;
        if (world.getApproachSpots(x, y).length === 0) continue;
        if (sc().jobs.jobAt(x, y)) continue;
        trees.push({ x, y, d: Math.hypot(x - plaza.centerX, y - plaza.centerY) });
      }
    }
    trees.sort((a, b) => a.d - b.d);
    return trees.slice(0, count);
  }

  function setClock(hour, minute = 0) {
    game.state.time.hour = hour;
    game.state.time.minute = minute;
    game.events.emit('time:hour', hour);
  }

  function refreshNeeds() {
    for (const c of game.state.characters) {
      c.needs.hunger = 90;
      c.needs.energy = 90;
      c.needs.fun = 80;
      c.needs.social = 80;
      c.illness = null;
      c.isInjured = false;
    }
  }

  sim.give({ wood: 800, stone: 800, food: 600, gold: 800 });
  // Başlangıçta mesai saatine gel ve herkes dinç olsun
  setClock(9, 0);
  refreshNeeds();
  sim.step(10);

  let offers = [];
  let clears = 0;
  game.events.on('hire:offer', (p) => offers.push(p));
  game.events.on('hire:clear', () => clears++);

  // (a) Serbest yetişkin varken emir verilince kart / olay ÇIKMAZ
  const freeBefore = freeAdults(game.state).length;
  const [t0] = findTrees(1);
  const freeJob = sc().jobs.designate(t0.x, t0.y);
  game.render(0);
  const cardEl = document.querySelector('.hire-card');
  check(
    'a) serbest yetişkin varken emir verilince uyarı çıkmaz',
    freeBefore > 0 && Boolean(freeJob) && offers.length === 0 && sc().hire.offer === null && cardEl?.hidden === true,
    `free=${freeBefore} offers=${offers.length} hidden=${cardEl?.hidden}`
  );
  if (freeJob) sc().jobs.cancel(freeJob);

  // (b) Bütün yetişkinleri sabitle -> uyarı çıkar, fiyat doğru, "Bekle" çalışır, yeni işte yeniden çıkar
  const adults = game.state.characters.filter((c) => !c.isChild && !c.retired && !c.role);
  const workplaces = [];
  for (let i = 0; i < adults.length + 2; i++) {
    const b = sim.place(i % 2 === 0 ? 'lumberHut' : 'garden', { instant: true });
    if (b) workplaces.push(b);
  }
  let pinnedCount = 0;
  for (const c of adults) {
    const wp = workplaces.find((b) => game.state.characters.filter((o) => o.workplaceId === b.id).length < b.workerSlots);
    if (wp) {
      game.events.emit('ui:pinWorker', { buildingId: wp.id, characterId: c.id });
      if (c.workplaceId === wp.id) pinnedCount++;
    }
  }
  // sim.place(..., { instant: true }) alan açma işlerini bırakmış olabilir: temiz başla
  for (const j of [...sc().jobs.jobs]) sc().jobs.cancel(j);
  sc().hire.clearOffer();
  const freeAfterPin = freeAdults(game.state).length;
  offers = [];
  clears = 0;
  const [t1, t2] = findTrees(2);
  const j1 = sc().jobs.designate(t1.x, t1.y);
  game.render(0);
  const firstOffer = offers.at(-1);
  const expectedPrice1 = priceOf([j1]);
  const offerShown = Boolean(firstOffer) && firstOffer.jobs.length === 1 && firstOffer.crew.price === expectedPrice1 && cardEl?.hidden === false;

  // "Bekle" sonrası aynı iş için 1 saat sonra bile çıkmaz
  offers = [];
  game.events.emit('ui:snoozeHire', {});
  game.render(0);
  const closedOnWait = sc().hire.offer === null && cardEl?.hidden === true;
  sim.step(S); // 1 saat ilerle (< snoozeHours)
  const stayedSnoozed = offers.length === 0 && sc().hire.offer === null;

  // Yeni iş eklenince erteleme bozulur ve kart yeniden çıkar (2 iş toplu)
  const j2 = sc().jobs.designate(t2.x, t2.y);
  game.render(0);
  const reopenedOffer = offers.at(-1);
  const reopenedOk = Boolean(reopenedOffer) && reopenedOffer.jobs.length === 2 && reopenedOffer.crew.price === priceOf([j1, j2]) && cardEl?.hidden === false;
  check(
    'b) herkes sabitliyken uyarı çıkar, fiyat doğru, Bekle erteler, yeni iş yeniden açar',
    freeAfterPin === 0 && pinnedCount === adults.length && offerShown && closedOnWait && stayedSnoozed && reopenedOk,
    `pinned=${pinnedCount}/${adults.length} free=${freeAfterPin} price=${firstOffer?.crew?.price}/${expectedPrice1} wait=${closedOnWait}/${stayedSnoozed} reopen=${reopenedOk}`
  );

  // (c) Fazla Mesai: 1-3 kişi seçimi, iş biter, sabit işine döner, overtime ruh hali, sadakat ve ağır kademe
  // 2 kişi gereksin diye bir kulübe şantiyesi de ekleyelim (180 + 2*40 = 260 iş -> 2 kişi)
  refreshNeeds();
  setClock(9, 0);
  const cabinSite = sim.place('cabin', { instant: false });
  game.render(0);
  const otOffer = sc().hire.offer;
  const openBeforeOt = sc().jobs.jobs.filter((j) => !j.crew && !j.overtimeIds);
  const expectedOtN = crewSize(workloadOf(openBeforeOt));
  const pickedIds = (otOffer?.overtime?.workers ?? []).map((w) => w.id);
  const pickedChars = pickedIds.map((id) => sc().world.getCharacter(id)).filter(Boolean);
  const pickedValid =
    pickedChars.length === expectedOtN &&
    pickedChars.length >= 2 &&
    pickedChars.length <= HIRE.overtime.maxWorkers &&
    pickedChars.every((c) => c.workplaceId !== null && !c.illness && !c.isInjured && !c.isChild);

  const loyaltyBefore1 = new Map(adults.map((c) => [c.id, loyaltyOf(c)]));
  game.events.emit('ui:callOvertime', {});

  const moodOk = pickedChars.every((c) => hasMoodlet(c, 'overtime'));
  const loyaltyDrop1 = pickedChars.every((c) => loyaltyOf(c) === loyaltyBefore1.get(c.id) + HIRE.overtime.loyaltyEach);
  const jobsMarkedOt = openBeforeOt.every((j) => Array.isArray(j.overtimeIds) && j.overtimeIds.length === pickedChars.length);

  // İşler bitene kadar ilerlet (gerekiyorsa sabah mesaisine çek)
  let otEndedCount = 0;
  game.events.on('hire:overtimeEnded', () => otEndedCount++);
  for (let h = 0; h < 24 && sc().jobs.jobs.length > 0; h++) {
    if (game.state.time.hour >= 16 || game.state.time.hour < 8) {
      setClock(9, 0);
      refreshNeeds();
    }
    sim.step(S);
  }
  const otJobsFinished = sc().jobs.jobs.length === 0 && !cabinSite.underConstruction;

  // Sabit iş yerlerine dönüş (ihtiyaçları tazele, mesai saatinde birkaç saat ilerlet)
  refreshNeeds();
  setClock(10, 0);
  let returnedToPinned = false;
  for (let step = 0; step < 12 && !returnedToPinned; step++) {
    sim.step(30);
    returnedToPinned = pickedChars.every((c) => c.task?.workBuildingId === c.workplaceId);
  }

  // İkinci çağrı: tiredLimit (2) zaten aşıldı -> ağır kademe ve diğer yetişkinlerin sadakati düşer
  const [t3] = findTrees(1);
  offers = [];
  sc().jobs.designate(t3.x, t3.y);
  game.render(0);
  const heavyOffer = offers.at(-1);
  const heavyRiskDetected = Boolean(heavyOffer?.overtime?.risk?.heavy) && overtimeRisk(game.state).count >= HIRE.overtime.tiredLimit;
  const heavyWorkers = (heavyOffer?.overtime?.workers ?? []).map((w) => sc().world.getCharacter(w.id)).filter(Boolean);
  const heavyWorkerSet = new Set(heavyWorkers.map((c) => c.id));
  const loyaltyBefore2 = new Map(adults.map((c) => [c.id, loyaltyOf(c)]));
  game.events.emit('ui:callOvertime', {});

  const heavyDropWorkers = heavyWorkers.length > 0 && heavyWorkers.every((c) => loyaltyOf(c) === loyaltyBefore2.get(c.id) + HIRE.overtime.loyaltyHeavy);
  const othersAdults = adults.filter((c) => !heavyWorkerSet.has(c.id));
  const heavyDropOthers = othersAdults.length > 0 && othersAdults.every((c) => loyaltyOf(c) === loyaltyBefore2.get(c.id) + HIRE.overtime.townGrumble);
  const pulseReasons = sc().discontent.summary().top;
  const pulseHasOvertime = pulseReasons.some((r) => r.key === 'overtime');

  // Kalan işi temizle
  for (const j of [...sc().jobs.jobs]) sc().jobs.cancel(j);
  sim.step(5);

  check(
    'c) fazla mesai: 1-3 seçim, iş biter, sabit işine döner, ruh hali/sadakat/ağır kademe ve Nabız nedeni',
    pickedValid && moodOk && loyaltyDrop1 && jobsMarkedOt && otJobsFinished && otEndedCount >= pickedChars.length && returnedToPinned && heavyRiskDetected && heavyDropWorkers && heavyDropOthers && pulseHasOvertime,
    `pick=${pickedValid} mood=${moodOk} loy1=${loyaltyDrop1} done=${otJobsFinished} ended=${otEndedCount} ret=${returnedToPinned} heavy=${heavyRiskDetected}/${heavyDropWorkers}/${heavyDropOthers} pulse=${pulseHasOvertime}`
  );

  // (d) Kervan Ustaları: fiyat, altın yetersizse red, çağrıda crews dolar, characters & Entity nextId değişmez, iş biter, kaynak eklenir, yevmiye yok
  setClock(9, 0);
  refreshNeeds();
  // Depo tavanının altında odun bırak ki hasat eklemesi görünsün
  game.state.resources.wood = 10;
  const [t4, t5] = findTrees(2);
  const cj1 = sc().jobs.designate(t4.x, t4.y);
  const cj2 = sc().jobs.designate(t5.x, t5.y);
  const crewJobs = [cj1, cj2];
  const expectedCrewPrice = priceOf(crewJobs);
  const expectedCrewN = crewSize(workloadOf(crewJobs));

  // Altın yetersizse red
  game.state.resources.gold = expectedCrewPrice - 1;
  game.events.emit('ui:callCrew', {});
  const rejectedLowGold = game.state.resources.gold === expectedCrewPrice - 1 && sc().world.crews.length === 0 && !cj1.crew;

  // Yeterli altın ver ve çağır
  const goldBeforeCrew = expectedCrewPrice + 200;
  game.state.resources.gold = goldBeforeCrew;
  const charCountBefore = game.state.characters.length;
  const woodBefore = game.state.resources.wood;
  const entityProbeBefore = new Entity({}).id;
  let crewWageEvents = 0;
  const offWage = game.events.on('work:jobDone', ({ job }) => {
    if (job?.crew) crewWageEvents++;
  });

  game.events.emit('ui:callCrew', {});
  const entityProbeAfter = new Entity({}).id;
  const goldSpentOk = game.state.resources.gold === goldBeforeCrew - expectedCrewPrice;
  const crewsSpawnedOk = sc().world.crews.length === expectedCrewN;
  const isolationOk = game.state.characters.length === charCountBefore && entityProbeAfter === entityProbeBefore + 1;

  // İş bitene ve ustalar haritadan çıkana kadar ilerlet
  for (let h = 0; h < 20 && (sc().jobs.jobs.length > 0 || sc().world.crews.length > 0); h++) {
    if (game.state.time.hour >= 16) setClock(9, 0);
    sim.step(S);
  }
  offWage();
  const crewJobsDone = sc().jobs.jobs.length === 0 && sc().world.crews.length === 0;
  const woodAdded = game.state.resources.wood > woodBefore;
  // Sonraki şantiyeler için odunu geri ver
  game.state.resources.wood = 800;
  check(
    'd) kervan: yetersiz altın reddi, doğru bedel, kimlik/nüfus izolasyonu, iş biter, kaynak eklenir, yevmiye yok',
    rejectedLowGold && goldSpentOk && crewsSpawnedOk && isolationOk && crewJobsDone && woodAdded && crewWageEvents === 0,
    `lowGold=${rejectedLowGold} gold=${goldSpentOk} spawned=${crewsSpawnedOk} iso=${isolationOk}(${entityProbeBefore}->${entityProbeAfter}) done=${crewJobsDone} wood=${woodBefore}->${game.state.resources.wood} wages=${crewWageEvents}`
  );

  // (e) Çalışma saati dışında ustalar çıkar, ertesi çalışma saati başında geri gelir
  setClock(16, 0);
  refreshNeeds();
  game.state.resources.gold = 500;
  const siteNight = sim.place('cabin', { instant: false });
  game.events.emit('ui:callCrew', {});
  const presentAt16 = sc().world.crews.length >= 1;
  // 17:00 sonrası mesai biter -> çıkışa yürüyüp haritadan çıkarlar
  setClock(17, 5);
  for (let i = 0; i < 12 && sc().world.crews.length > 0; i++) sim.step(60);
  const leftAfterHours = sc().world.crews.length === 0 && sc().jobs.jobs.some((j) => j.buildingId === siteNight.id && j.crew);
  // Ertesi sabah 08:00 -> geri gelirler
  game.state.time.day += 1;
  setClock(8, 0);
  sim.step(10);
  const returnedMorning = sc().world.crews.length >= 1;
  check(
    'e) mesai dışında ustalar haritadan çıkar, sabah mesai başında geri gelir',
    presentAt16 && leftAfterHours && returnedMorning,
    `at16=${presentAt16} left=${leftAfterHours} morning=${returnedMorning}`
  );

  // (f) Kaydet-yükle: fazla mesai ve kervan sürerken kaydet & yükle
  // siteNight zaten crew işinde; bir de fazla mesai işi ekleyelim (önce overtime moodlet'i temizleyip bir kişiyi uygun yap)
  const testWorker = adults[0];
  testWorker.moodlets = (testWorker.moodlets ?? []).filter((m) => m.key !== 'overtime');
  const [t6] = findTrees(1);
  const otSaveJob = sc().jobs.designate(t6.x, t6.y);
  game.events.emit('ui:callOvertime', {});
  const hadCrewBefore = sc().jobs.jobs.some((j) => Boolean(j.crew));
  const hadOtBefore = sc().jobs.jobs.some((j) => Array.isArray(j.overtimeIds) && j.overtimeIds.length > 0);
  const charIdsBefore = game.state.characters.map((c) => c.id).join(',');

  sc().saves.write('main');
  game.events.emit('ui:load');

  const hadCrewAfter = sc().jobs.jobs.some((j) => Boolean(j.crew));
  const hadOtAfter = sc().jobs.jobs.some((j) => Array.isArray(j.overtimeIds) && j.overtimeIds.length > 0);
  const crewsRestored = sc().world.crews.length >= 1;
  const charIdsAfter = game.state.characters.map((c) => c.id).join(',');
  check(
    'f) kaydet-yükle: job.crew ve overtimeIds korunur, ustalar yeniden kurulur, sakin kimlikleri aynı',
    Boolean(otSaveJob) && hadCrewBefore && hadOtBefore && hadCrewAfter && hadOtAfter && crewsRestored && charIdsBefore === charIdsAfter,
    `crew=${hadCrewBefore}->${hadCrewAfter} ot=${hadOtBefore}->${hadOtAfter} restored=${crewsRestored} idsSame=${charIdsBefore === charIdsAfter}`
  );

  // (g) Eski / bozuk alanlar: job.crew ve overtimeIds bozuksa çökmeden temizlenir
  const raw = SaveManager.read('main');
  const targetJob = raw.jobs.find((j) => j.crew) ?? raw.jobs[0];
  targetJob.crew = { n: -5, price: 'bozuk' };
  targetJob.overtimeIds = [-9, 999999, 'gecersiz'];
  targetJob.overtimeSince = 'x';
  localStorage.setItem('lmgame.save.v2', JSON.stringify(raw));
  game.events.emit('ui:load');
  const reloadedJob = sc().jobs.jobs.find((j) => j.id === targetJob.id);
  const sanitizedOk = Boolean(reloadedJob) && reloadedJob.crew === undefined && reloadedJob.overtimeIds === undefined && reloadedJob.overtimeSince === undefined;
  check(
    'g) bozuk job.crew ve overtimeIds yüklemede çökmeden temizlenir',
    sanitizedOk,
    `crew=${JSON.stringify(reloadedJob?.crew)} ot=${JSON.stringify(reloadedJob?.overtimeIds)}`
  );

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
