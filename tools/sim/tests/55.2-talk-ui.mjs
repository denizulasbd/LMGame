// Aşama 55.2 — Oyuncu okusun: Sakin Kartı Özet bölümünde "Şimdi konuşuyor" satırları (masaüstü ve telefon),
// sohbet bitince kısa süre kalıp kaybolma, BubbleLayout önceliği (seçili sakin + konuştuğu kişi) ve örtüşmeme / taşmama.
// Kullanım: node tools/sim/tests/55.2-talk-ui.mjs [--verbose]
import fs from 'fs';
import { openGame, createChecks } from '../lib.mjs';

const { check, report } = createChecks();
const saveRaw = JSON.parse(fs.readFileSync(new URL('../fixtures/save-v42.json', import.meta.url), 'utf8'));

// 1) Masaüstü (1280x800): kartta Şimdi konuşuyor, bitince Az önce konuştu -> kaybolma, BubbleLayout önceliği + örtüşmeme
const desk = await openGame({ seed: 42, viewport: { width: 1280, height: 800 } });
const deskRes = await desk.page.evaluate(async ({ raw }) => {
  const { game } = window;
  game.state.restore(raw);
  game.scenes.switchTo('town');
  const scene = game.scenes.current;
  const talk = scene.talk;
  const SpeechFilter = await import('/src/systems/SpeechFilter.js');
  const { drawSpeechBubbles } = await import('/src/rendering/SpeechBubbles.js');
  const { BubbleLayout } = await import('/src/rendering/BubbleLayout.js');

  const adults = scene.world.characters.filter((c) => !c.isChild && !c.role && !c.illness && !c.isInjured && !c.mood?.grief);
  const a = adults[0];
  const b = adults[1];
  for (const ch of [a, b]) {
    ch.visible = true; ch.away = false; ch.isSleeping = false; ch.emigrating = false; ch.illness = null; ch.isInjured = false; ch.injuryTimer = 0;
    ch.waypoints = null; ch.pose = 'stand'; ch.speech = null;
    ch.task = { activity: 'fountain', phase: 'perform', elapsed: 0, duration: 90 };
    ch.needs.hunger = 80; ch.needs.energy = 80; ch.needs.fun = 75;
  }
  a.x = 300; a.y = 300;
  b.x = 324; b.y = 300;
  game.state.time.speed = 1;
  game.state.time.hour = 13;
  game.state.time.paused = false;
  game.state.events.festival.active = false;
  if (game.state.festivalScene) game.state.festivalScene.run = null;
  if (game.state.trust) game.state.trust.revolt = false;
  for (const bldg of game.state.buildings) { bldg.isBurning = false; bldg.fireProgress = 0; }
  if (game.state.crisis) game.state.crisis.raid = null;

  // Seçili sakin a olsun, Özet sekmesine geç
  game.events.emit('ui:selectCharacter', a.id);
  const panel = game.ui.components.find((c) => c.talkBox);
  if (panel) panel.setTab('summary', false);
  SpeechFilter.resetSpeechFilter(game.state);

  const conv = talk.startConversation(a, b, { kind: 'social', place: 'Meydan Çeşmesi', onlyTopicId: 'daily_weather', ignoreHistory: true });
  // 2-3 söz ilerlet
  for (let i = 0; i < 360 && conv && conv.spoken.length < 3; i++) {
    talk.update({ dtSeconds: 1 / 60, gameMinutes: 0.04, hour: 13 });
  }
  game.ui.render(game);

  const box = document.querySelector('.character-talk');
  const activeSnap = box ? {
    hidden: box.hidden,
    title: box.querySelector('.character-talk-title')?.textContent ?? '',
    who: box.querySelector('.character-talk-who')?.textContent ?? '',
    lineCount: box.querySelectorAll('.character-talk-line').length,
    panelOverflow: box.scrollWidth > box.clientWidth + 1,
  } : null;

  // Sohbeti bitir -> hemen ardından "Az önce konuştu" olarak kısa süre görünmeye devam etmeli
  for (let i = 0; i < 900 && conv && talk.active.includes(conv); i++) {
    talk.update({ dtSeconds: 1 / 60, gameMinutes: 0.04, hour: 13 });
  }
  game.ui.render(game);
  const recentSnap = box ? {
    hidden: box.hidden,
    isRecent: box.classList.contains('is-recent'),
    title: box.querySelector('.character-talk-title')?.textContent ?? '',
    lineCount: box.querySelectorAll('.character-talk-line').length,
  } : null;

  // 12 gerçek saniye sonra karttaki konuşma bölümü kaybolmalı
  for (let i = 0; i < 12 * 60 + 20; i++) {
    talk.update({ dtSeconds: 1 / 60, gameMinutes: 0, hour: 13 });
  }
  game.ui.render(game);
  const afterHoldHidden = box ? box.hidden : false;

  // BubbleLayout önceliği ve örtüşmeme / baloncuk genişlik sınırı kontrolü
  const others = adults.slice(2, 10);
  const cx = 300; const cy = 300;
  scene.camera.x = cx - 180;
  scene.camera.y = cy - 120;
  for (let i = 0; i < others.length; i++) {
    others[i].visible = true;
    others[i].x = cx + (i - 4) * 32;
    others[i].y = cy + 40;
    others[i].speech = { text: `Deneme sözü numara ${i + 1}`, at: 0, duration: 5 };
  }
  a.speech = { text: 'Seçili sakinin kırk beş harflik örnek sözü!', at: 0, duration: 5, talk: 999 };
  b.speech = { text: 'Konuştuğu kişinin cevabı da önceliklidir!', at: 0, duration: 5, talk: 999 };

  const layout = new BubbleLayout();
  layout.begin(game.renderer.width, game.renderer.height);
  const budget = { left: 5, layout, priorityIds: [b.id] };
  drawSpeechBubbles(game.renderer, scene.camera, scene.world.characters, budget, a.id, 1);
  drawSpeechBubbles(game.renderer, scene.camera, scene.world.characters, budget, a.id, 2);

  // Örtüşmeme ve taşmama kontrolü
  const rects = [];
  for (let i = 0; i < layout.count; i++) {
    rects.push({ x: layout.rects[i * 4], y: layout.rects[i * 4 + 1], w: layout.rects[i * 4 + 2], h: layout.rects[i * 4 + 3] });
  }
  let overlaps = 0;
  let outOfScreen = 0;
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (r.x < 0 || r.y < 0 || r.x + r.w > game.renderer.width + 1 || r.y + r.h > game.renderer.height + 1) outOfScreen++;
    for (let j = i + 1; j < rects.length; j++) {
      const o = rects[j];
      if (r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y) overlaps++;
    }
  }
  // Seçili sakin + konuştuğu kişi öncelikli olduğundan ikisi de çizilmeli (en az 2 baloncuk, sınır ≤ 5)
  return {
    activeSnap,
    recentSnap,
    afterHoldHidden,
    drawnCount: rects.length,
    overlaps,
    outOfScreen,
    partnerName: b.name,
  };
}, { raw: saveRaw });

