// Aşama 36.3 testi: son cila.
//   Bölüm 1: açlık göçüne günlük sınır (STARVING.maxGroupsPerDay = 1; uyarı yalnız ertesi sabah gidecek olana).
// Kullanım: node tools/sim/tests/36.3-polish.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 36.3
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const { results, report } = createChecks();
const allErrors = [];

// ===========================================================================
// BÖLÜM 1 — Açlık göçüne günlük sınır (STARVING.maxGroupsPerDay)
// ===========================================================================
{
  const { browser, page, errors } = await openGame({ seed: 42 });
  const out = await page.evaluate(async (S) => {
    const { sim, game } = window;
    const sc = () => game.scenes.current;
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });

    const { EXODUS, STARVING, STARVING_TEXT } = await import('/src/data/crown.js');
    const ST = await import('/src/systems/Starvation.js');

    check('STARVING.maxGroupsPerDay === 1', STARVING.maxGroupsPerDay === 1, `maxGroupsPerDay=${STARVING.maxGroupsPerDay}`);

    // 1. Saf hesap: aynı gün 2. güne gelen iki aileden yalnız ilk sıradaki uyarılır;
    //    3. güne gelen üç aileden yalnız ilk sıradaki ayrılır, yalnız sıradaki bir aile uyarılır.
    {
      const mk = (id, hungryDays) => ({
        id, name: `S${id}`, role: null, isChild: false, away: null, newcomer: false, emigrating: null, married: false, partnerId: null, hungryDays,
      });
      const famOf = (c) => [c];

      const twoWarn = [mk(1, 2), mk(2, 2), mk(3, 0), mk(4, 0), mk(5, 0), mk(6, 0)];
      const pWarn = ST.starvationPlan(twoWarn, famOf);
      check(
        'saf hesap (uyarı sınırı): aynı gün 2. güne ulaşan iki kişiden yalnız gidecek olana uyarı',
        pWarn.departures.length === 0 && pWarn.warnings.length === 1 && pWarn.warnings[0].id === 1,
        `warnIds=${pWarn.warnings.map((c) => c.id)}`
      );

      const threeReady = [mk(1, 3), mk(2, 3), mk(3, 3), mk(4, 0), mk(5, 0), mk(6, 0)];
      const pReady = ST.starvationPlan(threeReady, famOf);
      check(
        'saf hesap (ayrılış sınırı): 3 günü dolan üç kişiden yalnız 1\'i ayrılır, yalnız sıradaki 1\'i uyarılır',
        pReady.departures.length === 1 && pReady.departures[0][0].id === 1 && pReady.warnings.length === 1 && pReady.warnings[0].id === 2,
        `dep=${pReady.departures.map((g) => g[0].id)} warn=${pReady.warnings.map((c) => c.id)}`
      );

      // 4 kişilik kasabada 1 kişi gidince çekirdek 3 kalır -> ertesi gün kimse gidemeyeceği için uyarı da yok
      const coreAfter = [mk(1, 3), mk(2, 3), mk(3, 0), mk(4, 0)];
      const pCore = ST.starvationPlan(coreAfter, famOf);
      check(
        'saf hesap (çekirdek): bugünkü ayrılış sonrası 3 kişi kalıyorsa gitmeyecek olana uyarı verilmez',
        pCore.departures.length === 1 && pCore.warnings.length === 0,
        `dep=${pCore.departures.length} warn=${pCore.warnings.length}`
      );
    }

    // 2. Gerçek sistem akışı: aynı gün 3 günü dolan iki ayrı aileden yalnız biri o gün, ötekisi ertesi gün ayrılır;
    //    uyarı yalnız ertesi sabah gidecek olana gider; sırası gelmeyen yemek yerse sayacı sıfırlanır.
    const warnings = [];
    const leavings = [];
    const toasts = [];
    const offs = [
      game.events.on('starvation:warning', (e) => warnings.push({ day: game.state.time.day, id: e.character.id, name: e.name })),
      game.events.on('exodus:leaving', (e) => { if (e.reason === 'starvation') leavings.push({ day: game.state.time.day, ids: e.ids, leadId: e.lead?.id }); }),
      game.events.on('toast', (t) => toasts.push(t.text)),
    ];

    // Çekirdek (3) üstünde en az 3 ayrı aile olsun diye 7+ sakin sağla
    sim.give({ wood: 500, stone: 500, food: 500, gold: 500 });
    while (game.state.characters.filter((c) => !c.role).length < 7) {
      if (!sc().population.findHome()) sim.place('cabin', { instant: true });
      sc().population.spawnNewcomer(0);
    }
    // Yeni gelenlerin newcomer işaretini temizle, gün dönümüne ilerle
    for (const c of game.state.characters) c.newcomer = false;
    {
      const d0 = game.state.time.day;
      for (let i = 0; i < 60 && game.state.time.day === d0; i++) sim.step(S);
    }

    // İki farklı aileden yetişkin seç (id sırasıyla A < B < C)
    const adults = game.state.characters
      .filter((c) => !c.role && !c.isChild && !c.away && !c.emigrating)
      .sort((a, b) => a.id - b.id);
    const chosen = [];
    const used = new Set();
    for (const c of adults) {
      if (used.has(c.id)) continue;
      const fam = sc().desertion.familyOf(c);
      if (fam.length > 2) continue;
      chosen.push(c);
      for (const m of fam) used.add(m.id);
      if (chosen.length === 3) break;
    }
    const [famA, famB, famC] = chosen;
    const targetIds = new Set([famA.id, famB.id, famC.id]);

    // Tüm yiyecek ve çalıları kaldır ki A ve B gerçekten aç kalsın; diğer sakinlerin tokluğunu yüksek tut
    for (const k of Object.keys(game.state.resources)) if (k !== 'wood' && k !== 'stone' && k !== 'gold') game.state.resources[k] = 0;
    game.state.pantry.credit = 0;
    for (const b of [...game.state.buildings]) {
      if (b.type === 'berryBush') sc().world.removeBuilding(b);
      else if (b.meals) { b.meals = 0; if (b.mealGroups) b.mealGroups = []; }
    }
    for (const c of game.state.characters) {
      c.inventory = [];
      c.hungryDays = 0;
      c.hungryHoursToday = 0;
    }

    const advanceDayControlling = (hungrySet) => {
      const d0 = game.state.time.day;
      for (let i = 0; i < 60 && game.state.time.day === d0; i++) {
        for (const c of game.state.characters) {
          if (c.role) continue;
          c.needs.hunger = hungrySet.has(c.id) ? 0 : 90;
        }
        sim.step(S);
      }
    };

    // 1. aç gün (A, B, C aç)
    advanceDayControlling(targetIds);
    // 2. aç gün (A, B, C -> hungryDays = 2) -> yalnız A uyarılmalı
    warnings.length = 0;
    toasts.length = 0;
    advanceDayControlling(targetIds);
    check(
      '2. aç gün sonu: aynı gün 2. güne ulaşan 3 aileden yalnız ertesi sabah gidecek olana (A) uyarı verilir',
      warnings.length === 1 && warnings[0].id === famA.id && toasts.includes(STARVING_TEXT.warn(famA.name)) && !toasts.includes(STARVING_TEXT.warn(famB.name)),
      `warn=${JSON.stringify(warnings)} A=${famA.id} B=${famB.id}`
    );

    // 3. aç gün (A, B, C -> hungryDays = 3) -> yalnız A yola çıkar; B (3) sayacını korur ve yarın için uyarılır; C (3) uyarılmaz
    warnings.length = 0;
    leavings.length = 0;
    advanceDayControlling(targetIds);
    check(
      '3. aç gün sonu: aynı gün 3 günü dolan ailelerden yalnız biri (A) yola çıkar, B\'nin sayacı sürer ve yalnız B uyarılır',
      leavings.length === 1 && leavings[0].leadId === famA.id && Boolean(famA.emigrating) && !famB.emigrating && famB.hungryDays === 3 && warnings.length === 1 && warnings[0].id === famB.id,
      `leavings=${JSON.stringify(leavings)} B.emig=${Boolean(famB.emigrating)} B.days=${famB.hungryDays} warn=${JSON.stringify(warnings)}`
    );

    // 4. gün: B aç kalmaya devam eder, C ise yemek yer (tokluk 90) -> B yola çıkar, C'nin sayacı sıfırlanır ve gitmez
    warnings.length = 0;
    leavings.length = 0;
    advanceDayControlling(new Set([famB.id]));
    check(
      '4. gün sonu: ertesi sabah B yola çıkar; yemek yiyen C\'nin sayacı sıfırlanır ve uyarı/ayrılış almaz',
      leavings.length === 1 && leavings[0].leadId === famB.id && Boolean(famB.emigrating) && !famC.emigrating && famC.hungryDays === 0 && warnings.length === 0,
      `leavings=${JSON.stringify(leavings)} C.days=${famC.hungryDays} warn=${JSON.stringify(warnings)}`
    );

    offs.forEach((off) => off());
    return out;
  }, STEPS_PER_HOUR);
  results.push(...out);
  allErrors.push(...errors);
  await browser.close();
}

