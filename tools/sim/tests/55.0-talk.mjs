// Aşama 55.0 — Söz Sözü Açar: sohbet düzeni, hız uyumu, susma kuralları, kulaktan kulağa haberler,
// kaydet / yükle bütünlüğü ve tekrar sınırları (günde kasabada ≤ 2, aynı kişide 3 günde 1).
// Kullanım: node tools/sim/tests/55.0-talk.mjs [--verbose]   Eski kodda tekrar kontrolü düşer: LMGAME_URL=<eski sunucu> ...
import fs from 'fs';
import { openGame, createChecks, STEPS_PER_HOUR } from '../lib.mjs';

const { check, report } = createChecks();
const saveRaw = JSON.parse(fs.readFileSync(new URL('../fixtures/save-v42.json', import.meta.url), 'utf8'));

const { browser, page, errors } = await openGame({ seed: 42 });

// 1) Gerçek kayıtta 1 gün (1x) tekrar sınırları: eski kodda BAŞARISIZ olur, yeni kodda geçer!
const repeatRes = await page.evaluate(({ raw, stepsPerHour }) => {
  const { game } = window;
  game.state.restore(raw);
  game.scenes.switchTo('town');
  game.state.time.speed = 1;
  game.state.time.paused = false;

  const totalSteps = Math.round(24 * stepsPerHour * 4);
  const lastSpeech = new WeakMap();
  const byDayText = new Map();
  const byCharText = new Map();
  let total = 0;
  let over45 = 0;
  let simultaneous = 0;
  const unique = new Set();

  for (let i = 0; i < totalSteps; i++) {
    game.update(1 / 60);
    const scene = game.scenes.current;
    const day = game.state.time.day;
    for (const c of scene.world.characters) {
      const s = c.speech;
      if (s && lastSpeech.get(c) !== s) {
        lastSpeech.set(c, s);
        total++;
        unique.add(s.text);
        if (s.text.length > 45) over45++;
        const dk = `${day}|${s.text}`;
        byDayText.set(dk, (byDayText.get(dk) ?? 0) + 1);
        const ck = `${c.id}|${s.text}`;
        const arr = byCharText.get(ck) ?? [];
        arr.push(day);
        byCharText.set(ck, arr);
      }
    }
    if (scene.talk?.active?.length) {
      for (const conv of scene.talk.active) {
        let speaking = 0;
        for (const id of conv.members) {
          const ch = scene.world.getCharacter(id);
          if (ch?.speech?.talk === conv.id) speaking++;
        }
        if (speaking > 1) simultaneous++;
      }
    }
  }

  let maxSameDay = 0;
  let worstLine = '';
  for (const [k, n] of byDayText) {
    if (n > maxSameDay) { maxSameDay = n; worstLine = k.split('|').slice(1).join('|'); }
  }
  let charRepeat3d = 0;
  for (const days of byCharText.values()) {
    for (let k = 1; k < days.length; k++) {
      if (days[k] - days[k - 1] < 3) charRepeat3d++;
    }
  }
  const metrics = game.scenes.current.talk?.metrics?.() ?? null;
  const saved = game.state.toJSON();
  const talkBytes = saved.talk ? new TextEncoder().encode(JSON.stringify(saved.talk)).length : 0;
  return { total, unique: unique.size, maxSameDay, worstLine, charRepeat3d, over45, simultaneous, metrics, talkBytes };
}, { raw: saveRaw, stepsPerHour: STEPS_PER_HOUR });

