// Aşama 49 (Bölüm 1, 2) testi: üst çubuk 1024-1920 arasında en kötü içerikle çakışmaz ve tıklanır, yazı tipleri depodan gelir,
// düğmeler Arial / siyaha düşmez, canvas yazı ölçümü, Mallar "Kilitli", inşa menüsü "Elde" satırı, yüzde yazımı, sekme başlığı.
// Kullanım: node tools/sim/tests/49.0-hud-fonts.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 49.0
import { openGame, createChecks, BASE_URL } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { check, report } = createChecks();
const WIDTHS = [1024, 1240, 1280, 1366, 1440, 1536, 1920];

// ---- a) üst çubuk: en kötü durum içeriği
await page.evaluate(() => {
  const st = game.state;
  st.townName = 'Büyükçamlıca Gümüşpınarı'; // 24 harf
  st.town.tier = 4; // "Şehri"
  st.resources.gold = 88888;
  st.resources.food = 8888;
  st.time.paused = true;
  // Gerçek nüfus / nabız / itibar yerine en uzun metinler: her çizimden sonra yeniden yazılır, sonra çubuk bir kez daha sığdırılır
  window.worstCase = () => {
    const set = (sel, text) => { const e = document.querySelector(sel); if (e && e.textContent !== text) e.textContent = text; };
    set('.hud-season', 'Sonbahar 28/28');
    set('.hud-day', 'Gün 888');
    set('.welfare-value', '%100');
    set('.hud-pulse .pulse-name', 'Homurdanıyor');
    set('.hud-renown .renown-value', '%100');
    const pop = document.querySelector('.hud-population');
    pop.firstChild.nodeValue = '128/140';
    set('.hud-venerable', ' (+3 Saygın)');
  };
});
const measure = async (width) => {
  await page.setViewportSize({ width, height: 800 });
  await page.waitForTimeout(550); // refah / unvan yarım saniyede bir yenilenir
  return page.evaluate(async () => {
    game.render(0);
    worstCase();
    game.ui?.components?.find((c) => c.fit)?.fit.update();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const bar = document.querySelector('.hud.topbar');
    const items = [...bar.querySelectorAll('.hud-town-name, .hud-tier, .hud-season-chip, .hud-clock-chip, .hud-speed .hud-btn, .hud-mute, .goods-toggle, .hud-zone-res .resource, .hud-welfare, .hud-pulse, .hud-renown, .hud-pop')]
      .map((e) => ({ e, name: [...e.classList].slice(-2).join('.') + (e.dataset.speed ?? e.dataset.resource ?? ''), r: e.getBoundingClientRect() }));
    const problems = [];
    const b = bar.getBoundingClientRect();
    for (const { e, name, r } of items) {
      if (!(r.width > 0)) problems.push(`${name} görünmüyor`);
      if (r.left < b.left || r.right > b.right || r.top < b.top || r.bottom > b.bottom) problems.push(`${name} çubuktan taşıyor`);
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!hit || !(e === hit || e.contains(hit))) problems.push(`${name} ortasından tıklanamıyor (üstte: ${hit?.className ?? '-'})`);
    }
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const [p, q] = [items[i].r, items[j].r];
      if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 0.5 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 0.5) problems.push(`${items[i].name} ~ ${items[j].name}`);
    }
    return { problems, count: items.length, height: Math.round(b.height), labels: bar.querySelector('.hud-chip-label').getBoundingClientRect().width > 0 };
  });
};
for (const width of WIDTHS) {
  const m = await measure(width);
  check(`a) ${width} px: üst çubukta çakışma yok, ${m.count} öğenin hepsi tıklanır`, m.count === 16 && !m.problems.length && m.height <= 80, `yükseklik ${m.height}, etiket ${m.labels ? 'var' : 'yok'}${m.problems.length ? `; ${m.problems.slice(0, 6).join('; ')}` : ''}`);
}

