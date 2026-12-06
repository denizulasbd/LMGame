// Aşama 44 testi: Akan Para (tek pazar, bakım kasabayla büyür, "Hazinen doldu" satırı).
// Denetlenenler: Liman satışının pazar doygunluğunu düşürmesi ve zamanla toparlanması; İskele ile Liman'ın aynı pazarı paylaşması;
// pazar doydu cümlesi (Liman paneli, Mallar penceresi); bakımın kademe ve nüfusla artması; ödenemeyen bakımda yıkım olmaması;
// "Hazinen doldu" satırının eşikte çıkması ve 7 günde bir sınırı; eski kayıttaki pazar çarpanlarının bozulmadan yüklenmesi.
// Kullanım: node tools/sim/tests/44-money.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 44
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const { CONFIG } = await import('/src/config.js');
  const { MARKET, MARKET_TEXT, CONTRACTS } = await import('/src/data/tradePost.js');
  const { UPKEEP, UPKEEP_SCALE } = await import('/src/data/upkeep.js');
  const { GUIDE_TREASURY, GUIDE_STEPS } = await import('/src/data/guide.js');
  const { portSale, priceMultiplier, contractPrice, marketSummary, restoreTradePost, marketLot } = await import('/src/systems/TradePost.js');
  const { portCargoValue } = await import('/src/systems/HarborSystem.js');
  const { dailyUpkeep, upkeepGoldFactor, upkeepCostOf, upkeepFactor, upkeepBuildingLine } = await import('/src/systems/Upkeep.js');
  const { treasuryFull, avgDailyIncome, goldTooltip } = await import('/src/systems/Money.js');
  const { repeatDue } = await import('/src/systems/Guide.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
  const sc = () => game.scenes.current;
  const setNow = (minutes) => { const t = game.state.time; t.day = Math.floor(minutes / 1440) + 1; t.hour = Math.floor((minutes % 1440) / 60); t.minute = minutes % 60; }; // totalMinutes yalnızca okunur
  const s = game.state;

  s.town.tier = 3;
  sim.give({ wood: 3000, stone: 3000, iron: 500, wool: 500, cloth: 200, sherbet: 200, gold: 5000, food: 500 });
  const harbor = sim.place('harbor', { instant: true, maxRadius: 40 });
  const post = sim.place('tradingPost', { instant: true, maxRadius: 40 });
  check('kurulum: Liman ve Ticaret İskelesi kuruldu', Boolean(harbor && post), `harbor=${Boolean(harbor)} post=${Boolean(post)}`);

  // ---------------------------------------------------------------------------
  // 1) Liman satışı pazar doygunluğunu düşürür (birim birim, doğrusal) ve zamanla toparlanır
  // ---------------------------------------------------------------------------
  s.tradePost.market = {};
  const lot = marketLot('cowCheese'); // sözleşme miktarı: 8
  const step = MARKET.drop / MARKET.streak / lot;
  const a8 = portSale(s, 'cowCheese', 8);
  const a40 = portSale(s, 'cowCheese', 40);
  const aHuge = portSale(s, 'cowCheese', 5000);
  check(
    '1a) portSale: bir parti %4 düşürür, ortalama yarı yolda; çok büyük yük tabana iner (yük kendi fiyatını da düşürür)',
    lot === CONTRACTS.cowCheese.qty && near(a8.after, 1 - 0.04) && near(a8.average, 1 - 0.02) && near(a40.after, 1 - step * 40) && near(a40.average, 1 - (step * 40) / 2) && aHuge.after === MARKET.floor && aHuge.average > MARKET.floor && aHuge.average < 0.6,
    `8: ${JSON.stringify(a8)} · 40: ${JSON.stringify(a40)} · 5000: ${JSON.stringify(aHuge)}`
  );

  s.trade.boat = { stage: 'docked', progress: 0, cargo: { cowCheese: 40 }, dockUntil: 0, grand: false };
  const expected = portCargoValue(s, { cowCheese: 40 });
  const goldBefore = s.resources.gold;
  sc().harbor.depart(harbor);
  const gained = s.resources.gold - goldBefore;
  const afterMarket = s.tradePost.market.cowCheese;
  check(
    '1b) Liman satışı: yük değeri doygunlukla azalır, pazar çarpanı satıştan sonraki değere iner',
    gained === expected && gained < 40 * 9 && gained > 40 * 9 * 0.85 && near(afterMarket, 1 - step * 40, 1e-3),
    `kazanç=${gained} beklenen=${expected} tam fiyat=${40 * 9} çarpan=${afterMarket}`
  );

  // Aynı yükü hemen yeniden satmak daha az kazandırır; başka bir mal etkilenmez
  s.trade.boat = { stage: 'docked', progress: 0, cargo: { cowCheese: 40 }, dockUntil: 0, grand: false };
  const g1 = s.resources.gold;
  sc().harbor.depart(harbor);
  const second = s.resources.gold - g1;
  check('1c) ikinci sefer aynı malı daha ucuza satar; satılmayan malın çarpanı yerinde (1)', second < gained && priceMultiplier(s, 'wine') === 1 && s.tradePost.market.wine === undefined, `ilk=${gained} ikinci=${second}`);

  // Çeşitli mal, tek maldan çok kazandırır: aynı toplam birim, 4 mal x 25 ya da 1 mal x 100
  s.tradePost.market = {};
  const single = portCargoValue(s, { wine: 100 });
  const perUnitSingle = single / (100 * 14);
  const perUnitMixed = portCargoValue(s, { wine: 25, cowCheese: 25, goatCheese: 25, pastirma: 25 }) / (25 * (14 + 9 + 11 + 9));
  check('1d) çeşitli mal satan, aynı toplam yükü tek maldan daha yüksek ortalama fiyatla satar', perUnitMixed > perUnitSingle, `birim başı tam fiyat oranı: çeşitli=${perUnitMixed.toFixed(3)} tek=${perUnitSingle.toFixed(3)}`);

  // Zamanla toparlanma: her yeni gün +recoverPerDay (1'e kadar), 1'e varınca kayıttan silinir
  s.tradePost.market = { cowCheese: 0.6, wood: 0.9 };
  game.events.emit('time:newDay', s.time.day + 1);
  const d1 = { c: s.tradePost.market.cowCheese, w: s.tradePost.market.wood };
  for (let i = 0; i < 10; i++) game.events.emit('time:newDay', s.time.day + 2 + i);
  check(
    '1e) pazar günler içinde toparlanır: her gün +%6, 1\'e varınca çarpan silinir',
    near(d1.c, 0.6 + MARKET.recoverPerDay) && near(d1.w, 0.96) && s.tradePost.market.wood === undefined && s.tradePost.market.cowCheese === undefined,
    `gün1=${JSON.stringify(d1)} 11 gün sonra=${JSON.stringify(s.tradePost.market)}`
  );

  // ---------------------------------------------------------------------------
  // 2) İskele ile Liman aynı pazarı kullanır
  // ---------------------------------------------------------------------------
  s.tradePost.market = {};
  const contractBase = contractPrice(s, { resource: 'cowCheese', gold: CONTRACTS.cowCheese.gold });
  s.trade.boat = { stage: 'docked', progress: 0, cargo: { cowCheese: 40 }, dockUntil: 0, grand: false };
  sc().harbor.depart(harbor); // Liman satar...
  const contractAfterPort = contractPrice(s, { resource: 'cowCheese', gold: CONTRACTS.cowCheese.gold }); // ...İskele sözleşmesi ucuzlar
  const portM = s.tradePost.market.cowCheese;
  // İskele satar (üçüncü ardışık satış %12 düşürür) ...
  s.stats.goods = { ...(s.stats.goods ?? {}), cowCheese: 5 };
  s.tradePost.streak = { resource: 'cowCheese', count: 2 };
  sc().tradePost.depart?.();
  s.tradePost.ship = null;
  const ship = sc().tradePost.arrive();
  const idx = ship.contracts.findIndex((c) => c.resource === 'cowCheese');
  s.resources.cowCheese = 100;
  const beforeComplete = s.tradePost.market.cowCheese; // gelişte +%5 toparlanmış olabilir
  const sold = idx >= 0 ? sc().tradePost.complete(idx) : 0;
  const m2 = s.tradePost.market.cowCheese;
  // ... ve Liman'ın fiyatı İskele'nin düşürdüğü çarpandan başlar
  const portAfterPost = portSale(s, 'cowCheese', 8);
  check(
    '2) Liman ve İskele aynı pazarı kullanır (state.tradePost.market): Liman satışı sözleşme fiyatını, İskele satışı Liman fiyatını düşürür',
    contractAfterPort < contractBase && near(portM, 1 - step * 40, 1e-3) && idx >= 0 && sold > 0 && near(m2, beforeComplete - MARKET.drop, 1e-3) && near(portAfterPost.average, m2 - (step * 8) / 2, 1e-3),
    `sözleşme ${contractBase} -> ${contractAfterPort}; Liman sonrası ${portM}; İskele sonrası ${m2}; ilk idx=${idx} kazanç=${sold}`
  );

  // ---------------------------------------------------------------------------
  // 3) "Pazar doydu" cümlesi: Liman paneli, İskele paneli ve Mallar penceresi
  // ---------------------------------------------------------------------------
  s.tradePost.market = { cowCheese: 0.6, wood: 0.85 };
  const sentence = MARKET_TEXT.saturated('İnek Peyniri', 60);
  const summary = marketSummary(s);
  check(
    '3a) marketSummary: en doygun mal tek cümleyle, ipucunda hepsi',
    sentence === 'İnek Peyniri pazarı doydu: fiyat %60, birkaç günde toparlanır' && summary.line.includes(sentence) && summary.tip.includes('Odun: fiyat %85') && summary.active,
    summary.line
  );
  s.tradePost.market = { wood: 0.95 }; // eşik (noteBelow) üstü: cümle yok
  const calm = marketSummary(s);
  s.tradePost.market = { cowCheese: 0.6 };
  game.events.emit('ui:selectBuilding', harbor.id);
  game.render(0);
  const harborLine = document.querySelector('.building-harbor .market-cycle-line')?.textContent ?? '';
  game.events.emit('ui:selectBuilding', post.id);
  game.render(0);
  const postLine = document.querySelector('.building-trade .market-cycle-line, .market-cycle-line')?.textContent ?? '';
  game.events.emit('ui:openGoods', { resource: 'cowCheese' });
  game.render(0);
  const goodsLine = document.querySelector('.goods-market')?.textContent ?? '';
  game.events.emit('ui:toggleGoods');
  check(
    '3b) pazar doydu cümlesi Liman panelinde, İskele panelinde ve Mallar penceresinde görünür; eşik üstünde görünmez',
    !calm.line.includes('doydu') && harborLine.includes(sentence) && postLine.includes(sentence) && goodsLine.includes(sentence),
    `liman="${harborLine.slice(-90)}" iskele="${postLine.slice(-90)}" mallar="${goodsLine.slice(-90)}"`
  );
  s.tradePost.market = {};

  // ---------------------------------------------------------------------------
  // 4) Bakım kademe ve nüfusla artar (altın kısmı); mal kısmı sabit
  // ---------------------------------------------------------------------------
  const fake = (tier, pop) => ({ town: { tier }, characters: Array.from({ length: pop }, () => ({})), buildings: [] });
  const f3 = upkeepGoldFactor(fake(3, UPKEEP_SCALE.basePopulation));
  const f3big = upkeepGoldFactor(fake(3, UPKEEP_SCALE.basePopulation + 20));
  const f4 = upkeepGoldFactor(fake(4, UPKEEP_SCALE.basePopulation));
  const f4big = upkeepGoldFactor(fake(4, UPKEEP_SCALE.basePopulation + 20));
  const capped = upkeepGoldFactor(fake(4, 5000));
  const c3 = upkeepCostOf(fake(3, 20), 'harbor');
  const c4big = upkeepCostOf(fake(4, 40), 'harbor');
  check(
    '4a) bakımın altın kısmı kademe ve nüfusla artar (taban Kasaba çarpanı 1), üst sınırı var; mal kısmı sabit',
    near(f3, 1) && f3big > f3 && f4 > f3 && f4big > f4 && f4big > f3big && capped === UPKEEP_SCALE.maxFactor &&
      c3.gold === UPKEEP.costs.harbor.gold && c4big.gold > c3.gold && c4big.wood === UPKEEP.costs.harbor.wood && c4big.iron === UPKEEP.costs.harbor.iron,
    `Kasaba/20=${f3} Kasaba/40=${f3big} Şehir/20=${f4} Şehir/40=${f4big} sınır=${capped}; liman altın ${c3.gold} -> ${c4big.gold}`
  );

  const townHall = sim.place('townHall', { instant: true });
  const guard = sim.place('guardTower', { instant: true });
  const house = sim.place('courthouse', { instant: true });
  const everyType = [harbor, townHall, guard, house].filter(Boolean);
  s.town.tier = 3;
  const g3 = dailyUpkeep(s);
  s.town.tier = 4;
  const g4 = dailyUpkeep(s);
  const expectedGold4 = everyType.reduce((sum, b) => sum + upkeepCostOf(s, b.type).gold, 0);
  s.town.tier = 3;
  const panelLine = upkeepBuildingLine(s, harbor);
  const tooltip = goldTooltip(s, {}).join('\n');
  check(
    '4b) dailyUpkeep.gold kademeyle büyür ve yapı satırı / para ipucu yeni bedeli gösterir',
    g3.count === everyType.length && g4.gold > g3.gold && g4.gold === expectedGold4 && panelLine.text.includes(`${upkeepCostOf(s, 'harbor').gold} altın`) && tooltip.includes(`−${g3.gold} altın`),
    `Kasaba=${g3.gold} Şehir=${g4.gold} (beklenen ${expectedGold4}) satır="${panelLine?.text}"`
  );

  // ---------------------------------------------------------------------------
  // 5) Ödenemeyen bakım: yıkım yok, yalnız o gün yarı verim, her yapı için tek toast
  // ---------------------------------------------------------------------------
  s.town.tier = 4;
  s.upkeep = null;
  s.resources.gold = 0;
  const countBefore = s.buildings.length;
  const toasts = [];
  const offT = game.events.on('upkeep:missed', (e) => toasts.push(e.type));
  s.time.day += 1;
  game.events.emit('time:hour', UPKEEP.hour);
  s.time.day += 1;
  game.events.emit('time:hour', UPKEEP.hour);
  offT();
  check(
    '5) altın yokken bakım ödenmez: hiçbir yapı yıkılmaz / kalkmaz, yarı verim, ikinci günde ek bildirim yok',
    s.buildings.length === countBefore && everyType.every((b) => b.functional && !b.damaged && s.buildings.includes(b)) && upkeepFactor(s, 'harbor') === UPKEEP.unpaidFactor && toasts.length === everyType.length,
    `yapı ${countBefore} -> ${s.buildings.length}, ödenmeyen=${JSON.stringify(s.upkeep?.unpaid)}, bildirim=${toasts.length}`
  );
  s.resources.gold = 5000;
  s.time.day += 1;
  game.events.emit('time:hour', UPKEEP.hour);
  check('5b) altın gelince ertesi sabah tam verime döner', upkeepFactor(s, 'harbor') === 1 && (s.upkeep?.unpaid?.length ?? 0) === 0, JSON.stringify(s.upkeep));
  s.town.tier = 3;

  // ---------------------------------------------------------------------------
  // 6) "Hazinen doldu" satırı: eşikte çıkar, en çok 7 günde bir
  // ---------------------------------------------------------------------------
  const T = GUIDE_TREASURY;
  const rule = (g, avg) => treasuryFull(g, avg, T);
  check(
    '6a) eşik: hazine > 15 x ortalama günlük gelir (ve en az minGold); gelir bilinmiyorsa satır yok',
    !rule(15 * 100, 100) && rule(15 * 100 + 1, 100) && !rule(0, 0) && !rule(100000, 0) && !rule(T.minGold - 1, 1) && rule(T.minGold, 1) && T.multiple === 15 && T.everyDays === 7,
    JSON.stringify(T)
  );
  const ledger = {};
  for (let d = 1; d <= 7; d++) ledger[d] = { tax: 60, export: 40 }; // günlük 100
  check('6b) avgDailyIncome: tamamlanmış son günlerin ortalaması; boş defter 0; yüklemeden sonra defter en eski günden', avgDailyIncome(ledger, 8, 7) === 100 && avgDailyIncome({}, 8, 7) === 0 && avgDailyIncome({ 7: { tax: 80 } }, 8, 7) === 80, `${avgDailyIncome(ledger, 8, 7)}`);

  const guideSys = sc().guideSystem;
  s.guide = { done: GUIDE_STEPS.filter((st) => st.id !== 'treasuryFull').map((st) => st.id), off: false };
  guideSys.facts = {};
  sc().economy.ledger = ledger;
  setNow(7 * 1440 + 600); // 8. gün 10:00
  guideSys.dailyFacts();
  s.resources.gold = 1500; // eşitte çıkmaz
  const atEdge = guideSys.sync();
  s.resources.gold = 1501;
  const first = guideSys.sync();
  const text = GUIDE_STEPS.find((st) => st.id === 'treasuryFull').text;
  const stamped = s.guide.at?.treasuryFull === s.totalMinutes;
  // Kart açıkken (damga vurulmuş) görünmeye devam eder
  setNow(s.totalMinutes + 60);
  const stillOpen = guideSys.sync();
  // "Anladım": kapanır, tamamlananlara girmez
  game.events.emit('ui:guideDismiss', { id: 'treasuryFull' });
  const closed = guideSys.sync();
  const notInDone = !s.guide.done.includes('treasuryFull');
  // 3 gün sonra hazine hâlâ dolu: yeniden çıkmaz
  setNow(s.totalMinutes + 3 * 1440);
  const day3 = guideSys.sync();
  // 6 gün 23 saatte hâlâ çıkmaz, 7. günde çıkar
  setNow(s.guide.at.treasuryFull + 7 * 1440 - 1);
  const day7minus = guideSys.sync();
  setNow(s.guide.at.treasuryFull + 7 * 1440);
  const day7 = guideSys.sync();
  const dbg = JSON.stringify({ at: s.guide.at, now: s.totalMinutes, gold: s.resources.gold, f: guideSys.facts, off: s.guide.off });
  // Hazine düşünce kart kendiliğinden kapanır; 7 gün dolmadan yeniden dolsa bile çıkmaz
  game.events.emit('ui:guideDismiss', { id: 'treasuryFull' });
  const stampAfter = s.guide.at.treasuryFull;
  s.resources.gold = 100;
  guideSys.sync();
  s.resources.gold = 5000;
  setNow(stampAfter + 2 * 1440);
  const refilled = guideSys.sync();
  // Rehber Kapalıyken çıkmaz
  setNow(stampAfter + 20 * 1440);
  s.guide.off = true;
  const off = guideSys.sync();
  s.guide.off = false;
  check(
    '6c) "Hazinen doldu" eşikte çıkar (tam eşitte çıkmaz), Anladım ile kapanır; 7 günden önce yeniden çıkmaz, 7. günde çıkar; kayıt alanı yeni değil (guide.at)',
    atEdge === null && first?.id === 'treasuryFull' && first.text === text && stamped && stillOpen?.id === 'treasuryFull' && closed === null && notInDone && day3 === null && day7minus === null && day7?.id === 'treasuryFull' && refilled === null && off === null &&
      repeatDue({ at: { x: 0 } }, 'x', 7 * 1440, 7) && !repeatDue({ at: { x: 1 } }, 'x', 7 * 1440, 7) && repeatDue({}, 'x', 0, 7),
    `eşit=${atEdge?.id} ilk=${first?.id} açık=${stillOpen?.id} kapalı=${closed?.id} 3.gün=${day3?.id} 7.gün-=${day7minus?.id} 7.gün=${day7?.id} yeniden=${refilled?.id} kapalıRehber=${off?.id} ${dbg}`
  );
  check('6d) kartın metni istenen cümle', text === "Hazinen doldu: Belediye'de Altın Fermanları, Liman'dan lüks mallar kasabanı canlandırır.", text);

  // ---------------------------------------------------------------------------
  // 7) Eski kayıttaki pazar çarpanları bozulmadan yüklenir (yeni alan yok; kayıt sürümü 43)
  // ---------------------------------------------------------------------------
  const legacy = restoreTradePost({ market: { cloth: 0.76, sherbet: 0.9, food: 0.2, wine: 1.4, bogus: 0.5, bread: 'x' }, visits: 3 });
  check(
    '7a) eski kayıttaki pazar çarpanları aynen yüklenir (çok düşük tabana çekilir, >= 1 ve bilinmeyen mal atılır)',
    legacy.market.cloth === 0.76 && legacy.market.sherbet === 0.9 && legacy.market.food === MARKET.floor && legacy.market.wine === undefined && legacy.market.bogus === undefined && legacy.market.bread === undefined && legacy.visits === 3,
    JSON.stringify(legacy.market)
  );
  s.tradePost.market = { cloth: 0.76, cowCheese: 0.7, wood: 0.9 }; // Liman'ın sattığı mallar da kayda girer
  const snap = JSON.parse(JSON.stringify({ ...sc().saves.snapshot(), version: CONFIG.SAVE_VERSION }));
  const back = new game.state.constructor();
  back.restore(snap);
  const oldSnap = structuredClone(snap);
  oldSnap.tradePost.market = { cloth: 0.76, sherbet: 0.9 };
  const oldBack = new game.state.constructor();
  oldBack.restore(oldSnap);
  check(
    '7b) kayıt gidiş-dönüş: sözleşme malları ve Liman malları çarpanı korunur; yalnız-sözleşmeli eski kayıt açılır',
    CONFIG.SAVE_VERSION === 43 && back.tradePost.market.cloth === 0.76 && back.tradePost.market.cowCheese === 0.7 && back.tradePost.market.wood === 0.9 && oldBack.tradePost.market.cloth === 0.76 && oldBack.tradePost.market.sherbet === 0.9 && Object.keys(oldBack.tradePost.market).length === 2,
    `${JSON.stringify(back.tradePost.market)} / ${JSON.stringify(oldBack.tradePost.market)} v${CONFIG.SAVE_VERSION}`
  );
  s.tradePost.market = {};
  return out;
});
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