check(
  '55.0: tekrar sınırları tutar (aynı cümle günde kasabada ≤ 2, aynı kişide 3 günde ≤ 1)',
  repeatRes.total > 40 && repeatRes.maxSameDay <= 2 && repeatRes.charRepeat3d === 0,
  `toplam=${repeatRes.total}, enÇokAynıGün=${repeatRes.maxSameDay} ("${repeatRes.worstLine}"), aynıKişi3gün=${repeatRes.charRepeat3d}`,
);
check(
  '55.0: günde en az 170 farklı cümle ve hiçbiri 45 harfi aşmaz',
  repeatRes.unique >= 170 && repeatRes.over45 === 0,
  `farklı=${repeatRes.unique}, >45harf=${repeatRes.over45}`,
);
check(
  '55.0: aynı sohbette iki kişi hiç aynı anda konuşmaz ve ≥%90 doğal kapanır',
  repeatRes.simultaneous === 0 && repeatRes.metrics && repeatRes.metrics.started >= 20
    && (repeatRes.metrics.naturalClosed / Math.max(1, repeatRes.metrics.naturalClosed + repeatRes.metrics.interrupted)) >= 0.9,
  `eşzamanlı=${repeatRes.simultaneous}, metrics=${JSON.stringify(repeatRes.metrics)}`,
);
check(
  '55.0: kayıt boyutu (state.talk) ≤ 1.5 KB (1536 bayt)',
  repeatRes.talkBytes <= 1536,
  `${repeatRes.talkBytes} bayt`,
);

