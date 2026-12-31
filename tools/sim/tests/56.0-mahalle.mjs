// Aşama 56.0 — Mahalle Hayatı: sahne düzeni, 3 adım (toplanma/asıl/kapanış), kuralla seçim,
// günlük sınırlar (aynı tür ≤ 2, kişi ≤ 2, eşzamanlı ≤ 3), hız uyumlu süre (1x ≥ 10 sn, 4x ≥ 4 sn),
// boş zaman koruması, sohbet dışlama, tekrar süzgeci (≤ 45 harf), kriz/şenlik dağılması ve kayıt (≤ 0,5 KB, SAVE_VERSION 43).
import fs from 'fs';
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const { check, report } = createChecks();
const saveRaw = JSON.parse(fs.readFileSync(new URL('../fixtures/save-v42.json', import.meta.url), 'utf8'));

const { browser, page, errors } = await openGame({ seed: 42 });

// 1) Gerçek kayıtta mesai saatinde iş koruması + akşam 1x + ertesi gün 4x: düzen, sınırlar, süre, sohbet dışlama, kayıt boyutu
const runRes = await page.evaluate(({ raw, stepsPerHour }) => {
  const { game } = window;
  game.state.restore(raw);
  game.scenes.switchTo('town');
  const scene = game.scenes.current;
  const mahalle = scene.mahalle;
  if (!mahalle) return { missing: true };

  // 12:00 -> 17:00 mesai saati (4x): çalışan yetişkinler işten bölünmemeli
  scene.weather.force('sunny');
  game.state.time.speed = 4;
  game.state.time.paused = false;
  let workersPulled = 0;
  let maxConcurrent = 0;
  let inTalkOverlap = 0;
  let over45 = 0;
  let minOverlapDist = Infinity;
  const workActs = new Set(['farm', 'lumber', 'quarry', 'bake', 'craft', 'mine', 'chop', 'build', 'herd', 'fish', 'weave', 'brewSherbet', 'makeCheese', 'smokeMeat', 'fieldWork', 'orchardWork', 'vineyardWork']);

  const workSteps = Math.round(5 * stepsPerHour);
  for (let i = 0; i < workSteps; i++) {
    const busyBefore = [];
    for (const c of scene.world.characters) {
      if (c.task && workActs.has(c.task.activity)) busyBefore.push(c);
    }
    game.update(1 / 60);
    for (const c of busyBefore) {
      if (c._inMahalle) workersPulled++;
    }
  }

  // 17:00 -> 20:00 akşam boş zamanı (1x): sahneler 1x'te >= 10 gerçek sn izlenebilmeli
  mahalle.dissolveAll('test');
  scene.weather.force('sunny');
  const before1x = mahalle.log.length;
  game.state.time.speed = 1;
  const steps1x = Math.round(3 * stepsPerHour * 4);
  for (let i = 0; i < steps1x; i++) {
    game.update(1 / 60);
    if (mahalle.active.length > maxConcurrent) maxConcurrent = mahalle.active.length;
    for (let a = 0; a < mahalle.active.length; a++) {
      for (let b = a + 1; b < mahalle.active.length; b++) {
        const d = Math.hypot(mahalle.active[a].anchor.x - mahalle.active[b].anchor.x, mahalle.active[a].anchor.y - mahalle.active[b].anchor.y);
        if (d < minOverlapDist) minOverlapDist = d;
      }
    }
    for (const c of scene.world.characters) {
      if (c._inMahalle && c._inTalk) inTalkOverlap++;
      if (c.speech?.mahalle && c.speech.text.length > 45) over45++;
    }
  }

  const log1x = mahalle.log.slice(before1x);
  const completed1x = log1x.filter((l) => l.completed);
  const minMain1x = completed1x.length ? Math.min(...completed1x.map((l) => l.mainRealSeconds)) : 0;

  // Ertesi tam günü (akşam 22:00'ye dek) 4x'te koş
  mahalle.dissolveAll('test');
  const before4x = mahalle.log.length;
  game.state.time.speed = 4;
  scene.weather.force('sunny');
  const steps4x = Math.round(28 * stepsPerHour);
  for (let i = 0; i < steps4x; i++) {
    if (game.state.time.paused) game.state.time.paused = false;
    if (i === Math.round(21 * stepsPerHour)) scene.weather.force('sunny');
    game.update(1 / 60);
    if (mahalle.active.length > maxConcurrent) maxConcurrent = mahalle.active.length;
    for (const c of scene.world.characters) {
      if (c._inMahalle && c._inTalk) inTalkOverlap++;
      if (c.speech?.mahalle && c.speech.text.length > 45) over45++;
    }
  }
  const log4x = mahalle.log.slice(before4x);
  const completed4x = log4x.filter((l) => l.completed);
  const minMain4x = completed4x.length ? Math.min(...completed4x.map((l) => l.mainRealSeconds)) : 0;

  // Günlük tür ve kişi sınırlarını tüm gerçek sahneler üzerinden denetle
  const byDayType = new Map();
  const byDayPerson = new Map();
  for (const l of mahalle.log) {
    if (l.reason === 'test') continue;
    const dk = `${l.day}|${l.key}`;
    byDayType.set(dk, (byDayType.get(dk) ?? 0) + 1);
    for (const m of l.members) {
      const pk = `${l.day}|${m.id}`;
      byDayPerson.set(pk, (byDayPerson.get(pk) ?? 0) + 1);
    }
  }
  const maxTypePerDay = Math.max(0, ...byDayType.values());
  const maxPersonPerDay = Math.max(0, ...byDayPerson.values());

  const snap = scene.saves.snapshot();
  const mahalleBytes = snap.mahalle ? new TextEncoder().encode(JSON.stringify(snap.mahalle)).length : 0;

  return {
    workersPulled,
    started1x: log1x.length,
    completed1x: completed1x.length,
    minMain1x,
    started4x: log4x.length,
    completed4x: completed4x.length,
    minMain4x,
    maxConcurrent,
    minOverlapDist: Number.isFinite(minOverlapDist) ? Math.round(minOverlapDist * 10) / 10 : null,
    maxTypePerDay,
    maxPersonPerDay,
    inTalkOverlap,
    over45,
    mahalleBytes,
    metrics: mahalle.metrics(),
  };
}, { raw: saveRaw, stepsPerHour: STEPS_PER_HOUR });

