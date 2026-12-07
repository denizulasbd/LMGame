// Aşama 35.7 testleri: sonbaharda et (mevsimlik yan ürün), et bozulması, Kasap ve Tütsühane, pastırma, Yöresel Talep,
// kayıt uyumluluğu, çizim ve metinler.
// Kullanım: node tools/sim/tests/35.7-butcher.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 35.7
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const { RESOURCES } = await import('/src/data/resources.js');
  const { BUILDINGS, BUILD_MENU } = await import('/src/data/buildings.js');
  const { HERD_TEXT } = await import('/src/data/herds.js');
  const { SPOIL_NOTICES } = await import('/src/data/crops.js');
  const { EXPORT, TRADE_OFFERS } = await import('/src/data/trade.js');
  const { CONTRACTS, CONTRACT_MIN_PREMIUM } = await import('/src/data/tradePost.js');
  const { getSeason } = await import('/src/data/seasons.js');
  const { CONFIG } = await import('/src/config.js');
  const { getStructureSprite } = await import('/src/art/sprites/index.js');
  const { getIconDataURL, getCarrySprite } = await import('/src/art/ui/index.js');
  const Diet = await import('/src/systems/Diet.js');
  const Granary = await import('/src/systems/Granary.js');
  const TP = await import('/src/systems/TradePost.js');
  const { herdLines } = await import('/src/ui/components/herdCards.js');
  const sc = () => game.scenes.current;
  const st = game.state;
  const q = (sel) => document.querySelector(sel);

  const dayOf = (key, from = st.time.day) => {
    let d = from;
    while (getSeason(d).key !== key) d++;
    return d;
  };
  const stepHours = (n, each = null) => {
    for (let i = 0; i < n; i++) {
      each?.();
      sim.step(225);
    }
  };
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

  // Bildirim dinleyicisi (sonbaharın ilk eti ve et bozulması için)
  const toasts = [];
  game.events.on('toast', (t) => toasts.push(t));

  // ---- 1. Kasap Mezra'da kilitli, Köy'de kurulur
  sim.give({ wood: 999, stone: 999, food: 400, barley: 400, gold: 999 });
  {
    const { x0, y0, x1, y1 } = sc().world.map.openBounds;
    let lockedReason = '';
    for (let y = y0; y < y1 - 2 && !lockedReason; y++) {
      for (let x = x0; x < x1 - 3 && !lockedReason; x++) {
        const r = sc().construction.checkPlacement('butcher', x, y);
        if (!r.ok && /Köy/.test(r.reason ?? '')) lockedReason = r.reason;
      }
    }
    check("Kasap ve Tütsühane Mezra'da kilitli, BUILD_MENU'de Mandıra'nın ardından", (st.town?.tier ?? 1) === 1 && /Köy/.test(lockedReason) && BUILD_MENU.indexOf('butcher') === BUILD_MENU.indexOf('dairy') + 1, lockedReason);
  }

  st.town.tier = 2;
  const butcher = placeOnMap('butcher');
  check("Kasap ve Tütsühane Köy'de kurulur (3x2, 1 işçi)", Boolean(butcher && butcher.functional && BUILDINGS.butcher.size.w === 3 && BUILDINGS.butcher.size.h === 2 && BUILDINGS.butcher.workers === 1));

  // ---- 2. Yaz: İnek Ahırı, Keçi Ağılı, Koyun Ağılı çalışırken et üretmez; koyunun yiyeceği ve madenin taşı eskisi gibi
  st.time.day = dayOf('summer');
  st.time.hour = 9;
  const barn = placeOnMap('cowBarn');
  const goatPen = placeOnMap('goatPen');
  const sheepFarm = placeOnMap('sheepFarm');
  const ironMine = placeOnMap('ironMine');
  sim.step(10);
  check('İnek Ahırı, Keçi Ağılı, Koyun Ağılı ve Demir Madeni kuruldu', Boolean(barn && goatPen && sheepFarm && ironMine));

  const worker = st.characters.find((c) => !c.role && !c.isChild);
  const runWorkHours = (building, hours) => {
    const startMain = building.producedToday;
    const startMeat = building.extraTodayBy?.meat ?? 0;
    const startExtraFood = building.extraTodayBy?.food ?? 0;
    const startExtraStone = building.extraTodayBy?.stone ?? 0;
    for (let i = 0; i < hours; i++) {
      worker.needs.energy = 100;
      worker.needs.fun = 100;
      worker.needs.hunger = 100;
      st.resources.barley = Math.max(st.resources.barley, 80);
      st.resources.food = 50;
      st.resources.meat = Math.min(st.resources.meat, 10);
      st.resources.stone = Math.min(st.resources.stone, 40);
      st.resources.wood = Math.min(st.resources.wood, 60);
      st.resources.wool = Math.min(st.resources.wool, 20);
      st.resources.iron = Math.min(st.resources.iron, 20);
      st.resources.milk = Math.min(st.resources.milk, 20);
      st.resources.goatMilk = Math.min(st.resources.goatMilk, 20);
      sc().behavior.performWork(worker, { activity: building.definition.workActivity, workBuildingId: building.id }, 60);
    }
    return {
      main: building.producedToday - startMain,
      meat: (building.extraTodayBy?.meat ?? 0) - startMeat,
      extraFood: (building.extraTodayBy?.food ?? 0) - startExtraFood,
      extraStone: (building.extraTodayBy?.stone ?? 0) - startExtraStone,
    };
  };

  // Yazın 10 saatlik çalışma: üç hayvancılık yapısından 0 et (ve küsurat birikmez), koyundan yiyecek ve madenden taş gelir
  const sumBarn = runWorkHours(barn, 10);
  const sumGoat = runWorkHours(goatPen, 10);
  const sumSheep = runWorkHours(sheepFarm, 10);
  const sumMine = runWorkHours(ironMine, 10);
  check(
    'yazın İnek Ahırı, Keçi Ağılı ve Koyun Ağılı et üretmez, küsurat birikmez',
    sumBarn.meat === 0 && sumGoat.meat === 0 && sumSheep.meat === 0 &&
    !(barn.extraBuffers?.meat > 0) && !(goatPen.extraBuffers?.meat > 0) && !(sheepFarm.extraBuffers?.meat > 0) &&
    (st.stats.goods.meat ?? 0) === 0,
    JSON.stringify({ sumBarn, sumGoat, sumSheep, buffers: [barn.extraBuffers?.meat, goatPen.extraBuffers?.meat, sheepFarm.extraBuffers?.meat] })
  );
  check(
    'yazın koyunun yiyeceği ve madenin taşı mevsimsiz yan ürün olarak eskisi gibi üretilir',
    sumSheep.extraFood > 0 && sumMine.extraStone > 0 &&
    Math.abs(sumSheep.extraFood - (sumSheep.main / 2) * 1) <= 1 &&
    Math.abs(sumMine.extraStone - (sumMine.main / 1.5) * 1) <= 1,
    `koyun yün=${sumSheep.main} yiyecek=${sumSheep.extraFood}, maden demir=${sumMine.main} taş=${sumMine.extraStone}`
  );
  check('yazın hayvancılık panelinde sonbahar et satırı görünmez', !herdLines(barn, st).some((l) => /kesil/.test(l)));

  // ---- 3. Sonbahar: üç yapı et üretir (saatlik oranla ±1); yılın ilk etinde bildirim + günlük tek kez
  st.time.day = dayOf('autumn');
  st.time.hour = 10;
  sim.step(10); // StructureSystem mevsim çarpanlarını güncellesin
  toasts.length = 0;
  const journalBefore = st.journal.length;
  const autBarn = runWorkHours(barn, 10);
  const autGoat = runWorkHours(goatPen, 10);
  const autSheep = runWorkHours(sheepFarm, 10);
  const expBarn = (autBarn.main / BUILDINGS.cowBarn.production.perHour) * BUILDINGS.cowBarn.production.extra.meat;
  const expGoat = (autGoat.main / BUILDINGS.goatPen.production.perHour) * BUILDINGS.goatPen.production.extra.meat;
  const expSheep = (autSheep.main / BUILDINGS.sheepFarm.production.perHour) * BUILDINGS.sheepFarm.production.extra.meat;
  check(
    'sonbaharda üç hayvancılık yapısı saatlik oranlarıyla (±1) et üretir',
    autBarn.meat > 0 && autGoat.meat > 0 && autSheep.meat > 0 &&
    Math.abs(autBarn.meat - expBarn) <= 1 &&
    Math.abs(autGoat.meat - expGoat) <= 1 &&
    Math.abs(autSheep.meat - expSheep) <= 1,
    `inek=${autBarn.meat}/${expBarn.toFixed(1)}, keçi=${autGoat.meat}/${expGoat.toFixed(1)}, koyun=${autSheep.meat}/${expSheep.toFixed(1)}`
  );
  const autumnToasts = toasts.filter((t) => t.text === HERD_TEXT.autumnMeatFirst);
  const autumnJournal = st.journal.slice(journalBefore).filter((j) => j.text === HERD_TEXT.autumnMeatFirst);
  check(
    'yılın ilk etinde bildirim ve günlük satırı tek kez gelir (aynı yıl tekrarlamaz)',
    autumnToasts.length === 1 && autumnJournal.length === 1,
    `toast=${autumnToasts.length}, günlük=${autumnJournal.length}`
  );
  // Ertesi yılın sonbaharında bir kez daha gelir
  st.time.day = dayOf('autumn', st.time.day + getSeason(1).daysInSeason); // (42.0) bir mevsim sonrasından ara (sabit 4 gün değil)
  sim.step(5);
  runWorkHours(barn, 4);
  const autumnToastsYear2 = toasts.filter((t) => t.text === HERD_TEXT.autumnMeatFirst);
  check('ertesi yılın sonbaharında ilk et bildirimi yeniden tek kez gelir', autumnToastsYear2.length === 2, `toplam=${autumnToastsYear2.length}`);

  // ---- 4. Sofra (protein grubu) ve bozulma (et saatte %5, >10, silo varken de; pastırma bozulmaz)
  st.resources.meat = 30;
  st.resources.pastirma = 0;
  st.resources.egg = 0;
  st.resources.milk = 0;
  st.resources.goatMilk = 0;
  st.resources.cowCheese = 0;
  st.resources.goatCheese = 0;
  st.resources.vegetables = 0;
  st.resources.fruit = 0;
  st.resources.food = 0; // (43.1) Kasap varken taze et en sona kalır: başka yiyecek yokken (food=0) tahıl geçmişli sakin eti yer
  st.resources.bread = 0;
  st.pantry.credit = 0;
  const meal = sc().economy.consumeFood(3, { history: ['grain', 'grain', 'grain'] });
  check(
    'et protein grubunda; tahıl geçmişli sakin eti yer',
    Diet.foodGroupOf('meat') === 'protein' && Diet.foodGroupOf('pastirma') === 'protein' &&
    RESOURCES.meat.foodValue === 2 && RESOURCES.pastirma.foodValue === 3 &&
    meal.ok && JSON.stringify(meal.groups) === '["protein"]' && st.resources.meat < 30 && st.resources.food === 0,
    JSON.stringify({ meal, meatLeft: st.resources.meat })
  );

  // Silo kurulu olsa bile et 10 üstünde saatte %5 bozulur; pastırma hiç bozulmaz
  const silo = placeOnMap('silo');
  sim.step(5);
  st.resources.meat = 50; // fazla 40 -> saatte 2 et bozulur
  st.resources.pastirma = 50;
  st.granary.buffers = {};
  st.granary.spoiled = {};
  sc().granary.noticeDays = {};
  toasts.length = 0;
  const meatRate = Granary.spoilageAt(st, 'meat', 1); // (50 - 10) * 0.05 = 2
  const pastirmaRate = Granary.spoilageAt(st, 'pastirma', 24);
  const spoiled1 = sc().granary.spoil(1);
  const meatSpoilToast = toasts.find((t) => /Taze et bozuluyor/.test(t.text));
  // 10 ve altı et bozulmaz
  st.resources.meat = 10;
  const meatRateSafe = Granary.spoilageAt(st, 'meat', 1);
  check(
    'silo varken de et 10 üstünde saatte %5 bozulur, 10 ve altı güvenli, pastırma bozulmaz; et bozulma bildirimi kendi türüyle',
    Boolean(silo && Granary.hasGranary(st)) &&
    Math.abs(meatRate - 2) < 1e-9 && meatRateSafe === 0 && pastirmaRate === 0 &&
    spoiled1.meat === 2 && st.resources.pastirma === 50 &&
    Boolean(meatSpoilToast && meatSpoilToast.text === SPOIL_NOTICES.meat.text('2 et')),
    JSON.stringify({ meatRate, meatRateSafe, pastirmaRate, spoiled1, toast: meatSpoilToast?.text })
  );

  // ---- 5. Kasap işleme: et yokken boşta ve durum metni doğru; 3 et + 1 odun -> 2 pastırma
  st.resources.meat = 0;
  st.resources.wood = 50;
  st.resources.pastirma = 0;
  sim.step(5);
  check(
    'et yokken Kasap boşta ve durum metni doğru',
    butcher.idle === true && /kilerde et yok \(sonbaharda ahır ve ağıllardan gelir\)/.test(butcher.processStatus ?? ''),
    `idle=${butcher.idle}, status=${butcher.processStatus}`
  );
  st.resources.meat = 12;
  st.resources.wood = 20;
  st.resources.pastirma = 0;
  st.stats.goods.pastirma = 0;
  butcher.productionBuffer = 0;
  sim.step(5);
  const beforeButcher = { meat: st.resources.meat, wood: st.resources.wood, pastirma: st.resources.pastirma };
  // 1 birim işlem (3 et + 1 odun -> 2 pastırma): process(butcher, 30) çünkü perHour=2 -> (2/60)*30 = 1
  sc().behavior.process(butcher, 30, worker);
  const dMeat = beforeButcher.meat - st.resources.meat;
  const dWood = beforeButcher.wood - st.resources.wood;
  const dPastirma = st.resources.pastirma - beforeButcher.pastirma;
  check(
    'Kasap 3 et + 1 odun -> 2 pastırma işler ve hazır durumda boşta değildir',
    butcher.idle === false && dMeat === 3 && dWood === 1 && dPastirma === 2 && (st.stats.goods.pastirma ?? 0) >= 2,
    `et -${dMeat}, odun -${dWood}, pastırma +${dPastirma}`
  );

  // ---- 6. Yöresel Talep ve ticaret
  const regKeys = TP.regionalKeys(st);
  const pastirmaPrem = CONTRACTS.pastirma.gold / (CONTRACTS.pastirma.qty * EXPORT.values.pastirma);
  const offer = TRADE_OFFERS.find((o) => o.id === 'sellPastirma');
  check(
    'Yöresel Talep: pastırma ilk üretilince regionalKeys içinde; sözleşme ≥ 1,4 primi sağlar; ihracat ve takas doğru',
    regKeys.includes('pastirma') &&
    CONTRACTS.pastirma.regional === true &&
    pastirmaPrem >= CONTRACT_MIN_PREMIUM &&
    EXPORT.values.meat === 2 && EXPORT.values.pastirma === 9 && CONTRACTS.pastirma.gold === 105 &&
    Boolean(offer && offer.give.pastirma === 6 && offer.get.iron === 6 && offer.minTier === 3),
    `regional=${regKeys.join()}, prim=${pastirmaPrem.toFixed(3)}`
  );

  // ---- 7. Çizim: 4 mevsim x active x frame hatasız, duman 2 kare farklı, ekrana alınıp render(0), simge ve taşıma demeti
  let artOk = true;
  let artErr = '';
  try {
    for (const season of ['spring', 'summer', 'autumn', 'winter']) {
      for (const active of [false, true]) {
        for (const frame of [0, 1]) {
          const s = getStructureSprite('butcher', { active, frame, season });
          if (!s || s.width <= 0 || s.height <= 0) throw new Error(`boş görsel ${season}/${active}/${frame}`);
        }
      }
    }
    const f0 = getStructureSprite('butcher', { active: true, frame: 0, season: 'summer' }).toDataURL();
    const f1 = getStructureSprite('butcher', { active: true, frame: 1, season: 'summer' }).toDataURL();
    const idle = getStructureSprite('butcher', { active: false, frame: 0, season: 'summer' }).toDataURL();
    const winter = getStructureSprite('butcher', { active: true, frame: 0, season: 'winter' }).toDataURL();
    if (f0 === f1 || f0 === idle || f0 === winter) throw new Error('duman kareleri ya da kış görseli ayrışmıyor');
    butcher.active = true;
    sc().camera.centerOn(butcher.x + butcher.width / 2, butcher.y + butcher.height / 2, 1280, 800);
    sc().selectBuilding(butcher.id);
    game.render(0);
  } catch (e) {
    artOk = false;
    artErr = String(e);
  }
  const iconsOk = Boolean(getIconDataURL('meat') && getIconDataURL('pastirma') && getCarrySprite('meat')?.width > 0 && getCarrySprite('pastirma')?.width > 0);
  check('Kasap çizimi (4 mevsim, 2 kare duman, kış) ve ekranda render(0) hatasız; et ve pastırma simge/taşıma demeti var', artOk && iconsOk, artErr);

  // ---- 8. Metinler: düz anlatım ("kesil" kökü var, yapay örtmece yok)
  st.time.day = dayOf('autumn');
  const barnLines = herdLines(barn, st);
  const barnMeatLine = barnLines.find((l) => /Sonbahar:/.test(l)) ?? '';
  const allTexts = [HERD_TEXT.autumnMeatFirst, barnMeatLine, RESOURCES.meat.hint];
  const hasKesil = /kesil/i.test(HERD_TEXT.autumnMeatFirst) && /kesil/i.test(barnMeatLine) && /kesil/i.test(RESOURCES.meat.hint);
  const noEuphemism = !allTexts.some((t) => /doğal ömür|huzurla|uyutul|veda/i.test(t));
  check('bildirim, panel ve ipucu metinlerinde "kesil" kökü var ve düz anlatım korunuyor', hasKesil && noEuphemism, barnMeatLine);

  // ---- 9. Kayıt: SAVE_VERSION 43 (42.0), kaydet/yükle aynı, eski fikstür açılır
  st.resources.meat = 17;
  st.resources.pastirma = 11;
  const snap = sc().saves.snapshot();
  const snapButcher = snap.buildings.find((b) => b.type === 'butcher');
  const snapBarn = snap.buildings.find((b) => b.type === 'cowBarn');
  check(
    'SAVE_VERSION 43 (42.0); kayda extraTodayBy veya gereksiz recipe alanı girmez',
    CONFIG.SAVE_VERSION === 43 && Boolean(snapButcher) && !('recipe' in snapButcher) && !('extraTodayBy' in snapBarn),
    `v=${CONFIG.SAVE_VERSION}`
  );
  sc().saves.write('main');
  game.events.emit('ui:load');
  sim.step(10);
  const g = game.state;
  check(
    'kaydet / yükle: kasap yerinde, kilerde et ve pastırma aynı',
    g.buildings.some((b) => b.type === 'butcher' && b.functional) && g.resources.meat === 17 && g.resources.pastirma === 11,
    `et=${g.resources.meat}, pastırma=${g.resources.pastirma}`
  );
  const raw = await (await fetch('/tools/sim/fixtures/save-v42.json')).text();
  localStorage.setItem('lmgame.save.v2', raw);
  game.events.emit('ui:load');
  sim.step(225);
  check(
    'en yeni eski fikstür (save-v42.json) açılır: et ve pastırma 0, çökme yok',
    game.state.characters.length > 0 && game.state.resources.meat === 0 && game.state.resources.pastirma === 0,
    `sakin=${game.state.characters.length}, et=${game.state.resources.meat}, pastırma=${game.state.resources.pastirma}`
  );

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
