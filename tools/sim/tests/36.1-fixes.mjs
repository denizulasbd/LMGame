// Aşama 36.1 testi: denetimin kalan düzeltmeleri (Bölüm 1: ECO-06, ECO-05; Bölüm 2: NPC-03, PROG-01, NPC-02; Bölüm 3: PROG-02, NPC-07, ECO-07).
// Kullanım: node tools/sim/tests/36.1-fixes.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 36.1
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';
import { installMonitor, monitorReport } from '../monitor.mjs';

const { results, report } = createChecks();
const allErrors = [];

// ===========================================================================
// BÖLÜM 1 — Ticaret (ECO-06 ihracat sandığı değerli mallar, ECO-05 ithalat fiyatı)
// ===========================================================================
{
  const { browser, page, errors } = await openGame({ seed: 42 });
  const out = await page.evaluate(async (S) => {
    const { sim, game } = window;
    const s = game.state;
    const scene = game.scenes.current;
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });

    const { EXPORT } = await import('/src/data/trade.js');
    const { IMPORTS } = await import('/src/data/tradePost.js');
    const { cratePreview, crateKeepOf, exportExcess } = await import('/src/systems/HarborSystem.js');
    const { regionalExport } = await import('/src/systems/TownStatus.js');

    // Tüm kaynakları sıfırla, kontrollü stok kur
    for (const k of Object.keys(s.resources)) if (k !== 'gold') s.resources[k] = 0;
    s.resources.cowCheese = 30;
    s.resources.pastirma = 5;
    s.resources.wood = 150;

    const preview = cratePreview(s);
    const expectedCheese = Math.min(EXPORT.crate.perResource, 30 - crateKeepOf('cowCheese'));
    // (44 düzeltme) sandık rıhtımda en çok bir günlük sınır (EXPORT.daily.limit) kadar bekler; pahalı mallar önce girer: peynirden (20) arta kalan yer odunun payıdır
    const expectedWood = Math.min(EXPORT.crate.perResource, 150 - EXPORT.crate.minStock, EXPORT.daily.limit - expectedCheese);
    check(
      'ECO-06: 30 peynir + 5 pastırma → sandık 20 peynir koyar, pastırmayı koymaz',
      preview.cowCheese === expectedCheese && expectedCheese === 20 && preview.pastirma === undefined,
      `preview=${JSON.stringify(preview)} keep=${crateKeepOf('cowCheese')}/${crateKeepOf('pastirma')}`
    );
    check(
      'ECO-06: 150 odunda sandık min(perResource, 150 - minStock) ve günlük sınırdan kalan yer kadar (44 düzeltme: sandık toplamı en çok günlük sınır)',
      preview.wood === expectedWood && expectedWood === Math.min(EXPORT.crate.perResource, 150 - EXPORT.crate.minStock, EXPORT.daily.limit - 20) && Object.values(preview).reduce((a, b) => a + b, 0) <= EXPORT.daily.limit,
      `wood=${preview.wood} beklenen=${expectedWood}`
    );

    // Otomatik fazlalık ihracatı eşikleri değişmedi
    const excess = exportExcess(s, EXPORT.thresholds[1]); // 250
    check(
      'ECO-06: otomatik fazlalık ihracatı değerli mallara dokunmaz (30 peynir 250 eşiğinde gitmez)',
      excess.cowCheese === undefined && EXPORT.thresholds.join(',') === ',250,400,550',
      `excess=${JSON.stringify(excess)}`
    );

    // Mahzendeki şarap fıçıları sandığa girmez; yalnız depodaki şarap/yıllanmış şarap girer
    s.town.tier = 3;
    sim.give({ wood: 500, stone: 500, iron: 200, gold: 1000 });
    const winery = sim.place('winery', { instant: true });
    const harbor = sim.place('harbor', { instant: true, maxRadius: 40 });
    if (winery) {
      winery.cellar.casks = [1, 1, 1, 1, 1]; // 5 fıçı mahzende
    }
    for (const k of Object.keys(s.resources)) if (k !== 'gold') s.resources[k] = 0;
    s.resources.wine = 15; // depoda 15 → 5 sandığa gider, mahzen 5 fıçı kalır
    s.resources.agedWine = 12; // depoda 12 → 2 sandığa gider
    check('ECO-06 kurulum: liman ve şaraphane kuruldu', Boolean(harbor && winery), `harbor=${Boolean(harbor)} winery=${Boolean(winery)}`);

    if (harbor && winery) {
      const casksBefore = winery.cellar.casks.length;
      const takenWine = scene.harbor.prepareCrate(harbor.id);
      check(
        'ECO-06: mahzendeki şarap fıçıları sandığa girmez, yalnız depodaki şarap / yıllanmış şarap gider',
        takenWine?.wine === 15 - crateKeepOf('wine') && takenWine?.agedWine === 12 - crateKeepOf('agedWine') && winery.cellar.casks.length === casksBefore && s.resources.wine === crateKeepOf('wine'),
        `taken=${JSON.stringify(takenWine)} casks=${winery.cellar.casks.length} depoda=${s.resources.wine}`
      );
      harbor.crate = null; // temiz başlangıç
    }

    // Sandıkla giden peynir state.trade.exported'a yazılır ve regionalExport'u artırır
    if (harbor) {
      harbor.exportThreshold = null; // yalnız sandık gitsin
      for (const k of Object.keys(s.resources)) if (k !== 'gold') s.resources[k] = 0;
      s.resources.cowCheese = 30;
      s.resources.pastirma = 5;

      // Liman paneli sandık önizlemesi ve Mallar penceresi satış satırı
      game.events.emit('ui:selectBuilding', harbor.id);
      game.render(0);
      const harborText = document.querySelector('.building-harbor')?.textContent ?? '';
      const previewIcons = [...document.querySelectorAll('.building-harbor .build-costs .build-cost')].map((n) => n.textContent.trim());
      check(
        'ECO-06 UI: liman paneli sandık önizlemesi 20 peyniri ve 10 kuralını gösterir',
        previewIcons.includes('20') && harborText.includes(`değerli mallardan ${crateKeepOf('cowCheese')} birim kasabada kalır`),
        `icons=${JSON.stringify(previewIcons)}`
      );

      game.events.emit('ui:openGoods', { resource: 'cowCheese' });
      game.render(0);
      const cheeseText = document.querySelector('.goods-detail')?.textContent ?? '';
      game.events.emit('ui:openGoods', { resource: 'wood' });
      game.render(0);
      const woodText = document.querySelector('.goods-detail')?.textContent ?? '';
      game.events.emit('ui:toggleGoods');
      check(
        'ECO-06 UI: Mallar penceresi değerli malda sandık kuralını gösterir, temel malda göstermez',
        cheeseText.includes(`İhracat sandığıyla satılır; ${crateKeepOf('cowCheese')} birim kasabada kalır`) && !woodText.includes('İhracat sandığıyla satılır'),
        `cheese=${cheeseText.slice(-140)}`
      );

      const regBefore = regionalExport(s);
      const taken = scene.harbor.prepareCrate(harbor.id);
      // Tekneyi hemen yola çıkarıp rıhtımdan ayrılana dek ilerlet
      while (s.time.hour < 8 || s.time.hour >= 16) sim.step(S);
      s.trade.nextBoatAt = s.totalMinutes;
      let guard = 0;
      // (44 düzeltme) tekne başına yük küçük: sandığın bütün peyniri gidene dek (en çok birkaç gün) tekneler gelir
      while ((s.trade.exported.cowCheese ?? 0) < (taken?.cowCheese ?? 0) && guard++ < 240) sim.step(Math.round(S * 0.5));
      const regAfter = regionalExport(s);
      const expectedGain = taken.cowCheese * EXPORT.values.cowCheese;
      check(
        'ECO-06: sandıkla satılan peynir state.trade.exported ve regionalExport\'u artırır',
        taken?.cowCheese === 20 && (s.trade.exported.cowCheese ?? 0) === 20 && regAfter - regBefore === expectedGain,
        `exported=${s.trade.exported.cowCheese} regional=${regBefore}->${regAfter} (+${expectedGain})`
      );
    }

    // ECO-05: her ithalat paketi fiyatı >= içeriğinin liman değeri
    const parity = Object.entries(IMPORTS).map(([k, d]) => {
      const val = Object.entries(d.get).reduce((sum, [r, q]) => sum + q * (EXPORT.values[r] ?? 0), 0);
      return { k, price: d.give.gold ?? 0, val };
    });
    check(
      'ECO-05: her ithalat paketinin altın fiyatı içeriğinin liman değerine eşit ya da üstünde',
      parity.length > 0 && parity.every((p) => p.price >= p.val),
      parity.map((p) => `${p.k}:${p.price}≥${p.val}`).join(' ')
    );

    return out;
  }, STEPS_PER_HOUR);
  results.push(...out);
  allErrors.push(...errors);
  await browser.close();
}