check(
  '55.2 (masaüstü): seçili sakin konuşurken kartta "Şimdi konuşuyor", karşısındakinin adı ve 3-4 söz görünür',
  deskRes.activeSnap && !deskRes.activeSnap.hidden && deskRes.activeSnap.title === 'Şimdi konuşuyor'
    && deskRes.activeSnap.who.includes(deskRes.partnerName) && deskRes.activeSnap.lineCount >= 3 && deskRes.activeSnap.lineCount <= 4
    && !deskRes.activeSnap.panelOverflow,
  JSON.stringify(deskRes.activeSnap),
);
check(
  '55.2 (masaüstü): konuşma bitince kısa süre kalır ("Az önce konuştu"), sonra kaybolur',
  deskRes.recentSnap && !deskRes.recentSnap.hidden && deskRes.recentSnap.isRecent && deskRes.recentSnap.title === 'Az önce konuştu' && deskRes.afterHoldHidden,
  JSON.stringify({ recent: deskRes.recentSnap, afterHoldHidden: deskRes.afterHoldHidden }),
);
check(
  '55.2 (baloncuk): örtüşme 0, ekran taşması 0, sınır (≤5) korunur',
  deskRes.drawnCount >= 2 && deskRes.drawnCount <= 5 && deskRes.overlaps === 0 && deskRes.outOfScreen === 0,
  JSON.stringify({ drawn: deskRes.drawnCount, overlaps: deskRes.overlaps, out: deskRes.outOfScreen }),
);
await desk.browser.close();

