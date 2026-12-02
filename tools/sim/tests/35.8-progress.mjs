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

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