// 2) Sırayla konuşma, dinleyene dönme, hareket, hız değişiminde yarım kalmama, susma kuralları, haber yayılımı, kaydet/yükle
const rulesRes = await page.evaluate(async ({ raw }) => {
  const { game } = window;
  game.state.restore(raw);
  game.scenes.switchTo('town');
  const scene = game.scenes.current;
  const talk = scene.talk;
  if (!talk) return { missing: true };
  const Talk = await import('/src/systems/Talk.js').catch(() => null);
  const TalkNews = await import('/src/systems/TalkNews.js').catch(() => null);
  const SpeechFilter = await import('/src/systems/SpeechFilter.js').catch(() => null);
  if (!Talk || !TalkNews || !SpeechFilter) return { missing: true };

  // İki sağlıklı yetişkin bul ve yan yana yerleştir
  const adults = scene.world.characters.filter((c) => !c.isChild && !c.role && !c.illness && !c.isInjured && !c.mood?.grief);
  const a = adults[0];
  const b = adults[1];
  const c3 = adults[2];
  for (const ch of [a, b, c3]) {
    ch.visible = true;
    ch.away = false;
    ch.isSleeping = false;
    ch.emigrating = false;
    ch.illness = null;
    ch.isInjured = false;
    ch.injuryTimer = 0;
    ch.waypoints = null;
    ch.pose = 'stand';
    ch.gesture = null;
    ch.speech = null;
    ch.task = { activity: 'fountain', phase: 'perform', elapsed: 0, duration: 90 };
    ch.needs.hunger = 80;
    ch.needs.energy = 80;
    ch.needs.fun = 70;
  }
  a.x = 200; a.y = 200;
  b.x = 224; b.y = 200;
  c3.x = 212; c3.y = 216;
  game.state.time.speed = 1;
  game.state.time.hour = 13;
  game.state.time.paused = false;
  game.state.events.festival.active = false;
  if (game.state.festivalScene) game.state.festivalScene.run = null;
  if (game.state.trust) game.state.trust.revolt = false;
  for (const bldg of game.state.buildings) { bldg.isBurning = false; bldg.fireProgress = 0; }
  if (game.state.crisis) game.state.crisis.raid = null;

  // a) Hız 1x sohbet başlat -> dinleyene dönme + hareket + hız 1x->4x geçişinde yarım kalmadan kapanma
  SpeechFilter.resetSpeechFilter(game.state);
  const conv1 = talk.startConversation(a, b, { kind: 'social', place: 'Meydan Çeşmesi', ignoreHistory: true });
  const initTurns1x = conv1?.turns?.length ?? 0;
  let sawFacing = false;
  let sawGesture = false;
  let switchedTo4x = false;
  for (let i = 0; i < 600 && conv1 && talk.active.includes(conv1); i++) {
    talk.update({ dtSeconds: 1 / 60, gameMinutes: (1 / 60) * 4 * game.state.time.speed, hour: 13 });
    if (conv1.spoken.length >= 1) {
      if (a.facing === 'right' || b.facing === 'left') sawFacing = true;
      if (a.gesture || b.gesture) sawGesture = true;
    }
    if (conv1.spoken.length === 1 && !switchedTo4x) {
      switchedTo4x = true;
      game.state.time.speed = 4;
    }
  }
  const finishedAfterSpeedUp = Boolean(conv1) && !talk.active.includes(conv1) && conv1.spoken.length >= 2 && conv1.spoken.length <= 3;

  // b) Hız 4x'te başlayan sohbet 1-2 söz sürer; 2x'te 2-3 söz
  game.state.time.speed = 4;
  const plan4x = Talk.buildConversation(game.state, scene.world, a, b, { kind: 'social', speed: 4, ignoreHistory: true });
  game.state.time.speed = 2;
  const plan2x = Talk.buildConversation(game.state, scene.world, a, b, { kind: 'social', speed: 2, ignoreHistory: true });
  game.state.time.speed = 1;

  // c) Susma kuralları: şenlik sahnesi, yangın, baskın, uyku, hastalık, yas
  game.state.events.festival.active = true;
  game.state.festivalScene = { run: { k: 'blossom' }, past: [] };
  const silentFestival = Talk.isTownTalkSilenced(game.state);
  game.state.events.festival.active = false;
  game.state.festivalScene.run = null;

  const firstBldg = game.state.buildings[0];
  firstBldg.isBurning = true;
  const silentFire = Talk.isTownTalkSilenced(game.state);
  firstBldg.isBurning = false;

  game.state.crisis.raid = { arriveAt: game.state.totalMinutes + 10 };
  const silentRaid = Talk.isTownTalkSilenced(game.state);
  game.state.crisis.raid = null;

  const prevTask = a.task;
  a.task = { activity: 'sleep', phase: 'perform', elapsed: 0, duration: 60 };
  const silentSleep = Talk.isCharacterSilenced(game.state, a);
  a.task = prevTask;

  a.illness = { kind: 'flu' };
  const silentIll = Talk.isCharacterSilenced(game.state, a);
  a.illness = null;

  a.mood = { ...(a.mood ?? {}), grief: true };
  const silentGrief = Talk.isCharacterSilenced(game.state, a);
  a.mood.grief = false;

  // d) Kulaktan kulağa haber: tanık (a) bilmeyene (b) söyler -> b öğrenir; sonra a bilen (c3) ile konuşunca "Duydum" cevabı alır
  SpeechFilter.resetSpeechFilter(game.state);
  game.state.talk = TalkNews.emptyTalkState();
  const item = TalkNews.pushNews(game.state, { k: 'fire', a: 'Fırın', witnesses: [a.id, c3.id] });
  const beforeKnowsB = item.seen.includes(b.id);
  const convNews = talk.startConversation(a, b, { kind: 'social', onlyTopicId: 'town_fire', ignoreHistory: true });
  for (let i = 0; i < 900 && convNews && talk.active.includes(convNews); i++) {
    talk.update({ dtSeconds: 1 / 60, gameMinutes: 0.05, hour: 13 });
  }
  const afterKnowsB = item.seen.includes(b.id);
  const knownPlan = Talk.buildConversation(game.state, scene.world, a, c3, { kind: 'social', speed: 1, onlyTopicId: 'town_fire', ignoreHistory: true });
  const knownLine = knownPlan?.turns?.[1]?.text ?? '';

  // Haber 4 gün sonra eskir ve silinir
  const oldDay = game.state.time.day;
  game.state.time.day = oldDay + 5;
  TalkNews.expireTalkData(game.state);
  const expiredGone = (game.state.talk?.news?.length ?? 0) === 0;
  game.state.time.day = oldDay;

  // e) Kaydet / yükle sohbet ve haberleri bozmaz
  TalkNews.pushNews(game.state, { k: 'caravan', a: 'Tüccar', witnesses: [a.id] });
  TalkNews.recordPairTopic(game.state, '1-2', 'daily_weather');
  game.events.emit('ui:save');
  game.events.emit('ui:load');
  const afterLoadNews = game.state.talk?.news?.length ?? 0;
  const afterLoadPair = (game.state.talk?.hist ?? []).some((r) => r[0] === '1-2' && r[1] === 'daily_weather');
  for (const bldg of game.state.buildings) { bldg.isBurning = false; bldg.fireProgress = 0; }
  const loadA = game.scenes.current.world.getCharacter(a.id);
  const loadB = game.scenes.current.world.getCharacter(b.id);
  for (const ch of [loadA, loadB]) {
    ch.visible = true; ch.away = false; ch.isSleeping = false; ch.illness = null; ch.isInjured = false; ch.injuryTimer = 0;
    ch.task = { activity: 'fountain', phase: 'perform', elapsed: 0, duration: 90 };
  }
  const loadStart = game.scenes.current.talk.startConversation(loadA, loadB, { kind: 'social', ignoreHistory: true });

  return {
    initTurns1x,
    sawFacing,
    sawGesture,
    finishedAfterSpeedUp,
    len4x: plan4x?.turns?.length ?? 0,
    len2x: plan2x?.turns?.length ?? 0,
    silentFestival,
    silentFire,
    silentRaid,
    silentSleep,
    silentIll,
    silentGrief,
    beforeKnowsB,
    afterKnowsB,
    knownLine,
    expiredGone,
    afterLoadNews,
    afterLoadPair,
    loadStartOk: Boolean(loadStart && loadStart.turns.length >= 2),
  };
}, { raw: saveRaw });