// ===========================================================================
// BÖLÜM 2 — Sakin ve kasaba mantığı (NPC-03 aç uyku, PROG-01 boş kasaba, NPC-02 proje iptali)
// ===========================================================================
{
  // --- NPC-03: aç uyku döngüsü yok; yiyecek gelince uyanıp yer ---
  const { browser, page, errors } = await openGame({ seed: 11 });
  const out = await page.evaluate(async (S) => {
    const { sim, game } = window;
    const s = game.state;
    const sc = game.scenes.current;
    const w = sc.world;
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });

    // Böğürtlen çalılarını kaldır, bütün yiyecekleri sıfırla, gece uyku saatine al
    for (const b of [...w.buildings]) if (b.type === 'berryBush') sc.construction.demolish(b, { quiet: true });
    for (const k of Object.keys(s.resources)) if (k !== 'gold' && k !== 'wood' && k !== 'stone') s.resources[k] = 0;
    s.pantry.credit = 0;
    for (const b of w.buildings) if (b.meals > 0) b.meals = 0;
    while (s.time.hour !== 23) sim.step(S);
    // Sakinler uyurken açlıkları 0'a çekilir
    for (const c of w.characters) {
      c.needs.hunger = 0;
      c.needs.energy = 30;
    }
    // 1 oyun saati boyunca uyanma olaylarını sakin başına say
    const wokeBy = new Map();
    const offWoke = game.events.on('character:woke', ({ character }) => {
      if (character) wokeBy.set(character.id, (wokeBy.get(character.id) ?? 0) + 1);
    });
    sim.step(S);
    offWoke();
    const maxWoke = wokeBy.size ? Math.max(...wokeBy.values()) : 0;
    const sleepingNow = w.characters.filter((c) => c.task?.activity === 'sleep' && c.task?.phase === 'perform').length;
    check(
      'NPC-03: aç uyku senaryosunda bir oyun saatinde sakin başına character:woke en çok 1 (döngü yok)',
      maxWoke <= 1 && sleepingNow > 0,
      `en çok uyanma=${maxWoke}, uyuyan=${sleepingNow}/${w.characters.length}`
    );

    // Şimdi yiyecek ekle: aç uyuyan sakin uyanıp yemek yemeli
    const sleepers = w.characters.filter((c) => c.task?.activity === 'sleep' && c.needs.hunger < 10);
    s.resources.food = 60;
    let ate = 0;
    const offMeal = game.events.on('meal:eaten', () => ate++);
    sim.step(S * 2);
    offMeal();
    const fedSleeper = sleepers.some((c) => c.needs.hunger > 30);
    check(
      'NPC-03: yiyecek eklenince aç uyuyan sakin uyanıp yemek yer',
      sleepers.length > 0 && (ate > 0 || fedSleeper),
      `uyuyan=${sleepers.length}, öğün=${ate}, maxTokluk=${Math.round(Math.max(0, ...sleepers.map((c) => c.needs.hunger)))}`
    );

    return out;
  }, STEPS_PER_HOUR);
  results.push(...out);
  allErrors.push(...errors);
  await browser.close();
}

