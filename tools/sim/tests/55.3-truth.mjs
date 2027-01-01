// Aşama 55.3 — Gerçeklik denetimi: her söz oyunun o anki gerçek durumuna uyar; uydurma alan kullanılmaz,
// durumlar oyunun kendi sistemleri ve olaylarıyla (CrisisSystem, YearbookSystem, TradePostSystem, HarborSystem, EventSystem) kurulur.
// Kullanım: node tools/sim/tests/55.3-truth.mjs [--verbose]
import fs from 'fs';
import { openGame, createChecks } from '../lib.mjs';

const { check, report } = createChecks();
const saveRaw = JSON.parse(fs.readFileSync(new URL('../fixtures/save-v42.json', import.meta.url), 'utf8'));

const { browser, page, errors } = await openGame({ seed: 42 });

const res = await page.evaluate(async ({ raw }) => {
  const { game } = window;
  game.state.restore(raw);
  game.scenes.switchTo('town');
  const scene = game.scenes.current;
  const world = scene.world;
  const state = game.state;

  const Talk = await import('/src/systems/Talk.js');
  const SpeechFilter = await import('/src/systems/SpeechFilter.js');
  const { markNewsHeard } = await import('/src/systems/TalkNews.js');
  const { TALK_TOPIC_LIST } = await import('/src/data/talkTopics/index.js');
  const { Building } = await import('/src/entities/Building.js');
  const { pairKey } = await import('/src/systems/Friendship.js');
  const Chemistry = await import('/src/systems/Chemistry.js');

  const adults = world.characters.filter((c) => !c.isChild && !c.role && !c.illness && !c.isInjured && !c.mood?.grief);
  const a = adults[0];
  const b = adults[1];
  const c3 = adults[2];

  const resetCalm = () => {
    state.time.speed = 1;
    state.time.hour = 13;
    state.time.paused = false;
    state.events.festival.active = false;
    if (state.events.merchant) state.events.merchant.present = false;
    if (state.tradePost) state.tradePost.ship = null;
    if (state.trade) state.trade.boat = null;
    if (state.festivalScene) state.festivalScene.run = null;
    if (state.trust) state.trust.revolt = false;
    if (state.crisis) state.crisis.raid = null;
    for (const bldg of state.buildings) { bldg.isBurning = false; bldg.fireProgress = 0; }
    state.weather.type = 'sunny';
    state.calendar = { ...(state.calendar ?? {}), offset: 0 };
    state.time.day = 2; // İlkbahar gündüz
    state.talk = { news: [], recent: [], mem: [] };
    SpeechFilter.resetSpeechFilter(state);
    for (const ch of [a, b, c3]) {
      ch.visible = true; ch.away = false; ch.isSleeping = false; ch.emigrating = false;
      ch.illness = null; ch.isInjured = false; ch.injuryTimer = 0;
      ch.moodlets = [];
      ch.mood = { feel: 'Dengeli', net: 2, tone: 'neutral', grief: null, version: 1 };
      ch.traits = ['social', 'cheerful'];
      ch.quirk = null;
      ch.speech = null;
      ch.waypoints = null;
      ch._inTalk = false;
      ch.task = { activity: 'fountain', phase: 'perform', elapsed: 0, duration: 90 };
    }
    a.x = 300; a.y = 300; b.x = 320; b.y = 300; c3.x = 310; c3.y = 316;
  };

  // Bir konuda birden çok salt ile üretilen tüm sözleri toplar
  const sampleTopic = (topicId, count = 14, { kind = 'social' } = {}) => {
    const lines = [];
    const openings = [];
    let builtCount = 0;
    for (let s = 0; s < count; s++) {
      SpeechFilter.resetSpeechFilter(state);
      const plan = Talk.buildConversation(state, world, a, b, {
        kind,
        speed: 1,
        salt: s * 3,
        onlyTopicId: kind === 'pass' ? null : topicId,
        ignoreHistory: true,
      });
      if (plan?.turns?.length) {
        builtCount++;
        openings.push(plan.turns[0].text);
        for (const t of plan.turns) lines.push(t.text);
      }
    }
    return { builtCount, openings, lines };
  };

  const anyMatch = (arr, re) => arr.filter((t) => re.test(t));

  // -------------------------------------------------------------------------
  // 1) HER HAVA TÜRÜ (daily_weather + yolda karşılaşma pass; gerçek weather.type değerleri!)
  // -------------------------------------------------------------------------
  const SUNNY_FORBIDDEN = /güneş bugün|masmavi|tam yürüyüşlük|hava güzel, keyfim yerinde|hava ne güzel|yüzümüzü güldürdü|güneşi kaçırma|gölgelik/i;
  const BAD_WEATHER_FORBIDDEN = /yağmur|sağanak|çamur|sırılsıklam|fırtına|şimşek|gök gürl|yoğun sis|vadiyi sardı|lapa lapa|bembeyaz|ayaz|kuru soğuk|ellerim dondu/i;
  const weatherSpecs = [
    { name: 'sunny', day: 2, hour: 13, w: 'sunny', must: /güneş|masmavi|pırıl|açık hava|yürüyüşlük/i, forbid: BAD_WEATHER_FORBIDDEN },
    { name: 'cloudy', day: 2, hour: 13, w: 'cloudy', must: /bulut|kapalı|gri|esinti|güneş saklandı/i, forbid: /tam yürüyüşlük|masmavi|pırıl pırıl|sırılsıklam|şimşek|lapa lapa|ayaz/i },
    { name: 'rain', day: 2, hour: 13, w: 'rainy', must: /yağmur|damla|sağanak|çamur|sırılsıklam|ıslan/i, forbid: SUNNY_FORBIDDEN },
    { name: 'storm', day: 2, hour: 13, w: 'thunderstorm', must: /fırtına|şimşek|rüzgâr|gök gürl|çatı/i, forbid: SUNNY_FORBIDDEN },
    { name: 'mist', day: 2, hour: 8, w: 'mist', must: /sis|vadi|pus|seçil/i, forbid: SUNNY_FORBIDDEN },
    { name: 'snow', day: 24, hour: 13, w: 'rainy', must: /kar|bembeyaz|beyaz örtü/i, forbid: SUNNY_FORBIDDEN },
    { name: 'cold', day: 24, hour: 13, w: 'sunny', must: /ayaz|soğuk|dondu|buhar|üşü/i, forbid: /tam yürüyüşlük|masmavi|pırıl pırıl|güneş bugün yüzümüzü/i },
  ];
  const weatherResults = {};
  for (const sp of weatherSpecs) {
    resetCalm();
    state.time.day = sp.day;
    state.time.hour = sp.hour;
    state.weather.type = sp.w;
    const wSample = sampleTopic('daily_weather', 12);
    const pSample = sampleTopic(null, 12, { kind: 'pass' });
    const badW = anyMatch(wSample.lines, sp.forbid);
    const badP = sp.name === 'sunny' ? [] : anyMatch(pSample.lines, /hava güzel|tam yürüyüşlük|güneş yüzümüzü/i);
    const okOpen = wSample.openings.length > 0 && wSample.openings.every((t) => sp.must.test(t));
    weatherResults[sp.name] = {
      ok: wSample.builtCount >= 8 && okOpen && badW.length === 0 && badP.length === 0,
      built: wSample.builtCount,
      okOpen,
      badW: badW.slice(0, 3),
      badP: badP.slice(0, 3),
      sampleOpen: wSample.openings[0] ?? null,
    };
  }

  // -------------------------------------------------------------------------
  // 2) YANGININ İKİ SONUCU (gerçek CrisisSystem.startFire -> extinguish / burnDown) + YAĞMURDA YANGIN
  // -------------------------------------------------------------------------
  resetCalm();
  const fireBldg = state.buildings.find((x) => x.functional && !x.underConstruction && x.type !== 'berryBush' && !x.definition?.brush);
  const fireOutCheck = (() => {
    scene.crisis.startFire(fireBldg);
    scene.crisis.extinguish(fireBldg, { byPlayer: true });
    const news = state.talk.news.find((n) => n.k === 'fire');
    if (news) markNewsHeard(news, a.id);
    const s = sampleTopic('town_fire', 14);
    const forbid = anyMatch(s.lines, /kül oldu|yanıp kalmış|hasar görmüş|durdurulamadı|söndürülemedi|küle döndü/i);
    const okOpen = s.openings.length > 0 && s.openings.every((t) => /söndü|koştu|el birliği|zarar gelmedi|az kalsın|yetiş/i.test(t));
    return { ok: s.builtCount >= 8 && okOpen && forbid.length === 0 && news?.p === 'out', p: news?.p, forbid: forbid.slice(0, 3), sample: s.openings[0] };
  })();

  resetCalm();
  const fireBurnedCheck = (() => {
    const b2 = state.buildings.find((x) => x.functional && !x.underConstruction && !x.isDamaged && x.type !== 'berryBush' && !x.definition?.brush);
    scene.crisis.startFire(b2);
    scene.crisis.burnDown(b2);
    const news = state.talk.news.find((n) => n.k === 'fire');
    if (news) markNewsHeard(news, a.id);
    const s = sampleTopic('town_fire', 14);
    const forbid = anyMatch(s.lines, /çabuk söndü|ucuz atlattık|kimseye zarar gelmedi|el birliğiyle söndürüldü|az kalsın/i);
    const okOpen = s.openings.length > 0 && s.openings.every((t) => /hasar|söndürüle|durdurulamadı|kül|yanıp/i.test(t));
    b2.isDamaged = false; b2.damageKind = null;
    return { ok: s.builtCount >= 8 && okOpen && forbid.length === 0 && news?.p === 'burned', p: news?.p, forbid: forbid.slice(0, 3), sample: s.openings[0] };
  })();

  // Yağmurda yangın sohbeti: "Yağmur yağsa da" ASLA çıkmasın!
  resetCalm();
  const fireInRainCheck = (() => {
    state.weather.type = 'rainy';
    const b3 = state.buildings.find((x) => x.functional && !x.underConstruction && x.type !== 'berryBush' && !x.definition?.brush);
    scene.crisis.startFire(b3);
    scene.crisis.extinguish(b3, { byPlayer: true });
    const news = state.talk.news.find((n) => n.k === 'fire');
    if (news) markNewsHeard(news, a.id);
    const s = sampleTopic('town_fire', 20);
    const badRain = anyMatch(s.lines, /yağmur yağsa/i);
    return { ok: s.builtCount >= 10 && badRain.length === 0, built: s.builtCount, badRain };
  })();

  // -------------------------------------------------------------------------
  // 3) BASKININ UYARISI VE ÜÇ SONUCU (gerçek CrisisSystem.warnRaid / resolveRaid)
  // -------------------------------------------------------------------------
  const raidChecks = {};
  resetCalm();
  scene.crisis.warnRaid();
  {
    const news = state.talk.news.find((n) => n.k === 'raid');
    if (news) markNewsHeard(news, a.id);
    const s = sampleTopic('town_raid', 12);
    const forbid = anyMatch(s.lines, /atlat|püskürt|haraç|hazırlıksız yakala|kurtulduk|kovmuş/i);
    const okOpen = s.openings.length > 0 && s.openings.every((t) => /iz(i|leri)|tetikte|olabilirmiş|haber verdi|yaklaşıyormuş|görünmüş/i.test(t));
    raidChecks.warn = { ok: s.builtCount >= 6 && okOpen && forbid.length === 0 && news?.p === 'warn', p: news?.p, forbid: forbid.slice(0, 3), sample: s.openings[0] };
  }

  resetCalm();
  {
    let tower = state.buildings.find((x) => x.type === 'guardTower' && x.functional && !x.underConstruction);
    if (!tower) {
      tower = new Building({ id: 9801, type: 'guardTower', tileX: 8, tileY: 8, underConstruction: false, functional: true });
      state.buildings.push(tower);
      world.buildings.push(tower);
    }
    const guard = adults[3] ?? c3;
    guard.workplaceId = tower.id;
    guard.illness = null; guard.isInjured = false; guard.away = false;
    scene.crisis.warnRaid();
    const resDef = scene.crisis.resolveRaid('defend');
    const news = state.talk.news.find((n) => n.k === 'raid' && n.p === 'defend');
    if (news) markNewsHeard(news, a.id);
    const s = sampleTopic('town_raid', 12);
    const forbid = anyMatch(s.lines, /haraç|hazırlıksız|depodan mal git|çalınmış/i);
    const okOpen = s.openings.length > 0 && s.openings.every((t) => /püskürt|hakkını verdi|bekçi|kovmuş/i.test(t));
    raidChecks.defend = { ok: Boolean(resDef?.ok) && s.builtCount >= 6 && okOpen && forbid.length === 0 && news?.p === 'defend', resOk: resDef?.ok, p: news?.p, forbid: forbid.slice(0, 3), sample: s.openings[0] };
  }

  resetCalm();
  {
    state.resources.coins = Math.max(state.resources.coins ?? 0, 500);
    state.resources.food = Math.max(state.resources.food ?? 0, 200);
    scene.crisis.warnRaid();
    const resTrib = scene.crisis.resolveRaid('tribute');
    const news = state.talk.news.find((n) => n.k === 'raid' && n.p === 'tribute');
    if (news) markNewsHeard(news, a.id);
    const s = sampleTopic('town_raid', 12);
    const forbid = anyMatch(s.lines, /püskürt|hazırlıksız yakala|hakkını verdi|kovmuş/i);
    const okOpen = s.openings.length > 0 && s.openings.every((t) => /haraç|mal gitti/i.test(t));
    raidChecks.tribute = { ok: Boolean(resTrib?.ok) && s.builtCount >= 6 && okOpen && forbid.length === 0 && news?.p === 'tribute', resOk: resTrib?.ok, p: news?.p, forbid: forbid.slice(0, 3), sample: s.openings[0] };
  }

  resetCalm();
  {
    scene.crisis.warnRaid();
    const resCaught = scene.crisis.resolveRaid('caught');
    const news = state.talk.news.find((n) => n.k === 'raid' && n.p === 'caught');
    if (news) markNewsHeard(news, a.id);
    const s = sampleTopic('town_raid', 12);
    const forbid = anyMatch(s.lines, /püskürt|haraç öden|haraç veril|ucuz atlat|kovmuş/i);
    const okOpen = s.openings.length > 0 && s.openings.every((t) => /hazırlıksız|zarar büyük|mal gitmiş|çalınmış/i.test(t));
    raidChecks.caught = { ok: Boolean(resCaught?.ok) && s.builtCount >= 6 && okOpen && forbid.length === 0 && news?.p === 'caught', resOk: resCaught?.ok, p: news?.p, forbid: forbid.slice(0, 3), sample: s.openings[0] };
  }

  // -------------------------------------------------------------------------
  // 4) SEÇİLEN VE GERÇEKLEŞEN YIL DİLEĞİ (gerçek YearbookSystem.turn / choose / fulfil)
  // -------------------------------------------------------------------------
  resetCalm();
  const wishChecks = {};
  {
    state.time.day = 29; // yıl başı (dayOfYear === 1)
    scene.yearbook.turn();
    const optKey = state.yearbook.wish?.opts?.[0]?.k;
    const choseOk = Boolean(optKey && scene.yearbook.choose(optKey));
    const chosenNews = state.talk.news.find((n) => n.k === 'yearWish' && n.p === 'chosen');
    if (chosenNews) markNewsHeard(chosenNews, a.id);
    const sChosen = sampleTopic('town_year_wish', 12);
    const forbidChosen = anyMatch(sChosen.lines, /gerçekleşti|gerçekleşmiş|başardık|dileği oldu:/i);
    const okChosenOpen = sChosen.openings.length > 0 && sChosen.openings.every((t) => /yılın dileği|omuz verelim|bayram eder|seçilmiş/i.test(t));
    wishChecks.chosen = {
      ok: choseOk && Boolean(chosenNews?.a) && chosenNews?.p === 'chosen' && sChosen.builtCount >= 6 && okChosenOpen && forbidChosen.length === 0,
      optKey,
      newsA: chosenNews?.a ?? null,
      newsP: chosenNews?.p ?? null,
      built: sChosen.builtCount,
      forbid: forbidChosen.slice(0, 3),
      sample: sChosen.openings[0] ?? null,
    };

    scene.yearbook.fulfil(state.yearbook.wish);
    const doneNews = state.talk.news.find((n) => n.k === 'yearWish' && n.p === 'done');
    if (doneNews) markNewsHeard(doneNews, a.id);
    const sDone = sampleTopic('town_year_wish', 12);
    const forbidDone = anyMatch(sDone.lines, /belli:|omuz verelim|tutunca meydan|seçilmiş/i);
    const okDoneOpen = sDone.openings.length > 0 && sDone.openings.every((t) => /oldu:|gerçekleşti|gerçekleşmiş|başardık|dileğimiz|tamamlanmış/i.test(t) && !t.includes('…'));
    wishChecks.done = {
      ok: Boolean(doneNews?.a) && doneNews?.p === 'done' && sDone.builtCount >= 6 && okDoneOpen && forbidDone.length === 0,
      newsA: doneNews?.a ?? null,
      newsP: doneNews?.p ?? null,
      built: sDone.builtCount,
      forbid: forbidDone.slice(0, 3),
      sample: sDone.openings[0] ?? null,
      openings: sDone.openings.slice(0, 4),
    };
  }

  // -------------------------------------------------------------------------
  // 5) KERVAN, TEKNE VE GEZGİN TÜCCAR (gerçek olaylar & sistemler)
  // -------------------------------------------------------------------------
  const tradeChecks = {};
  resetCalm();
  {
    state.tradePost.ship = { arrivedAt: state.totalMinutes, leavesAt: state.totalMinutes + 1440, mode: 'caravan', contracts: [], stock: {}, sold: [] };
    game.events.emit('trade:shipArrived', { ship: state.tradePost.ship, building: null });
    const news = state.talk.news.find((n) => n.k === 'caravan');
    if (news) markNewsHeard(news, a.id);
    const s = sampleTopic('town_caravan', 12);
    const forbid = anyMatch(s.lines, /tekne|iskele|rıhtım|gemi|yelken/i);
    const okOpen = s.openings.length > 0 && s.openings.every((t) => /kervan/i.test(t));
    tradeChecks.caravan = { ok: s.builtCount >= 6 && okOpen && forbid.length === 0 && news?.p === 'caravan', p: news?.p, forbid: forbid.slice(0, 3), sample: s.openings[0] };
  }
  resetCalm();
  {
    const harbor = state.buildings.find((x) => x.type === 'harbor' && x.functional) ?? new Building({ id: 9802, type: 'harbor', tileX: 4, tileY: 4, underConstruction: false, functional: true });
    scene.harbor.launch(harbor);
    scene.harbor.dock(harbor);
    const news = state.talk.news.find((n) => n.k === 'caravan');
    if (news) markNewsHeard(news, a.id);
    const s = sampleTopic('town_caravan', 12);
    const forbid = anyMatch(s.lines, /kervan|çadır kur/i);
    const okOpen = s.openings.length > 0 && s.openings.every((t) => /tekne|iskele|gemi|rıhtım|nehir/i.test(t));
    tradeChecks.boat = { ok: s.builtCount >= 6 && okOpen && forbid.length === 0 && news?.p === 'boat', p: news?.p, forbid: forbid.slice(0, 3), sample: s.openings[0] };
  }
  resetCalm();
  {
    if (!state.buildings.some((x) => x.type === 'market' && x.functional && !x.underConstruction)) {
      const mk = new Building({ id: 9803, type: 'market', tileX: 10, tileY: 10, underConstruction: false, functional: true });
      state.buildings.push(mk);
      world.buildings.push(mk);
    }
    state.events.merchant.present = false;
    state.events.merchant.nextVisitDay = state.time.day;
    scene.townEvents.tryMerchantVisit();
    const news = state.talk.news.find((n) => n.k === 'caravan');
    if (news) markNewsHeard(news, a.id);
    const s = sampleTopic('town_caravan', 12);
    const forbid = anyMatch(s.lines, /tekne|iskele|rıhtım|gemi|kervan/i);
    const okOpen = s.openings.length > 0 && s.openings.every((t) => /gezgin tüccar|tüccar uğramış/i.test(t));
    tradeChecks.merchant = { ok: s.builtCount >= 6 && okOpen && forbid.length === 0 && news?.p === 'merchant', p: news?.p, forbid: forbid.slice(0, 3), sample: s.openings[0] };
  }

  // -------------------------------------------------------------------------
  // 6) YETİŞKİN VE KÜÇÜK EVLAT (gerçek Character.parentIds ve growsUpAt ile!)
  // -------------------------------------------------------------------------
  const childChecks = {};
  const savedParentIds = [...(c3.parentIds ?? [])];
  // 6a) Yetişkin evlat -> okul / hikâye anlatmadan uyumuyor / minik ASLA çıkmasın!
  resetCalm();
  {
    c3.parentIds = [a.id];
    c3.growsUpAt = null;
    c3.lifeStage = 'adult';
    c3.age = 26;
    const s = sampleTopic('self_child', 14);
    const forbid = anyMatch(s.lines, /okuldan|hikâye anlatmadan|uyumuyor|yerinde durmuyor|yeni bir soru|minik|çocuk büyürken|uyku vakti|masal/i);
    const okOpen = s.openings.length > 0 && s.openings.every((t) => /kendi ayak|koskoca insan|işinde gücünde|halimi sorar/i.test(t));
    childChecks.adult = { ok: s.builtCount >= 8 && okOpen && forbid.length === 0, built: s.builtCount, forbid: forbid.slice(0, 3), sample: s.openings[0] };
  }
  // 6b) Küçük evlat -> çocuk sözleri çıksın, yetişkin sözü çıkmasın!
  resetCalm();
  {
    const prevChild = { growsUpAt: c3.growsUpAt, lifeStage: c3.lifeStage, age: c3.age };
    c3.parentIds = [a.id];
    c3.growsUpAt = state.totalMinutes + 10000;
    c3.lifeStage = 'child';
    c3.age = 7;
    const s = sampleTopic('self_child', 14);
    const forbid = anyMatch(s.lines, /kendi ayakları üstünde|koskoca insan|işinde gücünde|halimi sorar/i);
    const okOpen = s.openings.length > 0 && s.openings.every((t) => /yerinde durmuyor|yeni bir soru|çocuk büyürken|okuldan/i.test(t));
    c3.growsUpAt = prevChild.growsUpAt; c3.lifeStage = prevChild.lifeStage; c3.age = prevChild.age;
    childChecks.young = { ok: s.builtCount >= 8 && okOpen && forbid.length === 0, built: s.builtCount, forbid: forbid.slice(0, 3), sample: s.openings[0] };
  }
  c3.parentIds = savedParentIds;

  // -------------------------------------------------------------------------
  // 7) 54 KONUNUN TAMAMI GERÇEK SİSTEM ALAN ADLARIYLA AÇILABİLİR Mİ?
  // -------------------------------------------------------------------------
  const ensureBuilding = (type, idBase) => {
    let bldg = state.buildings.find((x) => x.type === type && x.functional && !x.underConstruction);
    if (!bldg) {
      bldg = new Building({ id: idBase, type, tileX: 6, tileY: 6, underConstruction: false, functional: true });
      state.buildings.push(bldg);
      world.buildings.push(bldg);
    }
    return bldg;
  };

  const realFieldFailed = [];
  let realFieldOpened = 0;
  const savedOtherParent = [...(c3.parentIds ?? [])];

  for (const topic of TALK_TOPIC_LIST) {
    resetCalm();
    const other = c3;
    const pk = pairKey(a.id, b.id);
    // Her konu için YALNIZCA oyunun gerçek sistem alan adlarını kur
    switch (topic.id) {
      case 'self_work': {
        const w = ensureBuilding('workshop', 9901);
        a.workplaceId = w.id;
        break;
      }
      case 'self_apprentice': {
        a.apprenticeship = { masterId: b.id, skill: 'carpentry', progress: 0.4, startedDay: 1 };
        break;
      }
      case 'self_masterwork': {
        state.masterworks = { ...(state.masterworks ?? {}), items: [{ id: 'mp1', makerId: a.id, type: 'sculpture', name: 'Ahşap Heykel', day: state.time.day }] };
        break;
      }
      case 'self_new_home': {
        const h = state.buildings.find((x) => x.functional && !x.underConstruction && (x.definition?.beds ?? 0) > 0);
        if (h) a.homeId = h.id;
        a.memories = [{ day: state.time.day, kind: 'arrival', text: 'Kasabaya yeni yerleşti', icon: 'home' }];
        break;
      }
      case 'self_birth': {
        other.parentIds = [a.id]; other.growsUpAt = state.totalMinutes + 10000; other.lifeStage = 'child'; other.ageInDays = 2; other.age = 0;
        break;
      }
      case 'self_child': {
        other.parentIds = [a.id]; other.growsUpAt = state.totalMinutes + 10000; other.lifeStage = 'child'; other.age = 7;
        break;
      }
      case 'self_marriage': {
        a.married = true; a.partnerId = other.id; other.married = true; other.partnerId = a.id;
        break;
      }
      case 'self_recovery': {
        a.memories = [{ day: state.time.day, kind: 'health', text: 'Hastalığı atlatıp iyileşti', icon: 'heart' }];
        break;
      }
      case 'self_want_done': {
        a.wantLog = [{ key: 'make_friend', outcome: 'fulfilled', day: state.time.day }];
        break;
      }
      case 'self_want_open': {
        a.wants = [{ id: 'w1', key: 'make_friend', label: 'Yeni bir dost edinmek', createdDay: state.time.day }];
        break;
      }
      case 'self_mood_good': {
        a.mood = { feel: 'Neşeli', net: 8, tone: 'positive', grief: null, version: 2 };
        break;
      }
      case 'self_mood_hard': {
        a.mood = { feel: 'Keyifsiz', net: -6, tone: 'negative', grief: null, version: 2 };
        break;
      }
      case 'self_hobby': {
        a.graduate = { day: state.time.day };
        break;
      }
      case 'bond_meetup': {
        state.relationships[pk] = 45;
        break;
      }
      case 'bond_gift': {
        a.moodlets = [{ key: 'celebrated', label: 'Hediye aldı', weight: 5, whoId: b.id, expiresAt: state.totalMinutes + 180 }];
        break;
      }
      case 'bond_old_quarrel': {
        a.memories = [{ day: state.time.day, kind: 'reconcile', text: `${b.name} ile barıştı`, icon: 'heart' }];
        break;
      }
      case 'bond_grateful': {
        Chemistry.addTag(a, b.id, 'grateful', state.totalMinutes + 500);
        break;
      }
      case 'bond_admire': {
        Chemistry.addTag(a, b.id, 'admiration', state.totalMinutes + 500);
        break;
      }
      case 'bond_jealous': {
        Chemistry.addTag(a, b.id, 'jealous', state.totalMinutes + 500);
        break;
      }
      case 'bond_love': {
        a.married = true; a.partnerId = b.id; b.married = true; b.partnerId = a.id; state.relationships[pk] = 80;
        break;
      }
      case 'bond_coworker': {
        const w = ensureBuilding('workshop', 9903);
        a.workplaceId = w.id; b.workplaceId = w.id;
        break;
      }
      case 'bond_kindred': {
        Chemistry.addTag(a, b.id, 'kindred', state.totalMinutes + 500);
        break;
      }
      case 'bond_family': {
        a.parentIds = [b.id];
        break;
      }
      case 'town_newcomer': {
        scene.talk.noteNews('arrived', other.name, null, null, [a.id]);
        break;
      }
      case 'town_fire': {
        const fb = ensureBuilding('mill', 9904);
        scene.crisis.startFire(fb);
        scene.crisis.extinguish(fb, { byPlayer: true });
        const n = state.talk.news.find((x) => x.k === 'fire');
        if (n) markNewsHeard(n, a.id);
        break;
      }
      case 'town_raid': {
        scene.crisis.warnRaid();
        const n = state.talk.news.find((x) => x.k === 'raid');
        if (n) markNewsHeard(n, a.id);
        break;
      }
      case 'town_court': {
        state.justice = { ...(state.justice ?? {}), cases: [{ id: 1, title: 'Dava' }], log: [] };
        break;
      }
      case 'town_building': {
        ensureBuilding('inn', 9905);
        state.stats.buildingsCompleted = Math.max(1, state.stats.buildingsCompleted ?? 0);
        break;
      }
      case 'town_festival': {
        state.festivalScene = { ...(state.festivalScene ?? {}), past: [{ day: state.time.day - 1, name: other.name }] };
        break;
      }
      case 'town_year_wish': {
        // GERÇEK alanlar: k ve st! (asla uydurma 'chosen' alanı değil!)
        state.yearbook.wish = { y: 1, st: 'active', k: 'fountain', n: 10, g: 0, base: 0 };
        break;
      }
      case 'town_tax': {
        state.tax = { ...(state.tax ?? {}), rate: 'heavy', collections: 1 };
        break;
      }
      case 'town_petition': {
        state.petitions = { ...(state.petitions ?? {}), list: [{ id: 1, name: other.name }], log: [] };
        break;
      }
      case 'town_caravan': {
        state.trade = { ...(state.trade ?? {}), boat: { arrivedAt: state.totalMinutes } };
        break;
      }
      case 'town_abundance': {
        state.resources.food = 600;
        break;
      }
      case 'town_scarcity': {
        state.resources.food = 5;
        state.resources.bread = 0; state.resources.berry = 0; state.resources.fish = 0;
        state.resources.cheese = 0; state.resources.meat = 0; state.resources.herb = 0;
        break;
      }
      case 'town_tier': {
        state.town.tier = 2;
        break;
      }
      case 'town_decision': {
        state.echoes = { q: [{ k: 'bards', o: 'show', d: state.time.day - 1, u: state.time.day + 4 }] }; // (57)
        break;
      }
      case 'town_mahalle': {
        state.mahalle = { last: { neigh_musician: state.time.day }, recent: [{ k: 'neigh_musician', d: state.time.day, h: 11, who: [other.id], seen: [a.id, other.id], names: [other.name] }] };
        break;
      }
      case 'third_baker_cook': {
        // GERÇEK alan: primarySkill().skill === 'baking' (asla uydurma 'key' değil!)
        other.workplaceId = null;
        other.skills = { baking: 350 };
        break;
      }
      case 'third_masterwork': {
        state.masterworks = { ...(state.masterworks ?? {}), items: [{ id: 'mp2', makerId: other.id, type: 'sculpture', name: 'Ahşap Heykel', day: state.time.day }] };
        break;
      }
      case 'third_newlyweds': {
        const d = adults[3] ?? c3;
        other.married = true; other.partnerId = d.id; d.married = true; d.partnerId = other.id;
        break;
      }
      case 'third_healer': {
        other.skills = { herbalism: 500 };
        break;
      }
      case 'third_elder': {
        other.lifeStage = 'elder';
        break;
      }
      case 'third_new_child': {
        other.growsUpAt = state.totalMinutes + 10000; other.lifeStage = 'child'; other.age = 5;
        break;
      }
      case 'third_pet_friend': {
        state.animals = [{ id: 1, kind: 'dog', name: 'Karabaş' }];
        other.quirk = 'animalLover';
        break;
      }
      case 'daily_weather': break;
      case 'daily_season': break;
      case 'daily_food': break;
      case 'daily_animals': {
        ensureBuilding('sheepFarm', 9906);
        break;
      }
      case 'daily_tired': {
        a.needs.energy = 35;
        break;
      }
      case 'daily_plan': break;
      case 'daily_elder_memory': {
        a.lifeStage = 'elder';
        break;
      }
      case 'daily_child_question': {
        a.growsUpAt = state.totalMinutes + 10000; a.lifeStage = 'child'; a.age = 8;
        break;
      }
      case 'daily_craft_nature': {
        ensureBuilding('flowerBed', 9908);
        break;
      }
      case 'daily_evening': {
        state.time.hour = 19;
        break;
      }
      default: break;
    }

    const plan = Talk.buildConversation(state, world, a, b, {
      kind: 'social',
      speed: 1,
      salt: 1,
      onlyTopicId: topic.id,
      ignoreHistory: true,
    });
    const ok = Boolean(
      plan
      && plan.turns?.length >= 2
      && plan.turns.every((t) => t.text && t.text.length <= 45 && !t.text.includes('{') && !t.text.includes('undefined')),
    );
    if (ok) realFieldOpened++;
    else realFieldFailed.push(topic.id);

    // Geçici alanları temizle
    a.growsUpAt = null; a.lifeStage = 'adult'; a.retired = false; a.age = 30;
    other.growsUpAt = null; other.lifeStage = 'adult'; other.age = 26; other.ageInDays = 260;
    a.married = false; b.married = false; other.married = false;
    a.partnerId = null; b.partnerId = null; other.partnerId = null;
    a.parentIds = []; other.parentIds = savedOtherParent;
    a.apprenticeship = null; a.graduate = null; a.wants = []; a.wantLog = []; a.memories = [];
    a.chemistryTags = {};
    a.needs.energy = 80;
  }

  return {
    weatherResults,
    fireOutCheck,
    fireBurnedCheck,
    fireInRainCheck,
    raidChecks,
    wishChecks,
    tradeChecks,
    childChecks,
    totalTopics: TALK_TOPIC_LIST.length,
    realFieldOpened,
    realFieldFailed,
  };
}, { raw: saveRaw });

