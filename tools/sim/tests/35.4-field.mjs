// Aşama 35.4 testleri: Büyük Tarla (ekim → büyüme → bakım → toplu hasat, kış kuralları, sıradaki ekim),
// Arpa (yem önceliği ve kiler kıtlığında güvence muafiyeti), Sebze (Meyve ve Sebze besin grubu),
// depo doluluğu, Mallar penceresi, ticaret, kayıt/yükleme (eski v42 fikstürü dahil) ve tüm aşama çizimleri.
// Kullanım: node tools/sim/tests/35.4-field.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 35.4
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
  const { getSeason } = await import('/src/data/seasons.js');
  const { CONFIG } = await import('/src/config.js');
  const { getStructureSprite } = await import('/src/art/sprites/index.js');
  const Fields = await import('/src/systems/Fields.js');
  const Granary = await import('/src/systems/Granary.js');
  const Diet = await import('/src/systems/Diet.js');
  const TS = await import('/src/systems/TownStatus.js');

  const sc = () => game.scenes.current;
  const st = game.state;
  const q = (sel) => document.querySelector(sel);
  const qa = (sel) => [...document.querySelectorAll(sel)];
  const dayOf = (key, dayOfSeason = 1) => {
    let d = 1;
    while (d < 400) {
      const s = getSeason(d);
      if (s.key === key && s.dayOfSeason === dayOfSeason) return d;
      d++;
    }
    return 1;
  };
  const stepHours = (n, each = null) => {
    for (let i = 0; i < n; i++) {
      each?.();
      sim.step(225);
    }
  };
  const setDry = () => {
    st.weather.type = 'sunny';
    st.weather.rain = 0;
  };
  const setRain = () => {
    st.weather.type = 'rainy';
    st.weather.rain = 1;
  };

  // ---- 1. Seviye kilidi, kurulum, varsayılan durum ve menü sırası
  sim.give({ wood: 999, stone: 999, food: 300, gold: 999 });
  const cons = sc().construction;
  const map = sc().world.map;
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
  const lockReason = firstReason('field');
  check("Büyük Tarla Mezra'da kilitli (Köy seviyesine ulaşınca açılır)", /Köy seviyesine ulaşınca açılır/.test(lockReason), lockReason);
  check("İnşa menüsünde Büyük Tarla hemen Sebze Bahçesi'nin yanında", BUILD_MENU.indexOf('field') === BUILD_MENU.indexOf('garden') + 1);

  st.town.tier = 2;
  const field = sim.place('field');
  check("Köy'de Büyük Tarla kurulur; varsayılan next = 'wheat', stage = 'fallow'", Boolean(field && field.functional && field.field?.next === 'wheat' && field.field?.stage === 'fallow' && field.field?.crop === null), JSON.stringify(field?.field));

  // ---- 2. İlkbaharda ekim (sowWork), günlük bakım ve işçinin başka işe geçmesi
  const fieldsSys = sc().fields;
  st.time.day = dayOf('spring', 1);
  setDry();
  fieldsSys.setCrop(field, 'barley');
  fieldsSys.syncBuilding(field);
  // Saf işçi-saati doğrulaması: sowWork = 6 saat -> 5 saatte hâlâ sowing, 6. saatte growing
  for (let i = 0; i < FIELD_CROPS.barley.sowWork - 1; i++) fieldsSys.work(field, 60);
  const stillSowing = field.field.stage === 'sowing' && field.field.crop === 'barley';
  fieldsSys.work(field, 60);
  const becameGrowing = field.field.stage === 'growing' && field.field.progress === 0 && !field.field.tendedToday && !field.idle;
  // 1 işçi-saati bakım -> tendedToday = true, idle = true, work() false döner
  const tendRet = fieldsSys.work(field, 60 * FIELD.tendHours);
  const afterTend = field.field.tendedToday === true && field.idle === true && tendRet === false;
  check('ekim sowWork (6) işçi-saati sürer → growing; 1 saat bakımla tendedToday ve idle = true olur', stillSowing && becameGrowing && afterTend, `sowing=${stillSowing} growing=${becameGrowing} afterTend=${afterTend}`);

  // Canlı işçilerle: ilkbaharda 2 işçi eker, bakımı bitirince tarla boşta kalır ve işçiler başka işe (oduncu kulübesine) gider
  fieldsSys.resetToFallow(field);
  fieldsSys.setCrop(field, 'barley');
  const lumber = st.buildings.find((b) => b.type === 'lumberHut' && b.functional) ?? sim.place('lumberHut');
  st.time.day = dayOf('spring', 1);
  st.time.hour = 8;
  st.time.minute = 0;
  setDry();
  fieldsSys.syncBuilding(field);
  st.resources.wood = 50; // (51) depo doluyken oduncu kulübesi dinlenir: işçilerin gideceği iş açık olsun
  let sawFieldWorkers = 0;
  let idleWithFreeWorker = false;
  for (let h = 0; h < 20; h++) {
    setDry();
    sim.give({ food: Math.max(st.resources.food, 200) });
    for (let k = 0; k < 4; k++) {
      sim.step(56);
      if (field.workerIds.size > sawFieldWorkers) sawFieldWorkers = field.workerIds.size;
      if (field.field.stage === 'growing' && field.field.tendedToday && field.idle && field.workerIds.size === 0) {
        if (st.characters.some((c) => c.task?.workBuildingId && c.task.workBuildingId !== field.id)) {
          idleWithFreeWorker = true;
        }
      }
    }
    if (idleWithFreeWorker) break;
  }
  st.resources.wood = 999; // sonraki bölümler eskisi gibi bol odunla
  check('canlı işçiler ilkbaharda tarlayı ekip bakımını bitirir; büyürken tarla boşta (idle) kalır ve işçiler başka işe gider', sawFieldWorkers >= 1 && field.field.stage === 'growing' && field.field.tendedToday && field.idle && idleWithFreeWorker, `maxİşçi=${sawFieldWorkers} aşama=${field.field.stage} bakıldı=${field.field.tendedToday} idle=${field.idle} başkaİş=${idleWithFreeWorker}`);

  // ---- 3. Büyüme süresi: bakımlı kuru ≈ 3 gün (±%10), bakımsız daha uzun, yağmurlu daha kısa
  const simulateGrowthHours = (cropKey, { tended, raining }) => {
    st.time.day = dayOf('spring', 1);
    if (raining) setRain();
    else setDry();
    const f = field.field;
    f.stage = 'growing';
    f.crop = cropKey;
    f.progress = 0;
    f.tendedToday = tended;
    f.tendedDays = 0;
    f.grownDays = 0;
    f.yieldLeft = 0;
    let hours = 0;
    while (f.stage === 'growing' && hours < 300) {
      hours++;
      fieldsSys.onHour();
      if (hours % 24 === 0 && f.stage === 'growing') {
        fieldsSys.onNewDay(dayOf('spring', 1 + ((hours / 24) % 4)));
        f.tendedToday = tended;
      }
    }
    return hours;
  };
  const hTendedDry = simulateGrowthHours('barley', { tended: true, raining: false });
  const hUntendedDry = simulateGrowthHours('barley', { tended: false, raining: false });
  const hTendedRain = simulateGrowthHours('barley', { tended: true, raining: true });
  const expectedDry = FIELD_CROPS.barley.growDays * 24;
  check('bakımlı + kuru arpa ≈ 3 gün (±%10); bakımsız daha uzun (/0,6); yağmurlu daha kısa (×1,25)', Math.abs(hTendedDry - expectedDry) <= expectedDry * 0.1 && hUntendedDry > hTendedDry * 1.5 && hTendedRain < hTendedDry * 0.85, `bakımlı=${hTendedDry}s bakımsız=${hUntendedDry}s yağmurlu=${hTendedRain}s`);

  // ---- 4. Hasat: boş kilere yield × careRatio (±1) arpa girer, nadasa döner, ilkbaharda ikinci ekim başlar
  st.time.day = dayOf('spring', 2);
  setDry();
  st.resources.barley = 0;
  const f4 = field.field;
  f4.stage = 'growing';
  f4.crop = 'barley';
  f4.next = 'barley';
  f4.grownDays = 3;
  f4.tendedDays = 2; // careRatio = 0.6 + 0.4 * (2/3) = 0.8667 -> round(90 * 0.8667) = 78
  f4.tendedToday = false;
  f4.progress = 1;
  const expectedCareYield = Fields.harvestYield(f4);
  f4.stage = 'ripe';
  f4.yieldLeft = expectedCareYield;
  let harvestedEv = null;
  const offHarv = game.events.on('field:harvested', (p) => { harvestedEv = p; });
  for (let i = 0; i < 30 && f4.stage !== 'fallow'; i++) fieldsSys.work(field, 60);
  offHarv();
  const harvestedAmt = st.resources.barley;
  const returnedFallow = f4.stage === 'fallow' && f4.yieldLeft === 0 && harvestedEv?.crop === 'barley';
  const secondSowStarted = !field.idle && fieldsSys.work(field, 60) === true && f4.stage === 'sowing' && f4.crop === 'barley';
  check('hasat yield × careRatio (±1) kadar arpayı kilere koyar, nadasa döner ve ekim mevsiminde ikinci ekim başlar', Math.abs(harvestedAmt - expectedCareYield) <= 1 && returnedFallow && secondSowStarted, `hasat=${harvestedAmt} beklenen=${expectedCareYield} nadas=${returnedFallow} ikinciEkim=${secondSowStarted}`);

  // Sonbaharda nadas tarla ekim başlatmaz
  st.time.day = dayOf('autumn', 1);
  fieldsSys.resetToFallow(field);
  fieldsSys.syncBuilding(field);
  check('sonbaharda nadas tarla yeni ekim başlatmaz (idle = true)', field.idle === true && field.processStatus === FIELD_TEXT.idleOffSeason, field.processStatus);

  // ---- 5. Kiler dolu: hasat duraklar, Silo önerir; yer açılınca devam eder
  st.time.day = dayOf('summer', 1);
  const barleyLimit = Granary.storageLimit(st, 'barley');
  st.resources.barley = barleyLimit;
  f4.stage = 'ripe';
  f4.crop = 'barley';
  f4.yieldLeft = 40;
  f4.grownDays = 3;
  f4.tendedDays = 3;
  fieldsSys.syncBuilding(field);
  const fullStatus = Fields.fieldStatus(field, st);
  const blockedWork = fieldsSys.work(field, 60);
  const pausedFull = field.idle === true && /Ürün Silosu/.test(field.processStatus ?? '') && fullStatus.warnings.some((w) => /Ürün Silosu/.test(w)) && blockedWork === false && f4.yieldLeft === 40;
  // Yer açınca devam eder
  st.resources.barley = barleyLimit - 25;
  fieldsSys.syncBuilding(field);
  const resumedIdle = field.idle === false;
  for (let i = 0; i < 10 && f4.yieldLeft > 15; i++) fieldsSys.work(field, 60);
  check('kiler doluyken hasat duraklar (idle = true, Silo uyarısı); yer açılınca devam eder', pausedFull && resumedIdle && st.resources.barley === barleyLimit && f4.yieldLeft === 15, `durak=${pausedFull} devam=${resumedIdle} stok=${st.resources.barley}/${barleyLimit} kalan=${f4.yieldLeft}`);

  // ---- 6. Kış kuralları: olgun yarıya iner, büyüyen kaybedilir, kışın işçi gelmez, ilkbaharda yeniden başlar
  const toasts = [];
  const offToast = game.events.on('toast', (t) => toasts.push(t));
  // Sonbahar son günü (kışa 1 gün) uyarı (42.0: son gün takvimden)
  st.time.day = dayOf('autumn', getSeason(1).daysInSeason);
  f4.stage = 'ripe';
  f4.crop = 'wheat';
  f4.yieldLeft = 100;
  const preWinterWarn = Fields.fieldStatus(field, st).warnings.some((w) => /Kışa 1 gün/.test(w));
  // Kışın ilk günü: olgun tarlanın yieldLeft'i yarıya iner
  const winter1 = dayOf('winter', 1);
  st.time.day = winter1;
  fieldsSys.onNewDay(winter1);
  const ripeHalved = f4.stage === 'ripe' && f4.yieldLeft === 50 && field.idle === true && toasts.some((t) => /yarısı yattı/.test(t.text));
  // Kışın işçi gelmez ve work() false döner
  const winterWorkRet = fieldsSys.work(field, 60);
  stepHours(6, () => sim.give({ food: Math.max(st.resources.food, 200) }));
  const noWinterWorkers = winterWorkRet === false && field.idle === true && field.workerIds.size === 0;
  // İlkbaharda (kilerde yer varken) kalan hasat yeniden açılır
  st.time.day = dayOf('spring', 1);
  st.resources.food = 40;
  fieldsSys.syncBuilding(field);
  const springResumesRipe = field.idle === false && f4.yieldLeft === 50;
  // Büyüyen ekin kışın kaybedilir -> fallow
  f4.stage = 'growing';
  f4.crop = 'vegetables';
  f4.progress = 0.6;
  f4.yieldLeft = 0;
  st.time.day = winter1;
  fieldsSys.onNewDay(winter1);
  const growingLost = f4.stage === 'fallow' && f4.crop === null && toasts.some((t) => /soğuktan yattı/.test(t.text));
  // İlkbaharda fallow tarla yeniden ekime açılır
  st.time.day = dayOf('spring', 1);
  fieldsSys.syncBuilding(field);
  const springResumesFallow = field.idle === false && f4.stage === 'fallow';
  offToast();
  check('kış: uyarı çıkar, olgun hasat yarıya iner, büyüyen kaybedilir, kışın işçi gelmez, ilkbaharda yeniden başlar', preWinterWarn && ripeHalved && noWinterWorkers && springResumesRipe && growingLost && springResumesFallow, `uyarı=${preWinterWarn} yarı=${ripeHalved} işçiYok=${noWinterWorkers} baharHasat=${springResumesRipe} büyüyenKayıp=${growingLost} baharEkim=${springResumesFallow}`);

  // ---- 7. Ekin seçimi (ui:setFieldCrop) ve Yapı Bilgi Paneli
  st.time.day = dayOf('spring', 1);
  setDry();
  f4.stage = 'growing';
  f4.crop = 'barley';
  f4.next = 'barley';
  f4.progress = 0.45;
  f4.tendedToday = true;
  f4.tendedDays = 1;
  f4.grownDays = 1;
  let cropEv = null;
  const offCrop = game.events.on('field:cropChanged', (p) => { cropEv = p; });
  game.events.emit('ui:setFieldCrop', { buildingId: field.id, crop: 'vegetables' });
  const afterValid = field.field.next;
  const activeKept = field.field.crop;
  game.events.emit('ui:setFieldCrop', { buildingId: field.id, crop: 'unicornCrop' });
  const afterInvalid = field.field.next;
  offCrop();

  game.events.emit('ui:selectBuilding', field.id);
  game.render(0);
  const fieldBtns = qa('.field-crop-mode').map((b) => [b.dataset.fieldCrop, b.classList.contains('is-active')]);
  const panelText = q('.building-field')?.textContent ?? '';
  const hasBar = Boolean(q('.building-field .field-progress'));
  game.events.emit('ui:selectBuilding', null);
  check('ui:setFieldCrop next değiştirir (ekili ekine dokunmaz), geçersiz reddedilir; panelde durum, çubuk ve 3 düğme var', afterValid === 'vegetables' && activeKept === 'barley' && afterInvalid === 'vegetables' && cropEv?.crop === 'vegetables' && fieldBtns.length === 3 && fieldBtns.some(([k, a]) => k === 'vegetables' && a) && hasBar && /Arpa büyüyor/.test(panelText), `${afterValid}/${activeKept}/${afterInvalid} btns=${JSON.stringify(fieldBtns)}`);

  // ---- 8. Yem önceliği (önce arpa, sonra yiyecek) ve kiler kıtlığında arpa muafiyeti
  const coop = sim.place('chickenCoop');
  const barn = sim.place('cowBarn');
  const herdSys = sc().herds;
  st.time.day = dayOf('summer', 1);
  // Bol kiler + arpa -> ikisi de önce arpa yer, yiyeceğe dokunulmaz
  st.resources.barley = 40;
  st.resources.food = 200;
  coop.feedCredit = 0;
  barn.feedCredit = 0;
  const coopFed1 = herdSys.feed(coop, 4); // 4 * 0.5 = 2 arpa
  const barnFed1 = herdSys.feed(barn, 8); // 8 * 0.25 = 2 arpa
  const ateBarleyFirst = coopFed1 === 4 && barnFed1 === 8 && st.resources.barley === 36 && st.resources.food === 200;
  // Kiler kıt (besin < nüfus × 4) + arpa var -> arpa gıda olmadığı için yine verilir!
  for (const k of Diet.foodKeys()) st.resources[k] = 0;
  st.resources.food = 4;
  st.pantry.credit = 0;
  st.resources.barley = 20;
  coop.feedCredit = 0;
  barn.feedCredit = 0;
  const scarceSupply = TS.foodSupply(st);
  const coopFed2 = herdSys.feed(coop, 4);
  const barnFed2 = herdSys.feed(barn, 8);
  const barleyAllowedInScarce = scarceSupply < st.characters.length * 4 && coopFed2 === 4 && barnFed2 === 8 && st.resources.barley === 16 && st.resources.food === 4 && coop.feedShort === null && barn.feedShort === null;
  // Arpa bitince kiler kıtken yiyecek verilmez (guard)
  st.resources.barley = 0;
  coop.feedCredit = 0;
  barn.feedCredit = 0;
  const coopBlocked = herdSys.feed(coop, 4);
  const barnBlocked = herdSys.feed(barn, 8);
  const foodBlockedInScarce = coopBlocked === 0 && barnBlocked === 0 && st.resources.food === 4 && coop.feedShort === 'guard' && barn.feedShort === 'guard';
  check('kümes ve ahır önce arpa yer; kiler kıtken arpa verilir ama yiyecek verilmez', ateBarleyFirst && barleyAllowedInScarce && foodBlockedInScarce, `önceArpa=${ateBarleyFirst} kıtlıkArpa=${barleyAllowedInScarce} kıtlıkYiyecekEngel=${foodBlockedInScarce}`);

  // ---- 9. Sofra: sebze (Meyve ve Sebze grubu, foodValue 1,5) ve bir gün sonra dietVariety ≥ 2
  const eco = sc().economy;
  for (const k of Diet.foodKeys()) st.resources[k] = 0;
  st.resources.food = 50;
  st.resources.vegetables = 30;
  st.pantry.credit = 0;
  const meal = eco.consumeFood(3, { history: ['grain', 'grain', 'grain'] });
  const ateVeg = meal.ok && JSON.stringify(meal.groups) === '["produce"]' && st.resources.vegetables === 28 && st.resources.food === 50;
  st.time.hour = 6;
  st.time.minute = 0;
  st.diet.today = {};
  const dayStart = st.time.day;
  stepHours(28, () => {
    st.resources.vegetables = Math.max(st.resources.vegetables, 40);
    st.resources.food = Math.max(st.resources.food, 150);
  });
  check('tahıl geçmişli sakin sebze yer (produce, 1,5 değer); bir gün sonra dietVariety ≥ 2', ateVeg && st.time.day > dayStart && Diet.dietVariety(st) >= 2 && (st.diet.yesterday?.produce ?? 0) > 0, `sebze=${ateVeg} çeşit=${Diet.dietVariety(st)} dün=${JSON.stringify(st.diet.yesterday)}`);

  // ---- 10. Depo/silo, ticaret ve Mallar penceresi
  check('AGRI_KEYS ve SPOILAGE.keys arpa ve sebzeyi içerir; liman ve tüccar fiyatları doğru', AGRI_KEYS.includes('barley') && AGRI_KEYS.includes('vegetables') && SPOILAGE.keys.includes('barley') && SPOILAGE.keys.includes('vegetables') && EXPORT.values.barley === 1 && EXPORT.values.vegetables === 2 && Boolean(TRADE_OFFERS.find((o) => o.id === 'barleySack' && !o.minTier)) && Boolean(TRADE_OFFERS.find((o) => o.id === 'sellVegetables' && o.minTier === 2)));

  q('.goods-toggle').click();
  game.render(0);
  const barleyCard = q('.goods-card[data-resource="barley"]');
  barleyCard?.click();
  game.render(0);
  const barleyDetail = q('.goods-detail')?.textContent ?? '';
  const vegCard = q('.goods-card[data-resource="vegetables"]');
  vegCard?.click();
  game.render(0);
  const vegDetail = q('.goods-detail')?.textContent ?? '';
  q('.goods-toggle').click();
  check('Mallar penceresi: Arpa ve Sebze Tarım Ürünleri altında; kaynak Büyük Tarla, arpada yem kullanımı, sebzede Meyve ve Sebze', barleyCard?.closest('.goods-category')?.dataset.category === 'crop' && vegCard?.closest('.goods-category')?.dataset.category === 'crop' && /Büyük Tarla/.test(barleyDetail) && /döngülü: ek → büyüt → hasat/.test(barleyDetail) && /Tavuk Kümesi/.test(barleyDetail) && /İnek Ahırı/.test(barleyDetail) && /Büyük Tarla/.test(vegDetail) && /Besin grubu: Meyve ve Sebze/.test(vegDetail), `${barleyDetail.slice(0, 140)} || ${vegDetail.slice(0, 140)}`);

  // ---- 11. Çizim: tüm aşamalar, ekinler, büyüme basamakları, kış ve sahne çizimi
  const badSprites = [];
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    for (const stage of FIELD.stages) {
      for (const crop of Object.keys(FIELD_CROPS)) {
        for (const growth of [0, 0.4, 0.85]) {
          try {
            const s = getStructureSprite('field', { season, fieldStage: stage, fieldCrop: crop, growth });
            if (!s || s.width !== 64 || s.height !== 64) badSprites.push(`${season}:${stage}:${crop}:${growth}`);
          } catch (e) {
            badSprites.push(`${season}:${stage}:${crop}:${e}`);
          }
        }
      }
    }
  }
  let renderOk = true;
  try {
    sc().camera.centerOn(field.x + field.width / 2, field.y + field.height / 2, 1280, 800);
    game.render(0);
  } catch (e) {
    renderOk = String(e);
  }
  check('Büyük Tarla her aşama, ekin, büyüme basamağı ve kışta 64x64 çiziliyor; sahnede hatasız', !badSprites.length && renderOk === true, badSprites.slice(0, 3).join(',') || String(renderOk));

  // ---- 12. Kayıt / yükleme ve eski v42 fikstürü
  st.time.day = dayOf('spring', 2);
  const fSave = field.field;
  fSave.stage = 'growing';
  fSave.crop = 'barley';
  fSave.next = 'vegetables';
  fSave.progress = 0.4;
  fSave.tendedToday = true;
  fSave.tendedDays = 2;
  fSave.grownDays = 2;
  fSave.sownDay = 2;
  fSave.yieldLeft = 0;

  const garden = st.buildings.find((b) => b.type === 'garden') ?? sim.place('garden');
  const snap = sc().saves.snapshot();
  const snapField = snap.buildings.find((b) => b.id === field.id);
  const snapGarden = snap.buildings.find((b) => b.id === garden.id);
  sc().saves.write('main');
  game.events.emit('ui:load');
  sim.step(5);
  const loadedField = game.state.buildings.find((b) => b.type === 'field');
  check('kayıt/yükleme: growing (%40) tarla durumu (aşama, ilerleme, next, sayaçlar) korunur; bahçede field alanı yok', CONFIG.SAVE_VERSION === 43 && snapField?.field?.stage === 'growing' && !('field' in snapGarden) && loadedField?.field?.stage === 'growing' && loadedField.field.crop === 'barley' && loadedField.field.next === 'vegetables' && Math.abs(loadedField.field.progress - 0.4) < 0.05 && loadedField.field.tendedToday === true && loadedField.field.tendedDays === 2 && loadedField.field.grownDays === 2 && loadedField.field.sownDay === 2, JSON.stringify(loadedField?.field));

  const raw = await (await fetch('/tools/sim/fixtures/save-v42-asama34.1.json')).text();
  localStorage.setItem('lmgame.save.v2', raw);
  game.events.emit('ui:load');
  sim.step(225);
  check('eski v42 fikstürü çökmeden açılır; arpa ve sebze 0 başlar', game.state.characters.length > 0 && game.state.resources.barley === 0 && game.state.resources.vegetables === 0, `sakin=${game.state.characters.length} arpa=${game.state.resources.barley} sebze=${game.state.resources.vegetables}`);

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