// ---- c) düğmeler: yazı tipi ve karşıtlık (oyun ekranı + pencereler + kartlar)
await page.setViewportSize({ width: 1366, height: 768 });
const buttons = await page.evaluate(async () => {
  const hud = game.ui.components.find((c) => c.moreButton);
  hud.buffs.hidden = false;
  hud.moreButton.hidden = false;
  hud.buffs.append(hud.moreWrap);
  const bad = new Set();
  let count = 0;
  const scan = () => {
    for (const b of document.querySelectorAll('#ui-layer button, #ui-layer input, #ui-layer select')) {
      if (b.offsetParent === null) continue;
      count++;
      if (!/Jersey 15/.test(getComputedStyle(b).fontFamily)) bad.add(`${b.className}: ${getComputedStyle(b).fontFamily}`);
      if (b.tagName === 'BUTTON' && getComputedStyle(b).backgroundColor === 'rgb(239, 239, 239)') bad.add(`${b.className}: tarayıcı grisi zemin`);
    }
  };
  scan();
  const lum = (c) => {
    const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const cs = getComputedStyle(hud.moreButton);
  const [a, b] = [lum(cs.color), lum(cs.backgroundColor)];
  const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  for (const s of ['welfare', 'residents', 'hall', 'security']) { game.events.emit('ui:openCivic', { section: s }); scan(); }
  game.events.emit('ui:openGoods', { resource: 'wood' });
  scan();
  for (const e of ['Stats', 'Settings', 'Goals', 'Journal']) { game.events.emit(`ui:toggle${e}`); scan(); game.events.emit(`ui:toggle${e}`); }
  game.events.emit('ui:selectCharacter', game.state.characters[0].id);
  game.render(0);
  scan();
  for (const tab of document.querySelectorAll('.card-tabs button')) { tab.click(); game.render(0); scan(); }
  sim.give({ wood: 999, stone: 999, food: 999, gold: 9999, iron: 99 });
  const hall = sim.place('townHall');
  if (hall) { game.events.emit('ui:selectBuilding', hall.id); game.render(0); scan(); }
  game.events.emit('ui:selectBuilding', null);
  return { bad: [...bad], count, contrast, hall: Boolean(hall) };
});
check('c) görünür düğmeler ve kutular Arial değil, oyunun yazı tipiyle', buttons.count > 60 && buttons.hall && !buttons.bad.length, `${buttons.count} öğe; ${buttons.bad.slice(0, 5).join(' | ')}`);
check('c) "Olaylar" düğmesinin yazı / zemin karşıtlığı en az 4,5', buttons.contrast >= 4.5, buttons.contrast.toFixed(1));

// ---- Mallar: "Kilitli" ada binmez; İnşa menüsü: "Elde" satırı; Arşiv: "%74"
const rest = await page.evaluate(async () => {
  const goodsBad = [];
  game.state.town.tier = 1; // Mezra: malların çoğu kilitli
  game.events.emit('ui:openGoods', { resource: 'wood' });
  game.render(0);
  const textRect = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const locks = [...document.querySelectorAll('.goods-card-lock')];
  for (const l of locks) {
    const card = l.closest('.goods-card');
    const a = textRect(l);
    for (const o of card.querySelectorAll('.goods-card-name, .goods-card-amount')) {
      const b = textRect(o);
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5) goodsBad.push(o.textContent);
      if (o.scrollWidth > o.clientWidth + 1) goodsBad.push(`kesik: ${o.textContent}`);
    }
  }
  game.events.emit('ui:toggleGoods');
  game.events.emit('ui:toggleStats');
  game.render(0);
  const percents = [...document.querySelectorAll('.archive-value')].map((e) => e.textContent).filter((t) => t.includes('%'));
  game.events.emit('ui:toggleStats');

  sim.give({ wood: 638, stone: 3 });
  const item = document.querySelector('.build-item[data-type="workshop"]'); // 25 odun, 20 taş
  game.events.emit('ui:setTool', { tool: 'build' });
  item.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  game.render(0);
  const read = (root) => Object.fromEntries([...document.querySelectorAll(`${root} .build-stock-item`)].map((e) => [e.dataset.resource, `${e.textContent}${e.classList.contains('is-missing') ? '!' : ''}`]));
  const list = read('.build-items');
  game.events.emit('ui:setTool', { tool: 'build', buildType: 'workshop' });
  game.render(0);
  const strip = document.querySelector('.build-strip').hidden ? null : read('.build-strip');
  game.events.emit('ui:setTool', { tool: 'select' });
  return { goodsBad, locks: locks.length, percents, list, strip };
});
check('Mallar: "Kilitli" yazısı mal adının ve miktarın üstüne binmez', rest.locks > 5 && !rest.goodsBad.length, `${rest.locks} kilitli; ${rest.goodsBad.join(', ')}`);
check('Kasaba Arşivi yüzdeleri Türkçe yazılır (%74)', rest.percents.length >= 1 && rest.percents.every((t) => /^%\d+$/.test(t)), rest.percents.join(' '));
check('inşa menüsü eldeki odun ve taşı gösterir, yetmeyeni işaretler (liste ve şerit)', [rest.list, rest.strip].every((x) => x?.wood === '638' && x?.stone === '3!'), JSON.stringify([rest.list, rest.strip]));

