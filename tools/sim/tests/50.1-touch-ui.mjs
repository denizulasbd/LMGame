// Aşama 50 (Bölüm 0 ve 2) testi: bildirim / kart ve hikâye / çip boşlukları, 40 px dokunma alanları, uzun basınca ipucu, cihaza göre metin,
// çentik payı, telefon yatayda kapanabilen pencereler.  Kullanım: node tools/sim/tests/50.1-touch-ui.mjs [--verbose]
import { createChecks, openGame } from '../lib.mjs';
import { launch, openTouch, rest, until, SIZES } from '../touch.mjs';

const { check, report } = createChecks();
const errors = [];
const browser = await launch();
const J = JSON.stringify;
const name = (v) => `${v.width}x${v.height}`;

/** Görünen ve dokunulabilir öğelerden 40 pikselden küçük olanlar. */
const small = (page) => page.evaluate(() => {
  const out = new Set();
  let n = 0;
  for (const e of document.querySelectorAll('#ui-layer button, #ui-layer select, .hud.topbar .resource')) {
    const r = e.getBoundingClientRect();
    if (!r.width || getComputedStyle(e).visibility === 'hidden') continue;
    n++;
    if (r.width < 39.5 || r.height < 39.5) out.add(`${e.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return { n, bad: [...out] };
});

const device = async (viewport) => {
  const { context, page, errors: errs, touch } = await openTouch(browser, { viewport });
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const emit = async (event, arg) => { await ev(([e, a]) => game.events.emit(e, a), [event, arg]); await rest(page, 120); };
  await ev(() => { game.state.time.paused = true; });
  await rest(page, 700);

  // Rehber cihaza göre
  const rows = await ev(() => Math.round(document.querySelector('.hud.topbar').getBoundingClientRect().height));
  check(`${name(viewport)}: duraklatılmışken de üst çubuk en çok ${viewport.width < 620 ? 3 : 2} satır`, rows <= (viewport.width < 620 ? 150 : 106), `${rows} px`);
  const guide = await ev(() => document.querySelector('.guide-text').textContent);
  check(`${name(viewport)}: rehber parmağı anlatır`, guide === 'Haritayı parmağınla sürükle, iki parmakla yakınlaştır.', guide);
  check(`${name(viewport)}: kısayol harfleri gizli`, await ev(() => [...document.querySelectorAll('.dock kbd')].every((k) => !k.offsetParent)));

  // Dokunma alanları ve ekrana sığma: oyun, kartlar, inşa listesi, pencereler
  const bad = new Set();
  let count = 0;
  const scan = async (where) => { const r = await small(page); count += r.n; r.bad.forEach((b) => bad.add(`${where}: ${b}`)); };
  await scan('oyun');
  await emit('ui:setTool', { tool: 'build' });
  await scan('inşa');
  await emit('ui:setTool', { tool: 'build', buildType: 'cabin' });
  await scan('kur');
  await emit('ui:setTool', { tool: 'select' });
  await emit('ui:selectCharacter', await ev(() => game.state.characters[0].id));
  await scan('sakin');
  const cover = await ev(() => {
    const box = (q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r?.width ? r : null; };
    const [card, guide] = [box('.ui-cards > .panel:not([hidden])'), box('.guide-card')];
    if (!guide) return 0;
    const w = Math.min(card.right, guide.right) - Math.max(card.left, guide.left);
    const h = Math.min(card.bottom, guide.bottom) - Math.max(card.top, guide.top);
    return w > 0 && h > 0 ? w * h : 0;
  });
  check(`${name(viewport)}: açık kart ile rehber birbirini örtmez`, cover === 0, String(cover));
  await emit('ui:selectCharacter', null);
  await emit('ui:selectBuilding', await ev(() => game.state.buildings.find((b) => b.type === 'cabin').id));
  await scan('yapı');
  await emit('ui:selectBuilding', null);

  const stuck = [];
  for (const id of ['Settings', 'Goals', 'Journal', 'Stats', 'Goods', 'Civic']) {
    await emit(`ui:toggle${id}`);
    await ev(() => Promise.all(document.querySelector('.modal-window:not([hidden])').getAnimations().map((a) => a.finished))); // açılış canlandırması bitsin
    await scan(id);
    const close = await ev(() => {
      const w = [...document.querySelectorAll('.modal-window')].find((x) => !x.hidden);
      const r = w?.querySelector('.modal-close')?.getBoundingClientRect();
      return r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.classList.contains('modal-close') ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
    });
    if (close) await touch.tap(close.x, close.y);
    if (!close || (await ev(() => document.querySelector('#ui-layer').classList.contains('has-modal')))) {
      stuck.push(id);
      await ev(() => game.ui.modals.closeCurrent());
    }
  }
  check(`${name(viewport)}: bütün pencereler ✕ ile parmakla kapanır`, !stuck.length, stuck.join(' '));
  check(`${name(viewport)}: dokunma alanları en az 40x40`, count > 60 && !bad.size, `${count} öğe; ${[...bad].slice(0, 6).join(' | ')}`);

  // Çentik payı: dock ve üst çubuk güvenli alanda, pencereler ve ipuçları da
  await ev(() => { const s = document.documentElement.style; s.setProperty('--safe-top', '30px'); s.setProperty('--safe-bottom', '21px'); s.setProperty('--safe-left', '40px'); s.setProperty('--safe-right', '40px'); });
  await emit('ui:setTool', { tool: 'build' });
  const safe = await ev(() => {
    const out = [];
    for (const q of ['.hud.topbar', '.dock.build-bar', '.build-items']) {
      const r = document.querySelector(q).getBoundingClientRect();
      if (r.left < 40 || r.top < 30 || r.right > innerWidth - 40 || r.bottom > innerHeight - 21) out.push(`${q} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
    }
    if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) out.push('sayfa taşıyor');
    return out;
  });
  check(`${name(viewport)}: çentik payı bırakılınca dock, üst çubuk ve liste kesilmez`, !safe.length, safe.join(' | '));
  await ev(() => document.documentElement.removeAttribute('style'));
  await emit('ui:setTool', { tool: 'select' });

  // Uzun basma: ipucu çıkar, düğme çalışmaz; kısa dokunuş çalışır
  const center = (q) => ev((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, q);
  for (const [q, tipSel, open] of [['.settings-toggle', '.dock-tip', () => document.querySelector('#ui-layer').classList.contains('has-modal')], ['.hud-welfare', '.hover-tip', () => document.querySelector('#ui-layer').classList.contains('has-modal')]]) {
    const p = await center(q);
    await touch.down(p);
    await until(page, (s) => !document.querySelector(s).hidden, tipSel);
    const shown = await ev((s) => { const t = document.querySelector(s); return t.hidden ? '' : t.textContent; }, tipSel);
    await touch.up();
    await rest(page, 200);
    const after = await ev((s) => document.querySelector(s).hidden, tipSel);
    const ran = await ev(open);
    await touch.tap(p.x, p.y);
    await until(page, open);
    await rest(page, 450); // ipucunun gecikmesi geçsin: kısa dokunuşta çıkmamalı
    const tapped = await ev(open);
    const tipAfterTap = await ev(() => !document.querySelector('.dock-tip').hidden || !document.querySelector('.hover-tip').hidden);
    check(`${name(viewport)}: ${q} uzun basınca ipucu, kalkınca kaybolur, düğme çalışmaz; kısa dokunuş çalışır`, shown.length > 5 && !/\([A-Z]\)| · [A-Z]/.test(shown) && after && !ran && tapped && !tipAfterTap, J([shown.slice(0, 60), after, ran, tapped, tipAfterTap]));
    await ev(() => game.ui.modals.closeCurrent());
  }

  // Bölüm 0: açık kartın adı ve ✕ bildirimle örtülmez
  if (viewport.width < 620) {
    for (const kind of ['sakin', 'yapı']) {
      if (kind === 'sakin') await emit('ui:selectCharacter', await ev(() => game.state.characters[0].id));
      else await emit('ui:selectBuilding', await ev(() => game.state.buildings.find((b) => b.type === 'cabin').id));
      for (const t of ['Bir', 'İki', 'Depo doldu: odun, taş ve yiyecek fazlası boşa gidiyor; bir Kiler kur ya da fazlasını tüccara sat, yoksa emek boşa gider']) await emit('toast', { text: `${t} ${kind}`, tone: 'warn', icon: 'hammer' });
      await rest(page, 300);
      const gap = await ev(() => document.querySelector('.ui-cards > .panel:not([hidden])').getBoundingClientRect().top - Math.max(...[...document.querySelectorAll('.toast')].map((t) => t.getBoundingClientRect().bottom)));
      check(`Bölüm 0: ${name(viewport)} bildirim açık ${kind} kartını örtmez`, gap >= 0, `${gap} px`);
      await emit(kind === 'sakin' ? 'ui:selectCharacter' : 'ui:selectBuilding', null);
    }
  }
  errors.push(...errs);
  await context.close();
};

