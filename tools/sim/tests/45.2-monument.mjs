// Aşama 45.2 (Bölüm 5) testi: Ocak Çeşmesi açılma koşulu, ocak başına bir tane, artan bedel, kalıcı etkiler ve kayıt.
// Kullanım: node tools/sim/tests/45.2-monument.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 45.2-monument
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { game, sim } = window;
  const { CONFIG } = await import('/src/config.js');
  const { BUILDINGS, BUILD_MENU } = await import('/src/data/buildings.js');
  const { DECOR_TYPES } = await import('/src/data/townDecor.js');
  const { MOODLET_KEYS } = await import('/src/data/moodlets.js');
  const { HEARTH_MONUMENT, HEARTH_MONUMENT_TEXT } = await import('/src/data/hearthMonument.js');
  const { monumentCost, eligibleHearths, monumentBlock, monumentWelfareBonus, monumentOfHearth } = await import('/src/systems/HearthMonument.js');
  const { dailyUpkeep } = await import('/src/systems/Upkeep.js');
  const { townHappinessBonus } = await import('/src/systems/TownStatus.js');
  const { getHearthMonumentSprite } = await import('/src/art/sprites/index.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const st = game.state;
  const sc = game.scenes.current;

  sim.give({ wood: 1500, stone: 1500, food: 900, gold: 20000, cloth: 500, iron: 300 });
  sim.step(10);

  const chars = st.characters.filter((c) => !c.role && !c.isChild).sort((a, b) => a.id - b.id);
  const cA = chars[0];
  const cB = chars.find((c) => c.familyId && c.familyId !== cA.familyId) ?? chars[1];
  const cC = chars.find((c) => c.familyId && c.familyId !== cA.familyId && c.familyId !== cB.familyId) ?? chars[2];

  // 1) Açılma koşulu: önce kademe (<4) ve 3. kuşak (<3) kilidi
  st.town.tier = 3;
  cA.generation = 3;
  const lockTier = sc.construction.globalBlock('hearthMonument');

  st.town.tier = 4;
  cA.generation = 2;
  cB.generation = 2;
  for (const c of st.characters) {
    if (!c.role && (c.generation ?? 1) >= 3) c.generation = 2;
  }
  const lockGen = sc.construction.globalBlock('hearthMonument');

  cA.generation = 3;
  cB.generation = 3;
  const openNow = sc.construction.globalBlock('hearthMonument');
  const elig0 = eligibleHearths(st);

  check(
    '1) Açılma koşulu: Şehir öncesi ve 3. kuşaksız kilitli, Gelişmiş Şehir + 3. kuşak ocakta açık',
    /Gelişmiş Şehir/.test(lockTier ?? '') &&
      lockGen === HEARTH_MONUMENT_TEXT.needGen3 &&
      openNow === null &&
      elig0.some((h) => h.id === cA.familyId) &&
      elig0.some((h) => h.id === cB.familyId) &&
      BUILD_MENU.includes('hearthMonument') &&
      BUILDINGS.hearthMonument.requiresTier === 4,
    `tier=${lockTier}, gen=${lockGen}, open=${openNow}, elig=${elig0.length}`
  );

  // 2) Şeritte ocak seçici + yerleştirme + ocak başına en çok 1 + 1,5x artan bedel + sıfır bakım
  game.events.emit('ui:setTool', { tool: 'build', buildType: 'hearthMonument' });
  const stripVisible = !document.querySelector('.build-strip').hidden;
  const selEl = document.querySelector('.build-strip-hearth');
  const stripH = document.querySelector('.build-strip').getBoundingClientRect().height;
  const optCount = selEl ? selEl.options.length : 0;
  if (selEl) {
    selEl.value = String(cB.familyId);
    selEl.dispatchEvent(new Event('change'));
  }
  const switchedOk = sc.tools.selectedHearthId === cB.familyId;
  game.events.emit('ui:setTool', { tool: 'select' });

  const c1 = monumentCost(st);
  const cabin0 = st.buildings.find((b) => b.type === 'cabin' && b.functional);
  let spotA = null;
  if (cabin0) {
    for (let r = 2; r <= 6 && !spotA; r++) {
      for (let dy = -r; dy <= r && !spotA; dy++) {
        for (let dx = -r; dx <= r && !spotA; dx++) {
          if (sc.construction.checkPlacement('hearthMonument', cabin0.tileX + dx, cabin0.tileY + dy, { hearthId: cA.familyId }).ok) {
            spotA = { x: cabin0.tileX + dx, y: cabin0.tileY + dy };
          }
        }
      }
    }
  }
  spotA ??= sim.findSpotNearHomes('hearthMonument', 18) ?? sim.findSpot('hearthMonument', 25);
  const g0 = st.resources.gold;
  const s0 = st.resources.stone;
  const cl0 = st.resources.cloth;
  const pA = spotA ? sc.construction.placeSite('hearthMonument', spotA.x, spotA.y, { hearthId: cA.familyId, quiet: true }) : { ok: false };
  const monA = pA.building;
  const spent1Ok =
    g0 - st.resources.gold === c1.gold &&
    s0 - st.resources.stone === c1.stone &&
    cl0 - st.resources.cloth === c1.cloth;
  const blockRepeatA = monumentBlock(st, cA.familyId);
  const dupAttempt = spotA ? sc.construction.placeSite('hearthMonument', spotA.x + 3, spotA.y, { hearthId: cA.familyId, quiet: true }) : { ok: false };

  const c2 = monumentCost(st);
  const spotB = sim.findSpot('hearthMonument', 30);
  const g1 = st.resources.gold;
  const pB = spotB ? sc.construction.placeSite('hearthMonument', spotB.x, spotB.y, { hearthId: cB.familyId, quiet: true }) : { ok: false };
  const spent2Ok = pB.ok && g1 - st.resources.gold === c2.gold;
  const c3 = monumentCost(st);

  // İnşa tamamla ve bakım giderini kontrol et
  const upkeepBefore = dailyUpkeep(st).gold;
  const monEvents = [];
  const offMon = game.events.on('hearthMonument:built', (e) => monEvents.push(e));
  if (monA) sc.construction.complete(monA);
  if (pB.building) sc.construction.complete(pB.building);
  offMon();
  const upkeepAfter = dailyUpkeep(st).gold;
  const zeroUpkeepOk = upkeepBefore === upkeepAfter && !dailyUpkeep(st).items.some((i) => i.type === 'hearthMonument');

  check(
    '2) Şerit seçici çalışır, ocak başına 1 sınırını korur, bedel 1,5× artar ve bakım gideri 0 kalır',
    stripVisible &&
      stripH <= 40 &&
      optCount >= 2 &&
      switchedOk &&
      pA.ok &&
      spent1Ok &&
      blockRepeatA === HEARTH_MONUMENT_TEXT.hearthAlready &&
      !dupAttempt.ok &&
      c1.gold === 2500 &&
      c2.gold === 3750 &&
      c2.stone === 60 &&
      c2.cloth === 23 &&
      c3.gold === 5625 &&
      spent2Ok &&
      zeroUpkeepOk,
    `h=${stripH}, famA=${cA.familyId}, spot=${Boolean(spotA)}, pA=${pA.ok}:${pA.reason ?? ''}, c1=${JSON.stringify(c1)}, c2=${JSON.stringify(c2)}, c3=${JSON.stringify(c3)}, up=${upkeepBefore}->${upkeepAfter}`
  );

  // 3) Kalıcı etkiler: ocak yaşayanlarına ruh hâli, Tarihçe satırı, Bağlar çipi, BuildingPanel ve küçük refah (<= +2)
  const moodA = (cA.moodlets ?? []).find((m) => m.key === 'celebrated' && m.reason === 'hearthMonument');
  const moodC = cC.familyId !== cA.familyId && cC.familyId !== cB.familyId
    ? (cC.moodlets ?? []).find((m) => m.key === 'celebrated' && m.reason === 'hearthMonument')
    : null;
  const logRow = monA ? (st.chronicle?.lineageLog ?? []).find((e) => e.kind === 'hearthMonument' && e.text.includes(monA.name)) : null;

  // Tarihçe DOM ve Karakter Paneli (Bağlar) + BuildingPanel kontrolü
  const statsPanel = game.ui?.components?.find((c) => typeof c.renderChronicle === 'function');
  if (statsPanel) {
    statsPanel.lastChronicle = '';
    statsPanel.renderChronicle(st);
  }
  const chronicleHtml = statsPanel?.chronicleView?.textContent ?? '';

  const charPanel = game.ui?.components?.find((c) => typeof c.renderFamily === 'function');
  if (charPanel) {
    charPanel.lastFamily = '';
    charPanel.selectedId = cA.id;
    charPanel.renderFamily(cA, st);
  }
  const baglarA = charPanel?.familyList?.textContent ?? '';

  const bPanel = game.ui?.components?.find((c) => typeof c.describe === 'function');
  const panelText = monA && bPanel ? bPanel.describe(monA, st).join(' · ') : '';

  const bonusTotal = monumentWelfareBonus(st);
  // Yakında ev yoksa refah bonusu 0 olmalı (izole kopyada kontrol)
  const fakeFar = { id: 99999, type: 'hearthMonument', tileX: 1, tileY: 1, hearthId: cA.familyId, moveFor: null };
  const isolatedBonus = monumentWelfareBonus({ ...st, buildings: [fakeFar] });
  const totalBonus = townHappinessBonus(st);

  check(
    '3) Kalıcı etkiler: ruh hâli, Tarihçe satırı, Bağlar ocak çipi, BuildingPanel ve yakındaki evlere küçük refah',
    Boolean(monA) &&
      Boolean(moodA) &&
      !moodC &&
      Boolean(logRow) &&
      chronicleHtml.includes(HEARTH_MONUMENT_TEXT.chronicleTitle) &&
      chronicleHtml.includes(monA.name) &&
      baglarA.includes(HEARTH_MONUMENT_TEXT.chipSuffix) &&
      panelText.includes(HEARTH_MONUMENT_TEXT.panelNoUpkeep) &&
      bonusTotal > 0 &&
      bonusTotal <= HEARTH_MONUMENT.maxWelfareBonus &&
      isolatedBonus === 0 &&
      totalBonus >= bonusTotal &&
      monEvents.length === 2,
    `moodA=${Boolean(moodA)}, chron=${monA ? chronicleHtml.includes(monA.name) : false}, baglar=${baglarA.includes(HEARTH_MONUMENT_TEXT.chipSuffix)}, panel=${panelText.includes(HEARTH_MONUMENT_TEXT.panelNoUpkeep)}, bonus=${bonusTotal}, isolated=${isolatedBonus}`
  );

  // 4) Yıkım iadesi paidCost üstünden, kaydet-yükle, değişmezler ve sprite boyutu
  const demolishedGold0 = st.resources.gold;
  if (pB.building) sc.construction.demolish(pB.building, { quiet: true });
  const refundOk = st.resources.gold - demolishedGold0 === Math.floor(c2.gold * 0.5);

  const snap = sc.saves.snapshot();
  const savedMon = monA ? snap.buildings.find((b) => b.id === monA.id) : null;
  const savedCabin = snap.buildings.find((b) => b.type === 'cabin');
  const { Building } = await import('/src/entities/Building.js');
  const restored = savedMon ? new Building(savedMon) : null;
  const spriteOk = [0, 1, 2, 3].every((f) => {
    const s = getHearthMonumentSprite(f);
    return s.width === 32 && s.height === 36;
  });

  check(
    '4) Yıkım iadesi, kaydet-yükle alanları, sprite ve sürüm/moodlet/decor değişmezleri korunur',
    refundOk &&
      savedMon?.hearthId === cA.familyId &&
      savedMon?.hearthName === monA?.hearthName &&
      savedMon?.paidCost?.gold === 2500 &&
      Number.isInteger(savedMon?.builtDay) &&
      savedCabin &&
      !('hearthId' in savedCabin) &&
      !('paidCost' in savedCabin) &&
      restored?.hearthId === cA.familyId &&
      restored?.name === monA?.name &&
      spriteOk &&
      CONFIG.SAVE_VERSION === 43 &&
      MOODLET_KEYS.length === 36 &&
      DECOR_TYPES.length === 5,
    `refund=${st.resources.gold - demolishedGold0}/${Math.floor(c2.gold * 0.5)}, saved=${JSON.stringify(savedMon?.paidCost)}`
  );

  return out;
});

results.push(...out);
await browser.close();
const ok = report(errors);
process.exit(ok ? 0 : 1);
