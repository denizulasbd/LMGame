// Aşama 43.1 — Bağlı Ekonomi: mevcut kapılara mal bağlama.
// Yükseltme maliyetinde demir / yün ve eksik malda "N demir eksik", eski kayıtta başlamış yükseltmenin ikinci kez ödenmemesi, alet / çanta 14 gün,
// Kasaba'da hafif Yükselen Beklenti ve Refah kartı cümlesi, bakımda mal, işlenmiş mal fermanları ve ham mal fermanlarının seyrekleşmesi,
// Kasap varken etin en son yenmesi (kıtlıkta yenir), şerbet arzusu (doğuş koşulu ve gerçekleşme), kış uyarısında Odun Yığını / Silo önerisi.
// Kullanım: node tools/sim/tests/43.1-links.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 43.1
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();
const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const s = game.state;
  const scene = game.scenes.current;
  sim.give({ wood: 999, stone: 999, food: 999, gold: 999 });
  sim.step(225);

  const { BUILDINGS } = await import('/src/data/buildings.js');
  const { LEGACY_UPGRADE_COST } = await import('/src/data/links.js');
  const EQ = await import('/src/data/equipment.js');
  const WEAR = await import('/src/systems/EquipmentWear.js');
  const LG = await import('/src/systems/LateGame.js');
  const LGD = await import('/src/data/lateGame.js');
  const CIVIC = await import('/src/systems/Civic.js');
  const { UPKEEP } = await import('/src/data/upkeep.js');
  const UP = await import('/src/systems/Upkeep.js');
  const CROWN = await import('/src/data/crown.js');
  const DIET = await import('/src/systems/Diet.js');
  const WANTS = await import('/src/systems/Wants.js');
  const WP = await import('/src/systems/WinterPrep.js');
  const adults = () => s.characters.filter((c) => !c.isChild && !c.role);

  // ---------------------------------------------------------------- 1) Yükseltme maliyeti
  const wantCost = { cabin: 'wool', lumberHut: 'iron', garden: 'iron', quarry: 'iron' };
  for (const [type, res] of Object.entries(wantCost)) {
    const c = BUILDINGS[type].upgrade.cost;
    check(`${type} yükseltmesi ${res} ister (Kasaba malı yok: kumaş / şerbet / yağ yok)`, c[res] > 0 && !c.cloth && !c.sherbet && !c.gold, JSON.stringify(c));
  }
  // ---- 1a) (43.1 düzeltme) Kasabanın İLK yükseltmesi zincirsiz: yalnızca eski odun / taş; sonrakiler yeni bedel
  const UC = await import('/src/systems/UpgradeCost.js');
  const LT = (await import('/src/data/links.js')).LINK_TEXT;
  const firstB = sim.place('lumberHut', { instant: true });
  const secondB = sim.place('quarry', { instant: true });
  s.resources.iron = 0;
  s.resources.wool = 0;
  check('hiç yükseltme yokken ilk yükseltme yalnızca eski odun ve taş ister (demir / yün istemez)',
    UC.isFirstUpgrade(s.buildings) && scene.construction.checkProject(firstB).ok && JSON.stringify(scene.construction.checkProject(firstB).spec.cost) === JSON.stringify(LEGACY_UPGRADE_COST.lumberHut), JSON.stringify(scene.construction.checkProject(firstB).spec?.cost));
  check('yapı panelinde ilk yükseltme satırı çıkar ("İlk yükseltme: yalnızca odun ve taş")', UC.hasFirstUpgradeDiscount(firstB, s.buildings) && LT.firstUpgrade === 'İlk yükseltme: yalnızca odun ve taş', LT.firstUpgrade);
  s.resources.wood = 999; s.resources.stone = 999;
  const w0 = s.resources.wood; const st0 = s.resources.stone;
  const st1 = scene.construction.startProject(firstB);
  check('ilk yükseltme başlar, yalnızca odun ve taş düşer, ödenen bedel kaydedilir', st1.ok && s.resources.wood === w0 - LEGACY_UPGRADE_COST.lumberHut.wood && s.resources.stone === st0 - LEGACY_UPGRADE_COST.lumberHut.stone && !('iron' in firstB.project.paid), JSON.stringify(firstB.project?.paid));
  const c2 = scene.construction.checkProject(secondB);
  check('iki yükseltme aynı anda: yalnızca ilki indirimli, ikincisi yeni bedeli (demir) ister', !c2.ok && c2.reason === `${BUILDINGS.quarry.upgrade.cost.iron} demir eksik` && !UC.hasFirstUpgradeDiscount(secondB, s.buildings), c2.reason);
  s.resources.wood = Math.max(0, scene.economy.limit('wood') - 100); s.resources.stone = Math.max(0, scene.economy.limit('stone') - 100); // depo tavanının altında ölç (fazla stok iadeyi kırpmasın)
  const wC = s.resources.wood; const sC = s.resources.stone; const iC = s.resources.iron;
  scene.construction.cancelProject(firstB);
  check('iptalde yalnızca gerçekten ödenen bedel iade edilir (demir / yün çıkmaz)', s.resources.wood === wC + LEGACY_UPGRADE_COST.lumberHut.wood && s.resources.stone === sC + LEGACY_UPGRADE_COST.lumberHut.stone && s.resources.iron === iC, `${s.resources.wood - wC}/${s.resources.stone - sC}/${s.resources.iron - iC}`);
  check('iptalden sonra kasabada yükseltme kalmadığı için ilk yükseltme yine indirimli', UC.isFirstUpgrade(s.buildings), '');
  sim.give({ wood: 999, stone: 999 });
  scene.construction.startProject(firstB);
  scene.construction.completeProject(firstB);
  check('tamamlanmış yükseltme varken sonrakiler yeni bedeli ister (zincir kapanır)', firstB.upgraded && !UC.isFirstUpgrade(s.buildings) && !scene.construction.checkProject(secondB).ok, '');

  const lumber = sim.place('lumberHut', { instant: true });
  s.resources.iron = 0;
  const miss0 = scene.construction.checkProject(lumber);
  const need = BUILDINGS.lumberHut.upgrade.cost.iron;
  check('eksik demirde sebep "N demir eksik"', !miss0.ok && miss0.reason === `${need} demir eksik`, miss0.reason);
  check('yapı panelindeki satır eksik malın kaynağını da söyler', UC.missingHintText({ wool: 10 }, { wool: 0 }) === '10 yün eksik · Koyun Ağılı yün üretir.' && UC.missingHintText({ iron: 10 }, { iron: 6 }) === '4 demir eksik · Demir Madeni demir çıkarır.' && UC.missingHintText({ wood: 5 }, { wood: 9 }) === null, UC.missingHintText({ wool: 10 }, { wool: 0 }));
  s.resources.iron = 4;
  const miss4 = scene.construction.checkProject(lumber);
  check('kısmi demirde eksik miktar doğru', !miss4.ok && miss4.reason === `${need - 4} demir eksik`, miss4.reason);
  s.resources.wood = 0;
  const missTwo = scene.construction.checkProject(lumber);
  check('birden çok eksikte virgülle: "N odun, M demir eksik"', /odun.*demir eksik$/.test(missTwo.reason ?? ''), missTwo.reason);
  s.resources.wood = 999;
  s.resources.iron = 100;
  const ironBefore = s.resources.iron;
  const started = scene.construction.startProject(lumber);
  check('demir yeterken yükseltme başlar ve demir bir kez düşer', started.ok && s.resources.iron === ironBefore - need && lumber.project?.paid?.iron === need, `${s.resources.iron}/${ironBefore} paid=${JSON.stringify(lumber.project?.paid)}`);

  // Eski kayıt: 43.1 öncesi başlamış yükseltme (ödenen bedelde demir yok) bitince ikinci kez demir alınmaz, iptalde ödenmemiş demir iade edilmez
  const quarry = sim.place('quarry', { instant: true }) ?? sim.place('lumberHut', { instant: true });
  const oldCost = LEGACY_UPGRADE_COST[quarry.type];
  s.resources.iron = 50;
  quarry.project = { kind: 'upgrade', progress: 0, work: BUILDINGS[quarry.type].upgrade.buildWork, paid: { ...oldCost } };
  const ironMid = s.resources.iron;
  const startAgain = scene.construction.startProject(quarry);
  check('sürmekte olan yükseltme ikinci kez başlatılamaz (ikinci ödeme yok)', !startAgain.ok && s.resources.iron === ironMid, startAgain.reason);
  scene.construction.completeProject(quarry);
  check('eski kayıttaki yükseltme tamamlanınca yeni maliyet (demir) alınmaz', quarry.upgraded && s.resources.iron === ironMid, `${s.resources.iron}/${ironMid}`);
  const cab = sim.place('cabin', { instant: true });
  cab.project = { kind: 'upgrade', progress: 0, work: 100 }; // paid yok (36.1 öncesi kayıt)
  s.resources.wool = 20;
  scene.construction.cancelProject(cab);
  check('paid yazılmamış eski yükseltme iptalinde ödenmemiş yün iade edilmez (eski bedel iade)', s.resources.wool === 20, `${s.resources.wool}`);

  // (43.1 düzeltme, Bölüm 3) Ödeme kaydı olmayan (eski kayıttan gelen) yükseltilmiş yapı yıkılırken yün / demir iade edilmez
  const upgBuilding = scene.world.state.buildings.find((b) => b.id === quarry.id);
  s.resources.wood = Math.max(0, scene.economy.limit('wood') - 100); s.resources.stone = Math.max(0, scene.economy.limit('stone') - 100);
  const prevIron = s.resources.iron;
  const prevWood = s.resources.wood;
  const prevStone = s.resources.stone;
  const preview = scene.construction.demolishRefund(upgBuilding);
  scene.construction.demolish(upgBuilding, { quiet: true });
  const expWood = Math.floor(BUILDINGS.quarry.cost.wood * 0.5) + Math.floor(LEGACY_UPGRADE_COST.quarry.wood * 0.5);
  check('eski kayıttan yükseltilmiş yapı yıkılınca demir / yün iade edilmez, odun ve taş eski bedele göre döner',
    !preview.iron && !preview.wool && s.resources.iron === prevIron && s.resources.wood - prevWood === expWood && preview.wood === expWood && s.resources.stone > prevStone,
    JSON.stringify({ preview, iron: s.resources.iron - prevIron, wood: s.resources.wood - prevWood, expWood }));
  sim.give({ wood: 999, stone: 999, food: 999, gold: 999 });

  // ---------------------------------------------------------------- 2) Alet / çanta 14 gün
  check('Sağlam Alet ve Sırt Çantası 14 gün, Palto 14 gün', EQ.EQUIPMENT_WEAR.lifespan.sturdyTool === 14 && EQ.EQUIPMENT_WEAR.lifespan.backpack === 14 && EQ.EQUIPMENT_WEAR.lifespan.winterCoat === 14, JSON.stringify(EQ.EQUIPMENT_WEAR.lifespan));
  check('alet 14. günde kırılır, 13,9. günde kırılmaz', WEAR.isBroken(14, 'sturdyTool') && !WEAR.isBroken(13.9, 'sturdyTool') && WEAR.isBroken(14, 'backpack'), '');

  // (43.1 düzeltme, Bölüm 3) Eski kayıtta ömrünü aşmış ekipman yüklemede ilk saatte toplu kırılmaz: sayaç ömrün 1-3 gün altına iner
  const gaps = new Set();
  for (const id of ['a1', 'a2', 'a3', 'b7', 'c9', 'd4', 'e5']) {
    const w = WEAR.settleWearOnLoad({ tool: 22, bag: 30 }, { tool: 'sturdyTool', bag: 'backpack' }, id);
    gaps.add(14 - w.tool);
    check(`yükleme (${id}): ömrü aşan sayaç 11-13 güne iner, kırılmaz`, w.tool >= 11 && w.tool <= 13 && w.bag >= 11 && w.bag <= 13 && !WEAR.isBroken(w.tool, 'sturdyTool') && !WEAR.isBroken(w.bag, 'backpack'), JSON.stringify(w));
  }
  check('düşüş sakine göre 1-3 gün arası ve kimliğe göre sabit (aynı kimlik aynı sonuç)', [...gaps].every((g) => g >= 1 && g <= 3) && gaps.size >= 2 && JSON.stringify(WEAR.settleWearOnLoad({ tool: 20 }, { tool: 'sturdyTool' }, 'a1')) === JSON.stringify(WEAR.settleWearOnLoad({ tool: 20 }, { tool: 'sturdyTool' }, 'a1')), [...gaps].join());
  check('ömrü dolmamış sayaçlara yüklemede dokunulmaz', JSON.stringify(WEAR.settleWearOnLoad({ tool: 13.5, bag: 4 }, { tool: 'sturdyTool', bag: 'backpack' }, 'a1')) === JSON.stringify({ tool: 13.5, bag: 4 }), '');

  // ---------------------------------------------------------------- 3) Kasaba'da hafif Yükselen Beklenti
  const hall = sim.place('inn', { instant: true });
  s.resources.cloth = 0;
  for (const c of s.characters) c.inventory = (c.inventory ?? []).filter((x) => x.kind !== 'garment');
  hall.meals = 0;
  s.town.tier = 2;
  check('Köy\'de beklenti yok (çarpan 1)', LG.lateExpectation(s).multiplier === 1 && LG.lateExpectation(s).causes.length === 0, '');
  s.town.tier = 3;
  const te = LG.lateExpectation(s);
  check('Kasaba\'da kumaş ve han akışı yokken hafif kademe: çarpan 0,9 (alt sınır 0,8)', te.multiplier === LGD.LATE_GAME.townExpectation.flowFactor && te.multiplier >= LGD.LATE_GAME.townExpectation.minMultiplier && te.causes.includes('Han/Giysi'), JSON.stringify(te));
  const reasons = CIVIC.welfareReasons(s);
  check('Kasaba\'da -6\'lık eksik lüks puanı YOK (yalnızca çarpan)', reasons.missing.length === 0 && reasons.missingLoss === 0 && LG.lateDiscontent(s) === 0, `${reasons.missing.length}`);
  check('Refah kartı: "Eksik" satırı verisi ve giysi cümlesi (Dokuma Tezgâhı)', reasons.bonusMult === 0.9 && reasons.expectationHints.some((h) => /giysi.*Dokuma Tezgâhı/.test(h)), JSON.stringify(reasons.expectationHints));
  s.resources.cloth = 3;
  hall.meals = 2;
  check('kumaş ve han akışı gelince çarpan 1', LG.lateExpectation(s).multiplier === 1 && CIVIC.welfareReasons(s).expectationHints.length === 0, '');
  s.resources.cloth = 0;
  hall.meals = 0;
  s.town.tier = 4;
  const ct = LG.lateExpectation(s);
  check('Şehir\'de eski kademe aynı: Sofra 0,75 x Han/Giysi 0,75, alt sınır 0,5, -6 puan', ct.multiplier >= LGD.LATE_GAME.expectation.minMultiplier && LGD.LATE_GAME.expectation.flowFactor === 0.75 && LGD.LATE_GAME.perMissing === 6 && LG.lateDiscontent(s) > 0, JSON.stringify(ct));
  check('Kasaba kademesi Şehir\'den yumuşak ve alt sınırı yüksek', LGD.LATE_GAME.townExpectation.flowFactor > LGD.LATE_GAME.expectation.flowFactor && LGD.LATE_GAME.townExpectation.minMultiplier > LGD.LATE_GAME.expectation.minMultiplier, '');
  s.town.tier = 3;

  // ---------------------------------------------------------------- 4) Bakımda mal
  const harborB = sim.place('harbor', { instant: true });
  const townHall = sim.place('townHall', { instant: true });
  const courthouse = sim.place('courthouse', { instant: true });
  check('Kasaba yapıları demir de ister, geç yapılar kumaş / şerbet', UPKEEP.costs.harbor.iron > 0 && UPKEEP.costs.townHall.iron > 0 && UPKEEP.costs.guardTower.iron > 0 && UPKEEP.costs.courthouse.cloth > 0 && UPKEEP.costs.university.cloth > 0 && UPKEEP.costs.bandstand.sherbet > 0, JSON.stringify(UPKEEP.costs));
  const sum = UP.dailyUpkeep(s);
  check('günlük bakım özeti demiri ve kumaşı sayar', (sum.materials.iron ?? 0) >= UPKEEP.costs.harbor.iron + UPKEEP.costs.townHall.iron && (sum.materials.cloth ?? 0) >= 1, JSON.stringify(sum.materials));
  s.resources.gold = 500; s.resources.wood = 500; s.resources.stone = 500; s.resources.iron = 50; s.resources.cloth = 0;
  s.upkeep = null;
  s.time.day += 1;
  game.events.emit('time:hour', UPKEEP.hour);
  check('kumaş yokken Adalet Sarayı bakımı ödenmez: yarı verim, yapı yıkılmaz', UP.upkeepFactor(s, 'courthouse') === UPKEEP.unpaidFactor && courthouse.functional && !courthouse.damaged && UP.upkeepFactor(s, 'harbor') === 1, JSON.stringify(s.upkeep));
  s.resources.cloth = 5;
  const ironPre = s.resources.iron;
  s.time.day += 1;
  game.events.emit('time:hour', UPKEEP.hour);
  check('kumaş gelince ödenir (kumaş ve demir düşer) ve eski verim döner', UP.upkeepFactor(s, 'courthouse') === 1 && s.resources.cloth < 5 && s.resources.iron < ironPre, `kumaş ${s.resources.cloth} demir ${s.resources.iron}/${ironPre}`);

  // ---------------------------------------------------------------- 5) Fermanlar
  const crown = scene.crown;
  s.town.tier = 3;
  const keys = () => crown.availableDecrees();
  const processed = { cheese: ['dairy', 'cowBarn', 'goatPen'], tailors: ['loom'], cellarFeast: ['brewery'], larder: ['butcher'], vintage: ['winery'] };
  for (const [k, req] of Object.entries(processed)) check(`${k} fermanı tanımlı, requires = ${req.join('+')}`, CROWN.DECREES[k] && JSON.stringify(CROWN.DECREES[k].requires) === JSON.stringify(req) && !CROWN.DECREES[k].reward.item, '');
  const hasKind = (k) => keys().includes(k);
  const before = Object.fromEntries(Object.keys(processed).map((k) => [k, hasKind(k)]));
  check('ilgili yapı yokken işlenmiş mal fermanı çıkmaz', Object.values(before).every((v) => !v), JSON.stringify(before));
  const loom = sim.place('loom', { instant: true });
  const brew = sim.place('brewery', { instant: true });
  check('Dokuma Tezgâhı varken kumaş, Şerbethane varken fıçı şerbeti fermanı çıkar; diğerleri çıkmaz', hasKind('tailors') && hasKind('cellarFeast') && !hasKind('cheese') && !hasKind('larder') && !hasKind('vintage'), JSON.stringify(keys()));
  const butcher = sim.place('butcher', { instant: true });
  check('Kasap varken pastırma fermanı çıkar', hasKind('larder'), '');
  // ham mal fermanlarının seyrekleşmesi (Kasaba ve üstü, işlenmiş mal fermanı varken)
  const rawKept = (tier) => { s.town.tier = tier; let n = 0; for (let i = 0; i < 400; i++) if (crown.availableDecrees().includes('shipyard')) n++; return n / 400; };
  const rate3 = rawKept(3);
  const rate2 = rawKept(2);
  check('Kasaba\'da ham mal fermanı (Tersane) seyrek (~%35), Köy\'de eskisi gibi her seferinde', rate2 === 1 && rate3 > 0.2 && rate3 < 0.55, `Köy ${rate2} Kasaba ${rate3}`);
  s.town.tier = 3;
  // işlenmiş mal fermanı teslimi
  s.crown.decree = null;
  const opened = crown.openDecree('tailors');
  check('kumaş fermanı açılır: ihtiyaç kumaştır, ödül altındır', opened && Object.keys(opened.need).join() === 'cloth' && opened.reward.gold > 0 && !opened.reward.item, JSON.stringify(opened));
  s.resources.cloth = 0;
  const failDeliver = crown.deliver();
  s.resources.cloth = 50;
  const goldBefore = s.resources.gold;
  const okDeliver = crown.deliver();
  check('kumaş yokken teslim edilmez, kumaşla teslim edilir ve altın gelir', !failDeliver.ok && okDeliver.ok && s.resources.gold > goldBefore, `${failDeliver.reason} / ${s.resources.gold}-${goldBefore}`);
  // eski kayıttaki açık ferman: anahtar ve ödül değişmez
  const old = CROWN.DECREES;
  check('eski ferman anahtarları ve ödülleri aynı (garrison, library, treasure, feast, shipyard)', ['garrison', 'library', 'treasure', 'feast', 'shipyard'].every((k) => old[k]) && old.garrison.reward.goldPerTier === 80 && old.library.reward.goldPerTier === 70 && old.treasure.reward.goldPerTier === 90 && old.feast.reward.goldPerTier === 60 && old.shipyard.reward.goldPerTier === 60 && old.shipyard.reward.item === 'statueRight', '');
  s.crown.decree = { id: 99, kind: 'shipyard', need: { wood: 30, stone: 20 }, createdAt: s.totalMinutes, deadline: s.totalMinutes + 4000, baseline: { done: 0 }, reward: { gold: 111, item: 'statueRight', amount: 1 }, day: s.time.day };
  s.resources.wood = 500; s.resources.stone = 500;
  const g0 = s.resources.gold;
  const oldDeliver = crown.deliver();
  check('eski kayıttaki açık ferman kendi ödülüyle teslim edilir (111 altın)', oldDeliver.ok && s.resources.gold - g0 >= 111, `${s.resources.gold - g0}`);
  const poorShare = Object.values(CROWN.DECREES).filter((d) => d.reward && d.reward.goldPerTier <= 60 && !d.raw).length;
  check('işlenmiş mal fermanlarının ödül payı eski ortalamanın (72) altında', ['cheese', 'tailors', 'cellarFeast', 'larder', 'vintage'].every((k) => CROWN.DECREES[k].reward.goldPerTier < 72), `${poorShare}`);

  // ---------------------------------------------------------------- 6) Et en son yenir (Kasap varken), kıtlıkta yenir
  const mk = () => ({ food: 10, bread: 4, egg: 3, cowCheese: 2, meat: 6, pastirma: 0 });
  const defer = DIET.deferredFoods(s);
  check('Kasap tamamlanmışken taze et ertelenir', defer.has('meat'), [...defer].join());
  const order = DIET.mealOrder(mk(), [], { defer });
  check('et sırada en sonda (ekmek, yiyecek, yumurta, peynir önce)', order.at(-1) === 'meat' && order.indexOf('egg') < order.indexOf('meat') && order.indexOf('bread') < order.indexOf('meat'), order.join());
  const noDefer = DIET.mealOrder(mk(), [], { defer: new Set() });
  check('erteleme yokken (Kasap yok) sıra eskisi gibi: et yumurtadan önce', noDefer.indexOf('meat') < noDefer.indexOf('egg'), noDefer.join());
  const famine = DIET.planMeal({ meat: 6 }, 0, 2, [], { defer });
  check('kıtlıkta (yalnızca et var) et yine yenir: kimse et yüzünden aç kalmaz', famine.ok && famine.spend.meat >= 1, JSON.stringify(famine));
  s.resources.meat = 6; s.resources.food = 10; s.resources.bread = 4; s.resources.egg = 3;
  const m0 = s.resources.meat;
  scene.economy.consumeFood(3);
  check('consumeFood Kasap varken eti ayırır (et stoğu korunur)', s.resources.meat === m0, `${s.resources.meat}/${m0}`);
  s.resources.food = 0; s.resources.bread = 0; s.resources.egg = 0; s.resources.vegetables = 0; s.resources.fruit = 0; s.resources.cowCheese = 0; s.resources.goatCheese = 0; s.resources.milk = 0; s.resources.goatMilk = 0; s.resources.pastirma = 0;
  s.pantry.credit = 0; // dilimlenmiş ekmekten artan pay da bitsin
  const m1 = s.resources.meat;
  const eat = scene.economy.consumeFood(2);
  check('consumeFood başka yiyecek yokken eti yer', eat.ok && s.resources.meat < m1, `${s.resources.meat}/${m1}`);
  // (43.1 düzeltme) Kıtlık kuralı: kilerde yenebilir her şey yenir; Kasap varken bile et / pastırma kalınca kimse aç bırakılmaz
  for (const k of DIET.foodKeys()) s.resources[k] = 0;
  s.pantry.credit = 0;
  s.resources.meat = 5;
  s.resources.pastirma = 2;
  const supplyStart = scene.economy.foodSupply();
  let fed = 0;
  while (fed < 30 && scene.economy.canFeed(3) && scene.economy.consumeFood(3).ok) fed++;
  check('Kasap varken kilerde yalnızca et ve pastırma kaldıysa hepsi yenir (öğün sayısı beklenen, geriye yenebilir bir şey kalmaz)',
    DIET.deferredFoods(s).has('meat') && fed === Math.floor(supplyStart / 3) && scene.economy.foodSupply() < 3 && s.resources.meat + s.resources.pastirma <= 1, `fed=${fed} start=${supplyStart} left=${s.resources.meat}/${s.resources.pastirma} defer=${[...DIET.deferredFoods(s)]} supplyNow=${scene.economy.foodSupply()}`);
  s.buildings.splice(s.buildings.indexOf(butcher), 1);
  check('Kasap yokken davranış aynı (erteleme yok)', DIET.deferredFoods(s).size === 0, '');

  // ---------------------------------------------------------------- 7) Şerbet arzusu
  const [a, b] = adults();
  a.partnerId = b.id; b.partnerId = a.id; a.married = true; b.married = true;
  a.wants = []; a.wantLog = [];
  const innB = s.buildings.find((x) => x.type === 'inn' && x.functional);
  innB.sherbet = 0; s.resources.sherbet = 0;
  s.buildings = s.buildings.filter((x) => x.type !== 'brewery');
  const roll = () => WANTS.eligibleWants(s, scene.world, a).map((x) => x.key);
  check('han fıçısında ve kilerde şerbet yokken arzu doğmaz', !roll().includes('sherbet_with_spouse'), roll().join());
  innB.sherbet = 3;
  check('handa fıçı şerbeti varken arzu doğar', roll().includes('sherbet_with_spouse'), '');
  innB.sherbet = 0;
  s.resources.sherbet = 5;
  check('Şerbethane yokken yalnızca kiler stoğu yetmez', !roll().includes('sherbet_with_spouse'), '');
  s.buildings.push(brew);
  check('Şerbethane çalışıp şerbet stoğu varken arzu doğar', roll().includes('sherbet_with_spouse'), '');
  // gerçekleşme: ziyafet arzusu önde olsa bile şerbet içilince ikisi de gerçekleşir
  const stats0 = scene.wants.stats.fulfilled.sherbet_with_spouse ?? 0;
  const now = s.totalMinutes;
  a.wants = [{ key: 'feast_meal', since: now, until: now + 5000 }, { key: 'sherbet_with_spouse', since: now, until: now + 5000, whoId: b.id, whoName: b.name }];
  b.insideBuildingId = innB.id;
  game.events.emit('citizen:sherbet', { character: a, building: innB });
  check('şerbet içilince eşiyle birlikte arzusu gerçekleşir (erken dönüş yüzünden kaçmaz)', !a.wants.some((w) => w.key === 'sherbet_with_spouse') && (scene.wants.stats.fulfilled.sherbet_with_spouse ?? 0) === stats0 + 1 && (scene.wants.stats.fulfilled.feast_meal ?? 0) >= 1, JSON.stringify(a.wants.map((w) => w.key)));
  a.wants = [{ key: 'sherbet_with_spouse', since: now, until: now + 5000, whoId: b.id, whoName: b.name }];
  b.insideBuildingId = null; b.task = null; b.visible = false;
  game.events.emit('citizen:sherbet', { character: a, building: innB });
  check('eşi handa değilse arzu gerçekleşmez', a.wants.some((w) => w.key === 'sherbet_with_spouse'), '');

  // ---------------------------------------------------------------- 8) Kış uyarısı: Odun Yığını / Silo
  const base = { wood: 900, food: 300, woodLimit: 500, foodLimit: 900 };
  const w = WP.winterAdvice(base, 1);
  check('odun yetmiyorsa Kiler ve Odun Yığını önerilir', w.suggest.includes('storage') && w.suggest.includes('woodpile') && /Odun Yığını/.test(w.advice.join(' ')), JSON.stringify(w));
  const f1 = WP.winterAdvice({ wood: 100, food: 1200, woodLimit: 500, foodLimit: 900 }, 1);
  check('yiyecek yetmiyor, kasaba Mezra\'daysa Silo ÖNERİLMEZ', f1.suggest.includes('storage') && !f1.suggest.includes('silo') && !/Silo/.test(f1.advice.join(' ')), JSON.stringify(f1));
  const f2 = WP.winterAdvice({ wood: 100, food: 1200, woodLimit: 500, foodLimit: 900 }, 2);
  check('yiyecek yetmiyor, Köy ve üstündeyse Ürün Silosu önerilir', f2.suggest.includes('silo') && /Ürün Silosu/.test(f2.advice.join(' ')) && !f2.suggest.includes('woodpile'), JSON.stringify(f2));
  const ok = WP.winterAdvice({ wood: 100, food: 100, woodLimit: 500, foodLimit: 900 }, 3);
  check('depo yetiyorsa öneri yok', ok.advice.length === 0 && ok.suggest.length === 0, '');
  s.town.tier = 3;
  const needs = WP.winterNeeds(s, 9999); // çok yüksek odun ihtiyacı: odun yetmez
  const line = WP.winterPrepLine(needs);
  check('uyarı satırı Odun Yığını önerisini söyler (+25 depo, %15 daha az odun)', needs.short && /Odun Yığını/.test(line) && /\+25/.test(line) && /%15/.test(line), line);
  // ---------------------------------------------------------------- 9) Gerçek kayıt -> yükleme (en sonda: yüklemeden sonra eski s / scene referansları geçersiz)
  // Gerçek kayıt -> yükleme: 10 sakinin alet sayacı 22 gün; yüklemeden sonra hiçbiri kırık sayılmaz, birkaç gün içinde yayılarak kırılır
  const wearers = adults().slice(0, 6);
  for (const c of wearers) { c.equipment.tool = 'sturdyTool'; c.equipmentWear = { tool: 22 }; }
  const wearerIds = wearers.map((c) => c.id);
  game.events.emit('ui:save');
  game.events.emit('ui:load');
  const sNew = game.state;
  const loaded = sNew.characters.filter((c) => wearerIds.includes(c.id));
  check('kayıttan yüklenince ömrü aşan alet sayaçları 11-13 güne iner (toplu kırılma yok)', loaded.length === wearerIds.length && loaded.every((c) => c.equipmentWear.tool >= 11 && c.equipmentWear.tool <= 13), JSON.stringify(loaded.map((c) => c.equipmentWear)));

  return out;
});
results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
