// Aşama 37.0 testleri: Halk arayüzü — üst çubuk çipleri, Halk ve Krallık penceresi (N), Belediye paneli kısaltması ve Kasaba Sakinleri listesi.
// Kullanım: node tools/sim/tests/37.0-civic.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 37.0
import { openGame, createChecks } from '../lib.mjs';

const { results, report } = createChecks();
const errors = [];

// ---- A. Şalter kapalı durumlar (renown kapalı, discontent kapalı)
{
  const { browser, page } = await openGame({ seed: 5, enginesOff: ['renown', 'discontent'] });
  page.on('pageerror', (e) => errors.push(String(e)));
  results.push(...(await page.evaluate(async () => {
    const out = [];
    const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
    game.render(0);
    const badge = document.querySelector('.hud-renown');
    game.events.emit('ui:openCivic', { section: 'pulse' });
    game.render(0);
    const renownCard = document.querySelector('.civic-card[data-section="renown"]');
    const pulseCard = document.querySelector('.civic-card[data-section="pulse"]');
    const detailText = document.querySelector('.civic-detail')?.textContent ?? '';
    check('şalter: ENGINES.renown kapalıyken İtibar çipi ve kartı gizli; ENGINES.discontent kapalıyken Nabız kartı "Ölçülmüyor"',
      badge?.hidden === true && renownCard?.hidden === true && /Ölçülmüyor/.test(pulseCard?.textContent ?? '') && /Ölçülmüyor/.test(detailText),
      `${badge?.hidden} ${renownCard?.hidden} ${pulseCard?.textContent}`);
    return out;
  })));
  await browser.close();
}

// ---- B. Ana oyun akışı
const { browser, page } = await openGame({ seed: 5 });
page.on('pageerror', (e) => errors.push(String(e)));