for (const [wName, r] of Object.entries(res.weatherResults)) {
  check(`55.3 (hava: ${wName}): doğru hava sözü çıkar, aykırı hava sözü 0`, r.ok, JSON.stringify(r));
}
check('55.3 (yangın söndü): söndürüldü sözü çıkar, yandı kül oldu çıkmaz', res.fireOutCheck.ok, JSON.stringify(res.fireOutCheck));
check('55.3 (yangın yandı): hasar/kül sözü çıkar, çabuk söndü çıkmaz', res.fireBurnedCheck.ok, JSON.stringify(res.fireBurnedCheck));
check('55.3 (yağmurda yangın): "Yağmur yağsa da..." ASLA çıkmaz', res.fireInRainCheck.ok, JSON.stringify(res.fireInRainCheck));
check('55.3 (baskın uyarı): yalnızca iz/tetikte sözü çıkar, atlatıldı/püskürtüldü çıkmaz', res.raidChecks.warn.ok, JSON.stringify(res.raidChecks.warn));
check('55.3 (baskın püskürtüldü): savunma/püskürtme sözü çıkar, haraç/hazırlıksız çıkmaz', res.raidChecks.defend.ok, JSON.stringify(res.raidChecks.defend));
check('55.3 (baskın haraç): haraç sözü çıkar, püskürtüldü/hazırlıksız çıkmaz', res.raidChecks.tribute.ok, JSON.stringify(res.raidChecks.tribute));
check('55.3 (baskın hazırlıksız): hazırlıksız/zarar sözü çıkar, püskürtüldü/haraç çıkmaz', res.raidChecks.caught.ok, JSON.stringify(res.raidChecks.caught));
check('55.3 (yıl dileği seçildi): gerçek YearbookSystem.choose + yearWish:chosen ile açılır', res.wishChecks.chosen.ok, JSON.stringify(res.wishChecks.chosen));
check('55.3 (yıl dileği gerçekleşti): gerçek YearbookSystem.fulfil + yearWish:done ile tamamlanma sözü çıkar', res.wishChecks.done.ok, JSON.stringify(res.wishChecks.done));
check('55.3 (tüccar kervan): kervan sözü çıkar, tekne/iskele çıkmaz', res.tradeChecks.caravan.ok, JSON.stringify(res.tradeChecks.caravan));
check('55.3 (tüccar tekne): gerçek HarborSystem.dock ile tekne/iskele sözü çıkar, kervan çıkmaz', res.tradeChecks.boat.ok, JSON.stringify(res.tradeChecks.boat));
check('55.3 (gezgin tüccar): gerçek EventSystem.spawnMerchant ile gezgin tüccar sözü çıkar', res.tradeChecks.merchant.ok, JSON.stringify(res.tradeChecks.merchant));
check('55.3 (yetişkin evlat): okul/masal/uyku sözü ASLA çıkmaz, yetişkin evlat sözü çıkar', res.childChecks.adult.ok, JSON.stringify(res.childChecks.adult));
check('55.3 (küçük evlat): çocuk evlat sözü çıkar, yetişkin sözü çıkmaz', res.childChecks.young.ok, JSON.stringify(res.childChecks.young));
check(
  `55.3 (54 konu gerçek alan adlarıyla): ${res.realFieldOpened}/${res.totalTopics} konu gerçek sistem alanlarıyla açılır`,
  res.realFieldOpened === res.totalTopics && res.realFieldFailed.length === 0,
  `açılmayanlar: ${res.realFieldFailed.join(', ')}`,
);
check('55.3: sayfa hatası yok', errors.length === 0, errors.join(' | '));

await browser.close();
process.exit(report(errors) ? 0 : 1);
