// Aşama 36.2 testi: oyun hissi kararları.
//   Bölüm 1: han porsiyonu 2 yiyecek; uzun açlıkta göç (NPC-04: uyarı, 3. gün ayrılış, yemekle sıfırlama, 3 çekirdek sakin, aile, eski kayıt).
// Kullanım: node tools/sim/tests/36.2-feel.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 36.2
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const { results, report } = createChecks();
const allErrors = [];

// ===========================================================================
// BÖLÜM 1 — Han porsiyonu (ECO-03) ve uzun açlıkta göç (NPC-04)
// ===========================================================================
{
  const { browser, page, errors } = await openGame({ seed: 42 });
  const out = await page.evaluate(async (S) => {
    const { sim, game } = window;
    const sc = () => game.scenes.current;
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });

    const { BUILDINGS } = await import('/src/data/buildings.js');
    const { EXODUS, STARVING, STARVING_TEXT } = await import('/src/data/crown.js');
    const { MEAL_FOOD_COST } = await import('/src/data/resources.js');
    const ST = await import('/src/systems/Starvation.js');

    // 1. ECO-03: han porsiyonu 2 yiyecek, ev yemeği 3 kalır
    check(
      'ECO-03: han kitchen.foodPerMeal === 2 ve ev yemeği MEAL_FOOD_COST === 3',
      BUILDINGS.inn.kitchen.foodPerMeal === 2 && MEAL_FOOD_COST === 3,
      `foodPerMeal=${BUILDINGS.inn.kitchen.foodPerMeal} home=${MEAL_FOOD_COST}`
    );

    // Yardımcı: tüm gıdaları, çalıları, han yemeklerini ve çantalardaki atıştırmalıkları temizle
    const stripAllFood = () => {
      const s = game.state;
      for (const k of Object.keys(s.resources)) if (k !== 'wood' && k !== 'stone' && k !== 'gold') s.resources[k] = 0;
      s.pantry.credit = 0;
      for (const b of [...s.buildings]) {
        if (b.type === 'berryBush') sc().world.removeBuilding(b);
        else if (b.meals) { b.meals = 0; if (b.mealGroups) b.mealGroups = []; }
      }
      for (const c of s.characters) {
        c.inventory = [];
        c.needs.hunger = 0;
        c.hungryDays = 0;
        c.hungryHoursToday = 0;
      }
    };

    // Gün dönümüne (00:00) kadar ilerle
    const advanceToMidnight = () => {
      const startDay = game.state.time.day;
      let guard = 0;
      while (game.state.time.day === startDay && guard++ < 60) sim.step(S);
    };

    const advanceOneDay = (keepHungry = false) => {
      const d0 = game.state.time.day;
      let guard = 0;
      while (game.state.time.day === d0 && guard++ < 60) {
        if (keepHungry) {
          for (const c of game.state.characters) if (!c.role) c.needs.hunger = 0;
        }
        sim.step(S);
      }
    };

    // 2. Yiyecek 0, çalı yok -> 1. gün sonunda uyarı yok, 2. gün sonunda uyarı (toast + günlük), 3. gün sonunda emigrating ve sonra ayrılış
    const toasts = [];
    const warnings = [];
    const leavings = [];
    const departed = [];
    const offs = [
      game.events.on('toast', (t) => toasts.push(t.text)),
      game.events.on('starvation:warning', (e) => warnings.push(e)),
      game.events.on('exodus:leaving', (e) => leavings.push(e)),
      game.events.on('population:left', (e) => departed.push(e.character.name)),
    ];

    advanceToMidnight();
    stripAllFood();
    const popStart = game.state.characters.filter((c) => !c.role).length;

    // 1. tam aç gün
    advanceOneDay(true);
    const maxDays1 = Math.max(...game.state.characters.map((c) => c.hungryDays));
    check(
      'NPC-04 (1. aç gün): hungryDays = 1, henüz uyarı ve ayrılış yok',
      maxDays1 === 1 && warnings.length === 0 && leavings.length === 0,
      `maxDays1=${maxDays1} warn=${warnings.length} leave=${leavings.length}`
    );

    // 2. tam aç gün -> uyarı (toast + günlük), henüz ayrılış yok
    advanceOneDay(true);
    const warnName = warnings[0]?.name ?? '';
    const expectedWarn = warnName ? STARVING_TEXT.warn(warnName) : '';
    const warnToastOk = Boolean(expectedWarn) && toasts.includes(expectedWarn);
    const warnJournalOk = Boolean(expectedWarn) && game.state.journal.some((j) => j.text === expectedWarn);
    check(
      'NPC-04 (2. aç gün): toast + günlük uyarısı çıkar, henüz kimse ayrılmaz',
      warnings.length > 0 && warnToastOk && warnJournalOk && leavings.length === 0,
      `warn=${warnings.length} toast=${warnToastOk} journal=${warnJournalOk} text=${expectedWarn}`
    );

    // 3. tam aç gün -> sakinler yolda (emigrating), sakin metin (toast + günlük)
    advanceOneDay(true);
    const starvLeavings = leavings.filter((e) => e.reason === 'starvation');
    const leadName = starvLeavings[0]?.lead?.name ?? '';
    const expectedLeave = leadName ? STARVING_TEXT.leave(leadName) : '';
    const emigratingNow = game.state.characters.filter((c) => c.emigrating).length;
    const leaveToastOk = Boolean(expectedLeave) && toasts.includes(expectedLeave);
    const leaveJournalOk = Boolean(expectedLeave) && game.state.journal.some((j) => j.text === expectedLeave);
    check(
      'NPC-04 (3. aç gün): sakin yolda (emigrating), düz ayrılış metni toast + günlükte, en az EXODUS.core kalır',
      starvLeavings.length > 0 && emigratingNow > 0 && leaveToastOk && leaveJournalOk && popStart - emigratingNow >= EXODUS.core,
      `leavings=${starvLeavings.length} emigrating=${emigratingNow} popStart=${popStart} toast=${leaveToastOk} journal=${leaveJournalOk}`
    );

    // Yürüyüşü tamamla (en çok 14 saat; leaveTimeoutMinutes = 720 dk = 12 sa) -> ayrılmış olsun, çekirdek ≥ 3 korunsun
    for (let h = 0; h < 14 && game.state.characters.some((c) => c.emigrating); h++) sim.step(S);
    const popAfter = game.state.characters.filter((c) => !c.role).length;
    check(
      'NPC-04: yola çıkan sakin harita kenarından ayrılır (population:left), en az EXODUS.core (3) sakin kalır',
      departed.length > 0 && popAfter >= EXODUS.core && popAfter < popStart && !game.state.characters.some((c) => c.emigrating),
      `departed=${departed.length} popStart=${popStart} popAfter=${popAfter}`
    );

    // 3. 3 sakinli kasabada kimse gitmez (ve uyarı da çıkmaz)
    const warnBeforeCore = warnings.length;
    const leaveBeforeCore = leavings.length;
    for (const c of game.state.characters) { c.hungryDays = STARVING.days - 1; c.hungryHoursToday = 0; c.needs.hunger = 0; }
    advanceOneDay(true);
    advanceOneDay(true);
    const popCore = game.state.characters.filter((c) => !c.role).length;
    check(
      'NPC-04 (çekirdek): 3 sakinli kasabada günlerce açlığa rağmen kimse gitmez',
      popCore === EXODUS.core && leavings.length === leaveBeforeCore && warnings.length === warnBeforeCore,
      `pop=${popCore} newWarn=${warnings.length - warnBeforeCore} newLeave=${leavings.length - leaveBeforeCore}`
    );

    // 4. Saf hesap: aile birlikte ayrılır; exodus.active sürerken yeni ayrılış başlamaz
    const fakeChars = [
      { id: 1, name: 'A', role: null, isChild: false, away: null, newcomer: false, emigrating: null, married: true, partnerId: 2, hungryDays: 3 },
      { id: 2, name: 'B', role: null, isChild: false, away: null, newcomer: false, emigrating: null, married: true, partnerId: 1, hungryDays: 0 },
      { id: 3, name: 'C', role: null, isChild: false, away: null, newcomer: false, emigrating: null, married: false, partnerId: null, hungryDays: 0 },
      { id: 4, name: 'D', role: null, isChild: false, away: null, newcomer: false, emigrating: null, married: false, partnerId: null, hungryDays: 0 },
      { id: 5, name: 'E', role: null, isChild: false, away: null, newcomer: false, emigrating: null, married: false, partnerId: null, hungryDays: 0 },
    ];
    const famOf = (c) => (c.id === 1 ? [fakeChars[0], fakeChars[1]] : c.id === 2 ? [fakeChars[1], fakeChars[0]] : [c]);
    const planFam = ST.starvationPlan(fakeChars, famOf, { exodusActive: false });
    const planBlocked = ST.starvationPlan(fakeChars, famOf, { exodusActive: true });
    check(
      'NPC-04 (aile + exodus): evli sakin ailesiyle gider (3 kalır); state.exodus.active iken ikinci ayrılış başlamaz',
      planFam.departures.length === 1 && planFam.departures[0].length === 2 && planBlocked.departures.length === 0 && planBlocked.warnings.length === 0,
      `fam=${planFam.departures.map((g) => g.length)} blocked=${planBlocked.departures.length}`
    );

    offs.forEach((off) => off());

    // 5. Kaydet / yükle: hungryDays isteğe bağlı (0 iken yazılmaz, > 0 iken korunur) ve eski v42 fikstürü sorunsuz açılır
    const c0 = game.state.characters[0];
    const c1 = game.state.characters[1];
    c0.hungryDays = 2;
    c0.hungryHoursToday = 5;
    c1.hungryDays = 0;
    c1.hungryHoursToday = 0;
    const snap = sc().saves.snapshot();
    const s0 = snap.characters.find((x) => x.id === c0.id);
    const s1 = snap.characters.find((x) => x.id === c1.id);
    sc().saves.write('main');
    c0.hungryDays = 0;
    c0.hungryHoursToday = 0;
    game.events.emit('ui:load');
    const loaded0 = game.state.characters.find((x) => x.id === c0.id);
    check(
      'NPC-04 (kayıt): hungryDays yalnız > 0 iken yazılır ve yüklemede korunur',
      s0?.hungryDays === 2 && s0?.hungryHoursToday === 5 && !('hungryDays' in s1) && loaded0?.hungryDays === 2 && loaded0?.hungryHoursToday === 5,
      `s0=${JSON.stringify({ d: s0?.hungryDays, h: s0?.hungryHoursToday })} s1Has=${'hungryDays' in (s1 ?? {})} loaded=${loaded0?.hungryDays}/${loaded0?.hungryHoursToday}`
    );

    const raw = await (await fetch('/tools/sim/fixtures/save-v42.json')).text();
    localStorage.setItem('lmgame.save.v2', raw);
    game.events.emit('ui:load');
    const allZero = game.state.characters.every((c) => c.hungryDays === 0 && c.hungryHoursToday === 0);
    sim.step(S);
    check(
      'NPC-04 (eski kayıt): hungryDays olmayan v42 fikstürü sorunsuz açılır ve 0 başlar',
      game.state.characters.length > 0 && allZero,
      `pop=${game.state.characters.length} allZero=${allZero}`
    );

    return out;
  }, STEPS_PER_HOUR);
  results.push(...out);
  allErrors.push(...errors);
  await browser.close();
}

