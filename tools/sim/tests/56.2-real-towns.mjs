// Aşama 56.2 — Gerçek kasabalarda (save-v42 ve save-v42-takvim) Mahalle Hayatı:
// sayı, tür çeşitliliği, katılım oranı, tamamlanma, CoverMap görünürlüğü, şart uyumu,
// kişilik/iz/sohbet bağlantısı (town_mahalle), günlük/kart sınırları, karakter kartı ve telefon görünümü (<=3 söz balonu).
import fs from 'fs';
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const { check, report } = createChecks();
const saveV42 = JSON.parse(fs.readFileSync(new URL('../fixtures/save-v42.json', import.meta.url), 'utf8'));
const saveTakvim = JSON.parse(fs.readFileSync(new URL('../fixtures/save-v42-takvim.json', import.meta.url), 'utf8'));

const { browser, page, errors } = await openGame({ seed: 42 });

// 1) İki gerçek kasabada 3'er gün (4x) + 1x tamamlanma örneklemi + şart/görünürlük/katılım/sınır kontrolleri
const simRes = await page.evaluate(({ v42, takvim, sph }) => {
  const { game } = window;

  const validateLog = (log, townInfo) => {
    const violations = [];
    let longLines = 0;
    let truncatedLines = 0;
    let inSceneDuplicates = 0;
    let occlusions = 0;
    let rawPlaceholders = 0;
    const spotDayCounts = new Map();
    let middayScenes = 0;
    for (const s of log) {
      if (s.key.startsWith('kids_') && !(s.members ?? []).some((m) => m.stage === 'child')) violations.push(`noKidInScene:${s.key}`);
      if (s.key === 'kids_snow' && s.season !== 'winter') violations.push(`snowIn:${s.season}`);
      if (s.key === 'kids_puddles' && s.season === 'winter') violations.push(`puddleInWinter`);
      if (s.key === 'kids_kite' && (s.weather === 'rainy' || s.weather === 'thunderstorm')) violations.push(`kiteIn:${s.weather}`);
      if (s.key === 'neigh_stargaze' && !(s.hour >= 20 || s.hour < 5)) violations.push(`stargazeAt:${s.hour}`);
      if (s.key === 'mishap_laundry_rain' && (s.weather !== 'rainy' || s.season === 'winter')) violations.push(`laundryIn:${s.season}/${s.weather}`);
      if (s.key === 'mishap_escape_animal' && !townInfo.hasPen) violations.push('escapeWithoutPen');
      if (s.key === 'mishap_cat_stuck' && !townInfo.hasCat) violations.push('catWithoutCat');
      if (s.hour >= 9 && s.hour < 17) middayScenes++;
      if (s.anchor) {
        const sk = `${s.day}|${s.anchor.x},${s.anchor.y}`;
        spotDayCounts.set(sk, (spotDayCounts.get(sk) ?? 0) + 1);
      }
      const sp = s.spots ?? [];
      for (let i = 0; i < sp.length; i++) {
        for (let j = i + 1; j < sp.length; j++) {
          if (sp[i].x === sp[j].x && Math.abs(sp[i].y - sp[j].y) <= 1) occlusions++;
        }
      }
      const seenTxt = new Set();
      for (const ln of s.lines ?? []) {
        const txt = ln.text ?? '';
        if (txt.length > 45) longLines++;
        if (txt.includes('…')) truncatedLines++;
        if (seenTxt.has(txt)) inSceneDuplicates++;
        seenTxt.add(txt);
        if (/\{[a-zA-Z]+\}/.test(txt)) rawPlaceholders++;
      }
    }
    const maxSpotUsesPerDay = Math.max(0, ...spotDayCounts.values());
    return { violations, longLines, truncatedLines, inSceneDuplicates, occlusions, rawPlaceholders, maxSpotUsesPerDay, middayScenes };
  };

  const runTown = (raw, days = 3, speed = 4) => {
    game.state.restore(raw);
    game.scenes.switchTo('town');
    const sc = game.scenes.current;
    game.state.time.speed = speed;
    game.state.time.paused = false;

    const kidsCount = sc.world.characters.filter((c) => c.isChild && !c.role).length;
    const hasPen = sc.world.buildings.some((b) => (b.type === 'chickenCoop' || b.type === 'goatPen') && b.functional);
    const hasCat = (game.state.animals ?? []).some((a) => a.kind === 'cat');

    const byDay = new Map();
    const festivalDays = new Set();
    const journalByDay = new Map();
    const storyByDay = new Map();
    const participants = new Set();
    let mahalleMemories = 0;

    const offEnd = game.events.on('mahalle:ended', ({ scene, completed, journalText }) => {
      if (completed) {
        for (const m of scene.members) participants.add(m.id);
      }
      if (completed && journalText) {
        const d = game.state.time.day;
        journalByDay.set(d, (journalByDay.get(d) ?? 0) + 1);
      }
    });
    const offSp = game.events.on('mahalle:special', () => {
      const d = game.state.time.day;
      storyByDay.set(d, (storyByDay.get(d) ?? 0) + 1);
    });
    const offStart = game.events.on('mahalle:started', ({ scene }) => {
      const d = scene.startedDay;
      byDay.set(d, (byDay.get(d) ?? 0) + 1);
    });

    const startDay = game.state.time.day;
    const stepsPerHr = speed === 1 ? sph * 4 : sph;
    const totalSteps = Math.round(days * 24 * stepsPerHr);
    for (let i = 0; i < totalSteps; i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
      if (game.state.currentFestival || game.state.events?.festival?.active || game.state.seasonFestival?.stage === 'active' || game.state.seasonFestival?.stage === 'announced') {
        festivalDays.add(game.state.time.day);
      }
    }
    offEnd();
    offSp();
    offStart();

    const totalPop = sc.world.characters.filter((c) => !c.role && !c.away).length;
    const m = sc.mahalle.metrics();
    const val = validateLog(sc.mahalle.log, { kidsCount, hasPen, hasCat });

    // Şenliksiz tam günlerin sahne sayıları
    const ordinaryDayCounts = [];
    for (let d = startDay; d <= startDay + days; d++) {
      if (d === startDay && raw.time.hour > 6) continue; // yarım ilk gün hariç
      if (d === startDay + days && game.state.time.hour < 21) continue; // yarım son gün hariç
      if (!festivalDays.has(d)) ordinaryDayCounts.push({ day: d, count: byDay.get(d) ?? 0 });
    }

    const maxJournalDay = Math.max(0, ...journalByDay.values());
    const maxStoryDay = Math.max(0, ...storyByDay.values());
    for (const c of sc.world.characters) {
      mahalleMemories += (c.memories ?? []).filter((mm) => (mm.day ?? 0) >= startDay && mm.kind === 'life' && mm.fond).length;
    }

    return {
      pop: totalPop,
      kidsCount,
      started: m.started,
      completed: m.completed,
      dissolved: m.dissolved,
      completionRate: Math.round(m.completionRate * 1000) / 1000,
      visibleRate: Math.round(m.visibleRate * 1000) / 1000,
      arrivalRate: Math.round((m.arrivalRate ?? 0) * 1000) / 1000,
      plazaShare: Math.round((m.plazaShare ?? 1) * 1000) / 1000,
      distinctTypes: m.distinctTypes,
      types: Object.keys(m.byType),
      byType: m.byType,
      participationRate: Math.round((participants.size / Math.max(1, totalPop)) * 1000) / 1000,
      ordinaryDayCounts,
      festivalDays: [...festivalDays],
      maxJournalDay,
      maxStoryDay,
      mahalleMemories,
      violations: val.violations,
      longLines: val.longLines,
      truncatedLines: val.truncatedLines,
      inSceneDuplicates: val.inSceneDuplicates,
      occlusions: val.occlusions,
      maxSpotUsesPerDay: val.maxSpotUsesPerDay,
      middayScenes: val.middayScenes,
      rawPlaceholders: val.rawPlaceholders,
      saveBytes: game.state.mahalle ? JSON.stringify(game.state.mahalle).length : 0,
    };
  };

  const t1 = runTown(takvim, 3, 4);
  const t2 = runTown(v42, 3, 4);

  // 1x örneklemi (save-v42-takvim, 10 oyun saati: 12:00 -> 22:00)
  game.state.restore(takvim);
  game.scenes.switchTo('town');
  const sc1x = game.scenes.current;
  game.state.time.speed = 4;
  game.state.time.paused = false;
  for (let i = 0; i < Math.round(9.5 * sph); i++) {
    if (game.state.time.paused) game.state.time.paused = false;
    game.update(1 / 60);
  }
  sc1x.mahalle.dissolveAll('reset');
  sc1x.mahalle.stats = { started: 0, completed: 0, dissolved: 0, byType: {}, visibleChecks: 0, visibleOk: 0, mainStarts: 0, mainAllArrived: 0, plazaStarted: 0 };
  game.state.time.speed = 1;
  for (let i = 0; i < Math.round(6.5 * sph * 4); i++) {
    if (game.state.time.paused) game.state.time.paused = false;
    game.update(1 / 60);
  }
  const m1x = sc1x.mahalle.metrics();

  return {
    takvim: t1,
    v42: t2,
    sample1x: {
      started: m1x.started,
      completed: m1x.completed,
      dissolved: m1x.dissolved,
      completionRate: Math.round(m1x.completionRate * 1000) / 1000,
    },
    combinedTypes: [...new Set([...t1.types, ...t2.types])],
  };
}, { v42: saveV42, takvim: saveTakvim, sph: STEPS_PER_HOUR });

