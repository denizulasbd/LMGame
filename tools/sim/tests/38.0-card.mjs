// Aşama 38.0 testi: Sakin Kartı arayüzü (Özet yerleşimi, 2x2 ihtiyaçlar, rozet kontrastı, Ruh Hali hükmü/doyum/katlanır kişilik, mini başlık).
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
await page.setViewportSize({ width: 1400, height: 1000 });
const { results, report } = createChecks();

const out = await page.evaluate(async () => {
  const { game } = window;
  const { WANT_KEYS, FEAR_KEYS, SATISFACTION } = await import('/src/data/wants.js');
  const { WANT_HELP, FEAR_HELP } = await import('/src/data/cardUi.js');
  const { satisfactionVerdict } = await import('/src/systems/CardInfo.js');
  const { CONFIG } = await import('/src/config.js');
  const { DEEP_TRAITS } = await import('/src/data/evolution.js');
  const { addMoodlet, recomputeMood } = await import('/src/systems/Moodlets.js');

  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const adults = () => game.state.characters.filter((c) => !c.isChild);

  const parseRgb = (str) => {
    const m = str?.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    return m ? [+m[1], +m[2], +m[3]] : null;
  };
  const lum = ([r, g, b]) => {
    const c = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
  };
  const contrast = (fg, bg) => {
    const l1 = lum(fg);
    const l2 = lum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const bgSample = (cs) => {
    const img = cs.backgroundImage;
    if (img && img !== 'none') {
      const m = img.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (m) return [+m[1], +m[2], +m[3]];
    }
    return parseRgb(cs.backgroundColor);
  };

  // Örnek yetişkini Kalfa (gümüş rozet), Kıdemli, derin huy + quirk + 6 moodlet + arzu + korku ile hazırla
  const target = adults()[0];
  const saved = {
    skills: { ...target.skills },
    grandmasterProfession: target.grandmasterProfession,
    lifeStage: target.lifeStage,
    retired: target.retired,
    venerable: target.venerable,
    ageInDays: target.ageInDays,
    deepTraits: [...(target.deepTraits ?? [])],
    quirk: target.quirk,
    moodlets: structuredClone(target.moodlets ?? []),
    wants: structuredClone(target.wants ?? []),
    fears: structuredClone(target.fears ?? []),
    satisfaction: target.satisfaction,
  };

  try {
    target.grandmasterProfession = null;
    target.skills = { masonry: 500 }; // Kalfa (gümüş rozet, SKILL_LEVELS[1].xp = 480)
    target.lifeStage = 'elder';
    target.retired = true;
    target.venerable = false;
    target.deepTraits = (target.traits ?? []).filter((t) => DEEP_TRAITS[t]).slice(0, 1);
    target.quirk = target.quirk ?? 'philosopher';
    target.wants = [{ key: 'craft_masterwork', since: 0, until: game.state.totalMinutes + 1440 }];
    target.fears = [{ key: 'go_hungry', since: 0, until: game.state.totalMinutes + 1440 }];
    target.satisfaction = 12; // crushed: Hayal Kırıklığı

    const keys = ['inspired', 'proud_work', 'flow_state', 'quiet_peace', 'lonely_ache', 'chilled'];
    target.moodlets = [];
    for (const k of keys) addMoodlet(target, k, game.state.totalMinutes);
    recomputeMood(target, game.state.totalMinutes);

    game.events.emit('ui:selectCharacter', target.id);
    const panel = game.ui.components.find((x) => x.setTab);
    panel.setAllTabs(false);
    panel.setTab('summary', false);
    panel.resetCaches();
    panel.render(game);
    game.render(0);
    await frame();

    // 1. Sekme adı "Ruh Hali", anahtarı inner
    const innerBtn = document.querySelector('.card-tab[data-tab="inner"]');
    check('38.0: sekme adı "Ruh Hali" ve data-tab="inner"', innerBtn?.getAttribute('aria-label') === 'Ruh Hali' && innerBtn?.textContent.includes('Ruh Hali'), innerBtn?.textContent);

    // 2. Özet 2x2 ihtiyaç ızgarası + kart yüksekliği <= 460 px + build bar ile çakışmaz
    const needRects = [...document.querySelectorAll('.character-needs .need-row')].map((r) => r.getBoundingClientRect());
    const grid2x2 = needRects.length === 4
      && Math.abs(needRects[0].top - needRects[1].top) <= 2
      && Math.abs(needRects[2].top - needRects[3].top) <= 2
      && needRects[2].top > needRects[0].bottom - 2
      && needRects[1].left > needRects[0].right - 2
      && needRects[3].left > needRects[2].right - 2;
    const panelRect = panel.element.getBoundingClientRect();
    const buildRect = document.querySelector('.build-bar')?.getBoundingClientRect();
    const noBuildOverlap = !buildRect || panelRect.bottom <= buildRect.top + 1 || panelRect.left >= buildRect.right - 1;
    const fitH = panelRect.height <= 460 && panelRect.height < 424 && noBuildOverlap;
    check('38.0: Özet 2x2 ihtiyaç ızgarası, düzeltme sonrası kısalan kart (< 424 px) alt çubuğu kapatmaz', grid2x2 && fitH, `h=${Math.round(panelRect.height)} (önce 424), pb=${Math.round(panelRect.bottom)}, bt=${buildRect ? Math.round(buildRect.top) : '-'}, rows=[${needRects.map((r) => `${Math.round(r.left)}x${Math.round(r.top)}`).join(', ')}]`);

    // Düzeltme 1a & 1b: .desire-strip yan yana (yükseklik < 30 px) ve "Öne Çıkan Arzu ve Korku" başlığı yok
    const strip = panel.element.querySelector('.desire-strip');
    const stripWant = strip?.querySelector('.want-chip')?.getBoundingClientRect();
    const stripFear = strip?.querySelector('.fear-chip')?.getBoundingClientRect();
    const stripOk = stripWant && stripFear
      && Math.abs(stripWant.top - stripFear.top) <= 2
      && stripWant.height < 30
      && stripFear.height < 30
      && stripFear.left > stripWant.right - 1;
    check('38.0: Özet .desire-strip içinde arzu ve korku yan yana (<=2px fark, <30px yükseklik)', stripOk, `want=${stripWant ? `${Math.round(stripWant.left)}x${Math.round(stripWant.top)}(${Math.round(stripWant.height)})` : '-'} fear=${stripFear ? `${Math.round(stripFear.left)}x${Math.round(stripFear.top)}(${Math.round(stripFear.height)})` : '-'}`);
    const hasOldDesireTitle = [...panel.element.querySelectorAll('.relations-title')].some((t) => t.textContent.includes('Öne Çıkan Arzu ve Korku'));
    check('38.0: Özet sekmesinde "Öne Çıkan Arzu ve Korku" başlığı yok', !hasOldDesireTitle);

    // 3. & 4. Rozet/çip kontrast >= 4.5 ve Kalfa (is-silver) koyu metin rengi
    const kalfaEl = document.querySelector('.craft-badge.is-silver');
    const kalfaFg = kalfaEl ? parseRgb(getComputedStyle(kalfaEl).color) : null;
    const kalfaDark = kalfaFg && kalfaFg[0] < 80 && kalfaFg[1] < 60 && kalfaFg[2] < 50;
    const chipSelectors = ['.craft-badge', '.life-stage-badge', '.trait-chip', '.quirk-chip', '.mood-badge'];
    const lowContrast = [];
    for (const sel of chipSelectors) {
      for (const node of document.querySelectorAll(sel)) {
        const cs = getComputedStyle(node);
        if (node.hidden || cs.display === 'none') continue;
        const fg = parseRgb(cs.color);
        const bg = bgSample(cs);
        if (fg && bg) {
          const c = contrast(fg, bg);
          if (c < 4.5) lowContrast.push(`${sel}:${c.toFixed(2)}`);
        }
      }
    }
    check('38.0: Kalfa (gümüş) koyu yazı + rozet ve çip kontrastı >= 4.5', kalfaDark && lowContrast.length === 0, `kalfa=${kalfaFg?.join(',')} low=${lowContrast.join('|')}`);

    // 10a. Özet sekmesinde mini başlık gizli/yok
    check('38.0: Özet sekmesinde .card-mini-head gösterilmez', !document.querySelector('.card-mini-head'));

    // 5. satisfactionVerdict tüm SATISFACTION.tiers kademeleri için gerçek yüzdeleri içerir
    const vCrushed = satisfactionVerdict('Ali', 10);
    const vRestless = satisfactionVerdict('Ali', 30);
    const vContent = satisfactionVerdict('Ali', 50);
    const vFulfilled = satisfactionVerdict('Ali', 75);
    const vRadiant = satisfactionVerdict('Ali', 95);
    const allVerdictsOk = SATISFACTION.tiers.length === 5
      && vCrushed.includes('%5') && vCrushed.includes('%15') && vCrushed.includes('%20')
      && vRestless.includes('%6')
      && vContent.includes('dengede')
      && vFulfilled.includes('%3') && vFulfilled.includes('%8')
      && vRadiant.includes('%5') && vRadiant.includes('%15') && vRadiant.includes('%10');
    check('38.0: satisfactionVerdict her kademe için gerçek yüzde çarpanlarıyla cümle üretir', allVerdictsOk, vCrushed);

    // 6. Tüm arzu ve korkuların boş olmayan yardım metni vardır
    const missingWants = WANT_KEYS.filter((k) => !WANT_HELP[k]?.trim());
    const missingFears = FEAR_KEYS.filter((k) => !FEAR_HELP[k]?.trim());
    check('38.0: tüm WANT_KEYS ve FEAR_KEYS için WANT_HELP / FEAR_HELP tamdır', missingWants.length === 0 && missingFears.length === 0, `wants=${missingWants.join()} fears=${missingFears.join()}`);

    // Ruh Hali sekmesine geç
    localStorage.removeItem('lmgame.card.personalityOpen');
    panel.innerView.moodExpanded = false;
    panel.setTab('inner', false);
    panel.render(game);
    game.render(0);
    await frame();

    // 7. Arzu satırında +N doyum, korku satırında −N doyum + yardım satırı var
    const wantRow = document.querySelector('.want-chip');
    const fearRow = document.querySelector('.fear-chip');
    const deltasOk = wantRow?.querySelector('.want-delta')?.textContent.includes('+20 doyum')
      && fearRow?.querySelector('.want-delta')?.textContent.includes('−8 doyum')
      && wantRow?.querySelector('.want-help')?.textContent.length > 5
      && fearRow?.querySelector('.want-help')?.textContent.length > 5;
    check('38.0: Arzular ve Korkular tek listede +N / −N doyum ve tek satır yardım gösterir', deltasOk, `${wantRow?.textContent} || ${fearRow?.textContent}`);

    // Düzeltme 2c: 24 karakterden uzun arzu adı Ruh Hali'nde kesilmeden en çok 2 satıra sarılır
    const longNameEl = wantRow?.querySelector('.want-name');
    const longCs = longNameEl ? getComputedStyle(longNameEl) : null;
    const longRect = longNameEl?.getBoundingClientRect();
    const lines = longCs && longRect ? Math.round(longRect.height / parseFloat(longCs.lineHeight)) : 0;
    const wrapOk = Boolean(longNameEl)
      && longNameEl.textContent.length > 24
      && longNameEl.scrollHeight <= longNameEl.clientHeight + 1
      && lines >= 1 && lines <= 2;
    check('38.0: Ruh Hali uzun arzu adı (>24 karakter) kesilmeden en çok 2 satıra sarılır', wrapOk, `len=${longNameEl?.textContent.length} lines=${lines} h=${Math.round(longRect?.height ?? 0)} scrollH=${longNameEl?.scrollHeight} clientH=${longNameEl?.clientHeight}`);

    // 8. Kişilik <details class="card-fold"> varsayılan kapalı, DOM'da .axis-row var, tıklanınca açılır
    const fold = document.querySelector('.card-fold');
    const axesInside = fold?.querySelectorAll('.axis-row').length === 4;
    const defaultClosed = fold && fold.open === false && axesInside;
    fold?.querySelector('summary')?.click();
    await frame();
    const openedOnClick = fold?.open === true;
    localStorage.removeItem('lmgame.card.personalityOpen');
    check('38.0: Kişilik bölümü katlanır, varsayılan kapalı, eksenler DOM içinde ve tıklanınca açılır', defaultClosed && openedOnClick, `closed=${defaultClosed} opened=${openedOnClick}`);

    // 9. 6 moodlet varken en çok 4 çip görünür + "+2 daha" düğmesi açar
    const chips4 = document.querySelectorAll('.moodlet-list .moodlet-chip').length;
    const moreBtn = document.querySelector('.mood-more-btn');
    const moreText = moreBtn?.textContent;
    moreBtn?.click();
    game.render(0);
    await frame();
    const chips6 = document.querySelectorAll('.moodlet-list .moodlet-chip').length;
    check('38.0: 6 moodlet varsa en çok 4 çip + "+2 daha" düğmesi çıkar, tıklanınca açılır', chips4 === 4 && !moreBtn?.hidden && moreText === '+2 daha' && chips6 === 6, `4->${chips4}, btn=${moreText}, 6->${chips6}`);

    // 10b. Özet dışı sekmede .card-mini-head görünür
    const miniHead = document.querySelector('.card-mini-head');
    check('38.0: Özet dışı sekmede kompakt .card-mini-head görünür', Boolean(miniHead && miniHead.querySelector('.card-mini-portrait') && miniHead.querySelector('.card-mini-title')?.textContent === target.name && miniHead.querySelector('.card-mini-mood')));

    // SAVE_VERSION 42 korunur
    check('38.0: SAVE_VERSION 42 değişmedi', CONFIG.SAVE_VERSION === 42, `SAVE_VERSION=${CONFIG.SAVE_VERSION}`);
  } finally {
    Object.assign(target, saved);
    recomputeMood(target, game.state.totalMinutes);
    game.events.emit('ui:selectCharacter', null);
    localStorage.removeItem('lmgame.ui.cardTab');
    localStorage.removeItem('lmgame.card.personalityOpen');
  }

  return out;
});

results.push(...out);
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