// 2) Telefon boyutu (375x667): kartta okunur, taşma yok
const phone = await openGame({ seed: 42, viewport: { width: 375, height: 667 } });
const phoneRes = await phone.page.evaluate(async ({ raw }) => {
  const { game } = window;
  game.state.restore(raw);
  game.scenes.switchTo('town');
  const scene = game.scenes.current;
  const talk = scene.talk;
  const SpeechFilter = await import('/src/systems/SpeechFilter.js');

  const adults = scene.world.characters.filter((c) => !c.isChild && !c.role && !c.illness && !c.isInjured && !c.mood?.grief);
  const a = adults[0];
  const b = adults[1];
  for (const ch of [a, b]) {
    ch.visible = true; ch.away = false; ch.isSleeping = false; ch.emigrating = false; ch.illness = null; ch.isInjured = false; ch.injuryTimer = 0;
    ch.waypoints = null; ch.pose = 'stand'; ch.speech = null;
    ch.task = { activity: 'fountain', phase: 'perform', elapsed: 0, duration: 90 };
    ch.needs.hunger = 80; ch.needs.energy = 80; ch.needs.fun = 75;
  }
  a.x = 300; a.y = 300; b.x = 324; b.y = 300;
  game.state.time.speed = 1; game.state.time.hour = 13; game.state.time.paused = false;
  game.state.events.festival.active = false;
  if (game.state.festivalScene) game.state.festivalScene.run = null;
  if (game.state.trust) game.state.trust.revolt = false;
  for (const bldg of game.state.buildings) { bldg.isBurning = false; bldg.fireProgress = 0; }
  if (game.state.crisis) game.state.crisis.raid = null;

  game.events.emit('ui:selectCharacter', a.id);
  const panel = game.ui.components.find((c) => c.talkBox);
  if (panel) panel.setTab('summary', false);
  SpeechFilter.resetSpeechFilter(game.state);

  const conv = talk.startConversation(a, b, { kind: 'social', place: 'Meydan Çeşmesi', onlyTopicId: 'daily_weather', ignoreHistory: true });
  for (let i = 0; i < 360 && conv && conv.spoken.length < 3; i++) {
    talk.update({ dtSeconds: 1 / 60, gameMinutes: 0.04, hour: 13 });
  }
  game.ui.render(game);

  const card = panel.element;
  const box = panel.talkBox;
  const cr = card.getBoundingClientRect();
  const br = box.getBoundingClientRect();
  return {
    hidden: box.hidden,
    lineCount: box.querySelectorAll('.character-talk-line').length,
    insideCard: br.left >= cr.left - 1 && br.right <= cr.right + 1,
    insideViewport: br.left >= 0 && br.right <= window.innerWidth + 1,
    noHorizScroll: box.scrollWidth <= box.clientWidth + 1,
    readableHeight: br.height >= 40,
    cr: [Math.round(cr.left), Math.round(cr.right)],
    br: [Math.round(br.left), Math.round(br.right)],
  };
}, { raw: saveRaw });

check(
  '55.2 (telefon 375x667): kartta konuşma satırları görünür ve yatay taşma olmadan okunur',
  !phoneRes.hidden && phoneRes.lineCount >= 3 && phoneRes.insideCard && phoneRes.insideViewport && phoneRes.noHorizScroll && phoneRes.readableHeight,
  JSON.stringify(phoneRes),
);
await phone.browser.close();

