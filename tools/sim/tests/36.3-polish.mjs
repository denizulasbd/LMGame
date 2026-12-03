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

const ok = report(allErrors);
process.exit(ok ? 0 : 1);
