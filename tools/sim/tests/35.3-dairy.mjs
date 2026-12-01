// Aşama 35.3 testleri: İnek Ahırı, Mandıra (tarif seçimi), genel bozulma kuralı (eşdeğerlik + süt bozulması),
// otlak verimi, mevsimlik yem, sofra önceliği, ilk Yöresel Talep ve kayıt.
// Kullanım: node tools/sim/tests/35.3-dairy.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 35.3
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const { RESOURCES } = await import('/src/data/resources.js');
  const { BUILDINGS } = await import('/src/data/buildings.js');
  const { SPOILAGE } = await import('/src/data/crops.js');
  const { getSeason } = await import('/src/data/seasons.js');
  const { isRainActive } = await import('/src/data/weather.js');
  const { EXPORT } = await import('/src/data/trade.js');
  const { CONTRACTS, CONTRACT_MIN_PREMIUM } = await import('/src/data/tradePost.js');
  const Granary = await import('/src/systems/Granary.js');
  const Recipes = await import('/src/systems/Recipes.js');
  const TP = await import('/src/systems/TradePost.js');
  const { herdLines } = await import('/src/ui/components/herdCards.js');
  const { Building } = await import('/src/entities/Building.js');

  const sc = () => game.scenes.current;
  const st = game.state;
  const q = (sel) => document.querySelector(sel);
  const qa = (sel) => [...document.querySelectorAll(sel)];
  const dayOf = (key) => {
    let d = st.time.day;
    while (getSeason(d).key !== key) d++;
    return d;
  };
  const stepHours = (n, each = null) => {
    for (let i = 0; i < n; i++) {
      each?.();
      sim.step(225);
    }
  };

  // ---- 1. Bozulma eşdeğerliği (eski formül birebir kopya)
  const oldSpoilageAt = (hasSilo, key, stock, hours = 1) => {
    if (hasSilo || !SPOILAGE.keys.includes(key)) return 0;
    const excess = (stock ?? 0) - SPOILAGE.safeStock;
    return excess > 0 ? excess * SPOILAGE.perHour * hours : 0;
  };
  const oldSpoilWeather = (weather, day) => isRainActive(weather) || getSeason(day).key === 'winter';

  const summerDay = dayOf('summer');
  const winterDay = dayOf('winter');
  const savedDay = st.time.day;
  const savedWeather = { ...st.weather };
  const savedCap = st.granaryCapacity;
  const savedRes = { ...st.resources };
  const savedGranary = JSON.parse(JSON.stringify(st.granary));

  let eqCases = 0;
  const eqBad = [];
  for (const hasSilo of [false, true]) {
    for (const rainy of [false, true]) {
      for (const day of [summerDay, winterDay]) {
        for (const stock of [0, 50, 80, 81, 150, 200]) {
          st.granaryCapacity = hasSilo ? 150 : 0;
          st.weather.type = rainy ? 'rainy' : 'sunny';
          st.weather.rain = rainy ? 1 : 0;
          st.time.day = day;
          for (const key of ['food', 'flax', 'hops']) {
            eqCases++;
            st.resources[key] = stock;
            const want = oldSpoilageAt(hasSilo, key, stock, 1);
            const got = Granary.spoilageAt(st, key, 1);
            const wantDamp = oldSpoilWeather(st.weather, day);
            const gotDamp = sc().granary.spoilWeather();
            if (Math.abs(want - got) > 1e-12 || wantDamp !== gotDamp) {
              eqBad.push(`${key} s=${hasSilo} r=${rainy} d=${day} n=${stock}: want=${want} got=${got}`);
            }
            // Gerçek spoil(10) deneyi (tam birim eşdeğerliği)
            st.granary.buffers = {};
            st.granary.spoiled = {};
            st.resources.milk = 0;
            st.resources.goatMilk = 0;
            for (const k of ['food', 'flax', 'hops']) st.resources[k] = k === key ? stock : 0;
            const lost = sc().granary.spoil(10);
            const wantLost = wantDamp ? Math.min(Math.floor(oldSpoilageAt(hasSilo, key, stock, 10)), stock) : 0;
            const gotLost = lost[key] ?? 0;
            if (wantLost !== gotLost) eqBad.push(`spoil10 ${key} s=${hasSilo} r=${rainy} n=${stock}: want=${wantLost} got=${gotLost}`);
          }
        }
      }
    }
  }
  check(`mahsul bozulması eski formülle birebir aynı (${eqCases} durum)`, !eqBad.length && eqCases === 144, eqBad.slice(0, 3).join(' | '));

  // ---- 2. Süt bozulması ve peynirin bozulmaması
  const toasts = [];
  const offToast = game.events.on('toast', (t) => toasts.push(t));
  st.granaryCapacity = 150; // silo var!
  st.weather.type = 'sunny';
  st.weather.rain = 0;
  st.time.day = summerDay;
  sc().granary.noticeDays = {};
  st.granary.buffers = {};
  st.granary.spoiled = {};
  st.resources.milk = 40;
  st.resources.goatMilk = 15;
  st.resources.cowCheese = 50;
  st.resources.goatCheese = 50;
  const rate1h = Granary.spoilageAt(st, 'milk', 1);
  check('silo varken ve kuru yazda 40 sütün 1 saatlik bozulması ≈ (40-15)×0,03 = 0,75', Math.abs(rate1h - 0.75) < 1e-9, String(rate1h));
  // 10 saat boyunca saatlik simüle et ve beklenenle karşılaştır
  let simStock = 40;
  let simBuf = 0;
  let simTotal = 0;
  for (let h = 0; h < 10; h++) {
    simBuf += Math.max(0, simStock - 15) * 0.03;
    const w = Math.floor(simBuf);
    simBuf -= w;
    simStock -= w;
    simTotal += w;
    sc().granary.spoil(1);
  }
  const milkLost = 40 - st.resources.milk;
  const dairyToasts = toasts.filter((t) => /Süt ekşiyor/.test(t.text));
  check('10 saatte küsuratlar birikerek beklenen kadar süt ekşir (±1); bildirim süt metniyle günde bir kez', Math.abs(milkLost - simTotal) <= 1 && milkLost >= 5 && dairyToasts.length === 1, `bozulan ${milkLost} (beklenen ${simTotal}), bildirim ${dairyToasts.length}: ${dairyToasts[0]?.text ?? ''}`);
  check('15 ve altı süt bozulmaz; peynir hiç bozulmaz', st.resources.goatMilk === 15 && st.resources.cowCheese === 50 && st.resources.goatCheese === 50 && Granary.spoilageAt(st, 'cowCheese', 24) === 0 && Granary.spoilageAt(st, 'goatCheese', 24) === 0);
  offToast();

  // Durumu geri al
  st.time.day = savedDay;
  Object.assign(st.weather, savedWeather);
  st.granaryCapacity = savedCap;
  Object.assign(st.resources, savedRes);
  st.granary = savedGranary;

  // ---- 3. İnek Ahırı: seviye kilidi, kurulum, üretim, mevsimlik yem, otlak verimi, biyom
  sim.give({ wood: 999, stone: 999, food: 300, gold: 999 });
  const cons = sc().construction;
  const map = sc().world.map;
  const firstReason = (type) => {
    const { x0, y0, x1, y1 } = map.openBounds;
    for (let y = y0; y < y1 - 3; y++) {
      for (let x = x0; x < x1 - 4; x++) {
        const r = cons.checkPlacement(type, x, y);
        if (r.reason) return r.reason;
      }
    }
    return '';
  };
  const cowLock = firstReason('cowBarn');
  check("İnek Ahırı Mezra'da kilitli (Köy seviyesine ulaşınca açılır)", /Köy seviyesine ulaşınca açılır/.test(cowLock), cowLock);
  st.town.tier = 2;

  // Bereketli Toprak üzerinde biyom bonusu 1,25
  const { biomeBonus } = await import('/src/systems/StructureSystem.js');
  let meadowSpot = null;
  {
    const { x0, y0, x1, y1 } = map.openBounds;
    for (let y = y0; y < y1 - 3 && !meadowSpot; y++) {
      for (let x = x0; x < x1 - 4 && !meadowSpot; x++) {
        if (Math.abs(biomeBonus(map, 'cowBarn', x, y) - 0.25) < 1e-9 && cons.checkPlacement('cowBarn', x, y).ok) meadowSpot = { x, y };
      }
    }
  }
  const barn = meadowSpot ? (() => {
    const r = cons.placeSite('cowBarn', meadowSpot.x, meadowSpot.y);
    if (!r.ok) return null;
    const j = sc().jobs.jobs.find((x) => x.buildingId === r.building.id);
    if (j) sc().jobs.cancel(j);
    cons.complete(r.building);
    return r.building;
  })() : sim.place('cowBarn');
  check("İnek Ahırı Köy'de kurulur", Boolean(barn && barn.functional));

  // Yazın süt üretimi ve yem tüketimi
  st.time.day = dayOf('summer');
  st.weather.type = 'sunny';
  st.weather.rain = 0;
  sim.step(5);
  const biomeOk = meadowSpot ? Math.abs((barn.factors?.biome ?? 0) - 1.25) < 1e-9 : Math.abs(BUILDINGS.cowBarn.production.needsPasture.ideal - 24) === 0;
  if (meadowSpot) check("Bereketli Toprak'ta İnek Ahırı biyom bonusu 1,25", biomeOk, JSON.stringify(barn.factors));
  else {
    // Haritada 4x3 tam meadow alanı yoksa sentetik olarak 4x3 meadow karosu ile doğrula
    const savedTiles = [];
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 4; dx++) {
      savedTiles.push([barn.tileX + dx, barn.tileY + dy, map.get(barn.tileX + dx, barn.tileY + dy)]);
      map.set(barn.tileX + dx, barn.tileY + dy, 'meadow');
    }
    sim.step(5);
    const bFactor = barn.factors?.biome ?? 0;
    for (const [x, y, t] of savedTiles) map.set(x, y, t);
    check("Bereketli Toprak'ta İnek Ahırı biyom bonusu 1,25", Math.abs(bFactor - 1.25) < 1e-9, String(bFactor));
  }

  let summerFeed = 0;
  const herdSys = sc().herds;
  const origFeed = herdSys.feed.bind(herdSys);
  herdSys.feed = (b, u) => {
    const f = st.resources.food;
    const r = origFeed(b, u);
    if (b === barn) summerFeed += f - st.resources.food;
    return r;
  };
  barn.feedCredit = 0;
  const milk0 = st.stats.goods.milk ?? 0;
  stepHours(14, () => sim.give({ food: Math.max(st.resources.food, 250) }));
  const summerMilk = (st.stats.goods.milk ?? 0) - milk0;
  check('yazın İnek Ahırı süt üretir ve yem harcar (süt × 0,25 ± 1)', summerMilk > 0 && Math.abs(summerFeed - summerMilk * 0.25) <= 1, `${summerMilk} süt, ${summerFeed} yem`);

  // Kışın yem iki kat
  st.time.day = dayOf('winter');
  barn.feedCredit = 0;
  let winterFeed = 0;
  herdSys.feed = (b, u) => {
    const f = st.resources.food;
    const r = origFeed(b, u);
    if (b === barn) winterFeed += f - st.resources.food;
    return r;
  };
  const milk1 = st.stats.goods.milk ?? 0;
  stepHours(16, () => sim.give({ food: Math.max(st.resources.food, 250) }));
  const winterMilk = (st.stats.goods.milk ?? 0) - milk1;
  herdSys.feed = origFeed;
  const winterFeedLine = herdLines(barn, st).find((l) => /Yem:/.test(l)) ?? '';
  check('kışın aynı süt için yem iki kat (süt × 0,5 ± 1) ve panelde "kışın iki kat"', winterMilk > 0 && Math.abs(winterFeed - winterMilk * 0.5) <= 1 && /kışın iki kat/.test(winterFeedLine), `${winterMilk} süt, ${winterFeed} yem | ${winterFeedLine}`);

  // Otlak sıkışınca çarpan < 1 ve verim düşer
  st.time.day = dayOf('summer');
  sim.step(5);
  const openPastureFactor = barn.factors.pasture;
  const openEff = barn.efficiency;
  const cx = barn.tileX + 2;
  const cy = barn.tileY + 1;
  const origGround = [];
  for (let y = cy - 4; y <= cy + 4; y++) {
    for (let x = cx - 4; x <= cx + 4; x++) {
      if (map.getOccupant(x, y) === 0 && !map.getObject(x, y) && (map.get(x, y) === 'grass' || map.get(x, y) === 'meadow')) {
        origGround.push([x, y, map.get(x, y)]);
        if (origGround.length > 10) map.set(x, y, 'cobble'); // yalnız 10 otlak karosu bırak (< ideal 24)
      }
    }
  }
  sc().world.refreshStaticData();
  sim.step(5);
  const crowdedFactor = barn.factors.pasture;
  const crowdedEff = barn.efficiency;
  // Panelde "Çevredeki otlak" satırı görünür
  game.events.emit('ui:selectBuilding', barn.id);
  game.render(0);
  const barnPanelText = q('.building-panel')?.textContent ?? '';
  check('otlak azalınca pasture çarpanı < 1 (≥ 0,4) ve verim düşer; panelde "Çevredeki otlak" yazar', crowdedFactor < openPastureFactor && crowdedFactor >= 0.4 && crowdedEff < openEff && /Çevredeki otlak:/.test(barnPanelText), `açık ${openPastureFactor.toFixed(2)} -> sıkışık ${crowdedFactor.toFixed(2)}`);
  for (const [x, y, g] of origGround) map.set(x, y, g);
  sc().world.refreshStaticData();
  sim.step(5);

  // ---- 4. Mandıra ve tarif seçimi
  const dairy = sim.place('dairy');
  check("Mandıra kurulur ve varsayılan tarifi 'auto'", Boolean(dairy && dairy.functional && dairy.recipe === 'auto'), String(dairy?.recipe));

  // Yalnız keçi sütü varken otomatik keçi peyniri seçer ve üretir
  st.resources.milk = 0;
  st.resources.goatMilk = 20;
  st.resources.cowCheese = 0;
  st.resources.goatCheese = 0;
  sim.step(5);
  const autoGoat = Recipes.activeRecipe(dairy, st.resources);
  // İşleme: 1 saatlik çalışma (2 peynir / saat -> 60 dk çalışmada 2 keçi peyniri)
  dairy.productionBuffer = 0;
  sc().behavior.process(dairy, 60);
  check('yalnız keçi sütü varken otomatik keçi peyniri seçer ve yapar', autoGoat === 'goatCheese' && st.resources.goatCheese >= 2 && st.resources.cowCheese === 0, `aktif ${autoGoat}, keçi peyniri ${st.resources.goatCheese}`);

  // İkisi de varken stoğu çok olanı seçer
  st.resources.milk = 30;
  st.resources.goatMilk = 12;
  const pickCow = Recipes.activeRecipe(dairy, st.resources);
  st.resources.milk = 9;
  st.resources.goatMilk = 24;
  const pickGoat = Recipes.activeRecipe(dairy, st.resources);
  check("otomatik tarif ikisi de varken stoğu çok olanı seçer", pickCow === 'cowCheese' && pickGoat === 'goatCheese', `${pickCow} / ${pickGoat}`);

  // ui:setRecipe ile İnek Peyniri seçilince yalnız inek sütü harcanır; geçersiz tarif reddedilir
  let changedEv = null;
  const offRec = game.events.on('recipe:changed', (p) => { changedEv = p; });
  game.events.emit('ui:setRecipe', { buildingId: dairy.id, recipe: 'cowCheese' });
  const afterValid = dairy.recipe;
  game.events.emit('ui:setRecipe', { buildingId: dairy.id, recipe: 'invalidCheese' });
  const afterInvalid = dairy.recipe;
  offRec();
  st.resources.milk = 12;
  st.resources.goatMilk = 30; // daha çok olsa bile İnek Peyniri seçili!
  const goatBefore = st.resources.goatMilk;
  const cowBefore = st.resources.cowCheese;
  dairy.productionBuffer = 0;
  sc().behavior.process(dairy, 60);
  check("ui:setRecipe ile İnek Peyniri seçilince yalnız inek sütü harcanır; geçersiz tarif reddedilir", afterValid === 'cowCheese' && afterInvalid === 'cowCheese' && changedEv?.recipe === 'cowCheese' && st.resources.goatMilk === goatBefore && st.resources.cowCheese > cowBefore, `tarif ${afterValid}/${afterInvalid}, keçi sütü ${goatBefore}->${st.resources.goatMilk}, inek peyniri ${cowBefore}->${st.resources.cowCheese}`);

  // Panelde tarif kutusu (Otomatik / İnek Peyniri / Keçi Peyniri)
  game.events.emit('ui:selectBuilding', dairy.id);
  game.render(0);
  const recipeBtns = qa('.recipe-mode').map((b) => [b.dataset.recipe, b.classList.contains('is-active')]);
  const panelNow = q('.building-recipes')?.textContent ?? '';
  check('Mandıra panelinde tarif düğmeleri, aktif işareti ve "Şimdi:" özeti var', recipeBtns.length === 3 && recipeBtns.some(([k, a]) => k === 'cowCheese' && a) && /Şimdi: İnek Peyniri/.test(panelNow), `${JSON.stringify(recipeBtns)} | ${panelNow}`);
  game.events.emit('ui:selectBuilding', null);

  // Değirmen (tarifsiz) eskisi gibi: 1 yiyecek -> 1 ekmek
  const garden = st.buildings.find((b) => b.type === 'garden' && b.functional) ?? sim.place('garden');
  const mill = sim.place('mill');
  st.resources.food = 50;
  st.resources.bread = 0;
  mill.productionBuffer = 0;
  sc().behavior.process(mill, 30); // perHour 4 -> 30 dk = 2 ekmek
  check('değirmen (tarifsiz) aynı davranır: recipe null, 1 yiyecek → 1 ekmek', mill && mill.recipe === null && st.resources.bread === 2 && st.resources.food === 48, `ekmek ${st.resources.bread}, yiyecek ${st.resources.food}`);

  // ---- 5. Sofra: peynir süt grubunu seçer ve grup içinde sütten önce gelir
  const eco = sc().economy;
  st.resources.food = 40;
  st.resources.bread = 0;
  st.resources.milk = 20;
  st.resources.goatMilk = 20;
  st.resources.cowCheese = 10;
  st.resources.goatCheese = 0;
  st.resources.egg = 0;
  st.pantry.credit = 0;
  const meal = eco.consumeFood(3, { history: ['grain', 'grain', 'grain'] });
  check('sofrada tahıl geçmişli sakin süt grubundan yer ve yüksek değerli peynir sütten önce gelir', meal.ok && JSON.stringify(meal.groups) === '["dairy"]' && st.resources.cowCheese === 9 && st.resources.milk === 20 && st.resources.food === 40, `${JSON.stringify(meal.groups)} peynir=${st.resources.cowCheese} süt=${st.resources.milk}`);

  // ---- 6. Yöresel Talep
  st.stats.goods.cowCheese = 0;
  st.stats.goods.goatCheese = 0;
  const beforeCheese = TP.contractsFor(0, st);
  st.stats.goods.cowCheese = 1;
  const afterCheese = TP.contractsFor(1, st);
  const cowPrem = CONTRACTS.cowCheese.gold / (CONTRACTS.cowCheese.qty * EXPORT.values.cowCheese);
  const goatPrem = CONTRACTS.goatCheese.gold / (CONTRACTS.goatCheese.qty * EXPORT.values.goatCheese);
  check('hiç peynir yokken gemi 3 talep; peynir üretilince 4. talep peynir; primler ≥ 1,4', beforeCheese.length === 3 && afterCheese.length === 4 && afterCheese[3].resource === 'cowCheese' && cowPrem >= CONTRACT_MIN_PREMIUM && goatPrem >= CONTRACT_MIN_PREMIUM, `önce ${beforeCheese.length}, sonra ${afterCheese.map((c) => c.resource).join(',')}, primler ${cowPrem.toFixed(2)}/${goatPrem.toFixed(2)}`);

  // ---- 7. Sürü: 3 inek, ilkbaharda 1 buzağı, gece uyuyor, çizim hatasız
  st.time.day = dayOf('spring');
  sim.step(10);
  check('İnek Ahırı: 3 inek, ilkbaharda 1 buzağı', barn.flock?.animals.length === 3 && barn.flock.young.length === 1, `${barn.flock?.animals.length}/${barn.flock?.young.length}`);
  for (let i = 0; i < 30 && st.time.hour !== 23; i++) sim.step(225);
  sim.step(60);
  check('gece 23:00 inekler uyuyor', st.time.hour === 23 && barn.flock.sleepers().length > 0, `saat ${st.time.hour}, uyuyan ${barn.flock.sleepers().length}`);
  let drawOk = true;
  try {
    for (const b of [barn, dairy]) {
      sc().camera.centerOn(b.x + b.width / 2, b.y + b.height / 2, 1280, 800);
      game.render(0);
    }
    for (let i = 0; i < 30 && st.time.hour !== 10; i++) sim.step(225);
    for (const b of [barn, dairy]) {
      sc().camera.centerOn(b.x + b.width / 2, b.y + b.height / 2, 1280, 800);
      game.render(0);
    }
  } catch (e) {
    drawOk = String(e);
  }
  check('İnek Ahırı ve Mandıra gece ve gündüz ekrana alınıp hatasız çiziliyor', drawOk === true, String(drawOk));

  // ---- 8. Mallar penceresi: süt bozulma satırı ve Mandıra tarif kaynak satırları
  q('.goods-toggle').click();
  game.render(0);
  q('.goods-card[data-resource="milk"]')?.click();
  game.render(0);
  const milkDetail = q('.goods-detail')?.textContent ?? '';
  check('Mallar penceresi: İnek Sütü Hayvansal altında ve bozulma satırı görünür', q('.goods-card[data-resource="milk"]')?.closest('.goods-category')?.dataset.category === 'animal' && /Bekledikçe ekşir: kilerde 15'i aşan sütün saatte %3'ü bozulur/.test(milkDetail), milkDetail.slice(0, 300));
  q('.goods-card[data-resource="cowCheese"]')?.click();
  game.render(0);
  const cowCheeseDetail = q('.goods-detail')?.textContent ?? '';
  check('Mallar penceresi: İnek Peyniri Gıda altında ve "3 İnek Sütü → 1 İnek Peyniri" yazar', q('.goods-card[data-resource="cowCheese"]')?.closest('.goods-category')?.dataset.category === 'food' && /3 İnek Sütü → 1 İnek Peyniri/.test(cowCheeseDetail), cowCheeseDetail.slice(0, 300));
  q('.goods-card[data-resource="goatCheese"]')?.click();
  game.render(0);
  const goatCheeseDetail = q('.goods-detail')?.textContent ?? '';
  check('Mallar penceresi: Keçi Peyniri kaynak satırında "3 Keçi Sütü → 1 Keçi Peyniri" yazar', /3 Keçi Sütü → 1 Keçi Peyniri/.test(goatCheeseDetail), goatCheeseDetail.slice(0, 300));
  q('.goods-toggle').click();

  // ---- 9. Kayıt: Mandıra tarifi korunur; eski fikstür çökmeden açılır
  game.events.emit('ui:setRecipe', { buildingId: dairy.id, recipe: 'goatCheese' });
  const snap = sc().saves.snapshot();
  const snapDairy = snap.buildings.find((b) => b.id === dairy.id);
  const snapMill = snap.buildings.find((b) => b.id === mill.id);
  sc().saves.write('main');
  game.events.emit('ui:load');
  sim.step(10);
  const loadedDairy = game.state.buildings.find((b) => b.type === 'dairy');
  check('kayıt: Mandıra tarifi (goatCheese) kaydedilip yüklenince korunur; tarifsiz yapıda recipe alanı yazılmaz', snapDairy?.recipe === 'goatCheese' && !('recipe' in snapMill) && loadedDairy?.recipe === 'goatCheese', `${snapDairy?.recipe} -> ${loadedDairy?.recipe}`);

  const legacyDairy = new Building({ id: 9999, type: 'dairy', tileX: 0, tileY: 0 });
  const raw = await (await fetch('/tools/sim/fixtures/save-v42-asama34.1.json')).text();
  localStorage.setItem('lmgame.save.v2', raw);
  game.events.emit('ui:load');
  sim.step(225);
  check('eski kayıt (v42 fikstürü) çökmeden açılır; tarifsiz Mandıra nesnesi otomatik başlar', game.state.characters.length > 0 && game.state.resources.milk === 0 && game.state.resources.cowCheese === 0 && game.state.resources.goatCheese === 0 && legacyDairy.recipe === 'auto', `${game.state.characters.length} sakin, legacyDairy=${legacyDairy.recipe}`);

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
