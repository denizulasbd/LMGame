// Aşama 40.5 testi: Çok Günlü Hikâye Zincirleri ve Kalıcı Dünya İzleri.
// Kullanım: node tools/sim/tests/40.5-arcs.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 40.5
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { game, sim } = window;
  const { CONFIG } = await import('/src/config.js');
  const { STORY_ARCS, STORY_ARC_ORDER, STORY_ARC_SCHEDULE, WORLD_TRACES } = await import('/src/data/storyArcs.js');
  const { DILEMMA_SCHEDULE } = await import('/src/data/dilemmas.js');
  const { CONTRACTS } = await import('/src/data/tradePost.js');
  const { Building } = await import('/src/entities/Building.js');
  const {
    nextArc,
    chapterDue,
    routeTrace,
    traceExportMultiplier,
    traceCapacityMultiplier,
    traceContractMultiplier,
    traceImmigrationBonus,
    chronicleEntries,
  } = await import('/src/systems/StoryArcs.js');
  const { cargoValue, boatCapacity } = await import('/src/systems/HarborSystem.js');
  const { contractPrice } = await import('/src/systems/TradePost.js');
  const { immigrationLimit } = await import('/src/systems/TownStatus.js');
  const { cycleMultiplier } = await import('/src/systems/MarketCycle.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const sc = () => game.scenes.current;
  const dayOfYear = (y) => (y - 1) * CONFIG.DAYS_PER_SEASON * 4 + 1;

  sim.give({ wood: 500, stone: 500, food: 500, bread: 200, gold: 500 });

  // 1) Yıl 1'de açılmaz; yıl 2'de sıra kuralı (Kıtlık -> Lonca -> Ferman), bir kerelik ve aynı anda tek zincir
  game.state.storyArcs = null;
  game.state.town.tier = 3;
  // Lonca için tamamlanmış bir Ticaret İskelesi ekleyelim
  const tp = new Building({ id: 9991, type: 'tradingPost', tileX: 2, tileY: 2, underConstruction: false });
  game.state.buildings.push(tp);

  game.state.time.day = dayOfYear(1) + 5;
  const y1Arc = nextArc(game.state);

  game.state.time.day = dayOfYear(2);
  const firstOrder = nextArc(game.state);

  // Kıtlık sürmekteyken ikinci bir zincir seçilmez
  game.state.storyArcs = { current: { id: 'famine', chapter: 0, dueDay: game.state.time.day, choices: [] }, done: {}, nextAllowedDay: 0 };
  const whileRunning = nextArc(game.state);

  // Kıtlık bitince bekleme süresi (cooldownDays) içinde açılmaz, sonrasında Lonca açılır
  game.state.storyArcs = {
    current: null,
    done: { famine: { choices: ['share', 'shelter'], trace: 'refugeeHaven', day: game.state.time.day } },
    nextAllowedDay: game.state.time.day + STORY_ARC_SCHEDULE.cooldownDays,
  };
  const duringCooldown = nextArc(game.state);
  game.state.time.day += STORY_ARC_SCHEDULE.cooldownDays;
  const secondOrder = nextArc(game.state);

  // Lonca da bitince Ferman açılır; hepsi bitince null (bir kerelik)
  game.state.storyArcs.done.guild = { choices: ['independent', 'fleet'], trace: 'independentPort', day: game.state.time.day };
  const thirdOrder = nextArc(game.state);
  game.state.storyArcs.done.decree = { choices: ['tribute', 'royalCellar'], trace: 'royalPurveyor', day: game.state.time.day };
  const afterAllDone = nextArc(game.state);

  check(
    '1) Yıl 1 kapalı; yıl 2 sıra (famine->guild->decree), tek zincir, bekleme ve bir kerelik kuralı',
    y1Arc === null &&
      firstOrder === 'famine' &&
      whileRunning === null &&
      duringCooldown === null &&
      secondOrder === 'guild' &&
      thirdOrder === 'decree' &&
      afterAllDone === null,
    `y1=${y1Arc}, sıra=${firstOrder}->${secondOrder}->${thirdOrder}, aktif=${whileRunning}, bekle=${duringCooldown}, bitti=${afterAllDone}`
  );

  // 2) Bölüm aralıkları data'ya uyar (toplam 10-14 gün); başka pencere açıkken bekler, kapanınca açılır
  const durations = STORY_ARC_ORDER.map((id) => STORY_ARCS[id].chapterGaps.reduce((a, b) => a + b, 0));
  const durationsOk = durations.every((d) => d >= 10 && d <= 14);

  game.state.storyArcs = null;
  game.state.dilemma.active = { id: 'bards', remaining: 30, wasPaused: false };
  game.state.time.day = dayOfYear(2);
  game.state.time.hour = DILEMMA_SCHEDULE.hour;
  game.events.emit('time:hour', DILEMMA_SCHEDULE.hour);
  const stillBlocked = game.state.dilemma.active?.id === 'bards' && game.state.storyArcs === null;

  // Engelleyen pencere kapanınca bölüm 1 açılır
  game.state.dilemma.active = null;
  sc().storyArcs.update();
  const ch1Open = game.state.dilemma.active?.kind === 'arc' && game.state.dilemma.active?.arcId === 'famine' && game.state.dilemma.active?.chapter === 0;
  const titleHasTag = (game.state.dilemma.active?.title ?? '').includes('Bölüm 1/3');

  // Bölüm 1 seçilince dueDay = bugun + chapterGaps[0]
  const dayStart = game.state.time.day;
  sc().dilemmas.choose('share', false);
  const gap1Ok = game.state.storyArcs.current?.chapter === 1 && game.state.storyArcs.current?.dueDay === dayStart + STORY_ARCS.famine.chapterGaps[0];
  const notDueEarly = !chapterDue(game.state);

  // Bölüm 2 günü gelince açılır
  game.state.time.day = game.state.storyArcs.current.dueDay;
  sc().storyArcs.maybeOpen();
  const ch2Open = game.state.dilemma.active?.kind === 'arc' && game.state.dilemma.active?.chapter === 1;
  sc().dilemmas.choose('shelter', false);
  const gap2Ok = game.state.storyArcs.current?.chapter === 2 && game.state.storyArcs.current?.dueDay === dayStart + STORY_ARCS.famine.chapterGaps[0] + STORY_ARCS.famine.chapterGaps[1];

  // Bölüm 3 (final) açılır ve mühürlenince Dünya İzi yazılır
  game.state.time.day = game.state.storyArcs.current.dueDay;
  sc().storyArcs.maybeOpen();
  const ch3Open = game.state.dilemma.active?.kind === 'arc' && game.state.dilemma.active?.chapter === 2 && game.state.dilemma.active?.traceId === 'refugeeHaven';
  sc().dilemmas.choose('seal', false);
  const finishedOk = game.state.storyArcs.current === null && game.state.storyArcs.done.famine?.trace === 'refugeeHaven';

  check(
    '2) Bölüm aralıkları (10-14 gün), başka pencere varken bekleme ve 3 bölümlü akış çalışır',
    durationsOk && stillBlocked && ch1Open && titleHasTag && gap1Ok && notDueEarly && ch2Open && gap2Ok && ch3Open && finishedOk,
    `süreler=${durations.join('/')}, bekledi=${stillBlocked}, b1=${ch1Open}, b2=${ch2Open}, b3=${ch3Open}, bitti=${finishedOk}`
  );

  // 3) Her zincirin tüm (bölüm 1 x bölüm 2) çiftleri geçerli bir Dünya İzi'ne bağlanır
  let routeTotal = 0;
  let routeMissing = 0;
  for (const arcId of STORY_ARC_ORDER) {
    const arc = STORY_ARCS[arcId];
    for (const o1 of arc.chapters[0].options) {
      for (const o2 of arc.chapters[1].options) {
        routeTotal += 1;
        const tid = routeTrace(arcId, [o1.id, o2.id]);
        if (!tid || !WORLD_TRACES[tid] || WORLD_TRACES[tid].arcId !== arcId) routeMissing += 1;
      }
    }
  }
  check(
    '3) Tüm zincirlerin (bölüm 1 x bölüm 2) rota tablosu eksiksiz Dünya İzi üretir',
    routeTotal === 36 && routeMissing === 0,
    `toplam=${routeTotal}, eksik=${routeMissing}`
  );

  // 4) Dünya İzi etkileri: iz yokken etkisiz (1 / 0); iz varken liman, tekne kapasitesi, iskele sözleşmesi ve göç sınırına yansır
  game.state.storyArcs = null;
  game.state.time.day = dayOfYear(1); // piyasa çarpanı = 1
  game.state.tradePost.market = {};
  const baseExp = traceExportMultiplier(game.state, 'wine');
  const baseCap = traceCapacityMultiplier(game.state);
  const baseCon = traceContractMultiplier(game.state);
  const baseImm = traceImmigrationBonus(game.state);
  const baseBoatCap = boatCapacity(game.state);
  const baseWineCargo = cargoValue({ wine: 10 }, 1, (r) => cycleMultiplier(game.state, r) * traceExportMultiplier(game.state, r));
  const baseClothContract = contractPrice(game.state, { resource: 'cloth', gold: CONTRACTS.cloth.gold });
  const baseImmLimit = immigrationLimit(game.state);

  game.state.storyArcs = {
    current: null,
    done: {
      famine: { choices: ['share', 'shelter'], trace: 'refugeeHaven', day: 28 }, // göç +2
      guild: { choices: ['independent', 'fleet'], trace: 'independentPort', day: 44 }, // tekne kapasitesi x1.10
      decree: { choices: ['tribute', 'royalCellar'], trace: 'royalPurveyor', day: 61 }, // şarap/peynir x1.10
    },
    nextAllowedDay: 65,
  };
  const withWineCargo = cargoValue({ wine: 10 }, 1, (r) => cycleMultiplier(game.state, r) * traceExportMultiplier(game.state, r));
  const withWoodCargo = cargoValue({ wood: 10 }, 1, (r) => cycleMultiplier(game.state, r) * traceExportMultiplier(game.state, r));
  const withBoatCap = boatCapacity(game.state);
  const withImmLimit = immigrationLimit(game.state);

  // Sözleşme izi testi (royalPatent: +8%)
  game.state.storyArcs.done.decree.trace = 'royalPatent';
  const withClothContract = contractPrice(game.state, { resource: 'cloth', gold: CONTRACTS.cloth.gold });

  check(
    '4) Dünya İzi etkileri iz yokken 1/0; liman ihracatına, tekne kapasitesine, iskele sözleşmesine ve göç sınırına yansır',
    baseExp === 1 &&
      baseCap === 1 &&
      baseCon === 1 &&
      baseImm === 0 &&
      withWineCargo === Math.floor(baseWineCargo * 1.1) &&
      withWoodCargo === 10 &&
      withBoatCap === Math.round(baseBoatCap * 1.1) &&
      withClothContract === Math.round(baseClothContract * 1.08) &&
      withImmLimit === baseImmLimit + 2,
    `şarap=${baseWineCargo}->${withWineCargo}, tekne=${baseBoatCap}->${withBoatCap}, sözleşme=${baseClothContract}->${withClothContract}, göç=${baseImmLimit}->${withImmLimit}`
  );

  // 5) Süre dolunca (zamanlayıcı modunda) varsayılan seçenek uygulanır ve zincir ilerler
  game.state.storyArcs = null;
  game.state.time.day = dayOfYear(2);
  game.state.time.hour = DILEMMA_SCHEDULE.hour;
  game.state.settings.dilemmaTimer = true;
  sc().storyArcs.maybeOpen();
  const openedForTimer = game.state.dilemma.active?.kind === 'arc';
  const expectedDefault = game.state.dilemma.active?.defaultId;
  sc().dilemmas.update({ realDt: DILEMMA_SCHEDULE.timeoutSeconds + 1 });
  const timerAdvanced =
    openedForTimer &&
    game.state.dilemma.active === null &&
    game.state.storyArcs?.current?.chapter === 1 &&
    game.state.storyArcs?.current?.choices?.[0] === expectedDefault;
  game.state.settings.dilemmaTimer = false;
  check(
    '5) Süre dolunca varsayılan seçenek uygulanır ve zincir sonraki bölüme geçer',
    timerAdvanced,
    `varsayılan=${expectedDefault}, seçim=${game.state.storyArcs?.current?.choices?.[0]}, bölüm=${game.state.storyArcs?.current?.chapter}`
  );

  // 6) Tarihçe Kütüğü satırları (bekleyen, sürüyor, bitmiş) çökmeden görünür
  game.state.storyArcs = {
    current: { id: 'guild', chapter: 1, dueDay: 40, choices: ['regulate'] },
    done: { famine: { choices: ['share', 'shelter'], trace: 'refugeeHaven', day: 28 } },
    nextAllowedDay: 32,
  };
  const entries = chronicleEntries(game.state);
  const ui = game.ui?.components?.find((c) => typeof c.renderChronicle === 'function');
  if (ui) {
    ui.setOpen(true);
    ui.setTab('chronicle');
    ui.render(game);
  }
  const domText = document.querySelector('.chronicle-view')?.textContent ?? '';
  if (ui) ui.setOpen(false);
  check(
    '6) Tarihçe Kütüğü bekleyen, süren ve bitmiş zincirleri çökmeden gösterir',
    entries.length === 4 &&
      entries[0].pending === false &&
      entries[1].pending === true &&
      entries[2].pending === true &&
      entries[3].pending === true &&
      domText.includes('Sığınmacı Sığınağı') &&
      domText.includes('Bölüm 2/3 sürüyor') &&
      domText.includes('Yeni Kralın Fermanı') &&
      domText.includes('Kuşaklar'),
    `satır=${entries.length}, domOk=${domText.includes('Sığınmacı Sığınağı')}`
  );

  // 7) Kayıt gidiş-dönüş (ortasında, açık pencereyle ve bitmiş), alansız eski kayıt ve bozuk değerler
  // 7a: açık bölüm penceresi ile kayıt gidiş-dönüş
  game.state.storyArcs = { current: { id: 'guild', chapter: 0, dueDay: game.state.time.day, choices: [] }, done: { famine: { choices: ['share', 'shelter'], trace: 'refugeeHaven', day: 28 } }, nextAllowedDay: 32 };
  sc().storyArcs.openCurrent();
  const snapOpen = { ...sc().saves.snapshot(), version: CONFIG.SAVE_VERSION };
  const rtOpen = new game.state.constructor();
  rtOpen.restore(JSON.parse(JSON.stringify(snapOpen)));
  const openModalPreserved = rtOpen.dilemma.active?.kind === 'arc' && rtOpen.dilemma.active?.arcId === 'guild' && rtOpen.storyArcs?.done?.famine?.trace === 'refugeeHaven';

  // 7b: alansız eski kayıt
  const legacySnap = structuredClone(snapOpen);
  delete legacySnap.storyArcs;
  legacySnap.dilemma.active = null;
  const rtLegacy = new game.state.constructor();
  rtLegacy.restore(legacySnap);
  const legacyClean = rtLegacy.storyArcs === null;

  // 7c: bozuk değerler ve bilinmeyen kimlikli bitmiş zincir + bozuk açık pencere (oyun donmamalı)
  const corruptSnap = structuredClone(snapOpen);
  corruptSnap.time.paused = true;
  corruptSnap.dilemma.active = { id: 'unknown:9', kind: 'arc', arcId: 'unknownArc', chapter: 9, wasPaused: false, remaining: 30 };
  corruptSnap.storyArcs = {
    current: { id: 'unknownArc', chapter: 99, dueDay: -5, choices: ['bad'] },
    done: {
      futureArc: { choices: ['x'], trace: 'futureTrace', day: 50 },
      famine: { choices: ['badChoice', 'badChoice2'], trace: 'badTrace', day: -1 },
    },
    nextAllowedDay: 'bozuk',
  };
  const rtCorrupt = new game.state.constructor();
  rtCorrupt.restore(corruptSnap);
  const corruptClean =
    rtCorrupt.dilemma.active === null &&
    rtCorrupt.time.paused === false &&
    rtCorrupt.storyArcs?.current === null &&
    Boolean(rtCorrupt.storyArcs?.done?.futureArc) &&
    Boolean(WORLD_TRACES[rtCorrupt.storyArcs?.done?.famine?.trace]) &&
    traceExportMultiplier(rtCorrupt, 'wine') === 1 &&
    rtCorrupt.storyArcs?.nextAllowedDay === 0;

  check(
    '7) Kayıt gidiş-dönüş (açık pencere + bitmiş), eski kayıt ve bozuk veri temizliği',
    openModalPreserved && legacyClean && corruptClean,
    `açık=${openModalPreserved}, eski=${legacyClean}, bozuk=${corruptClean}`
  );

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