const out1 = await page.evaluate(async () => {
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const { REVOLT } = await import('/src/data/citizens.js');
  const { DECREES } = await import('/src/data/crown.js');
  const { CONFIG } = await import('/src/config.js');
  const TS = await import('/src/systems/TownStatus.js');
  const Civic = await import('/src/systems/Civic.js');
  const { sim } = window;
  let st = game.state;
  const q = (sel) => document.querySelector(sel);
  const qa = (sel) => [...document.querySelectorAll(sel)];
  const keysAtStart = JSON.stringify(Object.keys(st));

  sim.give({ wood: 500, stone: 500, food: 400, gold: 500, iron: 50 });
  sim.step(60);
  game.render(0);

  // 1. Üst çubuk çipleri ve sırası; çubuk / kalkan yok; piksel oklar ve ayrık Refah simgesi
  const resChildren = [...q('.hud-zone-res').children];
  const orderOk = ['.hud-goods', '[data-resource="food"]', '[data-resource="gold"]', '.hud-welfare', '.hud-pulse', '.hud-renown', '.hud-pop']
    .map((sel) => resChildren.findIndex((el) => el.matches(sel) || el.querySelector(sel)));
  const monotonic = orderOk.every((idx, i) => idx >= 0 && (i === 0 || idx > orderOk[i - 1]));
  const noBars = !q('.hud-welfare .welfare-bar') && !q('.hud-welfare .welfare-fill') && !q('.hud-pulse .trust-mini-bar') && !q('.hud-pulse .trust-mini') && !q('.hud-pulse .trust-mini-mark');
  const pArr = q('.hud-pulse .pulse-arrow');
  const rArr = q('.hud-renown .renown-arrow');
  const arrowImgsOk = [pArr, rArr].every((el) => Boolean(el?.querySelector('img')) && ['up', 'flat', 'down'].includes(el?.dataset.dir) && el?.textContent === '');
  const distinctIcons = q('.hud-welfare img.hud-icon')?.src !== q('.hud-pulse img.pulse-face')?.src;
  check('üst çubuk: Refah, Nabız, İtibar, Nüfus sırası; çubuk/kalkan yok; piksel oklar ve ayrık Refah simgesi',
    monotonic && noBars && arrowImgsOk && distinctIcons, `${orderOk.join(',')} arrows=${arrowImgsOk} icons=${distinctIcons}`);

  // 2. Çip tıklamaları doğru kartı açar; geçersiz section yok sayılır; seçili kart hatırlanır
  const civicOpen = () => !q('.civic-window').hidden;
  const activeSec = () => q('.civic-card.is-selected')?.dataset.section ?? null;
  q('.hud-welfare').click();
  const openedWelfare = civicOpen() && activeSec() === 'welfare';
  q('.hud-pulse').click();
  const openedPulse = civicOpen() && activeSec() === 'pulse';
  q('.hud-renown').click();
  const openedRenown = civicOpen() && activeSec() === 'renown';
  q('.civic-window .modal-close').click();
  const closedX = !civicOpen();
  // yeniden açılışta seçili kart hatırlanır (renown), geçersiz section bunu bozmaz
  game.events.emit('ui:openCivic', { section: 'gecersiz_bolum' });
  const ignoredInvalid = civicOpen() && activeSec() === 'renown';
  q('.civic-window .modal-close').click();
  check('üst çubuk çipleri doğru kartı açar, seçili kart hatırlanır, geçersiz section yok sayılır',
    openedWelfare && openedPulse && openedRenown && closedX && ignoredInvalid,
    `${openedWelfare} ${openedPulse} ${openedRenown} ${closedX} ${ignoredInvalid}`);

  // 3. Tehlike sınıfları: critical altı is-danger, 45 is-warn, 80 hiçbiri
  const hud = game.ui.components.find((x) => x.pulseWrap);
  const savedTrust = st.trust.value;
  const savedRevolt = st.trust.revolt;
  st.trust.revolt = null;
  st.trust.value = REVOLT.critical - 5;
  hud.renderPulse(st, true);
  const dangerLow = hud.pulseWrap.classList.contains('is-danger') && !hud.pulseWrap.classList.contains('is-warn');
  st.trust.value = 45;
  hud.renderPulse(st, true);
  const warn45 = hud.pulseWrap.classList.contains('is-warn') && !hud.pulseWrap.classList.contains('is-danger');
  st.trust.value = 80;
  hud.renderPulse(st, true);
  const clean80 = !hud.pulseWrap.classList.contains('is-warn') && !hud.pulseWrap.classList.contains('is-danger');
  st.trust.value = savedTrust;
  st.trust.revolt = savedRevolt;
  hud.renderPulse(st, true);
  check('tehlike: güven REVOLT.critical altında is-danger, 45\'te is-warn, 80\'de ikisi de yok', dangerLow && warn45 && clean80, `${dangerLow} ${warn45} ${clean80}`);

  // 4. Pencere içeriği: her kartın kendi başlıkları, "Şu an nasıl?" yok, tekrar yok, Refah göç listesi simgeleri, Nabız 5 kapsül, Güven yardım düğmeleri, İtibar kademe adı
  const { CIVIC_TEXT } = await import('/src/data/civic.js');
  const expectedBySec = {
    welfare: ['Neyden oluşuyor?', 'Yeni sakin gelir mi?'],
    pulse: ['Halk nasıl dağılıyor?', 'Son iki günde ne oldu?', 'Ne yapabilirim?'],
    trust: ['İsyan uzak mı?', 'Açık dilekçeler', 'Acil yardım'],
    renown: ['Krallığın gözünde', 'Krallık senden ne bekliyor?'],
  };
  const headingsOk = {};
  const noNowHeading = {};
  const noDupes = {};
  for (const sec of ['welfare', 'pulse', 'trust', 'renown']) {
    game.events.emit('ui:openCivic', { section: sec });
    const titles = qa('.civic-section-title').map((e) => e.textContent);
    headingsOk[sec] = expectedBySec[sec].every((t) => titles.includes(t));
    noNowHeading[sec] = !titles.includes('Şu an nasıl?');
    const def = CIVIC_TEXT.cards[sec].definition;
    const hintStr = typeof def === 'function' ? def(REVOLT.critical, REVOLT.graceHours) : def;
    const detailTxt = q('.civic-detail').textContent;
    const first = detailTxt.indexOf(hintStr);
    const singleDef = first >= 0 && detailTxt.indexOf(hintStr, first + hintStr.length) === -1;
    const rowTexts = qa('.civic-detail .civic-row').map((r) => r.textContent.trim()).filter(Boolean);
    noDupes[sec] = singleDef && new Set(rowTexts).size === rowTexts.length;
  }
  game.events.emit('ui:openCivic', { section: 'welfare' });
  const immChecks = TS.immigrationStatus(st).checks;
  const immRows = qa('.civic-detail .civic-check-row').filter((r) => Boolean(r.querySelector('img.civic-check-icon')));
  const welfareOk = immRows.length === immChecks.length && immChecks.every((c, i) => {
    const img = immRows[i].querySelector('img.civic-check-icon');
    return immRows[i].textContent.includes(c.text) && img?.alt === (c.ok ? 'tamam' : 'eksik');
  });

  game.events.emit('ui:openCivic', { section: 'pulse' });
  const pulsePills = qa('.civic-detail .civic-pill').map((e) => e.textContent);
  const pulseOk = ['Kırgın', 'Homurdanıyor', 'Sakin', 'Memnun', 'Sadık'].every((k, i) => pulsePills[i]?.startsWith(`${k} `));

  // Güven: kaynak yokken disabled ve nedeni yazılı; yeterliyken 'ui:relief' yayınlanır
  st.trust.relief = {};
  const saveFood = st.resources.food;
  const saveBread = st.resources.bread;
  const saveGold = st.resources.gold;
  st.resources.food = 0;
  st.resources.bread = 0;
  st.resources.gold = 0;
  game.events.emit('ui:openCivic', { section: 'trust' });
  const foodBtnOff = q('.civic-relief-btn[data-relief="food"]');
  const goldBtnOff = q('.civic-relief-btn[data-relief="gold"]');
  const reasonsOff = qa('.civic-relief-reason').map((e) => e.textContent);
  const offOk = foodBtnOff?.disabled && goldBtnOff?.disabled && reasonsOff.length === 2 && reasonsOff.every((t) => t.length > 0);
  st.resources.food = 500;
  st.resources.gold = 500;
  game.ui.components.find((x) => x.modal?.id === 'civic')?.refresh();
  const reliefs = [];
  const offRel = game.events.on('ui:relief', (p) => reliefs.push(p.kind));
  q('.civic-relief-btn[data-relief="food"]')?.click();
  offRel();
  st.resources.food = saveFood;
  st.resources.bread = saveBread;
  st.resources.gold = saveGold;
  st.trust.relief = {};

  game.events.emit('ui:openCivic', { section: 'renown' });
  const renownText = q('.civic-detail').textContent;
  const renownOk = /(Kraliyet Gözdesi|Saygın|Sadık|Şüpheli)/.test(renownText);

  check('pencere içeriği: kendi başlıkları, tekrar yok, Refah göç simgeleri, Nabız 5 kapsül, Güven yardım düğmeleri, İtibar kademe adı',
    Object.values(headingsOk).every(Boolean) && Object.values(noNowHeading).every(Boolean) && Object.values(noDupes).every(Boolean) && welfareOk && pulseOk && offOk && reliefs[0] === 'food' && renownOk,
    `${JSON.stringify(headingsOk)} nowOff=${JSON.stringify(noNowHeading)} dup=${JSON.stringify(noDupes)} | ${welfareOk} ${pulseOk} ${offOk} ${reliefs} ${renownOk}`);

  // 5. Belediye Konağı'nı aç düğmesi: varken ui:selectBuilding, hiçbiri yokken ui:toggleGoals
  const hall = Civic.hallOf(st);
  const selB = [];
  const offB = game.events.on('ui:selectBuilding', (id) => selB.push(id));
  q('.civic-hall-btn')?.click();
  offB();
  const hallFoundOk = hall && selB[0] === hall.id;
  const savedBuildings = st.buildings;
  st.buildings = [];
  game.events.emit('ui:openCivic', { section: 'pulse' });
  let toggledGoals = 0;
  const offG = game.events.on('ui:toggleGoals', () => toggledGoals++);
  q('.civic-hall-btn')?.click();
  offG();
  st.buildings = savedBuildings;
  check('"Belediye Konağı\'nı aç" varken ui:selectBuilding, Belediye ve havuz yokken ui:toggleGoals yayar', hallFoundOk && toggledGoals === 1, `${hallFoundOk} ${toggledGoals}`);

  // 6. Belediye panelinde Ayrıntılar düğmesi ve mevcut vergi / yardım / ferman düğmeleri yerinde
  st.crown.decree = { id: 99, kind: Object.keys(DECREES)[0], need: { wood: 10 }, createdAt: st.totalMinutes, deadline: st.totalMinutes + 900, reward: { gold: 50 } };
  game.events.emit('ui:selectBuilding', hall.id);
  game.render(0);
  const bpTrustDetails = q('.building-panel .building-trust .civic-details-btn');
  const taxCount = qa('.building-panel .tax-rate-button').length;
  const deliverBtn = [...qa('.building-panel .royal-decree button')].find((b) => b.textContent === 'Teslim Et');
  const rejectBtn = q('.building-panel .royal-decree .decree-reject');
  const reliefBtns = qa('.building-panel .building-trust .upgrade-button').filter((b) => /Dağıt/.test(b.textContent));
  const detailOpens = [];
  const offDet = game.events.on('ui:openCivic', (p) => detailOpens.push(p.section));
  bpTrustDetails?.click();
  offDet();
  const openedByTrustBtn = civicOpen() && activeSec() === 'trust';
  st.crown.decree = null;
  q('.civic-window .modal-close')?.click();
  check('Belediye paneli: vergi kademeleri, yardım düğmeleri, ferman Teslim Et / Reddet yerinde; Güven Ayrıntılar düğmesi çalışır',
    taxCount === 4 && Boolean(deliverBtn) && Boolean(rejectBtn) && reliefBtns.length === 2 && detailOpens[0] === 'trust' && openedByTrustBtn,
    `tax=${taxCount} del=${Boolean(deliverBtn)} rej=${Boolean(rejectBtn)} relief=${reliefBtns.length} detail=${detailOpens} open=${openedByTrustBtn}`);
  q('.civic-window .modal-close')?.click();

  // 7. residentAttention öncelik sırası ve Kasaba Sakinleri süzgeci
  // (cila) liste artık Halk ve Krallık penceresinin Sakinler bölümünde
  const drawer = game.ui.components.find((x) => x.residents)?.residents;
  game.events.emit('ui:openCivic', { section: 'residents' });
  game.render(0);
  const adults = st.characters.filter((x) => !x.role && !x.isChild);
  const [c0, c1, c2, c3] = adults;
  const clearChar = (c) => {
    c.illness = null;
    c.isInjured = false;
    c.needs = { hunger: 80, energy: 80, social: 80, fun: 80 };
    c.moodlets = [];
  };
  for (const c of st.characters) clearChar(c);
  st.petitions.list = [];
  st.trust.revolt = null;
  // Öncelik sırası testi tek sakinde: yas < dilekçe < ihtiyaç < yaralı < hasta < isyancı
  c0.moodlets = [{ key: 'mourning', tier: 'major', since: 0, until: null, reason: 'x' }];
  const r6 = Civic.residentAttention(st, c0)?.key;
  st.petitions.list = [{ id: 1, characterId: c0.id, name: c0.name, kind: 'sapling', text: 'x', status: 'open', deadline: st.totalMinutes + 600 }];
  const r5 = Civic.residentAttention(st, c0)?.key;
  c0.needs.hunger = 10;
  const r4 = Civic.residentAttention(st, c0)?.key;
  c0.isInjured = true;
  const r3 = Civic.residentAttention(st, c0)?.key;
  c0.illness = { kind: 'cold', since: 0 };
  const r2 = Civic.residentAttention(st, c0)?.key;
  st.trust.revolt = { rioters: [c0.id], raids: [] };
  const r1 = Civic.residentAttention(st, c0)?.key;
  st.trust.revolt = null;
  st.petitions.list = [];
  for (const c of st.characters) clearChar(c);

  c1.illness = { kind: 'cold', since: 0 };
  c2.isInjured = true;
  drawer.setFilter('all');
  drawer.render(game);
  const totalCount = st.characters.length;
  const expectedAttn = st.characters.filter((x) => Civic.residentAttention(st, x)).length;
  const summaryMatches = q('.resident-summary').textContent.includes(`${expectedAttn} dikkat istiyor`);
  const allRowsVisible = qa('.resident-row:not([hidden])').length === totalCount;
  q('.resident-filter-btn[data-filter="attention"]').click();
  const attnRows = qa('.resident-row:not([hidden])');
  const attnFilterOk = attnRows.length === expectedAttn && attnRows.every((r) => [c1.id, c2.id].includes(Number(r.dataset.id)));
  const filterSaved = localStorage.getItem('lmgame.ui.residentsFilter') === 'attention';
  const freshDrawer = new (drawer.constructor)(game);
  const filterRestored = freshDrawer.filter === 'attention';
  q('.resident-filter-btn[data-filter="all"]').click();

  // Nüfus çipi çekmeceyi açıp kapatır
  const civicShown = () => !q('.civic-window').hidden;
  const wasShown = civicShown();
  q('.hud-pop').click();
  const toggled1 = civicShown() !== wasShown;
  q('.hud-pop').click();
  const toggled2 = civicShown() === wasShown && q('.civic-card.is-selected')?.dataset.section === 'residents';
  q('.civic-window .modal-close')?.click();
  game.render(0);

  const filterTops = qa('.resident-filter-btn').map((b) => Math.round(b.getBoundingClientRect().top));
  const filterSameRow = filterTops.length === 3 && Math.max(...filterTops) - Math.min(...filterTops) <= 2;
  const moodEls = qa('.resident-row .resident-mood');
  const moodHiddenDom = moodEls.length === totalCount && moodEls.every((m) => getComputedStyle(m).display === 'none' && /(is-ok|is-warn|is-bad)/.test(m.className));

  c1.illness = null;
  c2.isInjured = false;
  check('residentAttention öncelik sırası, özet sayısı, Dikkat süzgeci/tercih, tek satır süzgeç, gizli ruh şeridi ve nüfus çipi',
    [r1, r2, r3, r4, r5, r6].join() === 'rioter,ill,injured,need,petition,mourning' && summaryMatches && allRowsVisible && attnFilterOk && filterSaved && filterRestored && toggled1 && toggled2 && filterSameRow && moodHiddenDom,
    `${[r1, r2, r3, r4, r5, r6].join()} | sum=${summaryMatches} all=${allRowsVisible} attn=${attnFilterOk} saved=${filterSaved}/${filterRestored} pop=${toggled1}/${toggled2} row=${filterSameRow} mood=${moodHiddenDom}`);

  // 8. Kayıt temiz: SAVE_VERSION 43 (42.0), yeni alan yok, kaydet -> yükle state korunur
  const beforeSave = JSON.stringify(st.toJSON());
  game.events.emit('ui:save');
  const raw = JSON.parse(localStorage.getItem('lmgame.save.v2'));
  game.events.emit('ui:load');
  const afterLoad = JSON.stringify(game.state.toJSON());
  check('kayıt temiz: SAVE_VERSION 43 (42.0), kayda yeni alan eklenmedi ve kaydet → yükle tutarlı',
    raw.version === 43 && CONFIG.SAVE_VERSION === 43 && JSON.stringify(Object.keys(game.state)) === keysAtStart && beforeSave === afterLoad);

  return out;
});
results.push(...out1);