{
  // --- PROG-01: boş kasabaya göçmen gelir ---
  const { browser, page, errors } = await openGame({ seed: 7 });
  const out = await page.evaluate(async (S) => {
    const { sim, game } = window;
    const s = game.state;
    const sc = game.scenes.current;
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });
    const { townHappiness, immigrationStatus } = await import('/src/systems/TownStatus.js');

    sim.give({ food: 80, wood: 80, stone: 80 });
    sim.step(S);
    // Tüm sakinleri doğal yolla çıkar (evler ve yiyecek kalır, şöhret / güven sağlam)
    for (const c of [...s.characters]) sc.lifecycle.die(c, { cause: 'age' });
    s.trust.value = 70;
    const happy0 = townHappiness(s);
    const imm0 = immigrationStatus(s);
    const happyCheck = imm0.checks.find((x) => x.key === 'happiness');
    check(
      'PROG-01: boş kasabada townHappiness 0 kalır ama immigrationStatus mutluluk koşulunu sağlanmış sayar',
      s.characters.length === 0 && happy0 === 0 && Boolean(happyCheck?.ok) && imm0.ok,
      `pop=${s.characters.length} happy=${happy0} imm.ok=${imm0.ok} checks=${imm0.checks.map((x) => `${x.key}:${x.ok}`).join(',')}`
    );

    // Birkaç gün simüle et: mevcut göç akışıyla göçmen gelmeli
    let arrivedDay = null;
    for (let d = 0; d < 5 && s.characters.length === 0; d++) {
      sim.step(S * 24);
      if (s.characters.length > 0) arrivedDay = s.time.day;
    }
    check(
      'PROG-01: boş, yatağı ve yiyeceği olan kasabaya birkaç gün içinde göçmen gelir',
      s.characters.length > 0,
      `pop=${s.characters.length} gün=${arrivedDay ?? s.time.day}`
    );

    return out;
  }, STEPS_PER_HOUR);
  results.push(...out);
  allErrors.push(...errors);
  await browser.close();
}