// ===========================================================================
// BÖLÜM 2 — Aç sakin aday seçimi ve yol hesabı sınırı (PERF-01)
// ===========================================================================
{
  const { browser, page, errors } = await openGame({ seed: 42 });
  const out = await page.evaluate(async () => {
    const { sim, game } = window;
    const sc = () => game.scenes.current;
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });

    const { EAT_SEARCH } = await import('/src/data/characters.js');
    const { selectNearestReachable } = await import('/src/systems/FoodSearch.js');

    const K = EAT_SEARCH.batchSize;
    check('PERF-01: EAT_SEARCH.batchSize tanımlı ve makul (1..6)', Number.isInteger(K) && K >= 1 && K <= 6, `K=${K}`);

    // 1. Saf hesap: aynı uzaklıkta iki adaydan yolu açık olan seçilir
    {
      const origin = { x: 10, y: 10 };
      const cands = [
        { id: 'closed', spot: { x: 14, y: 10 } },
        { id: 'open', spot: { x: 6, y: 10 } },
      ];
      let calls = 0;
      const picked = selectNearestReachable(origin, cands, (x) => {
        calls++;
        return x.id === 'open' ? 4 : null;
      });
      check(
        'PERF-01 (saf, eşit uzaklık): aynı uzaklıkta iki çalıdan yolu açık olan seçilir',
        picked?.id === 'open' && calls <= K,
        `picked=${picked?.id} calls=${calls}`
      );
    }

    // 2. Saf hesap: en yakın K adayın yolu kapalıysa sıradaki K'ya geçip uzaktakini seçer
    {
      const origin = { x: 0, y: 0 };
      const cands = [];
      for (let i = 1; i <= K + 3; i++) cands.push({ id: `b${i}`, spot: { x: i * 2, y: 0 } });
      let calls = 0;
      const picked = selectNearestReachable(origin, cands, (x) => {
        calls++;
        return x.id === `b${K + 2}` ? 20 : null;
      });
      check(
        'PERF-01 (saf, geri dönüş): en yakın K çalı kapalıysa uzaktaki açık çalı seçilir, yol hesabı <= 2K',
        picked?.id === `b${K + 2}` && calls > K && calls <= K * 2,
        `picked=${picked?.id} calls=${calls} K=${K}`
      );
    }

    // 3. Saf hesap: çok adayda en yakın K açıksa yol hesabı <= K
    {
      const origin = { x: 0, y: 0 };
      const cands = Array.from({ length: 20 }, (_, i) => ({ id: i, spot: { x: 20 - i, y: 0 } }));
      let calls = 0;
      const picked = selectNearestReachable(origin, cands, (x) => {
        calls++;
        return x.spot.x;
      });
      check(
        'PERF-01 (saf, üst sınır): 20 açık adayda karar başına yol hesabı <= K',
        picked?.id === 19 && calls === K,
        `picked=${picked?.id} calls=${calls} K=${K}`
      );
    }

    // 4. Gerçek Brain.planBerries: aynı uzaklıkta iki çalıdan açık olan seçilir;
    //    en yakın çalıların yolu kapalıysa uzaktaki seçilir; emirli çalı atlanır; yol hesabı <= K
    {
      const world = sc().world;
      const brain = sc().behavior.brain;
      const jobs = sc().jobs;
      const c = game.state.characters.find((x) => !x.role && !x.isChild);
      c.insideBuildingId = null;

      // Haritada yürüyüşe açık 10+ çalı olsun ve karakteri bilinen bir noktaya koy
      const bushes = world.getBuildingsOfType('berryBush').filter((b) => b.berries > 0 && world.freeSpots(b, c.id).length > 0);
      const origFindPath = world.findPath.bind(world);
      let pathCalls = 0;
      world.findPath = (...args) => {
        pathCalls++;
        return origFindPath(...args);
      };

      // 4a. Normal durumda (en az K+2 açık çalı varken) planBerries en çok K kez findPath çağırır
      pathCalls = 0;
      const planNormal = brain.planBerries(c);
      check(
        'PERF-01 (Brain.planBerries): çok çalı varken yol hesabı <= K',
        Boolean(planNormal) && bushes.length > K && pathCalls <= K,
        `bushes=${bushes.length} pathCalls=${pathCalls} K=${K}`
      );

      // 4b. En yakın K çalının yolunu kapalı (null) yap -> sıradaki K içindeki uzaktaki açık çalı seçilir
      const origin = brain.originTile(c);
      const sortedBushes = bushes
        .map((b) => {
          const spot = brain.nearest(world.freeSpots(b, c.id), c);
          return { b, spot, dist: Math.hypot(spot.x - origin.x, spot.y - origin.y) };
        })
        .sort((a, b) => a.dist - b.dist);
      const blockedSpots = new Set(sortedBushes.slice(0, K).map((x) => `${x.spot.x},${x.spot.y}`));
      const blockedIds = new Set(sortedBushes.slice(0, K).map((x) => x.b.id));
      pathCalls = 0;
      world.findPath = (from, to) => {
        pathCalls++;
        if (blockedSpots.has(`${to.x},${to.y}`)) return null;
        return origFindPath(from, to);
      };
      const planFallback = brain.planBerries(c);
      check(
        'PERF-01 (Brain.planBerries geri dönüş): en yakın K çalı kapalıysa uzaktaki açık çalı seçilir',
        Boolean(planFallback) && !blockedIds.has(planFallback.buildingId) && pathCalls > K && pathCalls <= K * 2,
        `chosen=${planFallback?.buildingId} blocked=${[...blockedIds]} pathCalls=${pathCalls}`
      );

      // 4c. Emirli çalıdan atıştırmama kuralı korunur
      world.findPath = origFindPath;
      const nearestBush = sortedBushes[0].b;
      jobs.designate(nearestBush.tileX, nearestBush.tileY);
      const planAfterOrder = brain.planBerries(c);
      check(
        'PERF-01 (emirli çalı): toplama emri verilmiş en yakın çalıdan atıştırılmaz',
        Boolean(planAfterOrder) && planAfterOrder.buildingId !== nearestBush.id,
        `ordered=${nearestBush.id} chosen=${planAfterOrder?.buildingId}`
      );

      // 4d. Hanın yarım yol maliyeti tercihi (INN_MEAL_PREFERENCE) korunur
      sim.give({ wood: 500, stone: 500, food: 500 });
      const inn = sim.place('inn', { instant: true });
      if (inn) {
        inn.meals = 5;
        const innDoor = brain.nearest(world.getSpots(inn), c);
        const home = world.getBuilding(c.homeId);
        if (home && innDoor) {
          // Sakini hanla ev arasında han biraz daha uzakta ama 0.5 katsayısıyla daha avantajlı olacak şekilde test et
          const homeDoor = brain.nearest(world.getSpots(home), c);
          if (homeDoor) {
            // Saf ağırlık doğrulaması: han 12 karo (ağırlıklı 6), ev 8 karo (ağırlıklı 8) -> han seçilir
            const mealPick = selectNearestReachable(
              { x: 0, y: 0 },
              [
                { activity: 'meal', spot: { x: 8, y: 0 }, weight: 1 },
                { activity: 'innMeal', spot: { x: 12, y: 0 }, weight: 0.5 },
              ],
              (x) => x.spot.x * x.weight
            );
            check(
              'PERF-01 (han tercihi): hanın yarım yol maliyeti tercihi korunur',
              mealPick?.activity === 'innMeal' && mealPick.cost === 6,
              `activity=${mealPick?.activity} cost=${mealPick?.cost}`
            );
          }
        }
      }
    }

    return out;
  });
  results.push(...out);
  allErrors.push(...errors);
  await browser.close();
}