// ===========================================================================
// BÖLÜM 1b — 2. gün yemek verilince sayaç sıfırlanır ve kimse gitmez (temiz oyun)
// ===========================================================================
{
  const { browser, page, errors } = await openGame({ seed: 42 });
  const out = await page.evaluate(async (S) => {
    const { sim, game } = window;
    const sc = () => game.scenes.current;
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });

    let leftCount = 0;
    const off = game.events.on('exodus:leaving', ({ reason }) => { if (reason === 'starvation') leftCount++; });

    // Gün dönümüne ilerle, yiyecek ve çalıları temizle
    const d0 = game.state.time.day;
    for (let i = 0; i < 60 && game.state.time.day === d0; i++) sim.step(S);
    for (const k of Object.keys(game.state.resources)) if (k !== 'wood' && k !== 'stone' && k !== 'gold') game.state.resources[k] = 0;
    game.state.pantry.credit = 0;
    for (const b of [...game.state.buildings]) if (b.type === 'berryBush') sc().world.removeBuilding(b);
    for (const c of game.state.characters) { c.inventory = []; c.needs.hunger = 0; c.hungryDays = 0; c.hungryHoursToday = 0; }

    // 2 tam aç gün geçir -> hungryDays === 2 (uyarı aşaması)
    for (let day = 0; day < 2; day++) {
      const cur = game.state.time.day;
      for (let i = 0; i < 60 && game.state.time.day === cur; i++) {
        for (const c of game.state.characters) if (!c.role) c.needs.hunger = 0;
        sim.step(S);
      }
    }
    const maxBeforeFeed = Math.max(...game.state.characters.map((c) => c.hungryDays));

    // Ertesi gün (3. gün) bol yiyecek ver -> sakinler yesin, sayaç sıfırlansın, kimse gitmesin
    game.state.resources.food = 200;
    game.state.resources.bread = 50;
    const curDay = game.state.time.day;
    for (let i = 0; i < 60 && game.state.time.day === curDay; i++) sim.step(S);
    const maxAfterFeed = Math.max(...game.state.characters.map((c) => c.hungryDays));
    off();

    check(
      'NPC-04 (toparlanma): 2 aç günden sonra yemek verilince sayaç 0\'a döner ve kimse ayrılmaz',
      maxBeforeFeed === 2 && maxAfterFeed === 0 && leftCount === 0 && !game.state.characters.some((c) => c.emigrating),
      `before=${maxBeforeFeed} after=${maxAfterFeed} left=${leftCount}`
    );

    return out;
  }, STEPS_PER_HOUR);
  results.push(...out);
  allErrors.push(...errors);
  await browser.close();
}

const ok = report(allErrors);
process.exit(ok ? 0 : 1);