// ---- C. Gerçek N ve Esc tuşları
await page.keyboard.press('KeyN');
await page.evaluate(() => sim.step(2));
const openByN = await page.evaluate(() => !document.querySelector('.civic-window').hidden);
await page.keyboard.press('KeyN');
await page.evaluate(() => sim.step(2));
const closeByN = await page.evaluate(() => document.querySelector('.civic-window').hidden);
await page.keyboard.press('KeyN');
await page.evaluate(() => sim.step(2));
const openAgain = await page.evaluate(() => !document.querySelector('.civic-window').hidden);
await page.keyboard.press('Escape');
await page.evaluate(() => sim.step(2));
const closeByEsc = await page.evaluate(() => document.querySelector('.civic-window').hidden);
results.push({
  name: 'klavye: N tuşu pencereyi açıp kapatır, Esc kapatır',
  ok: openByN && closeByN && openAgain && closeByEsc,
  detail: `${openByN} ${closeByN} ${openAgain} ${closeByEsc}`,
});

// ---- D. Pencere düzeni (37.1 / 46.1 / 47.2): 7 kart tek satır, 700 px altı 2 sütun (altta tek kart kalabilir) ve sabit 620 px değil
await page.setViewportSize({ width: 1280, height: 800 });
await page.evaluate(() => {
  game.events.emit('ui:openCivic', { section: 'pulse' });
  game.render(0);
});
const wideLayout = await page.evaluate(() => {
  const win = document.querySelector('.civic-window');
  const cards = [...document.querySelectorAll('.civic-card')].filter((e) => !e.hidden);
  const tops = cards.map((e) => Math.round(e.getBoundingClientRect().top));
  const h = Math.round(win.getBoundingClientRect().height);
  return {
    singleRow: cards.length === 7 && Math.max(...tops) - Math.min(...tops) <= 2,
    notFixed620: h > 0 && h !== 620,
    tops,
    height: h,
  };
});
await page.setViewportSize({ width: 390, height: 844 });
await page.evaluate(() => game.render(0));
const narrowLayout = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.civic-card')].filter((e) => !e.hidden);
  const tops = cards.map((e) => Math.round(e.getBoundingClientRect().top));
  return {
    grid2x2: cards.length === 7 && Math.abs(tops[0] - tops[1]) <= 2 && Math.abs(tops[2] - tops[3]) <= 2 && Math.abs(tops[4] - tops[5]) <= 2 && tops[2] > tops[0] + 10 && tops[4] > tops[2] + 10,
    tops,
  };
});
await page.setViewportSize({ width: 1280, height: 800 });
results.push({
  name: 'pencere düzeni: 7 kart tek satır, 700 px altında 2 sütun (altta tek kart kalabilir), yükseklik içeriğe göre (620 px sabit değil)',
  ok: wideLayout.singleRow && wideLayout.notFixed620 && narrowLayout.grid2x2,
  detail: `${JSON.stringify(wideLayout)} | ${JSON.stringify(narrowLayout)}`,
});

const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