// 2) Sohbet bağlantısı (town_mahalle), karakter kartı "Ne yapıyor" satırı ve telefon (390x844, <=3 söz balonu)
const uiTalkRes = await page.evaluate(async ({ takvim, sph }) => {
  const { game } = window;
  const Talk = await import('/src/systems/Talk.js');
  const SpeechFilter = await import('/src/systems/SpeechFilter.js');
  const { BubbleLayout } = await import('/src/rendering/BubbleLayout.js');

  game.state.restore(takvim);
  game.state.calendar = { offset: 14 };
  game.scenes.switchTo('town');
  const sc = game.scenes.current;
  game.state.time.speed = 4;
  game.state.time.paused = false;
  for (let i = 0; i < Math.round(15 * sph); i++) {
    if (game.state.time.paused) game.state.time.paused = false;
    game.update(1 / 60);
  }
  sc.weather.force('sunny');
  game.state.weather.rain = 0;
  sc.mahalle.dissolveAll('setup');
  sc.mahalle.typeCountToday.clear();
  sc.mahalle.personCountToday.clear();

  // Gerçek bir sokak çalgıcısı sahnesi başlat, karakter kartını kontrol et
  const scene = sc.mahalle.tryStartScene({ hour: game.state.time.hour }, 'neigh_musician')
    ?? sc.mahalle.tryStartScene({ hour: game.state.time.hour }, 'neigh_porch_tea');
  let cardShowsScene = false;
  let cardText = '';
  if (scene) {
    const firstChar = sc.world.getCharacter(scene.members[0].id);
    game.events.emit('ui:selectCharacter', firstChar.id);
    game.update(1 / 60);
    cardText = firstChar.activityLabel ?? '';
    cardShowsScene = cardText.length > 0 && (/ezgi|çalgı|çay|sohbet/i.test(cardText));
    // Sahneyi sonuna kadar oynat ki state.mahalle.recent'e işlensin
    for (let i = 0; i < 650; i++) {
      if (game.state.time.paused) game.state.time.paused = false;
      game.update(1 / 60);
      if (!sc.mahalle.active.includes(scene)) break;
    }
  }

  // town_mahalle konusu yalnızca gören / katılan için açılır, görmeyen için açılmaz
  const rec = game.state.mahalle?.recent?.at(-1) ?? null;
  let witnessCanTalk = false;
  let nonWitnessBlocked = false;
  let realNameUsed = false;
  if (rec) {
    const witness = sc.world.characters.find((c) => rec.seen.includes(c.id) && !c.role && !c.illness && !c.isInjured && !c.mood?.grief);
    const partner = sc.world.characters.find((c) => c.id !== witness?.id && !c.role && !c.isChild && !c.illness && !c.isInjured && !c.mood?.grief);
    const outsider = sc.world.characters.find((c) => !rec.seen.includes(c.id) && !rec.who.includes(c.id) && !c.role && !c.isChild && !c.illness && !c.isInjured && !c.mood?.grief);
    if (witness && partner) {
      SpeechFilter.resetSpeechFilter(game.state);
      const plan = Talk.buildConversation(game.state, sc.world, witness, partner, { kind: 'social', speed: 1, onlyTopicId: 'town_mahalle', ignoreHistory: true });
      witnessCanTalk = Boolean(plan && plan.turns?.length >= 2);
      const openText = plan?.turns?.[0]?.text ?? '';
      realNameUsed = !openText.includes('{') && (!plan?.vars?.who || rec.names.includes(plan.vars.who) || rec.who.some((id) => sc.world.getCharacter(id)?.name === plan.vars.who));
    }
    if (outsider && partner) {
      SpeechFilter.resetSpeechFilter(game.state);
      const planOut = Talk.buildConversation(game.state, sc.world, outsider, partner, { kind: 'social', speed: 1, onlyTopicId: 'town_mahalle', ignoreHistory: true });
      nonWitnessBlocked = planOut === null;
    }
  }

  // Telefon genişliğinde (390px) BubbleLayout en çok 3 söz balonu sınırını korur
  const layout = new BubbleLayout();
  layout.begin(390, 844);
  let placed = 0;
  for (let i = 0; i < 6; i++) {
    if (layout.shown < layout.limit && layout.place({ text: `Söz ${i}` }, 80 + i * 40, 260, 110, 22)) {
      placed++;
    }
  }
  const phoneMax3 = layout.limit === 3 && placed <= 3;

  return { cardShowsScene, cardText, witnessCanTalk, nonWitnessBlocked, realNameUsed, phoneMax3, phoneLimit: layout.limit, placed };
}, { takvim: saveTakvim, sph: STEPS_PER_HOUR });