{
  // --- NPC-02: proje iptalinde ve yıkımda ödenen bedelin iadesi + eski kayıt uyumluluğu ---
  const { browser, page, errors } = await openGame({ seed: 7 });
  const out = await page.evaluate(async (S) => {
    const { sim, game } = window;
    const s = game.state;
    const sc = game.scenes.current;
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });
    const { BUILDINGS } = await import('/src/data/buildings.js');
    const { DEMOLISH_REFUND } = await import('/src/systems/ConstructionSystem.js');

    // Depo kapasitesi iadeyi kırpmasın diye Kiler ekle
    sim.give({ wood: 80, stone: 80, food: 80 });
    sim.place('storage', { instant: true });
    sim.give({ wood: 100, stone: 100, iron: 50 }); // (43.1) Kereste Atölyesi yükseltmesi artık demir ister
    const hut = sim.place('lumberHut', { instant: true });
    const upCost = BUILDINGS.lumberHut.upgrade.cost;

    // 1) Yükseltme başlat → kaydet / yükle → hasar ver → iptal (progress > 0: DEMOLISH_REFUND oranı)
    const beforeStart = { wood: s.resources.wood, stone: s.resources.stone };
    const started = sc.construction.startProject(hut);
    const hasPaid = hut.project?.paid?.wood === upCost.wood && hut.project?.paid?.stone === upCost.stone;
    // Kayıt -> yükleme paid alanını korur
    game.events.emit('ui:save');
    game.events.emit('ui:load');
    const sc2 = game.scenes.current;
    const s2 = game.state;
    const hut2 = s2.buildings.find((b) => b.id === hut.id);
    const paidKept = hut2?.project?.paid?.wood === upCost.wood && hut2?.project?.paid?.stone === upCost.stone;
    // İlerleme > 0 ve yangın hasarı ekle: eskiden onarım bedeli iade ediliyordu
    hut2.project.progress = 10;
    hut2.isDamaged = true;
    hut2.damageKind = 'fire';
    const beforeCancel = { wood: s2.resources.wood, stone: s2.resources.stone };
    const cancelled = sc2.construction.cancelProject(hut2);
    const refunded = { wood: s2.resources.wood - beforeCancel.wood, stone: s2.resources.stone - beforeCancel.stone };
    const expWood = Math.floor(upCost.wood * DEMOLISH_REFUND);
    const expStone = Math.floor(upCost.stone * DEMOLISH_REFUND);
    check(
      'NPC-02: yükseltme başlat → kaydet/yükle → hasar ver → iptal → ödenen yükseltme bedelinin iade oranı geri gelir',
      started.ok && hasPaid && paidKept && cancelled.ok && hut2.project === null && refunded.wood === expWood && refunded.stone === expStone,
      `started=${started.ok} paid=${hasPaid}/${paidKept} refunded=${JSON.stringify(refunded)} beklenen=${expWood}/${expStone} (öncesi ${beforeStart.wood}/${beforeStart.stone})`
    );

    // 2) Yıkım önizlemesi ve iadesi aktif yükseltme projesinde paid'i kullanır
    hut2.isDamaged = false;
    sc2.construction.startProject(hut2);
    hut2.project.paid = { wood: 30, stone: 24 }; // özel ödenen tutar: yıkım bunu kullanmalı
    const preview = sc2.construction.demolishRefund(hut2);
    const baseWood = Math.floor((BUILDINGS.lumberHut.cost.wood ?? 0) * DEMOLISH_REFUND);
    const baseStone = Math.floor((BUILDINGS.lumberHut.cost.stone ?? 0) * DEMOLISH_REFUND);
    const expectedDemolishWood = baseWood + Math.floor(30 * DEMOLISH_REFUND);
    const expectedDemolishStone = baseStone + Math.floor(24 * DEMOLISH_REFUND);
    const resPreDem = { wood: s2.resources.wood, stone: s2.resources.stone };
    sc2.construction.demolish(hut2, { quiet: true });
    const gotDem = { wood: s2.resources.wood - resPreDem.wood, stone: s2.resources.stone - resPreDem.stone };
    check(
      'NPC-02: yıkım önizlemesi ve yıkım iadesi yükseltme payında project.paid kullanır',
      preview.wood === expectedDemolishWood && preview.stone === expectedDemolishStone && gotDem.wood === expectedDemolishWood && gotDem.stone === expectedDemolishStone,
      `preview=${JSON.stringify(preview)} got=${JSON.stringify(gotDem)} beklenen=${expectedDemolishWood}/${expectedDemolishStone}`
    );

    // 3) Eski kayıt uyumluluğu: paid alanı olmayan proje (normal ve projectFor === null iken) hatasız iptal edilir
    const hut3 = sim.place('lumberHut', { instant: true });
    hut3.project = { kind: 'upgrade', progress: 0, work: 60 }; // eski kayıt: paid yok
    const preLegacy = { wood: s2.resources.wood, stone: s2.resources.stone };
    let legacyErr = null;
    try { sc2.construction.cancelProject(hut3); } catch (e) { legacyErr = String(e); }
    const legacyRef = { wood: s2.resources.wood - preLegacy.wood, stone: s2.resources.stone - preLegacy.stone };
    // projectFor === null durumu: zaten Seviye 2 yapıda paid'siz kalmış proje
    hut3.level = 2;
    hut3.project = { kind: 'upgrade', progress: 5, work: 60 };
    let nullSpecErr = null;
    const preNull = { wood: s2.resources.wood, stone: s2.resources.stone };
    try { sc2.construction.cancelProject(hut3); } catch (e) { nullSpecErr = String(e); }
    check(
      'NPC-02 compat: paid olmayan eski proje ve projectFor null iken iptal hatasız çalışır',
      !legacyErr && legacyRef.wood === upCost.wood && legacyRef.stone === upCost.stone && !nullSpecErr && hut3.project === null && s2.resources.wood === preNull.wood,
      `legacyErr=${legacyErr} legacyRef=${JSON.stringify(legacyRef)} nullSpecErr=${nullSpecErr}`
    );

    return out;
  }, STEPS_PER_HOUR);
  results.push(...out);
  allErrors.push(...errors);
  await browser.close();
}

