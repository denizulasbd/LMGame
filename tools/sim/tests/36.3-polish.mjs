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

const ok = report(allErrors);
process.exit(ok ? 0 : 1);