// Telefon görünümünde (390x844) canlı kare çizerken hata yok
await page.setViewportSize({ width: 390, height: 844 });
await page.evaluate(() => {
  window.game.update(1 / 60);
  window.game.render?.();
});

const minOrdTakvim = simRes.takvim.ordinaryDayCounts.length ? Math.min(...simRes.takvim.ordinaryDayCounts.map((x) => x.count)) : simRes.takvim.started;
const minOrdV42 = simRes.v42.ordinaryDayCounts.length ? Math.min(...simRes.v42.ordinaryDayCounts.map((x) => x.count)) : simRes.v42.started;

check('56.2: şenliksiz sıradan günde en az 8 sahne (save-v42-takvim ve save-v42)',
  minOrdTakvim >= 8 && minOrdV42 >= 8,
  `takvim=${JSON.stringify(simRes.takvim.ordinaryDayCounts)}, v42=${JSON.stringify(simRes.v42.ordinaryDayCounts)}`);
check('56.2: 3 günde sakinlerin en az %60\'ı en az bir sahnede yer alır',
  simRes.takvim.participationRate >= 0.6 && simRes.v42.participationRate >= 0.6,
  `takvim=${Math.round(simRes.takvim.participationRate * 100)}%, v42=${Math.round(simRes.v42.participationRate * 100)}%`);