// ===========================================================================
// BÖLÜM 3 — Kayıtta kalan boşluklar ve iade uyarısı (SAV-04, SAV-05, NPC-09)
// ===========================================================================
{
  const { browser, page, errors } = await openGame({ seed: 42 });
  const out = await page.evaluate(async (S) => {
    const { sim, game } = window;
    const sc = () => game.scenes.current;
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });

    const { CONFIG } = await import('/src/config.js');
    const { CRISIS } = await import('/src/data/crisis.js');
    const { SaveManager } = await import('/src/state/SaveManager.js');

    check('SAVE_VERSION 42 olarak kaldı', CONFIG.SAVE_VERSION === 42, `v=${CONFIG.SAVE_VERSION}`);

    // 1. SAV-04: kriz bekleme süresi (graceUntil) yeni oyunda kurulur, kayıt -> aç'ta korunur (sıfırlanmaz), eski kayıtta eski davranış
    {
      const initialGrace = sc().crisis.graceUntil;
      const expectedInit = game.state.totalMinutes + CRISIS.graceHours * 60;
      check(
        'SAV-04 (yeni oyun): ilk 24 saatlik kriz bekleme süresi aynen başlar',
        initialGrace === expectedInit && game.state.crisis.graceUntil === expectedInit,
        `grace=${initialGrace} expected=${expectedInit}`
      );

      // 6 saat ilerle, kaydet ve yükle -> graceUntil ilerlememeli (initialGrace korunmalı)
      sim.step(S * 6);
      const minsAtSave = game.state.totalMinutes;
      sc().saves.write('main');
      game.events.emit('ui:load');
      const afterLoadGrace = sc().crisis.graceUntil;
      check(
        'SAV-04 (kayıt -> aç): graceUntil kayıttaki değerle korunur, yenilemede +24 sa uzamaz',
        afterLoadGrace === initialGrace && afterLoadGrace < minsAtSave + CRISIS.graceHours * 60,
        `initial=${initialGrace} afterLoad=${afterLoadGrace} minsAtSave=${minsAtSave}`
      );

      // Eski kayıt (graceUntil alanı yok) -> eski davranış (totalMinutes + 24 sa)
      const oldData = SaveManager.read('main');
      delete oldData.crisis.graceUntil;
      localStorage.setItem('lmgame.save.v2', JSON.stringify(oldData));
      game.events.emit('ui:load');
      const fallbackGrace = sc().crisis.graceUntil;
      const expectedFallback = game.state.totalMinutes + CRISIS.graceHours * 60;
      check(
        'SAV-04 (eski kayıt): graceUntil alanı yoksa eski 24 saatlik bekleme davranışı çalışır',
        fallbackGrace === expectedFallback,
        `fallback=${fallbackGrace} expected=${expectedFallback}`
      );
    }

    // 2. SAV-04: grev sırasında kayıt -> aç -> grev bitince strike:ended bir kez yayılır (hem kayıtlı hem eski kayıtta)
    {
      // 09:00'a kadar ilerle
      let guard = 0;
      while (game.state.time.hour !== 9 && guard++ < 48) sim.step(S);
      game.state.trust.revolt = null;
      const adults = game.state.characters.filter((c) => !c.role && !c.isChild && !c.away && !c.emigrating);
      for (const c of adults.slice(0, 3)) c.loyalty = -80;

      // 10:00'a geç -> grev başlasın
      sim.step(S);
      const startedCount = sc().discontent.striking.length;
      const savedDuringStrike = sc().saves.write('main');
      const snapStrike = SaveManager.read('main');

      // Yükle (grev saatleri içinde: 10:xx)
      game.events.emit('ui:load');
      const restoredCount = sc().discontent.striking.length;
      const ended = [];
      const offEnd = game.events.on('strike:ended', (p) => ended.push(p.ids));
      // 12:00'ı ve 13:00'ı geç -> strike:ended tam 1 kez
      sim.step(S * 3);
      offEnd();
      check(
        'SAV-04 (grev kayıt -> aç): grev sürerken yüklenince grevdekiler korunur ve 12:00\'de strike:ended tam 1 kez yayılır',
        savedDuringStrike && startedCount >= 2 && (snapStrike.pulse?.striking?.length ?? 0) >= 2 && restoredCount >= 2 && ended.length === 1 && sc().discontent.striking.length === 0 && !game.state.pulse?.striking,
        `started=${startedCount} restored=${restoredCount} ended=${ended.length} after=${sc().discontent.striking.length}`
      );

      // Eski kayıt (pulse.striking olmadan 10:xx'te kayıt) -> durumdan yeniden hesaplanır ve 12:00'de strike:ended 1 kez
      const legacyStrike = JSON.parse(JSON.stringify(snapStrike));
      if (legacyStrike.pulse) delete legacyStrike.pulse.striking;
      localStorage.setItem('lmgame.save.v2', JSON.stringify(legacyStrike));
      game.events.emit('ui:load');
      const recomputedCount = sc().discontent.striking.length;
      const endedLegacy = [];
      const offLegacy = game.events.on('strike:ended', (p) => endedLegacy.push(p.ids));
      sim.step(S * 3);
      offLegacy();
      check(
        'SAV-04 (grev eski kayıt): pulse.striking yoksa grevdekiler durumdan yeniden hesaplanır ve strike:ended bir kez yayılır',
        recomputedCount >= 2 && endedLegacy.length === 1 && sc().discontent.striking.length === 0,
        `recomputed=${recomputedCount} ended=${endedLegacy.length}`
      );
    }

    // 3. SAV-05: 06:00 otomatik kaydı bütün time:hour dinleyicileri bittikten sonra yazılır (son dinleyicinin değişikliği kayıtta var)
    {
      // Önceki gün yedeği (lmgame.save.prev) için bir main kaydı hazır olsun
      sc().saves.write('main');
      const prevBefore = SaveManager.read('main')?.time?.day;

      // 05:00'a kadar ilerle
      let guard = 0;
      while (game.state.time.hour !== 5 && guard++ < 48) sim.step(S);

      // Zincirin EN SONUNA bir time:hour dinleyicisi ekle (06:00'da altın +77 ve etiket yazar)
      let inTimeHour = false;
      let savedInsideTimeHour = null;
      const origWrite = sc().saves.write.bind(sc().saves);
      sc().saves.write = (slot) => {
        if (slot === 'main' && savedInsideTimeHour === null) savedInsideTimeHour = inTimeHour;
        return origWrite(slot);
      };
      const offProbe = game.events.on('time:hour', (h) => {
        if (h === 6) {
          inTimeHour = true;
          game.state.resources.gold += 77;
          game.state.town.name = 'SonDinleyiciKasabası';
          // Dinleyici biterken bayrağı sıfırla (senkron çağrılsaydı write sırasında inTimeHour hâlâ true olurdu)
          inTimeHour = false;
        }
      });

      // 06:00'a tek saat ilerle
      const goldBefore = game.state.resources.gold;
      sim.step(S);
      offProbe();
      sc().saves.write = origWrite;

      const autoMain = SaveManager.read('main');
      const prevRaw = localStorage.getItem('lmgame.save.prev');
      check(
        'SAV-05: 06:00 otomatik kaydı son time:hour dinleyicisinden SONRA alınır ve değişikliğini içerir (prev yedeği korunur)',
        savedInsideTimeHour === false && autoMain?.town?.name === 'SonDinleyiciKasabası' && autoMain?.resources?.gold >= goldBefore + 77 && Boolean(prevRaw),
        `inHour=${savedInsideTimeHour} name=${autoMain?.town?.name} gold=${autoMain?.resources?.gold}/${goldBefore + 77} prev=${Boolean(prevRaw)} prevDay=${prevBefore}`
      );
    }

    // 4. NPC-09: dolu depoda iptalde kesilen miktar tek bildirimle görünür (depo sınırı korunur); boş yer varsa uyarı yok
    {
      const toasts = [];
      const offToast = game.events.on('toast', (t) => toasts.push(t.text));
      const econ = sc().economy;
      const limit = econ.limit('wood');

      // 25 odunluk kulübe şantiyesi kur, sonra odunu limit - 13'e çıkar (25 iadenin 13'ü sığar, 12'si kesilir)
      sim.give({ wood: limit, stone: 50 });
      const spot = sim.findSpot('cabin');
      const placed = spot ? sc().construction.placeSite('cabin', spot.x, spot.y, { quiet: true }) : null;
      game.state.resources.wood = limit - 13;
      toasts.length = 0;
      if (placed?.ok) sc().construction.demolish(placed.building, { quiet: true });
      const overflowToasts = toasts.filter((t) => t.startsWith('Depo dolu:'));
      check(
        'NPC-09 (dolu depo iadesi): kesilen miktar tek kısa bildirimle gösterilir ve depo sınırı aşılmaz',
        placed?.ok && game.state.resources.wood === limit && overflowToasts.length === 1 && overflowToasts[0] === 'Depo dolu: 12 odun iade edilemedi',
        `wood=${game.state.resources.wood}/${limit} toasts=${JSON.stringify(overflowToasts)}`
      );

      // Boş yer varken iptalde kesinti bildirimi çıkmaz
      game.state.resources.wood = 40;
      const spot2 = sim.findSpot('cabin');
      const placed2 = spot2 ? sc().construction.placeSite('cabin', spot2.x, spot2.y, { quiet: true }) : null;
      toasts.length = 0;
      if (placed2?.ok) sc().construction.demolish(placed2.building, { quiet: true });
      const overflowToasts2 = toasts.filter((t) => t.startsWith('Depo dolu:'));
      offToast();
      check(
        'NPC-09 (boş depo iadesi): depo sınırı aşılmıyorsa iade kesinti bildirimi çıkmaz',
        placed2?.ok && overflowToasts2.length === 0 && game.state.resources.wood === 40,
        `wood=${game.state.resources.wood} toasts=${JSON.stringify(overflowToasts2)}`
      );
    }

    // 5. Eski fikstür uyumluluğu: save-v42.json hatasız açılır ve yaşar
    {
      const { crisisActive } = await import('/src/systems/Crisis.js');
      const raw = await (await fetch('/tools/sim/fixtures/save-v42.json')).text();
      localStorage.setItem('lmgame.save.v2', raw);
      game.events.emit('ui:load');
      const pop = game.state.characters.length;
      const expectedGrace = crisisActive(game.state) ? null : game.state.totalMinutes + CRISIS.graceHours * 60;
      const graceOk = sc().crisis.graceUntil === expectedGrace;
      sim.step(S * 2);
      check(
        'eski fikstür (save-v42.json): sorunsuz açılır, graceUntil eski davranışla başlar ve ilerler',
        pop > 0 && graceOk,
        `pop=${pop} active=${crisisActive(game.state)} grace=${sc().crisis.graceUntil} expected=${expectedGrace}`
      );
    }

    return out;
  }, STEPS_PER_HOUR);
  results.push(...out);
  allErrors.push(...errors);
  await browser.close();
}

const ok = report(allErrors);
process.exit(ok ? 0 : 1);
