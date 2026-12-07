// Aşama 35.8 testleri: Bölüm 1 — Han sofrası (handa çeşitli pişirme, mealGroups kaydı, handa yenen öğünlerin sofra kaydı,
// Goods.js kasaba projesi düzeltmesi). Bölüm 2'de seviye koşulları ve rehber eklenecek.
// Kullanım: node tools/sim/tests/35.8-progress.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 35.8
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const { BUILDINGS } = await import('/src/data/buildings.js');
  const Diet = await import('/src/systems/Diet.js');
  const Goods = await import('/src/systems/Goods.js');
  const sc = () => game.scenes.current;
  const st = game.state;
  const q = (sel) => document.querySelector(sel);
  const E = 1e-9;

  const placeOnMap = (type) => {
    const map = sc().world.map;
    const cons = sc().construction;
    const { x0, y0, x1, y1 } = map.openBounds;
    const { w, h } = BUILDINGS[type].size;
    const plaza = sc().world.landmarks.plaza;
    let best = null;
    let bestD = Infinity;
    for (let y = y0; y <= y1 - h; y++) {
      for (let x = x0; x <= x1 - w; x++) {
        if (!cons.checkPlacement(type, x, y).ok) continue;
        const d = Math.abs(x - plaza.centerX) + Math.abs(y - plaza.centerY);
        if (d < bestD && sc().world.isReachable(x + Math.floor(w / 2), y + h)) {
          bestD = d;
          best = { x, y };
        }
      }
    }
    if (!best) return null;
    const placed = cons.placeSite(type, best.x, best.y);
    if (!placed.ok) return null;
    const job = sc().jobs.jobs.find((j) => j.buildingId === placed.building.id);
    if (job) sc().jobs.cancel(job);
    cons.complete(placed.building);
    return placed.building;
  };

  // ---- BÖLÜM 1: Han sofrası ----

  // 1. Yalnız tahıl (food / bread) varken preferRaw: true, units: 1 eskisiyle birebir aynı
  const oldCook = (r, units) => {
    const supply = r.credit + r.food + r.bread * 2.5;
    if (!(supply + E >= units)) return { ok: false, bread: false, food: r.food, breadLeft: r.bread, credit: r.credit };
    if (Number.isInteger(units) && r.food >= units) return { ok: true, bread: false, food: r.food - units, breadLeft: r.bread, credit: r.credit };
    let { food, bread, credit } = r;
    let need = units;
    let used = false;
    const take = () => {
      const t = Math.min(credit, need);
      credit -= t;
      need -= t;
    };
    take();
    while (need > E && bread > 0) {
      bread -= 1;
      credit += 2.5;
      used = true;
      take();
    }
    if (need > E) {
      const whole = Math.ceil(need - E);
      food -= whole;
      credit += whole - need;
    }
    if (credit < E) credit = 0;
    return { ok: true, bread: used, food, breadLeft: bread, credit };
  };
  const eco = sc().economy;
  for (const k of Diet.foodKeys()) st.resources[k] = 0;
  let cases = 0;
  const bad = [];
  for (const food of [0, 1, 2, 5, 10])
    for (const bread of [0, 1, 2, 4])
      for (const credit of [0, 0.5, 1.5, 2.4])
        for (const history of [[], ['grain'], ['grain', 'grain', 'grain'], ['dairy', 'protein']]) {
          cases++;
          const want = oldCook({ food, bread, credit }, 1);
          st.resources.food = food;
          st.resources.bread = bread;
          st.pantry.credit = credit;
          const got = eco.consumeFood(1, { preferRaw: true, history });
          const same = got.ok === want.ok && got.bread === want.bread && st.resources.food === want.food && st.resources.bread === want.breadLeft && Math.abs(st.pantry.credit - want.credit) < E;
          if (!same) bad.push(`f${food} b${bread} c${credit}: ${JSON.stringify(want)} != ${JSON.stringify([got.ok, got.bread, st.resources.food, st.resources.bread, st.pantry.credit])}`);
        }
  check(`yalnız tahıl varken aşçı harcaması eskisiyle birebir aynı (${cases} durum)`, !bad.length && cases === 320, bad.slice(0, 3).join(' | '));

  // 2. Goods.js: Büyük Kışlık Ziyafet yalnız ekmek ve yiyecekte görünür, peynir / pastırma / yumurtada görünmez
  const hasFeastUse = (k) => Goods.goodsUses(k).projects.some((p) => p.name === 'Büyük Kışlık Ziyafet');
  const otherFoods = ['cowCheese', 'goatCheese', 'egg', 'pastirma', 'meat', 'vegetables', 'fruit', 'milk', 'goatMilk'];
  check(
    'Goods.goodsUses: Büyük Kışlık Ziyafet yalnız food ve bread için görünür',
    hasFeastUse('food') && hasFeastUse('bread') && otherFoods.every((k) => !hasFeastUse(k)),
    otherFoods.filter(hasFeastUse).join(', ')
  );

  // 3. Han kurulup kilerde yiyecek + peynir + yumurta varken aşçı çeşitli pişirir, sakinler handa yer ve sofra kaydına girer
  sim.give({ wood: 400, stone: 300, food: 80, cowCheese: 40, egg: 40, bread: 10 });
  st.pantry.credit = 0;
  const inn = placeOnMap('inn');
  check('han kuruldu ve mealGroups boş dizi', Boolean(inn && inn.functional && Array.isArray(inn.mealGroups) && inn.mealGroups.length === 0));

  // Doğrudan cook() ile 6 porsiyon pişir → en az 2 besin grubu, mealGroups.length === meals, cookHistory ≤ 6
  sc().behavior.cook(inn, 60);
  const cookedSet = new Set(inn.mealGroups);
  check(
    'aşçı 1 saatte (6 porsiyon) en az 2 farklı besin grubundan pişirir, mealGroups meals ile eşit',
    inn.meals === 6 && inn.mealGroups.length === 6 && cookedSet.size >= 2 && inn.cookHistory.length <= 6,
    `meals=${inn.meals} groups=${JSON.stringify(inn.mealGroups)} hist=${JSON.stringify(inn.cookHistory)}`
  );

  // Gerçek bir oyun günü: sakinler handa yesin, meal:eaten tetiklensin, gün dönümünde state.diet.yesterday dolsun
  let innEaten = 0;
  const offInn = game.events.on('citizen:innMeal', () => { innEaten++; });
  const d0 = st.time.day;
  for (let i = 0; i < 60 && st.time.day < d0 + 1; i++) {
    // kilerde çeşit kalsın, handa da aşçı çalışsın
    if ((st.resources.cowCheese ?? 0) < 10) st.resources.cowCheese = 30;
    if ((st.resources.egg ?? 0) < 10) st.resources.egg = 30;
    if ((st.resources.food ?? 0) < 20) st.resources.food = 60;
    sim.step(225);
  }
  // Ertesi gün de birkaç saat koştur (handa yeme ve aşçı çalışması devam)
  for (let i = 0; i < 8; i++) sim.step(225);
  offInn();
  const variety = Diet.dietVariety(st);
  const yTotal = Object.values(st.diet.yesterday ?? {}).reduce((a, b) => a + b, 0);
  check(
    '1 gün sonra sakinler handa yer; state.diet.yesterday dolu ve dietVariety >= 2',
    innEaten > 0 && yTotal > 0 && variety >= 2 && inn.mealGroups.length === inn.meals,
    `innEaten=${innEaten} variety=${variety} yesterday=${JSON.stringify(st.diet.yesterday)} meals=${inn.meals}/${inn.mealGroups.length}`
  );

  // Mallar penceresi başlığı "Sofra: dün N çeşit"i doğru gösterir
  q('.goods-toggle').click();
  game.render(0);
  const dietHeader = q('.goods-diet')?.textContent ?? '';
  check('Mallar penceresi "Sofra: dün N çeşit" başlığını doğru gösterir', dietHeader === `Sofra: dün ${variety} çeşit`, dietHeader);
  q('.goods-toggle').click();

  // 4. Kaydet / yükle: mealGroups yalnız handa yazılır ve yüklemede korunur; eski kayıtta meals kadar 'grain'
  inn.meals = 4;
  inn.mealGroups = ['grain', 'dairy', 'protein', 'produce'];
  const snap = sc().saves.snapshot();
  const snapInn = snap.buildings.find((b) => b.id === inn.id);
  const nonInnsClean = snap.buildings.filter((b) => b.type !== 'inn').every((b) => !('mealGroups' in b));
  check(
    'kayıtta mealGroups yalnız handa yazılır',
    JSON.stringify(snapInn?.mealGroups) === '["grain","dairy","protein","produce"]' && nonInnsClean,
    JSON.stringify(snapInn?.mealGroups)
  );

  sc().saves.write('main');
  inn.mealGroups = [];
  game.events.emit('ui:load');
  const loadedInn = game.state.buildings.find((b) => b.id === inn.id);
  check(
    'kaydet / yükle sonrası building.mealGroups korunur',
    loadedInn && loadedInn.meals === 4 && JSON.stringify(loadedInn.mealGroups) === '["grain","dairy","protein","produce"]',
    JSON.stringify(loadedInn?.mealGroups)
  );

  // Eski v42 fikstürü yüklenir; han varsa mealGroups.length === meals ve hep 'grain'
  const raw = await (await fetch('/tools/sim/fixtures/save-v42.json')).text();
  localStorage.setItem('lmgame.save.v2', raw);
  game.events.emit('ui:load');
  const oldInns = game.state.buildings.filter((b) => b.type === 'inn');
  const aligned = oldInns.every((b) => Array.isArray(b.mealGroups) && b.mealGroups.length === b.meals && b.mealGroups.every((g) => g === 'grain'));
  check('eski v42 fikstürü açılır ve hanların mealGroups dizisi meals kadar grain ile hizalanır', oldInns.length > 0 && aligned, `${oldInns.length} han: ${oldInns.map((b) => `${b.meals}/${b.mealGroups?.length}`).join(', ')}`);
  sim.step(225);

  // ---- BÖLÜM 2: Seviye koşulları (sofra ve yöresel ihracat) ve rehber ----
  const { TOWN_TIERS } = await import('/src/data/town.js');
  const { ENGINES } = await import('/src/systems/Engines.js');
  const TS = await import('/src/systems/TownStatus.js');
  const GD = await import('/src/data/guide.js');
  const GS = await import('/src/systems/Guide.js');
  const { EXPORT } = await import('/src/data/trade.js');

  // 5. Eski Şehir kaydında seviye düşmez (dietGroups=0, regionalExport=0 olsa bile)
  const loadedCity = game.state;
  const tierBefore = loadedCity.town.tier;
  loadedCity.diet = Diet.emptyDiet(loadedCity.time.day);
  loadedCity.tradePost.exported = {};
  loadedCity.trade.exported = {};
  sc().townLevel.evaluate();
  check('eski Gelişmiş Şehir kaydında sofra/ihracat sıfır olsa da seviye düşmez', tierBefore === 4 && loadedCity.town.tier === 4, `${tierBefore} -> ${loadedCity.town.tier}`);

  // 6. regionalExport hesabı: tradePost + trade toplamı, yalnız yöresel mallar (cloth/bread sayılmaz)
  loadedCity.tradePost.exported = { cowCheese: 8, wine: 2, cloth: 50, bread: 40 }; // 8*9 + 2*14 = 72 + 28 = 100
  loadedCity.trade.exported = { pastirma: 10, agedWine: 3, wood: 200 }; // 10*9 + 3*32 = 90 + 96 = 186
  const wantExp = 8 * EXPORT.values.cowCheese + 2 * EXPORT.values.wine + 10 * EXPORT.values.pastirma + 3 * EXPORT.values.agedWine;
  check(
    'regionalExport: Ticaret İskelesi + Liman yöresel mallarının altın toplamı (yöresel olmayanlar hariç)',
    TS.regionalExport(loadedCity) === wantExp && TS.townMetrics(loadedCity).regionalExport === wantExp,
    `got=${TS.regionalExport(loadedCity)} want=${wantExp}`
  );

  // 7. Koşul metinleri ve Köy / Kasaba / Şehir eşikleri (novicePath açık ve kapalı)
  const checkTiers = (noviceOn) => {
    const prev = ENGINES.novicePath;
    ENGINES.novicePath = noviceOn;
    const village = { ...TOWN_TIERS[1].requires };
    const town = { ...TOWN_TIERS[2].requires };
    const city = { ...TOWN_TIERS[3].requires };
    ENGINES.novicePath = prev;
    return { village, town, city };
  };
  const onT = checkTiers(true);
  const offT = checkTiers(false);
  check(
    'Köy koşulları değişmedi; Kasaba dietGroups=2, Şehir dietGroups=3 ve regionalExport=150 (novicePath açık ve kapalı)',
    onT.village.dietGroups === undefined && offT.village.dietGroups === undefined &&
    onT.village.population === 12 && offT.village.population === 13 &&
    onT.town.dietGroups === 2 && offT.town.dietGroups === 2 &&
    onT.town.buildings === 15 && offT.town.buildings === 17 &&
    onT.city.dietGroups === 3 && offT.city.dietGroups === 3 &&
    onT.city.regionalExport === 150 && offT.city.regionalExport === 150,
    JSON.stringify({ onT, offT })
  );

  const cityChecks = TS.tierChecks(loadedCity, TOWN_TIERS[3], { population: 25, buildings: 28, upgraded: 8, welfare: 75, townHall: 1, dietGroups: 1, regionalExport: 120 });
  const cDiet = cityChecks.find((c) => c.key === 'dietGroups');
  const cExp = cityChecks.find((c) => c.key === 'regionalExport');
  check(
    'tierChecks metinleri: "Sofra çeşidi 1/3" ve "Yöresel ürün ihracatı 120/150 altın"',
    cDiet?.text === 'Sofra çeşidi 1/3' && !cDiet.ok && cExp?.text === 'Yöresel ürün ihracatı 120/150 altın' && !cExp.ok,
    `${cDiet?.text} | ${cExp?.text}`
  );

  // 8. eligibleTier: sofra / ihracat eksikken Kasaba / Şehir'e geçmez, tamamlanınca geçer (novicePath açık ve kapalı)
  const baseTown = { population: 20, buildings: 17, upgraded: 3, welfare: 68, townHall: 0, dietGroups: 1, regionalExport: 0 };
  const baseCity = { population: 25, buildings: 28, upgraded: 8, welfare: 75, townHall: 1, dietGroups: 2, regionalExport: 149 };
  const eligBoth = (noviceOn) => {
    const prev = ENGINES.novicePath;
    ENGINES.novicePath = noviceOn;
    const tBlock = TS.eligibleTier(loadedCity, baseTown);
    const tPass = TS.eligibleTier(loadedCity, { ...baseTown, dietGroups: 2 });
    const cBlockDiet = TS.eligibleTier(loadedCity, { ...baseCity, dietGroups: 2, regionalExport: 150 });
    const cBlockExp = TS.eligibleTier(loadedCity, { ...baseCity, dietGroups: 3, regionalExport: 149 });
    const cPass = TS.eligibleTier(loadedCity, { ...baseCity, dietGroups: 3, regionalExport: 150 });
    ENGINES.novicePath = prev;
    return [tBlock, tPass, cBlockDiet, cBlockExp, cPass];
  };
  const eOn = eligBoth(true);
  const eOff = eligBoth(false);
  check(
    'eligibleTier: dietGroups / regionalExport eksikken engeller, tamamlanınca Kasaba (3) ve Şehir (4) açılır',
    eOn.join(',') === '2,3,3,3,4' && eOff.join(',') === '2,3,3,3,4',
    `on=${eOn.join(',')} off=${eOff.join(',')}`
  );

  // 9. Hedefler penceresi ve HUD ipucu yeni koşulları gösterir (Köy -> Kasaba ve Kasaba -> Şehir)
  loadedCity.town.tier = 2;
  loadedCity.diet = Diet.emptyDiet(loadedCity.time.day);
  loadedCity.diet.yesterday = { grain: 5 };
  game.ui.render();
  const hudTitle2 = q('.hud-town-name')?.title ?? '';
  q('.goals-toggle')?.click();
  game.ui.render();
  const dietRow = q('.tier-check[data-check="dietGroups"]');
  check(
    'Köy kaydında Hedefler penceresi ve HUD ipucu "Sofra çeşidi 1/2" koşulunu gösterir',
    /Sofra çeşidi 1\/2/.test(hudTitle2) && Boolean(dietRow && /Sofra çeşidi 1\/2/.test(dietRow.textContent)),
    `${dietRow?.textContent} | hud=${hudTitle2.split('\n').find((l) => /Sofra/.test(l))}`
  );

  loadedCity.town.tier = 3;
  loadedCity.tradePost.exported = { cowCheese: 10 }; // 90 altın
  loadedCity.trade.exported = {};
  await new Promise((r) => setTimeout(r, 650)); // Hud (500 ms) ve MilestonePanel (600 ms) yenileme aralığı
  game.ui.render();
  const hudTitle3 = q('.hud-town-name')?.title ?? '';
  const expRow = q('.tier-check[data-check="regionalExport"]');
  check(
    'Kasaba kaydında Hedefler penceresi ve HUD ipucu "Yöresel ürün ihracatı 90/150 altın" koşulunu gösterir',
    /Yöresel ürün ihracatı 90\/150 altın/.test(hudTitle3) && Boolean(expRow && /Yöresel ürün ihracatı 90\/150 altın/.test(expRow.textContent)),
    `${expRow?.textContent} | hud=${hudTitle3.split('\n').find((l) => /Yöresel/.test(l))}`
  );
  q('.goals-toggle')?.click();

  // 10. Rehber kartları: townDiet ve cityExport doğru koşulda çıkar ve tamamlanır
  check(
    'rehber tablo sürümü 10 (44), townDiet ve cityExport adımları tanımlı',
    GD.GUIDE_TABLE_VERSION === 10 && GD.GUIDE_STEPS.some((s) => s.id === 'townDiet' && /Tavuk Kümesi/.test(s.text) && /chickenCoop/.test(s.target)) && GD.GUIDE_STEPS.some((s) => s.id === 'cityExport' && /Ticaret İskelesi/.test(s.text) && /Büyük Ticaret Limanı/.test(s.text)),
    `v=${GD.GUIDE_TABLE_VERSION}`
  );

  // loadedCity (save-v42): 30+ sakin, 30+ yapı, 8+ yükseltilmiş, refah yüksek, belediye var -> sadece dietGroups / regionalExport eksik durumunu sına
  loadedCity.town.welfare = 85;
  loadedCity.town.tier = 2;
  loadedCity.diet = { day: loadedCity.time.day, today: {}, yesterday: { grain: 4 } };
  const allDoneExcept = (keep) => ({ done: GD.GUIDE_STEPS.map((s) => s.id).filter((id) => id !== keep), off: false });
  const tdShow = GS.CONDITIONS.townDiet.when({ state: loadedCity, facts: {}, guide: allDoneExcept('townDiet') });
  const tdStep = GS.currentStep(loadedCity, allDoneExcept('townDiet'), {});
  loadedCity.diet.yesterday = { grain: 4, protein: 2 };
  const tdHide = GS.CONDITIONS.townDiet.when({ state: loadedCity, facts: {}, guide: allDoneExcept('townDiet') });
  const tdDone = GS.CONDITIONS.townDiet.done({ state: loadedCity, facts: {}, guide: allDoneExcept('townDiet') });
  check(
    'rehber townDiet: Kasaba öteki koşulları tamam ama sofra < 2 iken görünür, sofra >= 2 olunca biter',
    tdShow && tdStep?.id === 'townDiet' && !tdHide && tdDone,
    JSON.stringify({ tdShow, id: tdStep?.id, tdHide, tdDone })
  );

  loadedCity.town.tier = 3;
  loadedCity.diet.yesterday = { grain: 4, protein: 2, dairy: 2 };
  loadedCity.tradePost.exported = { cowCheese: 5 }; // 45 < 150
  loadedCity.trade.exported = {};
  const ceShow = GS.CONDITIONS.cityExport.when({ state: loadedCity, facts: {}, guide: allDoneExcept('cityExport') });
  const ceStep = GS.currentStep(loadedCity, allDoneExcept('cityExport'), {});
  loadedCity.tradePost.exported = { cowCheese: 20 }; // 180 >= 150
  const ceHide = GS.CONDITIONS.cityExport.when({ state: loadedCity, facts: {}, guide: allDoneExcept('cityExport') });
  const ceDone = GS.CONDITIONS.cityExport.done({ state: loadedCity, facts: {}, guide: allDoneExcept('cityExport') });
  check(
    'rehber cityExport: Şehir öteki koşulları tamam ama yöresel ihracat < 150 iken görünür, >= 150 olunca biter',
    ceShow && ceStep?.id === 'cityExport' && !ceHide && ceDone,
    JSON.stringify({ ceShow, id: ceStep?.id, ceHide, ceDone })
  );

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