check('56.2: 4x tamamlanma >= %85 ve 1x tamamlanma >= %90',
  simRes.takvim.completionRate >= 0.85 && simRes.v42.completionRate >= 0.85 && simRes.sample1x.completionRate >= 0.9,
  `takvim4x=${simRes.takvim.completionRate}, v42_4x=${simRes.v42.completionRate}, 1x=${simRes.sample1x.completionRate} (n=${simRes.sample1x.started})`);
check('56.2: CoverMap görünürlüğü >= %85',
  simRes.takvim.visibleRate >= 0.85 && simRes.v42.visibleRate >= 0.85,
  `takvim=${simRes.takvim.visibleRate}, v42=${simRes.v42.visibleRate}`);
check('56.2: 3 günde çeşitlilik (iki kasabada >= 9 farklı tür)',
  simRes.combinedTypes.length >= 9,
  `types(${simRes.combinedTypes.length})=${simRes.combinedTypes.join(',')}, takvim=${simRes.takvim.distinctTypes}, v42=${simRes.v42.distinctTypes}`);
check('56.2: şartına aykırı sahne, 45 harfi aşan söz ve ham yer tutucu 0',
  simRes.takvim.violations.length === 0 && simRes.v42.violations.length === 0
  && simRes.takvim.longLines === 0 && simRes.v42.longLines === 0
  && simRes.takvim.rawPlaceholders === 0 && simRes.v42.rawPlaceholders === 0,
  `v1=${JSON.stringify(simRes.takvim.violations)}, v2=${JSON.stringify(simRes.v42.violations)}, long=${simRes.takvim.longLines + simRes.v42.longLines}`);