// 3) Telefon boyutu (390x664): kaydırmadan görünür, en yeni söz (4. söz) tamamen ekranda kalır, sohbet başlayıp bitince öteki parçalar zıplamaz
const phone390 = await openGame({ seed: 42, viewport: { width: 390, height: 664 } });
const phone390Res = await phone390.page.evaluate(async ({ raw }) => {
  const { game } = window;
  game.state.restore(raw);
  game.scenes.switchTo('town');
  const scene = game.scenes.current;
  const talk = scene.talk;
  const SpeechFilter = await import('/src/systems/SpeechFilter.js');

  const adults = scene.world.characters.filter((c) => !c.isChild && !c.role && !c.illness && !c.isInjured && !c.mood?.grief);
  const a = adults[0];
  const b = adults[1];
  for (const ch of [a, b]) {
    ch.visible = true; ch.away = false; ch.isSleeping = false; ch.emigrating = false; ch.illness = null; ch.isInjured = false; ch.injuryTimer = 0;
    ch.waypoints = null; ch.pose = 'stand'; ch.speech = null;
    ch.task = { activity: 'fountain', phase: 'perform', elapsed: 0, duration: 120 };
    ch.needs.hunger = 80; ch.needs.energy = 80; ch.needs.fun = 75;
  }
  a.x = 300; a.y = 300; b.x = 324; b.y = 300;
  game.state.time.speed = 1; game.state.time.hour = 13; game.state.time.paused = false;
  game.state.events.festival.active = false;
  if (game.state.festivalScene) game.state.festivalScene.run = null;
  if (game.state.trust) game.state.trust.revolt = false;
  for (const bldg of game.state.buildings) { bldg.isBurning = false; bldg.fireProgress = 0; }
  if (game.state.crisis) game.state.crisis.raid = null;

  game.events.emit('ui:selectCharacter', a.id);
  const panel = game.ui.components.find((c) => c.talkBox);
  if (panel) panel.setTab('summary', false);
  SpeechFilter.resetSpeechFilter(game.state);
  game.ui.render(game);

  const card = panel.element;
  const measureAnchors = () => ({
    headerTop: card.querySelector('.character-header')?.getBoundingClientRect().top ?? null,
    statusTop: card.querySelector('.character-status')?.getBoundingClientRect().top ?? null,
    needsTop: card.querySelector('.character-needs')?.getBoundingClientRect().top ?? null,
  });
  const before = measureAnchors();

  let conv = null;
  for (let tries = 0; tries < 8; tries++) {
    conv = talk.startConversation(a, b, { kind: 'social', place: 'Meydan Çeşmesi', onlyTopicId: 'daily_weather', ignoreHistory: true });
    if (conv && conv.turns.length >= 4) break;
    if (conv) talk.finish(conv, false);
  }
  for (let i = 0; i < 900 && conv && conv.spoken.length < 4 && talk.active.includes(conv); i++) {
    talk.update({ dtSeconds: 1 / 60, gameMinutes: 0.04, hour: 13 });
  }
  game.ui.render(game);
  const during = measureAnchors();

  const box = panel.talkBox;
  const linesWrap = box.querySelector('.character-talk-lines');
  const lineEls = [...box.querySelectorAll('.character-talk-line')];
  const lastLine = lineEls.at(-1);
  const cr = card.getBoundingClientRect();
  const br = box.getBoundingClientRect();
  const wr = linesWrap?.getBoundingClientRect();
  const lr = lastLine?.getBoundingClientRect();

  // Sohbet bitsin ve tutma süresi dolsun
  for (let i = 0; i < 1200 && conv && talk.active.includes(conv); i++) {
    talk.update({ dtSeconds: 1 / 60, gameMinutes: 0.04, hour: 13 });
  }
  for (let i = 0; i < 12 * 60 + 20; i++) {
    talk.update({ dtSeconds: 1 / 60, gameMinutes: 0, hour: 13 });
  }
  game.ui.render(game);
  const after = measureAnchors();

  const maxJumpDuring = Math.max(
    Math.abs((during.headerTop ?? 0) - (before.headerTop ?? 0)),
    Math.abs((during.statusTop ?? 0) - (before.statusTop ?? 0)),
    Math.abs((during.needsTop ?? 0) - (before.needsTop ?? 0)),
  );
  const maxJumpAfter = Math.max(
    Math.abs((after.headerTop ?? 0) - (before.headerTop ?? 0)),
    Math.abs((after.statusTop ?? 0) - (before.statusTop ?? 0)),
    Math.abs((after.needsTop ?? 0) - (before.needsTop ?? 0)),
  );

  return {
    hiddenDuring: false,
    hiddenAfter: box.hidden,
    lineCount: lineEls.length,
    boxInsideCardVert: br.top >= cr.top - 1 && br.bottom <= cr.bottom + 1,
    boxInsideViewport: br.left >= 0 && br.right <= window.innerWidth + 1 && br.top >= 0 && br.bottom <= window.innerHeight + 1,
    newestVisibleInWrap: Boolean(lr && wr && lr.top >= wr.top - 1 && lr.bottom <= wr.bottom + 1),
    newestVisibleInViewport: Boolean(lr && lr.top >= 0 && lr.bottom <= window.innerHeight + 1 && lr.bottom <= cr.bottom + 1),
    maxJumpDuring: Math.round(maxJumpDuring * 10) / 10,
    maxJumpAfter: Math.round(maxJumpAfter * 10) / 10,
    cr: [Math.round(cr.top), Math.round(cr.bottom)],
    br: [Math.round(br.top), Math.round(br.bottom)],
    lr: lr ? [Math.round(lr.top), Math.round(lr.bottom)] : null,
  };
}, { raw: saveRaw });

check(
  '55.2 (telefon 390x664): konuşma kutusu kaydırmadan görünür ve en yeni söz tamamen görünür alanda kalır',
  phone390Res.lineCount >= 4 && phone390Res.boxInsideCardVert && phone390Res.boxInsideViewport
    && phone390Res.newestVisibleInWrap && phone390Res.newestVisibleInViewport && phone390Res.hiddenAfter,
  JSON.stringify(phone390Res),
);
check(
  '55.2 (telefon 390x664): sohbet başlayıp bitince kartın öteki parçaları zıplamaz',
  phone390Res.maxJumpDuring <= 1 && phone390Res.maxJumpAfter <= 1,
  JSON.stringify({ jumpDuring: phone390Res.maxJumpDuring, jumpAfter: phone390Res.maxJumpAfter }),
);
check('55.2: sayfa hatası yok', desk.errors.length === 0 && phone.errors.length === 0 && phone390.errors.length === 0, [...desk.errors, ...phone.errors, ...phone390.errors].join(' | '));

await phone390.browser.close();
process.exit(report([...desk.errors, ...phone.errors, ...phone390.errors]) ? 0 : 1);
