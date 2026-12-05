// Aşama 40.4 testi: Zorlamasız Bölge Uzmanlaşması (komşuluk sinerjisi, maden/taş ocağı estetik düşüşü,
// inşa & taşı önizleme ipucu, panel satırları, kayıt gidiş-dönüş, 60+ yapı hızı ve kare başı tarama yok).
// Kullanım: node tools/sim/tests/40.4-synergy.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 40.4
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const { CONFIG } = await import('/src/config.js');
  const { Building } = await import('/src/entities/Building.js');
  const { SYNERGY_BONUS, AESTHETIC_PENALTY } = await import('/src/data/synergy.js');
  const { synergyOf, aestheticPenalty, aestheticPenaltyInfo, previewHint } = await import('/src/systems/Synergy.js');
  const { aestheticValue, townAestheticScore } = await import('/src/systems/Landscape.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const sc = () => game.scenes.current;
  const s = game.state;

  const mk = (id, type, tileX, tileY, extra = {}) => new Building({ id, type, tileX, tileY, ...extra });

  // 1) Dört sinerji çifti (+%15, uzakta 1, iki komşu olsa da yığılmaz) + keçi ağılı mandıraya sinerji verir
  const mill = mk(101, 'mill', 10, 10); // 3x3: [10..12]
  const fieldNear = mk(102, 'field', 14, 10); // uzaklık 2 <= 3
  const fieldNear2 = mk(103, 'field', 10, 15); // uzaklık 3 <= 3
  const fieldFar = mk(104, 'field', 17, 10); // uzaklık 5 > 3
  const gardenNear = mk(105, 'garden', 14, 10);
  const synNear = synergyOf([mill, fieldNear], mill);
  const synFar = synergyOf([mill, fieldFar], mill);
  const synTwo = synergyOf([mill, fieldNear, fieldNear2], mill);
  const synGarden = synergyOf([mill, gardenNear], mill);

  const dairy = mk(110, 'dairy', 20, 10); // 3x2
  const cowNear = mk(111, 'cowBarn', 24, 10); // uzaklık 2
  const goatNear = mk(112, 'goatPen', 24, 10); // uzaklık 2
  const synDairyCow = synergyOf([dairy, cowNear], dairy);
  const synDairyGoat = synergyOf([dairy, goatNear], dairy);

  const winery = mk(120, 'winery', 30, 10); // 3x3
  const vineNear = mk(121, 'vineyard', 34, 10);
  const synWinery = synergyOf([winery, vineNear], winery);

  const workshop = mk(130, 'workshop', 40, 10); // 3x2
  const mineNear = mk(131, 'ironMine', 44, 10);
  const synWorkshop = synergyOf([workshop, mineNear], workshop);

  const expected = 1 + SYNERGY_BONUS;
  check(
    '1) Dört sinerji çifti +%15 verir, uzakta 1 kalır ve birden fazla komşuda yığılmaz',
    Math.abs(synNear.factor - expected) < 1e-9 &&
      synFar.factor === 1 &&
      Math.abs(synTwo.factor - expected) < 1e-9 &&
      Math.abs(synGarden.factor - expected) < 1e-9 &&
      Math.abs(synDairyCow.factor - expected) < 1e-9 &&
      Math.abs(synDairyGoat.factor - expected) < 1e-9 &&
      Math.abs(synWinery.factor - expected) < 1e-9 &&
      Math.abs(synWorkshop.factor - expected) < 1e-9 &&
      synNear.text?.includes('+%15') &&
      synNear.text?.includes('Tarla yakını'),
    `mill=${synNear.factor}/${synFar.factor}/${synTwo.factor}, dairy=${synDairyCow.factor}/${synDairyGoat.factor}, winery=${synWinery.factor}, workshop=${synWorkshop.factor}`
  );

  // 2) İnşaatı bitmemiş ya da hasarlı komşu sinerji vermez; komşu yıkılınca canlı 1'e döner
  const fieldSite = mk(201, 'field', 14, 10, { underConstruction: true });
  const fieldDamaged = mk(202, 'field', 14, 10, { damaged: true });
  const liveList = [mill, fieldNear];
  const beforeRemove = synergyOf(liveList, mill).factor;
  liveList.pop();
  const afterRemove = synergyOf(liveList, mill).factor;
  check(
    '2) İnşaatı bitmemiş veya hasarlı komşu sinerji vermez; komşu kalkınca 1e döner',
    synergyOf([mill, fieldSite], mill).factor === 1 &&
      synergyOf([mill, fieldDamaged], mill).factor === 1 &&
      Math.abs(beforeRemove - expected) < 1e-9 &&
      afterRemove === 1,
    `site=${synergyOf([mill, fieldSite], mill).factor}, damaged=${synergyOf([mill, fieldDamaged], mill).factor}, live=${beforeRemove}->${afterRemove}`
  );

  // 3) Taş Ocağı / Demir Madeni dibindeki ev ve hobi evinin estetiği x0,8; uzaktaki etkilenmez; puan düşer, negatif olmaz
  const quarry = mk(301, 'quarry', 10, 10); // 3x3: [10..12]
  const cabinNear = mk(302, 'cabin', 14, 10); // uzaklık 2 <= 2
  const cabinFar = mk(303, 'cabin', 16, 10); // uzaklık 4 > 2
  const clubNear = mk(304, 'gardenClub', 10, 14); // uzaklık 2 <= 2
  const clubFar = mk(305, 'gardenClub', 10, 18); // uzaklık 6 > 2
  const penBuildings = [quarry, cabinNear, cabinFar, clubNear, clubFar];
  const clubBase = aestheticValue(clubNear);
  const clubPenVal = aestheticValue(clubNear, penBuildings);
  const clubFarVal = aestheticValue(clubFar, penBuildings);
  const cabinPenVal = aestheticValue(cabinNear, penBuildings);
  const map = sc().world.map;
  const scoreWithoutMine = townAestheticScore(map, [clubNear]);
  const scoreWithMine = townAestheticScore(map, [quarry, clubNear]);
  const penInfo = aestheticPenaltyInfo(penBuildings, cabinNear);
  check(
    '3) Maden/Taş Ocağı dibinde ev ve hobi evi x0,8 estetik alır; uzaktaki etkilenmez; puan düşer, negatif olmaz',
    aestheticPenalty(penBuildings, cabinNear) === AESTHETIC_PENALTY.multiplier &&
      aestheticPenalty(penBuildings, cabinFar) === 1 &&
      aestheticPenalty(penBuildings, clubNear) === AESTHETIC_PENALTY.multiplier &&
      aestheticPenalty(penBuildings, clubFar) === 1 &&
      Math.abs(clubPenVal - clubBase * AESTHETIC_PENALTY.multiplier) < 1e-9 &&
      Math.abs(clubFarVal - clubBase) < 1e-9 &&
      cabinPenVal === 0 &&
      scoreWithMine < scoreWithoutMine &&
      scoreWithMine >= 0 &&
      penInfo.text?.includes('−%20'),
    `club=${clubBase}->${clubPenVal}, cabinVal=${cabinPenVal}, score=${scoreWithoutMine.toFixed(2)}->${scoreWithMine.toFixed(2)}, text=${penInfo.text}`
  );

  // 4) Önizleme ipucu: iki yönlü (kurma ve taşıma); sinerji yoksa null
  const hintBuildMill = previewHint([fieldNear], 'mill', 10, 10);
  const hintBuildField = previewHint([mill], 'field', 14, 10);
  const hintBuildQuarry = previewHint([cabinNear], 'quarry', 10, 10);
  const hintBuildCabin = previewHint([quarry], 'cabin', 14, 10);
  const hintNone = previewHint([mill], 'field', 30, 30);
  // Taşımada yapının eski konumu kendi kendine sinerji/ceza üretmemeli (ignoreId)
  const hintSelfIgnored = previewHint([quarry], 'quarry', 10, 10, { ignoreId: quarry.id });
  check(
    '4) Önizleme ipucu iki yönlü metin üretir; sinerji yoksa null',
    Boolean(hintBuildMill && hintBuildMill.includes('+%15')) &&
      Boolean(hintBuildField && hintBuildField.includes('Değirmen') && hintBuildField.includes('+%15')) &&
      Boolean(hintBuildQuarry && hintBuildQuarry.includes('güzelliği')) &&
      Boolean(hintBuildCabin && hintBuildCabin.includes('−%20')) &&
      hintNone === null &&
      hintSelfIgnored === null,
    `mill="${hintBuildMill}" | field="${hintBuildField}" | quarry="${hintBuildQuarry}" | cabin="${hintBuildCabin}"`
  );

  // 5) Kayıt gidiş-dönüş: SAVE_VERSION 43 (42.0), sinerji kaydedilmez, yüklenince canlı yeniden hesaplanır
  const world = sc().world;
  const savedMill = mk(901, 'mill', 10, 10);
  const savedField = mk(902, 'field', 14, 10);
  world.buildings.push(savedMill, savedField);
  sc().structures.update({ gameMinutes: 0, hour: s.time.hour });
  const liveFactor = savedMill.factors?.synergy;
  const liveEff = savedMill.efficiency;
  const buildingPanel = game.ui.components.find((c) => typeof c.describe === 'function');
  const panelLines = buildingPanel.describe(savedMill, s);
  const snap = { ...sc().saves.snapshot(), version: CONFIG.SAVE_VERSION };
  const savedMillJson = snap.buildings.find((b) => b.id === 901);
  const restored = new s.constructor();
  restored.restore(JSON.parse(JSON.stringify(snap)));
  const restoredMill = restored.buildings.find((b) => b.id === 901);
  const recomputedAfterLoad = synergyOf(restored.buildings, restoredMill).factor;
  // Temizle
  world.buildings.splice(world.buildings.indexOf(savedMill), 1);
  world.buildings.splice(world.buildings.indexOf(savedField), 1);
  check(
    '5) Kayıt sürümü 43 (42.0); sinerji kaydedilmez, yüklenince canlı hesaplanır ve panelde görünür',
    CONFIG.SAVE_VERSION === 43 &&
      Math.abs(liveFactor - expected) < 1e-9 &&
      Math.abs(liveEff - expected) < 1e-9 &&
      panelLines.some((l) => l.includes('Komşuluk: +%15')) &&
      savedMillJson &&
      !('factors' in savedMillJson) &&
      !('synergy' in savedMillJson) &&
      !('efficiency' in savedMillJson) &&
      Math.abs(recomputedAfterLoad - expected) < 1e-9,
    `v=${CONFIG.SAVE_VERSION}, live=${liveFactor}/${liveEff}, load=${recomputedAfterLoad}, panel=${panelLines.find((l) => l.includes('Komşuluk'))}`
  );

  // 6) 60+ yapılı kasabada hız ve ToolController önizleme önbelleği (kare başına tarama yok)
  const crowd = [];
  for (let i = 0; i < 64; i++) {
    const types = ['cabin', 'field', 'mill', 'cowBarn', 'dairy', 'ironMine', 'workshop', 'quarry'];
    crowd.push(mk(500 + i, types[i % types.length], (i % 8) * 5, Math.floor(i / 8) * 5));
  }
  const t0 = performance.now();
  let sum = 0;
  for (let i = 0; i < 100; i++) {
    sum += synergyOf(crowd, crowd[2]).factor;
    sum += aestheticPenalty(crowd, crowd[0]);
    previewHint(crowd, 'mill', 10, 10);
  }
  const elapsedMs = performance.now() - t0;

  const tools = sc().tools;
  tools.setTool('build', 'mill');
  tools.hovered = { tileX: 12, tileY: 12 };
  tools.updatePreview();
  const checksAfterFirst = tools.checks;
  for (let f = 0; f < 60; f++) tools.updatePreview();
  const checksAfter60 = tools.checks;
  tools.setTool('select');

  check(
    '6) 60+ yapıda 100 sinerji çağrısı hızlı (<50 ms) ve önizleme kare başına taramaz',
    sum > 0 && elapsedMs < 50 && checksAfter60 === checksAfterFirst,
    `64 yapı × 100 = ${elapsedMs.toFixed(2)} ms, checks=${checksAfterFirst}->${checksAfter60}`
  );

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
