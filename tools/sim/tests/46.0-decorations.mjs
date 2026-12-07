// Aşama 46.0 testi: 13 yeni dekoratif yapı — tanımlar, sprite'lar, yürünebilirlik, çoklu oturma,
// arı kovanı tozlaşması, gece ışıkları, estetik puanı, panel satırları ve kaydet-yükle gidiş-dönüşü.
// Kullanım: node tools/sim/tests/46.0-decorations.mjs [--verbose]  ya da  node tools/sim/gate.mjs --quick --only 46.0-decorations
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 7 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { game, sim } = window;
  const { CONFIG } = await import('/src/config.js');
  const { BUILDINGS, BUILD_MENU, BENCH_TYPES, buildTabFor } = await import('/src/data/buildings.js');
  const { EXTRA_DECOR_TYPES, BEE_HIVES } = await import('/src/data/decorations.js');
  const { AESTHETIC, DARKNESS } = await import('/src/data/landscape.js');
  const { DECOR_TYPES } = await import('/src/data/townDecor.js');
  const { isTownBuilding, tierUnlocks } = await import('/src/systems/TownStatus.js');
  const { getStructureSprite } = await import('/src/art/sprites/index.js');
  const { beeGardenMultiplier, beeOrchardMultiplier, beePreviewHint, decorEffectLines } = await import('/src/systems/Decorations.js');
  const { productionFactors } = await import('/src/systems/StructureSystem.js');
  const { litSources } = await import('/src/systems/Landscape.js');
  const { getSeason } = await import('/src/data/seasons.js');
  const { Building } = await import('/src/entities/Building.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const st = game.state;
  const sc = game.scenes.current;

  // 1) Tanım, menü, sekme, kademe ve değişmezler
  const allDefined = EXTRA_DECOR_TYPES.every((k) => BUILDINGS[k] && BUILD_MENU.includes(k) && buildTabFor(k) === 'decor');
  const notTownBuilding = EXTRA_DECOR_TYPES.every((k) => !isTownBuilding(new Building({ id: 9900, type: k, tileX: 1, tileY: 1 })));
  const tierExpect = {
    logBench: 1, birdhouse: 1, flowerCart: 1, topiaryBush: 1,
    picnicTable: 2, beeHives: 2, gardenSwing: 2, vinePergola: 2,
    marbleDoubleBench: 3, koiPond: 3, townClockPost: 3,
    observatoryTerrace: 4, teaGarden: 4,
  };
  const tiersOk = EXTRA_DECOR_TYPES.every((k) => (BUILDINGS[k]?.requiresTier ?? 1) === tierExpect[k])
    && tierUnlocks(2).includes('beeHives')
    && tierUnlocks(3).includes('koiPond')
    && tierUnlocks(4).includes('teaGarden');

  check(
    '1) 13 yeni dekoratif yapı BUILDINGS/BUILD_MENU içinde, decor sekmesinde, kademe kilitleri ve değişmezler korunur',
    EXTRA_DECOR_TYPES.length === 13
      && allDefined
      && notTownBuilding
      && tiersOk
      && BENCH_TYPES.includes('logBench')
      && BENCH_TYPES.includes('gardenSwing')
      && DECOR_TYPES.length === 5
      && CONFIG.SAVE_VERSION === 43,
    `defined=${allDefined}, notTown=${notTownBuilding}, tiers=${tiersOk}, save=${CONFIG.SAVE_VERSION}`
  );

  // 2) Kademe kilidi ve tüm 4 mevsim + gündüz/gece/kare sprite üretimi
  st.town.tier = 1;
  const lockedT2 = sc.construction.globalBlock('beeHives');
  const openT1 = sc.construction.globalBlock('logBench');
  const seasons = ['spring', 'summer', 'autumn', 'winter'];
  const badSprites = [];
  for (const type of EXTRA_DECOR_TYPES) {
    for (const season of seasons) {
      for (const lit of [false, true]) {
        for (const frame of [0, 1, 2]) {
          try {
            const spr = getStructureSprite(type, { season, lit, windowsLit: lit, frame });
            if (!spr || spr.width <= 0 || spr.height <= 0) badSprites.push(`${type}:${season}`);
          } catch (e) {
            badSprites.push(`${type}:${season}:${e.message}`);
          }
        }
      }
    }
  }
  check(
    '2) Kademe kilitleri çalışır ve 13 yapının tüm mevsim/kare/gece sprite\'ları çizilir',
    openT1 === null && Boolean(lockedT2) && badSprites.length === 0,
    `openT1=${openT1}, lockedT2=${lockedT2}, bad=${badSprites.join(',')}`
  );

  // 3) Tüm 13 yapıyı kur, tamamla; yürünebilirlik, çoklu oturma ve çiçek kokusu kontrolü
  sim.give({ wood: 2000, stone: 2000, food: 500, iron: 400, cloth: 200, gold: 5000 });
  st.town.tier = 4;
  sc.landscape.recompute({ silent: true });
  const scoreBefore = st.landscape.score ?? 0;

  const findSpot = (type, nearX = sc.world.landmarks.plaza.x, nearY = sc.world.landmarks.plaza.y) => {
    for (let r = 1; r <= 28; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const x = nearX + dx;
          const y = nearY + dy;
          const c = sc.construction.checkPlacement(type, x, y);
          if (c.ok && c.clears.trees === 0 && c.clears.rocks === 0 && c.roads.length === 0) return { x, y };
        }
      }
    }
    for (let r = 1; r <= 32; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = nearX + dx;
          const y = nearY + dy;
          const c = sc.construction.checkPlacement(type, x, y);
          if (c.ok) return { x, y };
        }
      }
    }
    return null;
  };

  const build = (type, spot) => {
    if (!spot) return null;
    const res = sc.construction.placeSite(type, spot.x, spot.y, { quiet: true });
    if (!res?.ok || !res.building) return null;
    sc.construction.complete(res.building);
    return res.building;
  };

  const placed = {};
  for (const type of EXTRA_DECOR_TYPES) {
    if (type === 'beeHives') continue; // Arı kovanını özel konum testinde kuracağız
    const spot = findSpot(type);
    const b = build(type, spot);
    if (b) placed[type] = b;
  }
  sc.world.refreshStaticData();
  sc.landscape.recompute({ silent: true });

  const pergola = placed.vinePergola;
  const pergolaWalkable = pergola
    && sc.world.map.isWalkable(pergola.tileX, pergola.tileY)
    && sc.world.map.isWalkable(pergola.tileX + 1, pergola.tileY);
  const picnicSpots = placed.picnicTable ? sc.world.getGatherSpots(placed.picnicTable) : [];
  const marbleSpots = placed.marbleDoubleBench ? sc.world.getGatherSpots(placed.marbleDoubleBench) : [];
  const teaSpots = placed.teaGarden ? sc.world.getGatherSpots(placed.teaGarden) : [];
  const uniqueTiles = (arr) => new Set(arr.map((s) => `${s.x},${s.y}`)).size === arr.length;
  const flowerCartSpots = placed.flowerCart
    ? sc.world.flowerSpots.some((s) => Math.abs(s.x - placed.flowerCart.tileX) <= 1 && Math.abs(s.y - placed.flowerCart.tileY) <= 1)
    : false;
  const sortYValid = Object.values(placed).every((b) => Number.isFinite(b.sortY));
  const scoreAfter = st.landscape.score ?? 0;

  check(
    '3) Yapılar kurulup tamamlanır; pergola yürünebilir, çoklu oturma benzersiz karolara sahip ve estetik artar',
    Object.keys(placed).length === 12
      && pergolaWalkable
      && picnicSpots.length === 2 && uniqueTiles(picnicSpots)
      && marbleSpots.length === 2 && uniqueTiles(marbleSpots)
      && teaSpots.length === 4 && uniqueTiles(teaSpots)
      && flowerCartSpots
      && sortYValid
      && scoreAfter > scoreBefore,
    `placed=${Object.keys(placed).length}, walk=${pergolaWalkable}, picnic=${picnicSpots.length}, marble=${marbleSpots.length}, tea=${teaSpots.length}, cartFlower=${flowerCartSpots}, score=${scoreBefore}->${scoreAfter}`
  );

  // 4) Arı Kovanları: 3 karo içinde Sebze Bahçesi (+%5, yığılmaz) ve Meyve Bahçesi hasadı (+%5), 3 karo dışı etkisiz
  const gSpot = findSpot('garden', 14, 14);
  const oSpot = findSpot('orchard', 22, 18);
  const garden = build('garden', gSpot);
  const orchard = build('orchard', oSpot);

  const hiveGSpot = garden ? findSpot('beeHives', garden.tileX - 1, garden.tileY) : null;
  const hintBefore = garden && hiveGSpot ? beePreviewHint(st.buildings, 'beeHives', hiveGSpot.x, hiveGSpot.y) : null;
  const hive1 = build('beeHives', hiveGSpot);
  // İkinci kovan yığılmamalı
  const hive2Spot = garden ? findSpot('beeHives', garden.tileX + 2, garden.tileY) : null;
  const hive2 = build('beeHives', hive2Spot);

  const fGarden = garden ? productionFactors(garden, sc.world, false, getSeason(st.time.day)) : null;

  // Meyve bahçesi: kovansız hasat vs kovan yakınında hasat (+%5)
  let baseYield = 0;
  let beeYield = 0;
  if (orchard) {
    orchard.field.crop = 'orchard';
    orchard.field.stage = 'growing';
    orchard.field.mature = true;
    orchard.field.grownDays = 4;
    orchard.field.tendedDays = 4;
    sc.fields.ripenField(orchard);
    baseYield = orchard.field.yieldLeft;

    const hiveOSpot = findSpot('beeHives', orchard.tileX - 1, orchard.tileY);
    build('beeHives', hiveOSpot);
    orchard.field.stage = 'growing';
    orchard.field.grownDays = 4;
    orchard.field.tendedDays = 4;
    sc.fields.ripenField(orchard);
    beeYield = orchard.field.yieldLeft;
  }

  const farGarden = new Building({ id: 9999, type: 'garden', tileX: 90, tileY: 90 });
  const farOrchard = new Building({ id: 9998, type: 'orchard', tileX: 90, tileY: 94 });
  const expectedOrchardYield = Math.max(1, Math.round(baseYield * (1 + BEE_HIVES.orchardBonus)));
  const panelOrchardOk = orchard ? decorEffectLines(orchard, st).some((l) => /tozlaşma/i.test(l)) : false;

  check(
    '4) Arı Kovanları: 3 karoda Sebze (+%5) & Meyve Bahçesi (+%5) çarpanı, yığılmama ve önizleme ipucu çalışır',
    Boolean(hintBefore)
      && Boolean(hive2)
      && beeGardenMultiplier(st, garden) === 1.05
      && fGarden?.bees === 1.05
      && beeGardenMultiplier(st, farGarden) === 1
      && (orchard ? beeOrchardMultiplier(st, orchard) === 1.05 : false)
      && beeOrchardMultiplier(st, farOrchard) === 1
      && baseYield > 0
      && beeYield === expectedOrchardYield
      && panelOrchardOk,
    `hint=${hintBefore}, gardenBees=${fGarden?.bees}, orchard=${baseYield}->${beeYield}(exp ${expectedOrchardYield}), panel=${panelOrchardOk}`
  );

  // 5) Gece ışıkları, describe/panel metinleri ve kaydet-yükle gidiş-dönüşü
  st.time.hour = 21;
  sc.structures.update({ gameMinutes: 0, hour: 21 });
  const nightTypes = ['townClockPost', 'observatoryTerrace', 'teaGarden'];
  const lightsLitOk = nightTypes.every((t) => {
    const b = placed[t];
    if (!b?.lit || !DARKNESS.lights[t]) return false;
    const pts = [];
    b.collectLights(pts, { time: 1, windowsLit: true, festivalTheme: null });
    return pts.length > 0;
  }) && litSources(sc.world.buildings).some((s) => s.r2 === DARKNESS.lights.townClockPost ** 2);

  const textsOk = EXTRA_DECOR_TYPES.every((t) => {
    const b = placed[t] ?? hive1;
    if (!b) return false;
    const desc = b.describe(sc.world);
    const lines = decorEffectLines(b, st);
    return desc?.name && desc?.detail && !/undefined|NaN/.test(desc.detail)
      && lines.length > 0 && lines.every((l) => l && !/undefined|NaN/.test(l))
      && AESTHETIC.values[t] > 0;
  });

  const snap = sc.saves.snapshot();
  const savedCount = EXTRA_DECOR_TYPES.filter((t) => snap.buildings.some((b) => b.type === t && !b.underConstruction)).length;
  sc.saves.saveManual();
  sc.saves.loadManual();
  const reloadedCount = EXTRA_DECOR_TYPES.filter((t) => game.state.buildings.some((b) => b.type === t && b.functional)).length;

  check(
    '5) Gece aydınlatma, Türkçe özet/panel satırları ve kaydet-yükle gidiş-dönüşü eksiksiz',
    lightsLitOk && textsOk && savedCount === 13 && reloadedCount === 13,
    `lights=${lightsLitOk}, texts=${textsOk}, saved=${savedCount}, reloaded=${reloadedCount}`
  );

  return out;
});

results.push(...out);
await browser.close();
const ok = report(errors);
process.exit(ok ? 0 : 1);