// ---- b) yazı tipleri depodan; canvas ölçümü (yeni sayfa: bütün istekler izlenir)
const p2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const requests = [];
p2.on('request', (r) => requests.push(r.url()));
p2.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
await p2.goto(`${BASE_URL}/?seed=6&life=6`);
await p2.waitForFunction(() => window.game?.scenes?.current?.world);
const fonts = await p2.evaluate(async () => {
  await document.fonts.load("16px 'Jersey 15'", 'A5ığ').catch(() => null);
  await document.fonts.ready;
  const loaded = [...document.fonts].filter((f) => /Jersey 15/.test(f.family) && f.status === 'loaded').length;
  const ctx = document.createElement('canvas').getContext('2d');
  const { canvasFont, canvasFontVersion } = await import('/src/rendering/CanvasFont.js').catch(() => ({ canvasFont: (px) => `${px}px monospace`, canvasFontVersion: () => 0 }));
  ctx.font = canvasFont(12);
  const width = (t) => ctx.measureText(t).width;
  const distinct = ['ı', 'I', 'i', 'İ', 'ş', 'Ş', 'ğ', 'Ğ', 'ç', 'Ç', 'ö', 'Ö', 'ü', 'Ü'].every((ch) => document.fonts.check("16px 'Jersey 15'", ch) && width(ch) > 0);
  // Yazı tipi yüklenmeden (yedek yazı tipiyle) ölçülmüş söz, sürüm değişince yeniden ölçülür
  const { drawSpeechBubbles } = await import('/src/rendering/SpeechBubbles.js');
  const speech = { text: 'Şöyle ığıl ığıl bir gün, İnci!', at: 0, duration: 5, remaining: 5, width: 40, widthText: 'Şöyle ığıl ığıl bir gün, İnci!', widthFont: canvasFontVersion() - 1 };
  drawSpeechBubbles({ ctx }, { x: 0, y: 0, zoom: 1 }, [{ id: 1, x: 50, y: 50, spriteHeight: 20, visible: true, speech }]);
  return { loaded, distinct, bubble: speech.width, text: Math.ceil(width(speech.text)), title: document.title, body: getComputedStyle(document.querySelector('#ui-layer')).fontFamily, lang: document.documentElement.lang };
});
const outside = requests.filter((u) => !u.startsWith(BASE_URL) && !/^(data|blob):/.test(u));
check('b) hiçbir istek Google yazı tiplerine ya da başka bir siteye gitmez', requests.length > 50 && !outside.length, `${requests.length} istek; ${outside.slice(0, 3).join(' ')}`);
check('b) Jersey 15 (latin ve latin-ext) depodan yüklenir ve gövde yazısıdır', fonts.loaded === 2 && fonts.body.startsWith('"Jersey 15"') && fonts.distinct && fonts.lang === 'tr', JSON.stringify(fonts));
check('canvas: konuşma balonu yazı tipi yüklenince yeniden ölçülür, yazı balondan taşmaz', fonts.bubble >= fonts.text + 8, `balon ${fonts.bubble}, yazı ${fonts.text}`);
check('tarayıcı sekmesinin başlığı "Pikselköy"', fonts.title === 'Pikselköy', fonts.title);

const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
