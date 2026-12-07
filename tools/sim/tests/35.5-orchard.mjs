// Aşama 35.5 testleri: Meyve Bahçesi ve Bağ (çok yıllık ekin: dikim, gençlik bakımı ve olgunlaşma,
// kış uykusu, olgun ağaç/asma her yıl hasat, dalda kalan ürünün kışın donması, meyve sofrada / üzüm gıda değil
// ve silo varken de bozulur, tek yıllık tarla eşdeğerliği, kayıt/yükleme + eski fikstür, panel ve tüm çizimler).
// Kullanım: node tools/sim/tests/35.5-orchard.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 35.5
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });

  const { RESOURCES } = await import('/src/data/resources.js');
  const { BUILDINGS, BUILD_MENU } = await import('/src/data/buildings.js');
  const { AGRI_KEYS, SPOILAGE } = await import('/src/data/crops.js');
  const { FIELD, FIELD_CROPS, FIELD_TEXT } = await import('/src/data/fields.js');
  const { EXPORT, TRADE_OFFERS } = await import('/src/data/trade.js');
  const { CONTRACTS } = await import('/src/data/tradePost.js');
  const { getSeason, CALENDAR } = await import('/src/data/seasons.js');
  const { CONFIG } = await import('/src/config.js');
  const { getStructureSprite, ORCHARD_ART, VINEYARD_ART } = await import('/src/art/sprites/index.js');
  const Fields = await import('/src/systems/Fields.js');
  const Granary = await import('/src/systems/Granary.js');
  const Diet = await import('/src/systems/Diet.js');

  const sc = () => game.scenes.current;
  const st = game.state;
  const q = (sel) => document.querySelector(sel);
  const qa = (sel) => [...document.querySelectorAll(sel)];
  const dayOf = (key, dayOfSeason = 1, minDay = 1) => {
    let d = minDay;
    while (d < minDay + 400) {
      const s = getSeason(d);
      if (s.key === key && s.dayOfSeason === dayOfSeason) return d;
      d++;
    }
    return minDay;
  };
  const setDry = () => {
    st.weather.type = 'sunny';
    st.weather.rain = 0;
  };
  const setRain = () => {
    st.weather.type = 'rainy';
    st.weather.rain = 1;
  };
  const stepHours = (n, each = null) => {
    for (let i = 0; i < n; i++) {
      each?.();
      sim.step(225);
    }
  };
  const cons = sc().construction;
  const map = sc().world.map;
  const fieldsSys = sc().fields;

  // ---- 1. Seviye kilitleri, yamaç şartı ve menü sırası
  sim.give({ wood: 999, stone: 999, food: 400, gold: 999 });
  const firstReason = (type) => {
    const { x0, y0, x1, y1 } = map.openBounds;
    for (let y = y0; y < y1 - 4; y++) {
      for (let x = x0; x < x1 - 4; x++) {
        const r = cons.checkPlacement(type, x, y);
        if (r.reason) return r.reason;
      }
    }
    return '';
  };
  const orchardLock = firstReason('orchard');
  const vineyardLock1 = firstReason('vineyard');
  check("Meyve Bahçesi Mezra'da kilitli, Bağ Kasaba'ya kadar kilitli; menü sırası field → orchard → vineyard",
    /Köy seviyesine ulaşınca açılır/.test(orchardLock) &&
    /Kasaba seviyesine ulaşınca açılır/.test(vineyardLock1) &&
    BUILD_MENU.indexOf('orchard') === BUILD_MENU.indexOf('field') + 1 &&
    BUILD_MENU.indexOf('vineyard') === BUILD_MENU.indexOf('orchard') + 1,
    `orchard="${orchardLock}" vineyard="${vineyardLock1}"`);

  st.town.tier = 2;
  const vineyardLock2 = firstReason('vineyard');
  const orchard = sim.place('orchard');
  check("Köy'de Meyve Bahçesi kurulur (fallow, mature=false); Bağ Köy'de hâlâ kilitli",
    Boolean(orchard && orchard.functional && orchard.field?.stage === 'fallow' && orchard.field.next === 'orchard' && orchard.field.mature === false && orchard.field.plantedDay === null && orchard.field.harvestsThisSeason === 0) &&
    /Kasaba seviyesine ulaşınca açılır/.test(vineyardLock2),
    `${JSON.stringify(orchard?.field)} | ${vineyardLock2}`);

  st.town.tier = 3;
  let badSlopeReason = '';
  let goodSlope = null;
  const { x0, y0, x1, y1 } = map.openBounds;
  for (let y = y0 + 2; y < y1 - 5; y++) {
    for (let x = x0 + 2; x < x1 - 5; x++) {
      const r = cons.checkPlacement('vineyard', x, y);
      if (!r.ok && !badSlopeReason && /Güneşli bir yamaç ister/.test(r.reason ?? '')) badSlopeReason = r.reason;
      if (r.ok && !goodSlope) goodSlope = { x, y };
      if (badSlopeReason && goodSlope) break;
    }
    if (badSlopeReason && goodSlope) break;
  }
  const placedVine = goodSlope ? cons.placeSite('vineyard', goodSlope.x, goodSlope.y) : null;
  const vineyard = placedVine?.ok ? placedVine.building : null;
  if (vineyard) {
    const job = sc().jobs.jobs.find((j) => j.buildingId === vineyard.id);
    if (job) sc().jobs.cancel(job);
    cons.complete(vineyard);
  }
  check("Kasaba'da Bağ uygun olmayan yerde yamaç gerekçesi verir; uygun yamaçta kurulur",
    /Güneşli bir yamaç ister: çayıra ya da kayalığa yakın kurulmalı/.test(badSlopeReason) &&
    Boolean(vineyard && vineyard.functional && vineyard.field?.stage === 'fallow' && vineyard.field.next === 'vines'),
    `gerekçe="${badSlopeReason}" yer=${JSON.stringify(goodSlope)}`);

  // ---- 2. Dikim (sowWork), günlük bakım (idle) ve gençlik büyümesi (matureDays; bakımsız daha geç; yağmur bonusu yok)
  st.time.day = dayOf('spring', 1);
  setDry();
  fieldsSys.syncBuilding(orchard);
  for (let i = 0; i < FIELD_CROPS.orchard.sowWork - 1; i++) fieldsSys.work(orchard, 60);
  const stillPlanting = orchard.field.stage === 'sowing' && orchard.field.crop === 'orchard';
  fieldsSys.work(orchard, 60);
  const planted = orchard.field.stage === 'growing' && orchard.field.plantedDay === st.time.day && orchard.field.mature === false && !orchard.idle;
  const tendRet = fieldsSys.work(orchard, 60 * FIELD.tendHours);
  const afterTend = orchard.field.tendedToday === true && orchard.idle === true && tendRet === false;
  // Bağ dikimi: 12 işçi-saati
  fieldsSys.syncBuilding(vineyard);
  for (let i = 0; i < FIELD_CROPS.vines.sowWork - 1; i++) fieldsSys.work(vineyard, 60);
  const vineStill = vineyard.field.stage === 'sowing';
  fieldsSys.work(vineyard, 60);
  const vinePlanted = vineyard.field.stage === 'growing' && vineyard.field.plantedDay === st.time.day && vineyard.field.mature === false;
  check('dikim sowWork (10 / 12 saat) → growing (plantedDay, mature=false); 1 saat bakımla tendedToday ve idle=true',
    stillPlanting && planted && afterTend && vineStill && vinePlanted,
    `bahçe=${stillPlanting}/${planted}/${afterTend} bağ=${vineStill}/${vinePlanted}`);

  const simulateYouthHours = (b, { tended, raining }) => {
    let day = dayOf('spring', 1);
    st.time.day = day;
    if (raining) setRain();
    else setDry();
    const f = b.field;
    f.stage = 'growing';
    f.crop = f.next;
    f.mature = false;
    f.plantedDay = day;
    f.progress = 0;
    f.tendedToday = tended;
    f.tendedDays = 0;
    f.grownDays = 0;
    f.harvestsThisSeason = 0;
    let hours = 0;
    while (!f.mature && hours < 500) {
      hours++;
      fieldsSys.onHour();
      if (hours % 24 === 0 && !f.mature) {
        day++;
        // Kışı atla (gençlik süresini temiz ölçmek için)
        while (getSeason(day).key === 'winter') day++;
        st.time.day = day;
        fieldsSys.onNewDay(day);
        f.tendedToday = tended;
      }
    }
    return hours;
  };
  const hOrchTendedDry = simulateYouthHours(orchard, { tended: true, raining: false });
  const hOrchTendedRain = simulateYouthHours(orchard, { tended: true, raining: true });
  const hOrchUntended = simulateYouthHours(orchard, { tended: false, raining: false });
  const expectedMatureH = FIELD_CROPS.orchard.perennial.matureDays * 24;
  check('genç bahçe bakımlı matureDays (6 gün ±1 gün) olgunlaşır; bakımsız daha geç; yağmur bonusu yok',
    Math.abs(hOrchTendedDry - expectedMatureH) <= 24 &&
    hOrchTendedRain === hOrchTendedDry &&
    hOrchUntended > hOrchTendedDry * 1.5,
    `bakımlı=${hOrchTendedDry}s yağmurlu=${hOrchTendedRain}s bakımsız=${hOrchUntended}s`);

  // ---- 3. Kış: genç bahçe ölmez, büyümesi durur, işçi gelmez; ilkbaharda kaldığı yerden sürer
  const fO = orchard.field;
  fO.stage = 'growing';
  fO.crop = 'orchard';
  fO.mature = false;
  fO.plantedDay = 1;
  fO.progress = 0.4;
  fO.tendedToday = false;
  fO.grownDays = 2;
  fO.tendedDays = 2;
  const winter1 = dayOf('winter', 1);
  st.time.day = winter1;
  setDry();
  fieldsSys.onNewDay(winter1);
  const dormantInWinter = fO.stage === 'growing' && fO.mature === false && Math.abs(fO.progress - 0.4) < 1e-9 && orchard.idle === true && orchard.processStatus === FIELD_TEXT.perennialIdleWinterYoung;
  for (let h = 0; h < 24; h++) fieldsSys.onHour();
  const frozenProgress = Math.abs(fO.progress - 0.4) < 1e-9;
  const winterWorkFalse = fieldsSys.work(orchard, 60) === false;
  stepHours(6, () => sim.give({ food: Math.max(st.resources.food, 250) }));
  const noWinterWorkers = orchard.workerIds.size === 0 && orchard.idle === true;
  const nextSpring1 = dayOf('spring', 1, winter1 + 1);
  st.time.day = nextSpring1;
  fieldsSys.onNewDay(nextSpring1);
  const springOpen = fO.stage === 'growing' && fO.mature === false && Math.abs(fO.progress - 0.4) < 1e-9 && orchard.idle === false;
  fieldsSys.onHour();
  const springResumed = fO.progress > 0.4;
  check('kış: genç bahçe ölmez, büyüme durur, işçi gelmez ("Kış: fidanlar uykuda"); ilkbaharda kaldığı yerden sürer',
    dormantInWinter && frozenProgress && winterWorkFalse && noWinterWorkers && springOpen && springResumed,
    `uyku=${dormantInWinter} sabit=${frozenProgress} işYok=${winterWorkFalse}/${noWinterWorkers} bahar=${springOpen}/${springResumed}`);

  // ---- 4. Olgun meyve bahçesi: yaz hasadı → nadasa dönmez → sonbahar hasadı → ertesi yaz yine
  const summer1 = dayOf('summer', 1);
  st.time.day = summer1;
  setDry();
  st.resources.fruit = 0;
  fO.stage = 'growing';
  fO.crop = 'orchard';
  fO.mature = true;
  fO.plantedDay = 1;
  fO.progress = 0;
  fO.harvestsThisSeason = 0;
  fO.grownDays = 2;
  fO.tendedDays = 1; // careRatio = 0.6 + 0.4 * 0.5 = 0.8 -> yield = round(50 * 0.8) = 40
  fO.tendedToday = false;
  fieldsSys.syncBuilding(orchard);
  const expectedSummerYield = Fields.harvestYield(fO);
  for (let h = 0; h < FIELD_CROPS.orchard.perennial.regrowDays * 24; h++) fieldsSys.onHour();
  const summerRipe = fO.stage === 'ripe' && fO.yieldLeft === expectedSummerYield;
  let harvestedCount = 0;
  const offHarv = game.events.on('field:harvested', ({ building }) => { if (building.id === orchard.id) harvestedCount++; });
  for (let i = 0; i < 30 && fO.stage !== 'growing'; i++) fieldsSys.work(orchard, 60);
  const summerHarvestOk = Math.abs(st.resources.fruit - expectedSummerYield) <= 1 && fO.stage === 'growing' && fO.mature === true && fO.harvestsThisSeason === 1 && harvestedCount === 1;
  // Aynı yaz içinde ikinci kez ripe olmaz
  for (let h = 0; h < 48; h++) fieldsSys.onHour();
  const noDoubleSummer = fO.stage === 'growing' && fO.harvestsThisSeason === 1;
  // Sonbahar: ikinci hasat
  const autumn1 = dayOf('autumn', 1, summer1 + 1);
  st.time.day = autumn1;
  fieldsSys.onNewDay(autumn1);
  fO.tendedToday = true;
  for (let h = 0; h < FIELD_CROPS.orchard.perennial.regrowDays * 24; h++) fieldsSys.onHour();
  const autumnRipe = fO.stage === 'ripe' && fO.yieldLeft > 0;
  st.resources.fruit = 0; // (42.1) hasat 88: yaz meyvesi yenmeden depo (100) dolu kalırsa sonbahar hasadı sığmaz; oyunda sofra bunu eritir
  const fruitBeforeAutumn = st.resources.fruit;
  for (let i = 0; i < 30 && fO.stage !== 'growing'; i++) fieldsSys.work(orchard, 60);
  const autumnHarvestOk = st.resources.fruit > fruitBeforeAutumn && fO.stage === 'growing' && fO.mature === true && harvestedCount === 2;
  // Kış ve ilkbaharda olgunlaşmaz; ertesi yaz yine ripe olur
  const nextWinter1 = dayOf('winter', 1, autumn1 + 1);
  st.time.day = nextWinter1;
  fieldsSys.onNewDay(nextWinter1);
  const nextSpring2 = dayOf('spring', 1, nextWinter1 + 1);
  st.time.day = nextSpring2;
  fieldsSys.onNewDay(nextSpring2);
  for (let h = 0; h < 96; h++) fieldsSys.onHour();
  const noSpringFruit = fO.stage === 'growing';
  const nextSummer1 = dayOf('summer', 1, nextSpring2 + 1);
  st.time.day = nextSummer1;
  fieldsSys.onNewDay(nextSummer1);
  for (let h = 0; h < FIELD_CROPS.orchard.perennial.regrowDays * 24; h++) fieldsSys.onHour();
  const nextSummerRipe = fO.stage === 'ripe' && fO.yieldLeft > 0;
  offHarv();
  check('olgun bahçe yaz başında regrowDays (2 gün) sonra ripe, yield×bakım (±1) meyve verir, nadasa dönmez; sonbaharda 2. hasat, ertesi yaz yine',
    summerRipe && summerHarvestOk && noDoubleSummer && autumnRipe && autumnHarvestOk && noSpringFruit && nextSummerRipe,
    `yaz=${summerRipe}/${summerHarvestOk}/${noDoubleSummer} güz=${autumnRipe}/${autumnHarvestOk} baharYok=${noSpringFruit} ertesiYaz=${nextSummerRipe}`);

  // ---- 5. Bağ: yalnız sonbaharda bir hasat; yazın ripe olmaz
  const fV = vineyard.field;
  fV.stage = 'growing';
  fV.crop = 'vines';
  fV.mature = true;
  fV.plantedDay = 1;
  fV.progress = 0;
  fV.harvestsThisSeason = 0;
  fV.grownDays = 4;
  fV.tendedDays = 4;
  fV.tendedToday = true;
  let vineRipenedOffSeason = false;
  for (let d = dayOf('spring', 1); d < dayOf('autumn', 1); d++) {
    st.time.day = d;
    fieldsSys.onNewDay(d);
    fV.tendedToday = true;
    for (let h = 0; h < 24; h++) {
      fieldsSys.onHour();
      if (fV.stage === 'ripe') vineRipenedOffSeason = true;
    }
  }
  const vineAutumn1 = dayOf('autumn', 1);
  st.time.day = vineAutumn1;
  sim.place('silo'); // 110 üzüm sığsın (temel depo sınırı 100)
  sc().economy.recalculateCapacity();
  st.resources.grapes = 0;
  fieldsSys.onNewDay(vineAutumn1);
  const vineAutumnRipe = fV.stage === 'ripe' && fV.yieldLeft === FIELD_CROPS.vines.yield;
  for (let i = 0; i < 40 && fV.stage !== 'growing'; i++) fieldsSys.work(vineyard, 60);
  const vineHarvested = Math.abs(st.resources.grapes - FIELD_CROPS.vines.yield) <= 1 && fV.stage === 'growing' && fV.mature === true && fV.harvestsThisSeason === 1;
  // Aynı sonbaharın kalan günlerinde tekrar ripe olmaz
  st.time.day = dayOf('autumn', 3);
  fieldsSys.onNewDay(st.time.day);
  for (let h = 0; h < 24; h++) fieldsSys.onHour();
  const vineSingleAutumn = fV.stage === 'growing';
  check('Bağ ilkbahar ve yazın ripe olmaz; sonbahar başında tek büyük hasat (110 üzüm) verir ve nadasa dönmez',
    !vineRipenedOffSeason && vineAutumnRipe && vineHarvested && vineSingleAutumn,
    `mevsimDışı=${vineRipenedOffSeason} güzRipe=${vineAutumnRipe} hasat=${st.resources.grapes} tek=${vineSingleAutumn}`);

  // ---- 6. Kış: ilk gün dalda kalan meyve yarıya iner, sonraki kış gününde kalanı donar, ağaç kalır
  const toasts = [];
  const offToast = game.events.on('toast', (t) => toasts.push(t));
  const aut4 = dayOf('autumn', getSeason(1).daysInSeason); // (42.0) sonbaharın son günü takvimden
  st.time.day = aut4;
  fO.stage = 'ripe';
  fO.crop = 'orchard';
  fO.mature = true;
  fO.yieldLeft = 40;
  const winterWarn = Fields.fieldStatus(orchard, st).warnings.some((w) => /Kışa 1 gün var: dalda kalan meyve donar/.test(w));
  const w1 = dayOf('winter', 1, aut4 + 1);
  st.time.day = w1;
  fieldsSys.onNewDay(w1);
  const day1Halved = fO.stage === 'ripe' && fO.yieldLeft === 20 && orchard.idle === true;
  const w2 = w1 + 1;
  st.time.day = w2;
  fieldsSys.onNewDay(w2);
  const day2Frozen = fO.stage === 'growing' && fO.mature === true && fO.yieldLeft === 0 && fO.crop === 'orchard' && toasts.some((t) => /Kalan meyve dalda dondu/.test(t.text));
  offToast();
  check('kışın 1. günü dalda kalan meyve yarıya iner, 2. günü kalanı donar ("Kalan meyve dalda dondu"); ağaç kalır',
    winterWarn && day1Halved && day2Frozen,
    `uyarı=${winterWarn} gün1=${day1Halved} gün2=${day2Frozen}`);

  // ---- 7. Sofra, gıda olmayan üzüm, üzüm bozulması (silo varken bile), ticaret ve Mallar penceresi
  const eco = sc().economy;
  const grapesNotFood = !Diet.foodKeys().includes('grapes') && RESOURCES.grapes.foodValue === undefined;
  const fruitIsProduce = Diet.foodKeys().includes('fruit') && Diet.foodGroupOf('fruit') === 'produce' && RESOURCES.fruit.foodValue === 1.5;
  for (const k of Diet.foodKeys()) st.resources[k] = 0;
  st.pantry.credit = 0;
  st.resources.grapes = 50;
  const eatOnlyGrapes = eco.consumeFood(3, { history: [] });
  const grapesUntouched = !eatOnlyGrapes.ok && st.resources.grapes === 50;
  st.resources.food = 50;
  st.resources.fruit = 20;
  const eatFruit = eco.consumeFood(3, { history: ['grain', 'grain', 'grain'] });
  const ateFruitProduce = eatFruit.ok && JSON.stringify(eatFruit.groups) === '["produce"]' && st.resources.fruit === 18 && st.resources.food === 50;
  check('üzüm gıda değil (sakinler yemez); meyve Meyve ve Sebze grubunda (1,5) yenir',
    grapesNotFood && fruitIsProduce && grapesUntouched && ateFruitProduce,
    `üzümYok=${grapesNotFood}/${grapesUntouched} meyve=${fruitIsProduce}/${ateFruitProduce}`);

  // Üzüm bozulması: silo varken meyve korunur, üzüm yine ezilir (malın kuralı kazanır)
  const savedCap = st.granaryCapacity;
  st.granaryCapacity = 150;
  st.time.day = dayOf('summer', 1);
  setDry();
  st.resources.fruit = 120;
  st.resources.grapes = 60;
  st.granary.buffers.grapes = 0;
  const fruitSpoilWithSilo = Granary.spoilageAt(st, 'fruit', 1);
  const grapesRule = Granary.spoilRuleOf('grapes');
  const grapesSpoilRate = Granary.spoilageAt(st, 'grapes', 1); // (60 - 30) * 0.02 = 0.6
  const spoiledRes = sc().granary.spoil(2); // 1.2 -> 1 üzüm bozulur
  st.granaryCapacity = savedCap;
  check('silo varken meyve korunur, üzüm yine ezilir (safeStock 30, %2/saat, when=always)',
    fruitSpoilWithSilo === 0 && grapesRule?.when === 'always' && grapesRule.granary === false && Math.abs(grapesSpoilRate - 0.6) < 1e-9 && (spoiledRes.grapes ?? 0) === 1 && st.resources.grapes === 59,
    `meyve=${fruitSpoilWithSilo} üzümHız=${grapesSpoilRate} bozulan=${spoiledRes.grapes}`);

  check('AGRI_KEYS, SPOILAGE.keys, ticaret fiyatları ve Yöresel Talep yokluğu doğru',
    AGRI_KEYS.includes('fruit') && AGRI_KEYS.includes('grapes') &&
    SPOILAGE.keys.includes('fruit') && SPOILAGE.keys.includes('grapes') &&
    EXPORT.values.fruit === 2 && EXPORT.values.grapes === 2 &&
    Boolean(TRADE_OFFERS.find((o) => o.id === 'fruitCrate' && o.minTier === 2)) &&
    Boolean(TRADE_OFFERS.find((o) => o.id === 'sellGrapes' && o.minTier === 3)) &&
    !CONTRACTS.fruit && !CONTRACTS.grapes);

  q('.goods-toggle').click();
  game.render(0);
  const fruitCard = q('.goods-card[data-resource="fruit"]');
  fruitCard?.click();
  game.render(0);
  const fruitDetail = q('.goods-detail')?.textContent ?? '';
  const grapesCard = q('.goods-card[data-resource="grapes"]');
  grapesCard?.click();
  game.render(0);
  const grapesDetail = q('.goods-detail')?.textContent ?? '';
  q('.goods-toggle').click();
  check('Mallar penceresi: Meyve (Meyve Bahçesi, Meyve ve Sebze) ve Üzüm (Bağ, bozulma satırı, gıda değil)',
    fruitCard?.closest('.goods-category')?.dataset.category === 'crop' &&
    grapesCard?.closest('.goods-category')?.dataset.category === 'crop' &&
    /Meyve Bahçesi/.test(fruitDetail) && /Besin grubu: Meyve ve Sebze/.test(fruitDetail) &&
    /Bağ/.test(grapesDetail) && !/Besin grubu:/.test(grapesDetail) && /Bekledikçe bozulur: kilerde 30'i aşan/.test(grapesDetail),
    `${fruitDetail.slice(0, 120)} || ${grapesDetail.slice(0, 120)}`);

  // ---- 8. Tek yıllık tarla (35.4) aynı sonuç: arpa ek → büyüt → hasat → nadas; çok yıllık alan yazılmaz
  const field = sim.place('field');
  st.time.day = dayOf('spring', 1);
  setDry();
  st.resources.barley = 0;
  fieldsSys.setCrop(field, 'barley');
  for (let i = 0; i < FIELD_CROPS.barley.sowWork; i++) fieldsSys.work(field, 60);
  fieldsSys.work(field, 60 * FIELD.tendHours);
  for (let h = 0; h < FIELD_CROPS.barley.growDays * 24; h++) fieldsSys.onHour();
  const annualRipe = field.field.stage === 'ripe' && field.field.yieldLeft === FIELD_CROPS.barley.yield;
  for (let i = 0; i < 30 && field.field.stage !== 'fallow'; i++) fieldsSys.work(field, 60);
  const annualClean = field.field.stage === 'fallow' && st.resources.barley === FIELD_CROPS.barley.yield && !('mature' in field.field) && !('plantedDay' in field.field) && !('harvestsThisSeason' in field.field);
  check('tek yıllık tarla (35.4) birebir aynı: arpa ek → büyüt → hasat → nadas ve çok yıllık alan yok',
    annualRipe && annualClean,
    `ripe=${annualRipe} temiz=${annualClean} arpa=${st.resources.barley}`);

  // ---- 9. Panel: başlık "Bahçe Durumu", yaş satırı, kış uyarısı, ekin seçimi düğmesi yok
  st.time.day = dayOf('autumn', CALENDAR.daysPerSeason - 1, 1 + CALENDAR.daysPerYear * 2); // 3. yılında, kışa 2 gün (42.0: takvimden)
  fO.stage = 'ripe';
  fO.crop = 'orchard';
  fO.mature = true;
  fO.plantedDay = 1;
  fO.yieldLeft = 32;
  fieldsSys.syncBuilding(orchard);
  game.events.emit('ui:selectBuilding', orchard.id);
  game.render(0);
  const orchPanel = q('.building-field')?.textContent ?? '';
  const orchBtns = qa('.building-field .field-crop-mode').length;
  const hasAge = /Ağaçlar 3\. yılında/.test(q('.building-field .field-age')?.textContent ?? '');
  game.events.emit('ui:selectBuilding', null);
  check('bahçe paneli: başlık "Bahçe Durumu", yaş satırı ("Ağaçlar 3. yılında"), kış uyarısı var; ekin seçimi düğmesi yok',
    /Bahçe Durumu/.test(orchPanel) && hasAge && /Kışa 2 gün var: dalda kalan meyve donar/.test(orchPanel) && orchBtns === 0,
    `panel="${orchPanel.slice(0, 140)}" btn=${orchBtns}`);

  // ---- 10. Çizim: her aşama, mevsim, olgunluk ve iki yapı hatasız + sahne çizimi
  const badSprites = [];
  for (const [type, art] of [['orchard', ORCHARD_ART], ['vineyard', VINEYARD_ART]]) {
    for (const season of ['spring', 'summer', 'autumn', 'winter']) {
      for (const stage of FIELD.stages) {
        for (const mature of [false, true]) {
          for (const growth of [0, 0.45, 0.85]) {
            try {
              const s = getStructureSprite(type, { season, fieldStage: stage, fieldMature: mature, growth });
              if (!s || s.width !== art.width || s.height !== art.height) badSprites.push(`${type}:${season}:${stage}:${mature}:${growth}`);
            } catch (e) {
              badSprites.push(`${type}:${season}:${stage}:${e}`);
            }
          }
        }
      }
    }
  }
  let renderOk = true;
  try {
    for (const b of [orchard, vineyard]) {
      sc().camera.centerOn(b.x + b.width / 2, b.y + b.height / 2, 1280, 800);
      game.render(0);
    }
  } catch (e) {
    renderOk = String(e);
  }
  check('Meyve Bahçesi (64x72) ve Bağ (64x54) tüm aşama × mevsim × olgunluk kombinasyonlarında ve sahnede hatasız çizilir',
    !badSprites.length && renderOk === true,
    badSprites.slice(0, 3).join(',') || String(renderOk));

  // ---- 11. Kayıt / yükleme (genç %40, olgun bekleyen, hasat edilen) + eski v42 fikstür
  const orchard2 = sim.place('orchard');
  const orchard3 = sim.place('orchard');
  st.time.day = dayOf('summer', 2);
  // 1: genç %40
  orchard.field.stage = 'growing';
  orchard.field.crop = 'orchard';
  orchard.field.mature = false;
  orchard.field.plantedDay = 2;
  orchard.field.progress = 0.4;
  orchard.field.harvestsThisSeason = 0;
  // 2: olgun bekleyen (hasat yapıldı)
  orchard2.field.stage = 'growing';
  orchard2.field.crop = 'orchard';
  orchard2.field.mature = true;
  orchard2.field.plantedDay = 1;
  orchard2.field.progress = 0;
  orchard2.field.harvestsThisSeason = 1;
  // 3: hasat edilen (harvesting)
  orchard3.field.stage = 'harvesting';
  orchard3.field.crop = 'orchard';
  orchard3.field.mature = true;
  orchard3.field.plantedDay = 1;
  orchard3.field.progress = 0.36;
  orchard3.field.yieldLeft = 32;
  orchard3.field.harvestsThisSeason = 0;

  const snap = sc().saves.snapshot();
  const snapAnnual = snap.buildings.find((b) => b.id === field.id);
  sc().saves.write('main');
  game.events.emit('ui:load');
  sim.step(5);
  const byId = (id) => game.state.buildings.find((b) => b.id === id)?.field;
  const r1 = byId(orchard.id);
  const r2 = byId(orchard2.id);
  const r3 = byId(orchard3.id);
  check('kayıt/yükleme: genç (%40), olgun-bekleyen ve hasat edilen bahçeler korunur; tek yıllık tarlada çok yıllık alan yok',
    CONFIG.SAVE_VERSION === 43 &&
    !('mature' in (snapAnnual?.field ?? {})) &&
    r1?.stage === 'growing' && r1.mature === false && r1.plantedDay === 2 && Math.abs(r1.progress - 0.4) < 0.05 &&
    r2?.stage === 'growing' && r2.mature === true && r2.plantedDay === 1 && r2.harvestsThisSeason === 1 &&
    r3?.stage === 'harvesting' && r3.mature === true && r3.yieldLeft === 32,
    JSON.stringify([r1, r2, r3]));

  const raw = await (await fetch('/tools/sim/fixtures/save-v42-asama34.1.json')).text();
  localStorage.setItem('lmgame.save.v2', raw);
  game.events.emit('ui:load');
  sim.step(225);
  check('eski v42 fikstürü çökmeden açılır; meyve ve üzüm 0 başlar',
    game.state.characters.length > 0 && game.state.resources.fruit === 0 && game.state.resources.grapes === 0,
    `sakin=${game.state.characters.length} meyve=${game.state.resources.fruit} üzüm=${game.state.resources.grapes}`);

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