const desktop = async () => {
  const { browser: b2, page, errors: errs } = await openGame({ seed: 5, viewport: { width: 1240, height: 768 }, stopLoop: false, fps: 20 });
  await page.evaluate(() => {
    const s = game.state;
    s.time.speed = 1;
    s.time.paused = true;
    s.townName = 'Büyükçamlıca Gümüşpınarı';
    s.town.tier = 4;
    s.resources.gold = 88888;
    const [a, b, c] = s.characters;
    s.watched = [a.id, b.id];
    game.events.emit('relationship:married', { a, b });
    game.events.emit('relationship:partnered', { a: b, b: c });
    game.events.emit('ui:setTool', { tool: 'build' });
  });
  await rest(page, 1300);
  const d = await page.evaluate(() => {
    const top = (q) => document.querySelector(q).getBoundingClientRect();
    return { rows: top('.hud.topbar').height, gap: top('.ui-left').top - top('.hud-under').bottom, cards: document.querySelectorAll('.story-card').length, guide: document.querySelector('.guide-text').textContent, touch: document.documentElement.classList.contains('is-touch'), key: Boolean(document.querySelector('.dock kbd').offsetParent), hint: document.querySelector('.title-controls-hint').textContent, list: document.querySelectorAll('.settings-touch-list .settings-key').length, vh: document.querySelector('#game-root').getBoundingClientRect().height };
  });
  check('Bölüm 0: iki satırlı üst çubukta hikâye kartı ile olay çipleri arasında boşluk var', d.rows > 60 && d.cards === 2 && d.gap >= 6, J(d));
  check('masaüstü metinleri ve kısayollar aynı', !d.touch && d.key && d.guide === 'Haritayı WASD ya da sağ tıkla sürükleyerek gez. Tekerlek yakınlaştırır.' && d.hint.startsWith('İpucu: oyunda B ile inşa et'), J([d.guide, d.hint]));
  check('Ayarlar > Kontroller dokunma hareketlerini de anlatır; oyun ekranı doldurur', d.list === 4 && d.vh === 768, J([d.list, d.vh]));
  errors.push(...errs);
  await b2.close();
};

const parts = [...SIZES.map((v) => () => device(v)), desktop];
for (const r of await Promise.allSettled(parts.map((p) => p()))) if (r.status === 'rejected') check('bölüm sonuna dek koştu', false, String(r.reason?.stack ?? r.reason).slice(0, 400));
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
