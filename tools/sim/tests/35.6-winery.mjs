// Aşama 35.6 testleri: Şaraphane (mahzende yıllanma), Bağbozumu ve şarap ticareti.
// Kullanım: node tools/sim/tests/35.6-winery.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 35.6
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });

  const { CONFIG } = await import('/src/config.js');
  const { RESOURCES } = await import('/src/data/resources.js');
  const { BUILDINGS, BUILD_MENU } = await import('/src/data/buildings.js');
  const { CELLAR_SHARES, VINTAGE, WINE_TEXT } = await import('/src/data/wine.js');
  const { EXPORT, TRADE_OFFERS } = await import('/src/data/trade.js');
  const { CONTRACTS, CONTRACT_MIN_PREMIUM } = await import('/src/data/tradePost.js');
  const { MOODLETS, MOODLET_KEYS, MOOD_LINES, MOOD_REASONS, TRAIT_LINES } = await import('/src/data/moodlets.js');
  const { getSeason } = await import('/src/data/seasons.js');
  const { getStructureSprite, WINERY_ART, VINEYARD_ART } = await import('/src/art/sprites/index.js');
  const { getIconDataURL, getCarrySprite } = await import('/src/art/ui/index.js');
  const Cellar = await import('/src/systems/Cellar.js');
  const Diet = await import('/src/systems/Diet.js');
  const TP = await import('/src/systems/TradePost.js');
  const { hasMoodlet } = await import('/src/systems/Moodlets.js');

  const sc = () => game.scenes.current;
  const st = () => game.state;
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
  const firstReason = (type) => {
    const cons = sc().construction;
    const { x0, y0, x1, y1 } = sc().world.map.openBounds;
    for (let y = y0; y < y1 - 4; y++) {
      for (let x = x0; x < x1 - 4; x++) {
        const r = cons.checkPlacement(type, x, y);
        if (r.reason) return r.reason;
      }
    }
    return '';
  };

  // ---- 1. Şaraphane seviye kilidi, menü sırası ve üzümsüz boşta durumu
  sim.give({ wood: 999, stone: 999, iron: 99, food: 400, gold: 999 });
  st().town.tier = 2;
  const lockTier2 = firstReason('winery');
  st().town.tier = 3;
  const winery = sim.place('winery');
  st().resources.grapes = 0;
  sc().structures.update({ gameMinutes: 0, hour: 10 });
  check("Şaraphane Köy'de kilitli, Kasaba'da kurulur; menüde Şerbethane'nin ardından",
    /Kasaba seviyesine ulaşınca açılır/.test(lockTier2) &&
    Boolean(winery && winery.functional && winery.cellar?.share === 'half' && winery.cellar.casks.length === 0) &&
    BUILD_MENU.indexOf('winery') === BUILD_MENU.indexOf('brewery') + 1 &&
    BUILDINGS.winery.category === BUILDINGS.brewery.category &&
    BUILDINGS.winery.luxury === true,
    `kilit="${lockTier2}" pay=${winery?.cellar?.share}`);
  check('kilerde üzüm yokken şaraphane boşta ve durum metni doğru',
    winery.idle === true &&
    winery.processStatus?.includes('kilerde üzüm yok (Bağ sonbaharda hasat verir)'),
    `idle=${winery.idle} durum="${winery.processStatus}"`);

  // ---- 2. 4 üzüm -> 1 şarap ve pay kuralları (none / all / half, sayaçla rastgelesiz)
  const makeBatch = (count) => {
    st().resources.grapes = count * 4;
    st().resources.wine = 0;
    winery.productionBuffer = 0;
    sc().behavior.process(winery, count * 60, null);
  };

  // share = 'none' -> hepsi kilerde
  sc().cellar.setShare(winery, 'none');
  winery.cellar.casks = [];
  winery.cellar.counter = 0;
  makeBatch(4);
  const noneOk = st().resources.grapes === 0 && st().resources.wine === 4 && winery.cellar.casks.length === 0;

  // share = 'all' -> hepsi fıçıda
  sc().cellar.setShare(winery, 'all');
  winery.cellar.casks = [];
  winery.cellar.counter = 0;
  makeBatch(4);
  const allOk = st().resources.grapes === 0 && st().resources.wine === 0 && winery.cellar.casks.length === 4;

  // share = 'half' -> her 2 şaraptan 1'i fıçıda (sayaçla, rastgelesiz)
  sc().cellar.setShare(winery, 'half');
  winery.cellar.casks = [];
  winery.cellar.counter = 0;
  makeBatch(6);
  const halfOk = st().resources.grapes === 0 && st().resources.wine === 3 && winery.cellar.casks.length === 3 && winery.cellar.counter === 6;

  check("4 üzüm -> 1 şarap; pay 'none' (kilerde), 'all' (fıçıda), 'half' (her 2'den 1'i, sayaçla)",
    noneOk && allOk && halfOk,
    `none=${noneOk} all=${allOk} half=${halfOk} (wine=${st().resources.wine} casks=${winery.cellar.casks.length})`);

  // ---- 3. Yıllanma (ageDays), kiler doluysa fıçıda bekleme, mahzen doluyken şarabın kilerde kalması
  const ageDays = BUILDINGS.winery.cellar.ageDays;
  const cap = BUILDINGS.winery.cellar.capacity;
  const toasts = [];
  const offToast = game.events.on('toast', (t) => toasts.push(t));
  st().time.day = 10;
  st().resources.agedWine = 0;
  st().stats.goods.agedWine = 0;
  winery.cellar.casks = [10, 12]; // 10'daki gün 18'de, 12'deki gün 20'de yıllanır
  sc().cellar.onNewDay(17);
  const notYetAged = st().resources.agedWine === 0 && winery.cellar.casks.length === 2;
  st().time.day = 10 + ageDays;
  sc().cellar.onNewDay(st().time.day);
  const agedFirst = st().resources.agedWine === 1 &&
    winery.cellar.casks.length === 1 &&
    winery.cellar.casks[0] === 12 &&
    toasts.some((t) => t.text === WINE_TEXT.firstAged) &&
    st().journal.some((e) => e.text === WINE_TEXT.firstAged);

  // Kiler doluyken yıllanmış fıçı mahzende bekler + panel uyarısı
  const agedLimit = sc().economy.limit('agedWine');
  st().resources.agedWine = agedLimit;
  st().time.day = 12 + ageDays;
  sc().cellar.onNewDay(st().time.day);
  const sumFullPantry = Cellar.cellarSummary(winery, st());
  const waitedInCellar = winery.cellar.casks.length === 1 && sumFullPantry.ripe === 1 && sumFullPantry.waitingForRoom === true;
  // Yer açılınca ertesi gün dönümünde kilere çıkar
  st().resources.agedWine = 0;
  sc().cellar.onNewDay(st().time.day + 1);
  const releasedAfterRoom = st().resources.agedWine === 1 && winery.cellar.casks.length === 0;

  // Mahzen doluyken şarap kilerde kalır
  sc().cellar.setShare(winery, 'all');
  winery.cellar.casks = Array.from({ length: cap }, () => st().time.day);
  const fullShouldNot = Cellar.shouldCellar(winery.cellar, cap) === false;
  makeBatch(2);
  const overflowStayedInPantry = st().resources.wine === 2 && winery.cellar.casks.length === cap;

  check('ageDays gün sonra agedWine çıkar (ilk bildirim + günlük); kiler doluysa bekler; mahzen doluyken şarap kilerde kalır',
    notYetAged && agedFirst && waitedInCellar && releasedAfterRoom && fullShouldNot && overflowStayedInPantry,
    `notYet=${notYetAged} first=${agedFirst} wait=${waitedInCellar} rel=${releasedAfterRoom} full=${overflowStayedInPantry}`);

  // ---- 4. Mahzen paneli (başlık, fıçı sayısı, fıçı kutuları, pay düğmeleri, satış ipucu)
  st().time.day = 20;
  winery.cellar.share = 'half';
  winery.cellar.casks = [15, 17, 19]; // en yakını 15 -> 8 - 5 = 3 gün sonra
  st().resources.agedWine = 0;
  game.events.emit('ui:selectBuilding', winery.id);
  game.render(0);
  const cellarText = q('.building-cellar')?.textContent ?? '';
  const caskBoxes = qa('.building-cellar .cellar-cask').length;
  const filledBoxes = qa('.building-cellar .cellar-cask.is-filled').length;
  const activeShareBefore = q('.building-cellar .cellar-share-mode.is-active')?.dataset.cellarShare;
  q('.building-cellar .cellar-share-mode[data-cellar-share="all"]')?.click();
  game.render(0);
  const activeShareAfter = q('.building-cellar .cellar-share-mode.is-active')?.dataset.cellarShare;
  check('mahzen paneli: başlık, fıçı sayısı ve en yakın gün, 12 fıçı kutusu, pay düğmeleri ve satış ipucu',
    /Mahzen/.test(cellarText) &&
    /Fıçılar: 3 \/ 12 · en yakını 3 gün sonra yıllanır/.test(cellarText) &&
    caskBoxes === cap &&
    filledBoxes === 3 &&
    activeShareBefore === 'half' &&
    activeShareAfter === 'all' &&
    winery.cellar.share === 'all' &&
    /Şimdi: şarap 14 altın · yıllanınca 32 altın/.test(cellarText),
    `${cellarText.slice(0, 180)} | boxes=${caskBoxes}/${filledBoxes} share=${activeShareBefore}->${activeShareAfter}`);

  // ---- 5. Kayıt: 3 farklı günlü fıçı ve pay kaydedilip yüklenince aynı; SAVE_VERSION 43 (42.0); eski fikstür açılır
  winery.cellar.share = 'all';
  winery.cellar.casks = [15, 17, 19];
  winery.cellar.counter = 7;
  const wineryId = winery.id;
  const snap = sc().saves.snapshot();
  const rawWinery = snap.buildings.find((b) => b.id === wineryId);
  const nonWineryHasCellar = snap.buildings.some((b) => b.type !== 'winery' && 'cellar' in b);
  sc().saves.write('main');
  const savedEnvelope = JSON.parse(localStorage.getItem('lmgame.save.v2'));
  game.events.emit('ui:load');
  const loadedWinery = sc().world.getBuilding(wineryId);
  const cellarRestored = Boolean(loadedWinery?.cellar) &&
    loadedWinery.cellar.share === 'all' &&
    JSON.stringify(loadedWinery.cellar.casks) === '[15,17,19]' &&
    loadedWinery.cellar.counter === 7;
  check('kayıt sürümü 43 (42.0); 3 fıçılı mahzen ve pay kaydedilip yüklenince aynı; diğer yapılara cellar yazılmaz',
    CONFIG.SAVE_VERSION === 43 && savedEnvelope?.version === 43 && rawWinery?.cellar && !nonWineryHasCellar && cellarRestored,
    `v=${savedEnvelope?.version} nonWinery=${nonWineryHasCellar} restored=${JSON.stringify(loadedWinery?.cellar)}`);

  // ---- 6. Bağbozumu: ripe -> vintage=true, workerSlots=2+4, boştaki/farklı meslekli sakinler gelir, vintage_joy + anı, yükleme sonrası yeniden true
  st().town.tier = 3;
  sim.give({ wood: 999, stone: 999, food: 400, gold: 999 });
  const cons = sc().construction;
  const { x0, y0, x1, y1 } = sc().world.map.openBounds;
  let vSpot = null;
  for (let y = y0 + 2; y < y1 - 5 && !vSpot; y++) {
    for (let x = x0 + 2; x < x1 - 5 && !vSpot; x++) {
      if (cons.checkPlacement('vineyard', x, y).ok && sc().world.isReachable(x + 1, y + 3)) vSpot = { x, y };
    }
  }
  const vine = vSpot ? cons.placeSite('vineyard', vSpot.x, vSpot.y).building : null;
  if (vine) {
    const j = sc().jobs.jobs.find((x) => x.buildingId === vine.id);
    if (j) sc().jobs.cancel(j);
    cons.complete(vine);
  }
  const autumnDay = dayOf('autumn', 1, 20);
  st().time.day = autumnDay;
  st().time.hour = 8;
  st().time.minute = 0;
  st().resources.grapes = 0;
  vine.field.crop = 'vines';
  vine.field.stage = 'growing';
  vine.field.mature = true;
  vine.field.plantedDay = 1;
  vine.field.harvestsThisSeason = 0;
  const adults = st().characters.filter((c) => !c.isChild && !c.retired && !c.role);
  for (const c of adults) {
    c.needs.hunger = 95;
    c.needs.energy = 95;
    c.needs.fun = 70;
    c.needs.social = 80;
    c.task = null;
    c.workplaceId = null;
    c.moodlets = [];
  }
  // İki sakini açıkça çiftçi olmayan (oduncu / taşçı) ustalar yap
  const nonFarmers = [adults[2], adults[3]].filter(Boolean);
  if (nonFarmers[0]) nonFarmers[0].skills = { woodcutting: 600 };
  if (nonFarmers[1]) nonFarmers[1].skills = { masonry: 600 };

  const slotsBefore = vine.workerSlots;
  sc().fields.ripenField(vine);
  const vintageStarted = vine.vintage === true &&
    slotsBefore === 2 &&
    vine.workerSlots === 2 + VINTAGE.extraHands &&
    st().journal.some((e) => e.text === WINE_TEXT.vintageStart);

  // Bağ panelinde Bağbozumu satırı görünür
  game.events.emit('ui:selectBuilding', vine.id);
  game.render(0);
  const vinePanelText = q('.building-field')?.textContent ?? '';
  const vinePanelOk = /Bağbozumu: \d+ kişi bağda/.test(vinePanelText);

  // Kaydet / yükle sırasında hâlâ hasatta olan bağda vintage yeniden true kurulur (kayda yazılmadan)
  const vineSnap = sc().saves.snapshot();
  const rawVine = vineSnap.buildings.find((b) => b.id === vine.id);
  const vintageNotSaved = rawVine && !('vintage' in rawVine) && !('vintageHelpers' in rawVine);
  const vineId = vine.id;
  sc().saves.write('main');
  game.events.emit('ui:load');
  const vineAfterLoad = sc().world.getBuilding(vineId);
  const vintageRebuilt = vineAfterLoad?.vintage === true && vineAfterLoad.workerSlots === 2 + VINTAGE.extraHands;

  // Boştaki sakinler (en az biri farklı meslekli) bağa gelir ve hasadı bitirir -> vintage_joy + anı
  const adults2 = st().characters.filter((c) => !c.isChild && !c.retired && !c.role);
  for (const c of adults2) { c.needs.hunger = 95; c.needs.energy = 95; c.needs.fun = 70; c.needs.social = 80; c.task = null; c.workplaceId = null; c.moodlets = []; }
  const nfIds = new Set(nonFarmers.map((c) => c.id));
  for (const c of adults2) if (nfIds.has(c.id)) c.skills = { woodcutting: 600 };

  let maxWorkers = 0;
  const seen = new Set();
  for (let h = 0; h < 36 && vineAfterLoad.vintage; h++) { // (42.1) hasat 110 -> 193: aynı eller daha uzun sürer (20 x 7/4 = 35 saat)
    sim.step(225);
    maxWorkers = Math.max(maxWorkers, vineAfterLoad.workerIds.size);
    for (const id of vineAfterLoad.workerIds) seen.add(id);
  }
  const nonFarmerCame = [...seen].some((id) => nfIds.has(id));
  const joyReceived = adults2.some((c) => hasMoodlet(c, 'vintage_joy'));
  const memReceived = adults2.some((c) => (c.memories ?? []).some((m) => m.text === VINTAGE.memory));
  const endLogged = st().journal.some((e) => /Bağbozumu bitti: \d+ üzüm kilerde/.test(e.text));

  check('Bağbozumu: ripe -> vintage=true, workerSlots 2+4, panel satırı, kayda girmez ama yüklemede yeniden true',
    vintageStarted && vinePanelOk && vintageNotSaved && vintageRebuilt,
    `start=${vintageStarted} panel="${vinePanelText.slice(0, 80)}" notSaved=${vintageNotSaved} rebuilt=${vintageRebuilt}`);
  check('Bağbozumu hasat: ek eller (farklı meslekli dahil) gelir, bitince vintage=false, vintage_joy ve anı verilir',
    maxWorkers > 2 && nonFarmerCame && vineAfterLoad.vintage === false && vineAfterLoad.workerSlots === 2 && joyReceived && memReceived && endLogged,
    `maxW=${maxWorkers} nonFarm=${nonFarmerCame} vintage=${vineAfterLoad.vintage} joy=${joyReceived} mem=${memReceived} log=${endLogged}`);

  // ---- 7. Yöresel Talep ve ticaret fiyatları (1,4 primi)
  const winePrem = CONTRACTS.wine.gold / (CONTRACTS.wine.qty * EXPORT.values.wine);
  const agedPrem = CONTRACTS.agedWine.gold / (CONTRACTS.agedWine.qty * EXPORT.values.agedWine);
  st().stats.goods.wine = 0;
  st().stats.goods.agedWine = 0;
  const beforeReg = TP.regionalKeys(st());
  st().stats.goods.wine = 1;
  const afterWineReg = TP.regionalKeys(st());
  st().stats.goods.agedWine = 1;
  const afterAgedReg = TP.regionalKeys(st());
  const nextVisits = [0, 1, 2, 3].map((v) => TP.contractsFor(v, st()).map((c) => c.resource));
  check('Yöresel Talep: wine ve agedWine üretilince regionalKeys ve sonraki gemilere girer; 1,4 primi + takas teklifi',
    !beforeReg.includes('wine') && !beforeReg.includes('agedWine') &&
    afterWineReg.includes('wine') && !afterWineReg.includes('agedWine') &&
    afterAgedReg.includes('wine') && afterAgedReg.includes('agedWine') &&
    nextVisits.some((list) => list.includes('wine')) &&
    nextVisits.some((list) => list.includes('agedWine')) &&
    EXPORT.values.wine === 14 && EXPORT.values.agedWine === 32 &&
    winePrem >= CONTRACT_MIN_PREMIUM && agedPrem >= CONTRACT_MIN_PREMIUM &&
    Boolean(TRADE_OFFERS.find((o) => o.id === 'sellAgedWine' && o.minTier === 3)),
    `prems=${winePrem.toFixed(2)}/${agedPrem.toFixed(2)} reg=${afterAgedReg.join(',')}`);

  // ---- 8. Gıda değil + Mallar penceresi (Zanaat Ürünleri, şarap yıllanma notu)
  const notFood = !Diet.foodKeys().includes('wine') && !Diet.foodKeys().includes('agedWine') && !RESOURCES.wine.foodValue && !RESOURCES.agedWine.foodValue;
  q('.goods-toggle')?.click();
  game.render(0);
  const wineCard = q('.goods-card[data-resource="wine"]');
  const agedCard = q('.goods-card[data-resource="agedWine"]');
  wineCard?.click();
  game.render(0);
  const wineDetail = q('.goods-detail')?.textContent ?? '';
  agedCard?.click();
  game.render(0);
  const agedDetail = q('.goods-detail')?.textContent ?? '';
  q('.goods-toggle')?.click();
  check('Şarap ve Yıllanmış Şarap gıda değil; Mallar penceresinde Zanaat Ürünleri altında; şarapta yıllanma notu',
    notFood &&
    wineCard?.closest('.goods-category')?.dataset.category === 'craft' &&
    agedCard?.closest('.goods-category')?.dataset.category === 'craft' &&
    /Mahzende 8 gün bekleyince Yıllanmış Şarap olur/.test(wineDetail) &&
    /Şaraphane/.test(agedDetail),
    `notFood=${notFood} wine="${wineDetail.slice(0, 140)}" aged="${agedDetail.slice(0, 140)}"`);

  // ---- 9. Çizim (winery + vineyard vintage sepetleri + simgeler + taşıma demetleri + render) ve moodlet 35
  const seasons = ['spring', 'summer', 'autumn', 'winter'];
  const winerySpritesOk = seasons.every((season) =>
    [false, true].every((active) =>
      [0, 1].every((frame) => {
        const s = getStructureSprite('winery', { season, active, frame });
        return s && s.width === WINERY_ART.width && s.height === WINERY_ART.height;
      })
    )
  );
  const vineVintageSpriteOk = ['ripe', 'harvesting'].every((fieldStage) => {
    const s = getStructureSprite('vineyard', { season: 'autumn', fieldStage, fieldMature: true, growth: 0.5, vintage: true });
    return s && s.width === VINEYARD_ART.width && s.height === VINEYARD_ART.height;
  });
  const iconsOk = Boolean(getIconDataURL('wine') && getIconDataURL('agedWine') && getCarrySprite('wine') && getCarrySprite('agedWine'));
  let renderOk = true;
  try {
    const w = sc().world.getBuilding(wineryId);
    for (const b of [w, vineAfterLoad]) {
      if (!b) continue;
      sc().camera.centerOn(b.x + b.width / 2, b.y + b.height / 2, 1280, 800);
      game.render(0);
    }
  } catch (e) {
    renderOk = false;
  }
  check('çizim: winery tüm durumlarda, bağ Bağbozumu sepetleriyle, simge/taşıma demetleri ve game.render(0) hatasız',
    winerySpritesOk && vineVintageSpriteOk && iconsOk && renderOk,
    `winery=${winerySpritesOk} vine=${vineVintageSpriteOk} icons=${iconsOk} render=${renderOk}`);

  check('moodlet sayısı 36 (39.0); vintage_joy tanımı, sözleri ve kişilik sözleri (cheerful/glutton) tam',
    MOODLET_KEYS.length === 36 &&
    MOODLETS.vintage_joy?.layer === 'action' &&
    MOODLETS.vintage_joy.tone === 'positive' &&
    MOODLETS.vintage_joy.hours === 10 &&
    MOODLETS.vintage_joy.effects?.joyRateMul === 0.85 &&
    MOOD_LINES.vintage_joy?.length >= 2 &&
    Boolean(MOOD_REASONS.vintage_joy) &&
    Boolean(TRAIT_LINES.vintage_joy?.cheerful) &&
    Boolean(TRAIT_LINES.vintage_joy?.glutton),
    `sayı=${MOODLET_KEYS.length}`);

  // ---- 10. En yeni eski fikstür (save-v42.json) hatasız açılır
  const rawFixture = await (await fetch('/tools/sim/fixtures/save-v42.json')).text();
  localStorage.setItem('lmgame.save.v2', rawFixture);
  game.events.emit('ui:load');
  sim.step(20);
  check('eski fikstür (save-v42.json) hatasız açılır; wine/agedWine 0, hiçbir eski yapıda cellar yok',
    st().characters.length > 0 &&
    st().resources.wine === 0 &&
    st().resources.agedWine === 0 &&
    st().buildings.every((b) => b.cellar === null),
    `sakin=${st().characters.length} wine=${st().resources.wine}`);

  offToast();
  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