check(
  '55.0: 1x sohbet 3-6 söz, dinleyene dönme + hareket ve hız değişiminde (1x->4x) yarım kalmadan kapanma',
  !rulesRes.missing && rulesRes.initTurns1x >= 3 && rulesRes.initTurns1x <= 6 && rulesRes.sawFacing && rulesRes.finishedAfterSpeedUp,
  JSON.stringify({ initTurns1x: rulesRes.initTurns1x, sawFacing: rulesRes.sawFacing, sawGesture: rulesRes.sawGesture, finishedAfterSpeedUp: rulesRes.finishedAfterSpeedUp }),
);
check(
  '55.0: hız uyumu (4x: 2 söz, 2x: 2-3 söz)',
  rulesRes.len4x === 2 && rulesRes.len2x >= 2 && rulesRes.len2x <= 3,
  `4x=${rulesRes.len4x}, 2x=${rulesRes.len2x}`,
);
check(
  '55.0: şenlik sahnesi, yangın, baskın, uyku, hastalık ve yasta sohbet susar',
  rulesRes.silentFestival && rulesRes.silentFire && rulesRes.silentRaid && rulesRes.silentSleep && rulesRes.silentIll && rulesRes.silentGrief,
  JSON.stringify({ fest: rulesRes.silentFestival, fire: rulesRes.silentFire, raid: rulesRes.silentRaid, sleep: rulesRes.silentSleep, ill: rulesRes.silentIll, grief: rulesRes.silentGrief }),
);
check(
  '55.0: kulaktan kulağa haber yayılır (bilmeyen öğrenir, bilen "Duydum" der) ve eskiyince silinir',
  !rulesRes.beforeKnowsB && rulesRes.afterKnowsB && rulesRes.knownLine.length > 0 && rulesRes.expiredGone,
  `before=${rulesRes.beforeKnowsB}, after=${rulesRes.afterKnowsB}, known="${rulesRes.knownLine}", expired=${rulesRes.expiredGone}`,
);
check(
  '55.0: kaydet / yükle haberleri, konu geçmişini ve sohbet başlatmayı bozmaz',
  rulesRes.afterLoadNews === 1 && rulesRes.afterLoadPair && rulesRes.loadStartOk,
  JSON.stringify({ news: rulesRes.afterLoadNews, pair: rulesRes.afterLoadPair, start: rulesRes.loadStartOk }),
);
check('55.0: sayfa hatası yok', errors.length === 0, errors.join(' | '));

await browser.close();
process.exit(report(errors) ? 0 : 1);
