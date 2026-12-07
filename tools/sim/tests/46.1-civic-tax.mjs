// Aşama 46.1 testleri: Belediye ve Vergi Arayüzü — üst çubuk Altın tıklaması, Halk ve Krallık > Belediye sekmesi,
// Belediye Konağı 3 sekmeli paneli, Süs Havuzu vergi sırası ve kayıt temizliği.
// Kullanım: node tools/sim/tests/46.1-civic-tax.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 46.1
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const { CONFIG } = await import('/src/config.js');
  const { CIVIC_TEXT } = await import('/src/data/civic.js');
  const st = game.state;
  const q = (sel) => document.querySelector(sel);
  const qa = (sel) => [...document.querySelectorAll(sel)];
  const keysAtStart = JSON.stringify(Object.keys(st));

  sim.give({ wood: 999, stone: 999, food: 500, gold: 800, iron: 80, bread: 100 });
  sim.step(30);
  game.render(0);

  // 1. Üst çubuk Altın kutusu ipucu ve tıklaması -> Halk ve Krallık > Belediye sekmesi
  const goldBox = q('.hud .resource[data-resource="gold"]');
  const goldTipOk = Boolean(goldBox) && goldBox.classList.contains('is-treasury') && goldBox.title.includes(CIVIC_TEXT.chips.goldClickTip);
  goldBox?.click();
  game.render(0);
  const civicOpen = () => !q('.civic-window')?.hidden;
  const activeSec = () => q('.civic-card.is-selected')?.dataset.section ?? null;
  const hallCard = q('.civic-card[data-section="hall"]');
  const hallCardOk = civicOpen() && activeSec() === 'hall' && qa('.civic-card').filter((c) => !c.hidden).length === 6 && /Standart · %20/.test(hallCard?.textContent ?? '');
  check('üst çubuk Altın kutusu: ipucu yazar ve tıklayınca Halk ve Krallık > Belediye sekmesini açar (6 kart, Standart · %20)', goldTipOk && hallCardOk, `tip=${goldTipOk} open=${civicOpen()} sec=${activeSec()} meta=${hallCard?.textContent}`);

  // 2. Belediye sekmesinde vergi değiştirme (.civic-tax-btn), Ağır Vergi çift tık onayı ve kilit
  const beforeRate = st.tax.rate;
  const heavyCivic = q('.civic-detail .civic-tax-btn.is-heavy');
  heavyCivic?.click();
  const afterFirstClick = st.tax.rate;
  const armedLabel = q('.civic-detail .civic-tax-btn.is-heavy')?.textContent;
  q('.civic-detail .civic-tax-btn.is-heavy')?.click();
  const afterSecondClick = st.tax.rate;
  const hallMetaHeavy = q('.civic-card[data-section="hall"]')?.textContent ?? '';
  const lowDisabledWhenLocked = q('.civic-detail .civic-tax-btn.is-low')?.disabled === true;
  st.tax.rate = 'standard';
  st.tax.lockedUntil = 0;
  game.ui.components.find((x) => x.modal?.id === 'civic')?.refresh();
  check('Belediye sekmesi: Ağır Vergi ilk tıklamada onay ister, ikinci tıklamada uygular, kilitler ve kartı günceller',
    beforeRate === 'standard' && afterFirstClick === 'standard' && armedLabel === 'Emin misin?' && afterSecondClick === 'heavy' && /Ağır · %45/.test(hallMetaHeavy) && lowDisabledWhenLocked,
    `${afterFirstClick} -> ${armedLabel} -> ${afterSecondClick} meta=${hallMetaHeavy} locked=${lowDisabledWhenLocked}`);

  // 3. Belediye Konağı yokken Kasaba seviyesinde "İnşa et" kısayolu, tamamlanınca ferman/yadigâr/sefer/zil
  st.town.tier = 3;
  game.ui.components.find((x) => x.modal?.id === 'civic')?.refresh();
  const buildBtn = q('.civic-detail .goods-build[data-build="townHall"]');
  const tools = [];
  const offTool = game.events.on('ui:setTool', (p) => tools.push(p));
  buildBtn?.click();
  offTool();
  const buildShortcutOk = !civicOpen() && tools[0]?.tool === 'build' && tools[0]?.buildType === 'townHall';
  game.scenes.current.tools.setTool('select');

  const hall = sim.place('townHall', { instant: true });
  game.events.emit('ui:openCivic', { section: 'hall' });
  game.render(0);
  const civicDecreeBtns = qa('.civic-detail .upgrade-button').filter((b) => b.textContent === 'Fermanı İlan Et');
  const hasRelicShelf = Boolean(q('.civic-detail .relic-shelf'));
  const hasExpedition = qa('.civic-detail button').some((b) => b.textContent === 'Sefere Çıkar');
  const bellBtn = qa('.civic-detail .civic-hall-bell button').find((b) => b.textContent === 'Zili Çal');
  let bellRung = false;
  const offBell = game.events.on('rally:rung', () => { bellRung = true; });
  bellBtn?.click();
  offBell();
  check('Belediye sekmesi: konak yokken İnşa et aracı açar; kurulunca fermanlar, yadigârlar, sefer ve Toplanma Zili çalışır',
    buildShortcutOk && civicDecreeBtns.length >= 1 && hasRelicShelf && hasExpedition && bellRung,
    `build=${buildShortcutOk} decrees=${civicDecreeBtns.length} shelf=${hasRelicShelf} exp=${hasExpedition} bell=${bellRung}`);

  // 4. Halkın Nabzı sekmesindeki "Vergiyi ayarla ▸" Belediye sekmesine geçer; ".civic-hall-btn" konağı seçip ui:scrollToCrown yayar
  game.events.emit('ui:openCivic', { section: 'pulse' });
  q('.civic-detail .civic-tax-jump-btn')?.click();
  const jumpedToHall = civicOpen() && activeSec() === 'hall';
  game.events.emit('ui:openCivic', { section: 'pulse' });
  const emitted = [];
  const offSel = game.events.on('ui:selectBuilding', (id) => emitted.push(['sel', id]));
  const offScr = game.events.on('ui:scrollToCrown', () => emitted.push(['scroll']));
  q('.civic-detail .civic-hall-btn')?.click();
  offSel();
  offScr();
  game.render(0);
  check('Halkın Nabzı: "Vergiyi ayarla" Belediye sekmesine geçer; "Belediye Konağı\'nı aç" konağı seçip Yönetim\'e getirir',
    jumpedToHall && !civicOpen() && emitted.some(([k, v]) => k === 'sel' && v === hall.id) && emitted.some(([k]) => k === 'scroll'),
    `jumped=${jumpedToHall} emitted=${JSON.stringify(emitted)}`);

  // 5. Haritada Belediye Konağı paneli: 3 sekme (.hall-tabs), varsayılan Yönetim'de vergi üstte, Fermanlar & Meydan gizli/görünür
  const hallTabs = qa('.building-panel .hall-tab').map((b) => b.dataset.hallTab);
  const manageTabOk = !q('.building-panel .hall-tabs')?.hidden
    && q('.building-panel .hall-tab.is-active')?.dataset.hallTab === 'manage'
    && !q('.building-panel .building-crown')?.hidden
    && qa('.building-panel .tax-rate-button').length === 4
    && !q('.building-panel .building-trust')?.hidden
    && q('.building-panel .building-decrees:not(.building-crown):not(.building-trust):not(.building-crisis):not(.building-rite):not(.building-feast):not(.building-luxury):not(.building-bell):not(.building-expedition):not(.building-move)')?.hidden
    && q('.building-panel .building-luxury')?.hidden
    && q('.building-panel .building-bell')?.hidden
    && q('.building-panel .building-expedition')?.hidden;
  const crownTop = q('.building-panel .building-crown')?.getBoundingClientRect().top ?? Infinity;
  const trustTop = q('.building-panel .building-trust')?.getBoundingClientRect().top ?? 0;

  q('.building-panel .hall-tab[data-hall-tab="decrees"]')?.click();
  game.render(0);
  const decreesTabOk = q('.building-panel .building-crown')?.hidden && !q('.building-panel .building-luxury')?.hidden && q('.building-panel .building-expedition')?.hidden;

  q('.building-panel .hall-tab[data-hall-tab="square"]')?.click();
  game.render(0);
  const squareTabOk = q('.building-panel .building-crown')?.hidden && q('.building-panel .building-luxury')?.hidden && !q('.building-panel .building-bell')?.hidden && !q('.building-panel .building-expedition')?.hidden;

  game.events.emit('ui:scrollToCrown');
  game.render(0);
  const scrollBackToManageOk = q('.building-panel .hall-tab.is-active')?.dataset.hallTab === 'manage' && !q('.building-panel .building-crown')?.hidden;

  check('Belediye Konağı paneli: 3 sekme (Yönetim, Fermanlar, Meydan), Yönetim varsayılan ve vergi en üstte, ui:scrollToCrown Yönetim\'e döner',
    hallTabs.join() === 'manage,decrees,square' && manageTabOk && crownTop < trustTop && decreesTabOk && squareTabOk && scrollBackToManageOk,
    `tabs=${hallTabs.join()} manage=${manageTabOk} tops=${Math.round(crownTop)}<${Math.round(trustTop)} dec=${decreesTabOk} sq=${squareTabOk} back=${scrollBackToManageOk}`);

  // 6. Süs Havuzu: sekmesiz, İç Vergi ve Öşür bloğu Ziyafet ve Güven'den önce gelir
  const fountain = st.buildings.find((b) => b.functional && b.type === 'fountain') ?? sim.place('fountain', { instant: true });
  game.events.emit('ui:selectBuilding', fountain.id);
  game.render(0);
  const fountainNoTabs = q('.building-panel .hall-tabs')?.hidden === true;
  const children = [...q('.building-panel').children];
  const iCrown = children.indexOf(q('.building-panel .building-crown'));
  const iTrust = children.indexOf(q('.building-panel .building-trust'));
  const iFeast = children.indexOf(q('.building-panel .building-feast'));
  check('Süs Havuzu paneli: sekmesiz kalır ve İç Vergi bölümü Ziyafet ile Güven\'in üstünde yer alır',
    fountainNoTabs && !q('.building-panel .building-crown')?.hidden && iCrown >= 0 && iCrown < iTrust && iCrown < iFeast,
    `noTabs=${fountainNoTabs} idx=${iCrown}/${iTrust}/${iFeast}`);

  // 7. Kayıt temizliği: SAVE_VERSION 43, yeni kayıt alanı yok
  game.events.emit('ui:selectBuilding', null);
  const beforeSave = JSON.stringify(st.toJSON());
  game.events.emit('ui:save');
  const raw = JSON.parse(localStorage.getItem('lmgame.save.v2'));
  game.events.emit('ui:load');
  const afterLoad = JSON.stringify(game.state.toJSON());
  check('kayıt temiz: SAVE_VERSION 43, kayda yeni alan eklenmedi ve kaydet → yükle tutarlı',
    raw.version === 43 && CONFIG.SAVE_VERSION === 43 && JSON.stringify(Object.keys(game.state)) === keysAtStart && beforeSave === afterLoad,
    `v=${raw.version}/${CONFIG.SAVE_VERSION}`);

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