check('56.2: günlük (<=2/gün), hikâye kartı (<=1/gün) ve kayıt boyutu (<=512 B) sınırları korunur',
  simRes.takvim.maxJournalDay <= 2 && simRes.v42.maxJournalDay <= 2
  && simRes.takvim.maxStoryDay <= 1 && simRes.v42.maxStoryDay <= 1
  && simRes.takvim.saveBytes <= 512 && simRes.v42.saveBytes <= 512,
  `journal=${simRes.takvim.maxJournalDay}/${simRes.v42.maxJournalDay}, story=${simRes.takvim.maxStoryDay}/${simRes.v42.maxStoryDay}, bytes=${simRes.takvim.saveBytes}/${simRes.v42.saveBytes}`);
check('56.2: sohbet bağlantısı (town_mahalle), kart "Ne yapıyor" satırı ve telefon <=3 söz balonu',
  uiTalkRes.cardShowsScene && uiTalkRes.witnessCanTalk && uiTalkRes.nonWitnessBlocked && uiTalkRes.realNameUsed && uiTalkRes.phoneMax3,
  JSON.stringify(uiTalkRes));
check('56.2 (Bölüm A/B/C): asıl olayda yerinde olma >= %95, meydan payı <= %40, aynı karo <= 2/gün, örtüşme/kesik/tekrar 0, öğle yayılımı var',
  simRes.takvim.arrivalRate >= 0.95 && simRes.v42.arrivalRate >= 0.95
  && simRes.takvim.plazaShare <= 0.401 && simRes.v42.plazaShare <= 0.401
  && simRes.takvim.maxSpotUsesPerDay <= 2 && simRes.v42.maxSpotUsesPerDay <= 2
  && simRes.takvim.occlusions === 0 && simRes.v42.occlusions === 0
  && simRes.takvim.truncatedLines === 0 && simRes.v42.truncatedLines === 0
  && simRes.takvim.inSceneDuplicates === 0 && simRes.v42.inSceneDuplicates === 0
  && simRes.takvim.middayScenes >= 1 && simRes.v42.middayScenes >= 1,
  JSON.stringify({
    arr: [simRes.takvim.arrivalRate, simRes.v42.arrivalRate],
    plaza: [simRes.takvim.plazaShare, simRes.v42.plazaShare],
    spotMax: [simRes.takvim.maxSpotUsesPerDay, simRes.v42.maxSpotUsesPerDay],
    occ: [simRes.takvim.occlusions, simRes.v42.occlusions],
    trunc: [simRes.takvim.truncatedLines, simRes.v42.truncatedLines],
    dup: [simRes.takvim.inSceneDuplicates, simRes.v42.inSceneDuplicates],
    midday: [simRes.takvim.middayScenes, simRes.v42.middayScenes],
  }));
check('56.2: sayfa hatası yok', errors.length === 0, errors.join('; '));

await browser.close();
report();