check('56.0: MahalleSystem kurulu ve 1x/4x sahne açıp tamamlıyor', !runRes.missing && runRes.completed1x >= 1 && runRes.completed4x >= 1, JSON.stringify({ c1: runRes.completed1x, c4: runRes.completed4x }));
check('56.0: sınırlar tutar (eşzamanlı ≤ 3, aynı tür ≤ 2/gün, aynı kişi ≤ 2/gün, ayrı yerler)', runRes.maxConcurrent <= 3 && runRes.maxTypePerDay <= 2 && runRes.maxPersonPerDay <= 2 && (runRes.minOverlapDist === null || runRes.minOverlapDist >= 7.5), `maxConc=${runRes.maxConcurrent}, maxType=${runRes.maxTypePerDay}, maxPerson=${runRes.maxPersonPerDay}, minDist=${runRes.minOverlapDist}`);
check('56.0: asıl olay süresi 1x ≥ 10 sn, 4x ≥ 4 sn izlenebiliyor', runRes.minMain1x >= 10 && runRes.minMain4x >= 4, `1x=${runRes.minMain1x}s, 4x=${runRes.minMain4x}s`);
check('56.0: katılan sakin sohbet sistemine alınmaz ve sözler ≤ 45 harf', runRes.inTalkOverlap === 0 && runRes.over45 === 0, `overlap=${runRes.inTalkOverlap}, >45=${runRes.over45}`);
check('56.0: çalışan sakinler işten bölünmez', runRes.workersPulled === 0, `pulled=${runRes.workersPulled}`);
check('56.0: kayıt alanı isteğe bağlı ve ≤ 0,5 KB (512 bayt)', runRes.mahalleBytes <= 512, `${runRes.mahalleBytes} bayt`);