// ===========================================================================
// BÖLÜM 3 — Eskimiş metin ve okunmayan sayılar (PROG-02, ECO-07, NPC-07)
// ===========================================================================
{
  const { browser, page, errors } = await openGame({ seed: 42 });
  await installMonitor(page);
  const out = await page.evaluate(async () => {
    const { game } = window;
    const s = game.state;
    const sc = game.scenes.current;
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail) });

    const { BUILDINGS } = await import('/src/data/buildings.js');
    const { TOWN_TIERS } = await import('/src/data/town.js');
    const { tierUnlocks } = await import('/src/systems/TownStatus.js');
    const { GUEST_TYPES } = await import('/src/data/guest.js');

    // PROG-02: tierUnlocks requiresTier ile birebir örtüşür; TOWN_TIERS[*].unlocks kalktı
    const byTier = (n) => Object.entries(BUILDINGS).filter(([, d]) => d.buildable && d.requiresTier === n).map(([k]) => k).sort();
    const match2 = tierUnlocks(2).slice().sort().join(',') === byTier(2).join(',');
    const match3 = tierUnlocks(3).slice().sort().join(',') === byTier(3).join(',');
    const match4 = tierUnlocks(4).slice().sort().join(',') === byTier(4).join(',');
    check(
      'PROG-02: tierUnlocks(2/3/4) requiresTier ile açılan bütün inşa edilebilir yapıları döndürür ve TOWN_TIERS.unlocks kaldırıldı',
      match2 && match3 && match4 && TOWN_TIERS.every((t) => !Object.hasOwn(t, 'unlocks')),
      `t2=${tierUnlocks(2).length}/${byTier(2).length} t3=${tierUnlocks(3).length}/${byTier(3).length} t4=${tierUnlocks(4).length}/${byTier(4).length}`
    );

    // Kasaba (seviye 3) ve Gelişmiş Şehir (seviye 4) kutlama metinleri bütün yapıları içerir
    const msgEl = document.querySelector('.celebration-text');
    game.events.emit('town:tierUp', { tier: TOWN_TIERS[2], title: 'Deneme Kasabası' });
    const townText = msgEl?.textContent ?? '';
    const missingTown = byTier(3).filter((k) => !townText.includes(BUILDINGS[k].name));
    game.events.emit('town:tierUp', { tier: TOWN_TIERS[3], title: 'Deneme Şehri' });
    const cityText = msgEl?.textContent ?? '';
    const missingCity = byTier(4).filter((k) => !cityText.includes(BUILDINGS[k].name));
    check(
      'PROG-02: Kasaba ve Şehir kutlama metinleri requiresTier\'dan gelen bütün yapıları listeler',
      missingTown.length === 0 && missingCity.length === 0,
      `eksik Kasaba=[${missingTown.join(',')}] eksik Şehir=[${missingCity.join(',')}]`
    );

    // ECO-07: misafir takası economy.spend kullanır ve resources:changed yayar
    s.resources.cloth = 40;
    s.resources.sherbet = 40;
    const plaza = sc.world.landmarks.plaza;
    const p = sc.world.standPoint(plaza.centerX, plaza.centerY);
    s.activeGuest = {
      type: 'collector',
      name: GUEST_TYPES.collector.names[0],
      look: 0,
      arrivalDay: s.time.day,
      departureDay: s.time.day + 2,
      x: p.x,
      y: p.y,
      leaving: false,
      resting: false,
      barters: 0,
      lastBarterDay: null,
      exit: null,
    };
    sc.guestSystem.spawn();
    let resChanged = 0;
    let bartered = 0;
    const offRes = game.events.on('resources:changed', () => resChanged++);
    const offBar = game.events.on('guest:barter', () => bartered++);
    const didBarter = sc.guestSystem.barter();
    offRes();
    offBar();
    check(
      'ECO-07: misafir takası sonrası resources:changed yayılır (economy.spend)',
      didBarter && bartered === 1 && resChanged >= 1,
      `didBarter=${didBarter} bartered=${bartered} resources:changed=${resChanged}`
    );

    window.__monitor.sample();
    return out;
  });
  const mon = await monitorReport(page);
  results.push(...out);
  results.push({
    name: 'NPC-07: monitor ömür denetimi LIFESPAN aralığını (67-75) okur ve tüm sakinler geçerli',
    ok: mon.life && mon.life.lifespanMissing === 0 && mon.life.population > 0,
    detail: `lifespanMissing=${mon.life?.lifespanMissing} pop=${mon.life?.population}`,
  });
  allErrors.push(...errors);
  await browser.close();
}

const ok = report(allErrors);
process.exit(ok ? 0 : 1);
