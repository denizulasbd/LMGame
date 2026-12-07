// Aşama 40.1 testi: Ekipman Eskimesi (Mezra koruması, Köy+ eskime ve kırılma, mevsimlik palto,
// yeniden kuşanma ve atölye üretimi, kayıt gidiş-dönüş / temizleme, panel görünümü).
// Kullanım: node tools/sim/tests/40.1-wear.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 40.1
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const { CONFIG } = await import('/src/config.js');
  const { EQUIPMENT_WEAR, WEAR_TEXT } = await import('/src/data/equipment.js');
  const { wearStage, remainingDays, isBroken, advance, countFailingEquipment } = await import('/src/systems/EquipmentWear.js');
  const { getSeason } = await import('/src/data/seasons.js');
  const firstDayOf = (key) => { let d = 1; while (getSeason(d).key !== key) d++; return d; }; // (42.0) mevsim günleri takvimden

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const sc = () => game.scenes.current;
  const tickHours = (n) => {
    for (let i = 0; i < n; i++) game.events.emit('time:hour', (game.state.time.hour + i + 1) % 24);
  };

  const adult = game.state.characters.find((c) => !c.isChild);
  const adult2 = game.state.characters.find((c) => !c.isChild && c !== adult);

  // 1) Mezra'da (tier 1) süre ilerlese de sayaç artmaz, ekipman kırılmaz
  game.state.town.tier = 1;
  game.state.time.day = firstDayOf('autumn'); // sonbahar (palto mevsimi)
  adult.equipment = { tool: 'sturdyTool', clothing: 'winterCoat', bag: 'backpack' };
  adult.equipmentWear = {};
  const brokenEvents = [];
  const offBroken = game.events.on('equipment:broken', (e) => brokenEvents.push(e));
  tickHours(48);
  check(
    '1) Mezra (tier 1) iken sayaç artmaz ve ekipman kırılmaz',
    (adult.equipmentWear.tool ?? 0) === 0 &&
      (adult.equipmentWear.clothing ?? 0) === 0 &&
      (adult.equipmentWear.bag ?? 0) === 0 &&
      adult.equipment.tool === 'sturdyTool' &&
      brokenEvents.length === 0,
    `wear=${JSON.stringify(adult.equipmentWear)}, broken=${brokenEvents.length}`
  );

  // 2) Köy+ (tier 2) kademesinde sayaç ilerler; ömür dolunca kırılır, yuva boşalır, 'equipment:broken' yayılır, depoya dönmez
  game.state.town.tier = 2;
  const stockBefore = game.state.equipment.sturdyTool;
  tickHours(24); // 1 gün
  const afterDay1 = adult.equipmentWear.tool ?? 0;
  // Kademe düşerse sayaç silinmez ama ilerlemez
  game.state.town.tier = 1;
  tickHours(24);
  const afterDrop = adult.equipmentWear.tool ?? 0;
  game.state.town.tier = 2;
  // Ömrün bitmesine 2 saat kalacak yere getirip ilerlet
  adult.equipmentWear.tool = EQUIPMENT_WEAR.lifespan.sturdyTool - 2 / 24;
  tickHours(2);
  const brokenTool = brokenEvents.find((e) => e.character === adult && e.item === 'sturdyTool');
  const journalHasBreak = game.state.journal.some((j) => j.text.includes('aleti yıprandı'));
  check(
    '2) Köy+ sayaç ilerler, kademe düşüşünde durur/silinmez, ömür dolunca kırılır ve olay/günlük yayılır',
    Math.abs(afterDay1 - 1) < 0.01 &&
      Math.abs(afterDrop - afterDay1) < 1e-6 &&
      adult.equipment.tool === null &&
      adult.equipmentWear.tool === undefined &&
      game.state.equipment.sturdyTool === stockBefore &&
      Boolean(brokenTool) &&
      journalHasBreak,
    `gün1=${afterDay1.toFixed(2)}, düşüş=${afterDrop.toFixed(2)}, slot=${adult.equipment.tool}, olay=${Boolean(brokenTool)}, günlük=${journalHasBreak}`
  );

  // 3) Palto yalnızca sonbahar/kışta giyildiği günlerde eskir (yaz günleri sayacı artırmaz)
  adult.equipment.clothing = 'winterCoat';
  adult.equipmentWear.clothing = 0;
  game.state.time.day = firstDayOf('summer'); // yaz
  const summerKey = getSeason(game.state.time.day).key;
  tickHours(24);
  const coatSummer = adult.equipmentWear.clothing ?? 0;
  game.state.time.day = firstDayOf('autumn'); // sonbahar
  const autumnKey = getSeason(game.state.time.day).key;
  tickHours(24);
  const coatAutumn = adult.equipmentWear.clothing ?? 0;
  game.state.time.day = firstDayOf('winter'); // kış
  const winterKey = getSeason(game.state.time.day).key;
  tickHours(24);
  const coatWinter = adult.equipmentWear.clothing ?? 0;
  check(
    '3) Palto yazın eskimez, sonbahar ve kışta eskir',
    summerKey === 'summer' &&
      autumnKey === 'autumn' &&
      winterKey === 'winter' &&
      coatSummer === 0 &&
      Math.abs(coatAutumn - 1) < 0.01 &&
      Math.abs(coatWinter - 2) < 0.01,
    `yaz=${coatSummer}, sonbahar=${coatAutumn.toFixed(2)}, kış=${coatWinter.toFixed(2)}`
  );

  // 4) Depoda yenisi varsa sakin kuşanır (sayaç sıfırlanır); yoksa atölye eksiği üretir
  sim.give({ wood: 500, stone: 500, iron: 50, wool: 50, food: 500 });
  // Depoda 1 alet varken adult yeniden kuşanır ve sayaç 0 olur
  game.state.equipment.sturdyTool = 1;
  adult.equipment.tool = null;
  adult.equipmentWear.tool = 15; // eski kalıntı olsa bile sıfırlanmalı
  const offeredItem = sc().crafting.itemFor(adult);
  const equippedOk = sc().crafting.equip(adult, 'sturdyTool');
  const wearReset = (adult.equipmentWear.tool ?? 0) === 0;

  // Atölye kur ve tüm yetişkinlere alet verip birininkini kır -> atölye otomatik modda sturdyTool seçip üretmeli
  for (const c of game.state.characters) {
    if (!c.isChild) c.equipment = { tool: 'sturdyTool', clothing: 'winterCoat', bag: 'backpack' };
  }
  game.state.equipment = { sturdyTool: 0, winterCoat: 0, backpack: 0 };
  const workshop = sim.place('workshop', { instant: true });
  workshop.craftMode = 'auto';
  sc().crafting.update();
  const idleWhenFull = workshop.idle;
  // Şimdi bir sakinin aleti yıpransın
  adult.equipmentWear.tool = EQUIPMENT_WEAR.lifespan.sturdyTool - 1 / 24;
  tickHours(1);
  sc().crafting.update();
  const choiceAfterBreak = sc().crafting.chooseItem(workshop);
  // Bir tur üretim yap -> depoya 1 sturdyTool girmeli
  const worked1 = sc().crafting.work(workshop, 100);
  check(
    '4) Depoda yenisi varsa kuşanır (sayaç sıfır); yoksa atölye kırılan eksiği üretir',
    offeredItem === 'sturdyTool' &&
      equippedOk &&
      wearReset &&
      idleWhenFull &&
      adult.equipment.tool === null &&
      choiceAfterBreak.item === 'sturdyTool' &&
      worked1 &&
      game.state.equipment.sturdyTool === 1,
    `teklif=${offeredItem}, kuşan=${equippedOk}, sıfır=${wearReset}, doluBoşta=${idleWhenFull}, seçim=${choiceAfterBreak.item}, depo=${game.state.equipment.sturdyTool}`
  );

  // 5) Kayıt gidiş-dönüş: equipmentWear aynen döner; alan olmayan eski kayıt açılır; bozuk değerler temizlenir
  adult.equipment = { tool: 'sturdyTool', clothing: 'winterCoat', bag: null };
  adult.equipmentWear = { tool: 12.345, clothing: 4.5, bag: 9.9 }; // bag boş olduğu için temizlenmeli, tool 12.35 olmalı
  adult2.equipment = { tool: 'sturdyTool', clothing: null, bag: 'backpack' };
  adult2.equipmentWear = { tool: 7.25 };
  const snap = { ...sc().saves.snapshot(), version: CONFIG.SAVE_VERSION };
  const savedAdult = snap.characters.find((c) => c.id === adult.id);
  const savedAdult2 = snap.characters.find((c) => c.id === adult2.id);
  // Eski kayıt benzetimi: adult2'den equipmentWear alanını sil; başka kayda bozuk değer enjekte et
  const legacySnap = structuredClone(snap);
  const legA2 = legacySnap.characters.find((c) => c.id === adult2.id);
  delete legA2.equipmentWear;
  const corruptSnap = structuredClone(snap);
  const corA1 = corruptSnap.characters.find((c) => c.id === adult.id);
  corA1.equipmentWear = { tool: -3, clothing: 'bozuk', bag: 5, extra: 2 };
  // Infinity JSON'da null olur; doğrudan restore nesnesiyle de sına
  const restoredRoundTrip = new game.state.constructor();
  restoredRoundTrip.restore(JSON.parse(JSON.stringify(snap)));
  const rtA1 = restoredRoundTrip.characters.find((c) => c.id === adult.id);
  const rtA2 = restoredRoundTrip.characters.find((c) => c.id === adult2.id);

  const restoredLegacy = new game.state.constructor();
  restoredLegacy.restore(legacySnap);
  const legRestoredA2 = restoredLegacy.characters.find((c) => c.id === adult2.id);

  const restoredCorrupt = new game.state.constructor();
  corA1.equipmentWear.tool = Infinity;
  restoredCorrupt.restore(corruptSnap);
  const corRestoredA1 = restoredCorrupt.characters.find((c) => c.id === adult.id);

  check(
    '5) Kayıt gidiş-dönüş: equipmentWear korunur, eski kayıt açılır, bozuk değerler temizlenir',
    savedAdult.equipmentWear?.tool === 12.35 &&
      savedAdult.equipmentWear?.clothing === 4.5 &&
      savedAdult.equipmentWear?.bag === undefined &&
      rtA1.equipmentWear.tool === 12.35 &&
      rtA1.equipmentWear.clothing === 4.5 &&
      rtA2.equipmentWear.tool === 7.25 &&
      Object.keys(legRestoredA2.equipmentWear).length === 0 &&
      Object.keys(corRestoredA1.equipmentWear).length === 0,
    `rt=${JSON.stringify(rtA1.equipmentWear)}, eski=${JSON.stringify(legRestoredA2.equipmentWear)}, bozuk=${JSON.stringify(corRestoredA1.equipmentWear)}`
  );

  // 6) CharacterPanel ve BuildingPanel durum satırı çökmeden görünür
  // adult: tool = failing (12/14), clothing = worn (8/14), bag = fresh (1/14)  (43.1: alet ve çanta ömrü 14 gün)
  adult.equipment = { tool: 'sturdyTool', clothing: 'winterCoat', bag: 'backpack' };
  adult.equipmentWear = { tool: 12, clothing: 8, bag: 1 };
  // Diğer sakinlerin ekipmanlarını tazele ki failing sayısı tam 1 olsun
  for (const c of game.state.characters) {
    if (c !== adult) c.equipmentWear = {};
  }
  const failingN = countFailingEquipment(game.state.characters);
  game.events.emit('ui:selectCharacter', adult.id);
  game.render(0);
  // Hayat sekmesine geç
  const lifeTab = document.querySelector('[data-tab="life"]');
  lifeTab?.click();
  game.render(0);
  const wearBadges = [...document.querySelectorAll('.equipment-wear')].map((n) => n.textContent);
  const slotTitles = [...document.querySelectorAll('.equipment-slot')].map((n) => n.title);
  const hasStages =
    wearBadges.includes(WEAR_TEXT.stages.failing) &&
    wearBadges.includes(WEAR_TEXT.stages.worn) &&
    wearBadges.includes(WEAR_TEXT.stages.fresh);
  const hasRemainingTip = slotTitles.every((t) => t.includes('Kalan ömür:'));

  // Zanaat Atölyesi paneli: failing = 1 iken görünür, 0 iken gizlenir
  game.events.emit('ui:selectBuilding', workshop.id);
  game.render(0);
  const noteVisible = document.querySelector('.craft-wear-note')?.textContent ?? '';
  adult.equipmentWear.tool = 1; // artık failing = 0
  game.render(0);
  const noteHidden = document.querySelector('.craft-wear-note');

  // Saf fonksiyon hızlı doğrulama
  const pureOk =
    wearStage(0, 'sturdyTool') === 'fresh' &&
    wearStage(9, 'sturdyTool') === 'worn' &&
    wearStage(12, 'sturdyTool') === 'failing' &&
    isBroken(14, 'sturdyTool') &&
    !isBroken(13.9, 'sturdyTool') &&
    remainingDays(10, 'sturdyTool') === 4 &&
    advance(2, 1, { item: 'sturdyTool', tier: 1, seasonKey: 'summer' }) === 2 &&
    advance(2, 1, { item: 'sturdyTool', tier: 2, seasonKey: 'summer' }) === 3;

  check(
    '6) CharacterPanel ve BuildingPanel durum etiketleri çökmeden görünür',
    failingN === 1 &&
      hasStages &&
      hasRemainingTip &&
      noteVisible === WEAR_TEXT.workshopFailing(1) &&
      !noteHidden &&
      pureOk,
    `etiketler=${JSON.stringify(wearBadges)}, atölye="${noteVisible}", sıfırken=${Boolean(noteHidden)}, saf=${pureOk}`
  );

  offBroken();
  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