// 2) Dağılma (yangın, şenlik, isyan — oyunun kendi sistemleriyle) ve yarım sahne kaydet/yükle temizliği + SAVE_VERSION 43
const safetyRes = await page.evaluate(async ({ raw, stepsPerHour }) => {
  const { game } = window;
  const { CONFIG } = await import('/src/config.js');

  const bootAtScene = () => {
    game.state.restore(raw);
    game.scenes.switchTo('town');
    const sc = game.scenes.current;
    sc.weather.force('sunny');
    game.state.time.speed = 4;
    game.state.time.paused = false;
    for (let i = 0; i < Math.round(8 * stepsPerHour); i++) {
      game.update(1 / 60);
      if (sc.mahalle.active.length > 0) break;
    }
    return sc;
  };

  // A) Yangın (CrisisSystem.startFire)
  const scA = bootAtScene();
  const hadFireScene = scA.mahalle.active.length > 0;
  const burnable = scA.world.getCompleted().find((b) => b.definition?.flammable && !b.isBurning) ?? scA.world.getCompleted('cabin')[0];
  if (burnable) scA.crisis.startFire(burnable);
  const afterFire = scA.mahalle.active.length;
  const stuckAfterFire = scA.world.characters.filter((c) => c._inMahalle || c.task?.activity === 'mahalle').length;

  // B) Şenlik (EventSystem.startFestival)
  const scB = bootAtScene();
  const hadFestScene = scB.mahalle.active.length > 0;
  const venue = scB.world.getCompleted('fountain')[0] ?? scB.world.getCompleted('campfire')[0];
  if (venue) scB.townEvents.startFestival(venue);
  const afterFest = scB.mahalle.active.length;

  // C) İsyan (TrustSystem.startRevolt)
  const scC = bootAtScene();
  const hadRevoltScene = scC.mahalle.active.length > 0;
  scC.trust.startRevolt();
  const afterRevolt = scC.mahalle.active.length;

  // D) Yarım sahnede kaydet ve geri yükle (SaveSystem.snapshot + GameState.restore)
  const scD = bootAtScene();
  const hadReloadScene = scD.mahalle.active.length > 0;
  const snap = scD.saves.snapshot();
  game.state.restore({ ...snap, version: CONFIG.SAVE_VERSION });
  game.scenes.switchTo('town');
  const afterReloadActive = game.scenes.current.mahalle.active.length;
  const stuckAfterReload = game.scenes.current.world.characters.filter((c) => c._inMahalle || c.task?.activity === 'mahalle').length;

  return {
    saveVersion: CONFIG.SAVE_VERSION,
    hadFireScene,
    afterFire,
    stuckAfterFire,
    hadFestScene,
    afterFest,
    hadRevoltScene,
    afterRevolt,
    hadReloadScene,
    afterReloadActive,
    stuckAfterReload,
  };
}, { raw: saveRaw, stepsPerHour: STEPS_PER_HOUR });

check('56.0: SAVE_VERSION 43 olarak korunur', safetyRes.saveVersion === 43, `SAVE_VERSION=${safetyRes.saveVersion}`);
check('56.0: yangın, şenlik ve isyan başlayınca sahneler düzgünce dağılır', safetyRes.hadFireScene && safetyRes.afterFire === 0 && safetyRes.stuckAfterFire === 0 && safetyRes.hadFestScene && safetyRes.afterFest === 0 && safetyRes.hadRevoltScene && safetyRes.afterRevolt === 0, JSON.stringify(safetyRes));
check('56.0: kayıt yüklenince yarım sahne takılı kalmaz', safetyRes.hadReloadScene && safetyRes.afterReloadActive === 0 && safetyRes.stuckAfterReload === 0, `had=${safetyRes.hadReloadScene}, active=${safetyRes.afterReloadActive}, stuck=${safetyRes.stuckAfterReload}`);
check('56.0: sayfa hatası yok', errors.length === 0, errors.join('; '));

await browser.close();
report();
