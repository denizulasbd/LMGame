// Aşama 52.2 — Yıllık sayfası ve dilek kartları ekranda: üç boyutta (masaüstü fareyle, telefon dikey ve yatay dokunarak) taşmadan açılır,
// yıllar arasında gezilir, dilek seçilir, "Depodan ver" basılır, Hedefler'de tek satır görünür, pencere kapanır.
// Kullanım: node tools/sim/tests/52.2-yearbook-ui.mjs [--verbose] [--shots klasör]   ya da   node tools/sim/gate.mjs --quick --only 52.2
import fs from 'fs';
import { createChecks, parseArgs, capFrames, BASE_URL } from '../lib.mjs';
import { launch, openTouch, frames, rest, until } from '../touch.mjs';

const { check, report } = createChecks();
const { options } = parseArgs();
const save = fs.readFileSync(typeof options.save === 'string' ? options.save : new URL('../fixtures/save-v42.json', import.meta.url), 'utf8');
const errors = [];
const browser = await launch();
const J = JSON.stringify;

/** Büyük kasabayı yükler, iki yıl kapatır (dolu sayfalar) ve oyunu durdurur. */
const prepare = (page) => page.evaluate(async (save) => {
  localStorage.setItem('lmgame.save.v2', save);
  game.events.emit('ui:load');
  const s = game.state;
  const Y = await import('/src/systems/Yearbook.js');
  const W = await import('/src/systems/YearWishes.js');
  s.time.paused = true;
  const sys = game.scenes.current.yearbook;
  const people = s.characters.filter((c) => !c.role);
  for (let i = 0; i < 2; i++) {
    const book = s.yearbook;
    const e0 = Y.yearInfo(s).firstDay + 28;
    book.cur.f = { [people[i].id]: { wed: 1, art: 2, parent: 1 }, [people[i + 2].id]: { rescue: 3, voyage: 2 } };
    book.cur.names = { b: ['Gülümser', 'Abdurrahman', 'Şehrazat'], w: ['Abdurrahman ile Gülümser', 'Şehrazat ile Süleyman'], d: ['Muhittin'] };
    Object.assign(book.cur.n, { in: 11, storm: 2, fam: 1, cold: 2 });
    for (const [k, v] of [['births', 5], ['weddings', 2], ['deaths', 1], ['emigrants', 2], ['buildingsCompleted', 23]]) s.stats[k] = (s.stats[k] ?? 0) + v;
    s.petitions.fulfilled += 9; s.petitions.rejected += 1; s.petitions.expired += 2; s.crisis.fires += 3; s.crisis.raids += 2; s.crisis.repelled += 1; s.masterworks.made += 4;
    if (book.wish?.st === 'open') game.events.emit('ui:chooseWish', { key: book.wish.opts[0].k });
    s.history = Array.from({ length: 60 }, (_, k) => ({ day: e0 - 60 + k, population: 24 + Math.round(k / 6), welfare: Math.round(72 + 18 * Math.sin(k / 5)), children: 0, stock: 1, gold: 1, buildings: 1 }));
    s.time.day = e0;
    s.time.hour = 9;
    sys.turn();
  }
  s.yearbook.wish.opts = ['scarves', 'caravan', 'heard'].map((k, i) => ({ k, n: W.wishAmount(s, k), ...(i !== 1 ? { easy: true } : {}) })); // en uzun kartlar
  s.resources.wool = Math.floor(s.yearbook.wish.opts[0].n / 2);
  sys.onHour(13); // hikâye kartı
}, save);

const layout = (page) => page.evaluate(() => {
  const win = document.querySelector('.archive-panel');
  const r = win.getBoundingClientRect();
  const kids = [...win.querySelectorAll('.yearbook-view *, .archive-tabs *')].filter((n) => n.offsetParent && n.getBoundingClientRect().width);
  const out = kids.filter((n) => { const b = n.getBoundingClientRect(); return b.left < r.left - 0.5 || b.right > r.right + 0.5; }).map((n) => n.className || n.tagName);
  const cut = kids.filter((n) => n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline' && n.tagName !== 'CANVAS' && n.tagName !== 'IMG').map((n) => `${n.className}:${n.textContent.slice(0, 20)}`);
  return { open: !win.hidden, inside: r.left >= 0 && r.right <= innerWidth + 0.5 && r.top >= 0 && r.bottom <= innerHeight + 0.5, wide: win.scrollWidth > win.clientWidth + 1, out, cut, h: Math.round(r.height) };
});
const text = (page, q) => page.evaluate((q) => document.querySelector(q)?.textContent ?? '', q);

const run = async (viewport, touchMode) => {
  const name = `${viewport.width}x${viewport.height}`;
  let page;
  let press;
  let context;
  if (touchMode) {
    const t = await openTouch(browser, { viewport });
    ({ context, page } = t);
    run.pageErrors.push(t.errors);
    press = async (q) => {
      await page.evaluate((q) => document.querySelector(q).scrollIntoView({ block: 'center' }), q);
      await frames(page);
      const b = await page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); const x = r.left + r.width / 2; const y = r.top + r.height / 2; return { x, y, w: r.width, h: r.height, hit: document.querySelector(q).contains(document.elementFromPoint(x, y)) }; }, q);
      if (!b.hit) check(`${name}: "${q}" dokunulabilir`, false, J(b));
      await t.touch.tap(b.x, b.y);
      return b;
    };
  } else {
    context = await browser.newContext({ viewport, deviceScaleFactor: options.shots ? 2 : 1 });
    page = await context.newPage();
    await capFrames(page, 20);
    page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
    await page.goto(`${BASE_URL}/?seed=5&life=5`);
    await page.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 30000 });
    press = async (q) => { await page.click(q); await frames(page); };
  }
  const shot = async (n) => options.shots && page.screenshot({ path: `${options.shots}/${n}-${name}.png` });
  await prepare(page);
  await until(page, () => document.querySelector('.story-card[data-event="yearbook:ready"]') || !document.querySelector('.story-feed').offsetParent);
  await rest(page, 600);
  const card = await page.evaluate(() => { const c = document.querySelector('.story-card[data-event="yearbook:ready"]'); return c && Boolean(c.offsetParent) ? c.textContent : null; });
  await shot('kart');
  if (card) {
    check(`${name}: hikâye kartı görünür`, card.includes('Yıl geride kaldı. Yıllığa bak.') && card.includes('Yıllığı aç'), card);
    await press('.story-card[data-event="yearbook:ready"] .story-action');
  } else {
    check(`${name}: hikâye kartı yalnızca telefonda yer yoksa gizlenir`, touchMode, 'kart yok');
    await page.evaluate(() => game.events.emit('ui:openYearbook'));
  }
  await until(page, () => document.querySelector('.yearbook-page'));
  const one = await layout(page);
  check(`${name}: sayfa taşmadan açılır`, one.open && one.inside && !one.wide && !one.out.length && !one.cut.length, J(one));
  check(`${name}: en çok 6 satır, üç dilek kartı, yılın yüzü ve iki çizgi`, await page.evaluate(() => { const n = (q) => document.querySelectorAll(q).length; return n('.yearbook-lines li') > 3 && n('.yearbook-lines li') <= 6 && n('.wish-cards .wish-card') === 3 && n('.yearbook-face img') === 1 && n('.yearbook-canvas') === 2; }));
  await shot('yillik');
  await page.evaluate(() => document.querySelector('.yearbook-wishes').scrollIntoView({ block: 'end' }));
  await rest(page, 200);
  await shot('dilek');

  const title = () => text(page, '.yearbook-title');
  const t0 = await title();
  const nav = await press('.yearbook-nav');
  const t1 = await title();
  await press('.yearbook-nav:last-child');
  await press('.yearbook-nav:last-child');
  const t2 = await title();
  const lastOff = await page.evaluate(() => document.querySelector('.yearbook-nav:last-child').disabled);
  const now = await layout(page);
  check(`${name}: yıllar arasında gezilir`, t0.includes('6. Yıl') && t1.includes('5. Yıl') && t2.includes('7. Yıl') && lastOff && !now.wide && !now.cut.length, J([t0, t1, t2, now.cut]));
  if (touchMode) check(`${name}: gezinme düğmesi parmağa yeter`, nav.w >= 40 && nav.h >= 40, J(nav));

  await press('.wish-card[data-wish="scarves"] .wish-choose');
  await until(page, () => document.querySelector('.wish-give'));
  const label = await text(page, '.wish-give');
  const before = await page.evaluate(() => ({ wool: game.state.resources.wool, g: game.state.yearbook.wish.g }));
  await press('.wish-give');
  await until(page, () => game.state.yearbook.wish.g > 0);
  await rest(page, 400);
  const after = await page.evaluate(() => ({ wool: game.state.resources.wool, g: game.state.yearbook.wish.g, off: document.querySelector('.wish-give').disabled }));
  check(`${name}: dilek seçilir; düğme ne kadar alacağını önceden yazar ve o kadar alır`, label === `Depodan ver: ${before.wool} yün` && after.g === before.wool && after.wool === 0 && after.off, J({ label, before, after }));
  const active = await layout(page);
  check(`${name}: seçilen dileğin kartı taşmaz`, !active.wide && !active.cut.length && !active.out.length, J(active));
  await press('.archive-panel .modal-close');
  check(`${name}: pencere kapanır`, await page.evaluate(() => document.querySelector('.archive-panel').hidden));

  await page.evaluate(() => game.events.emit('ui:toggleGoals'));
  await until(page, () => document.querySelector('.goal-wish'));
  const goal = await page.evaluate(() => { const g = document.querySelector('.goal-wish'); const r = g.getBoundingClientRect(); return { first: g === document.querySelector('.goal-list').firstElementChild, text: g.textContent, n: document.querySelectorAll('.goal-wish').length, h: r.height, chips: document.querySelector('.hud.topbar').textContent.includes('atkı') }; });
  check(`${name}: Hedefler'in üstünde tek satır, üst çubukta yok`, goal.first && goal.n === 1 && goal.text.startsWith('Yılın dileği: Herkese yün atkı · ') && !goal.chips, J(goal));
  await press('.goal-wish');
  check(`${name}: satır Yıllığı açar`, await page.evaluate(() => !document.querySelector('.archive-panel').hidden && !document.querySelector('.yearbook-view').hidden));
  await context.close();
};
run.pageErrors = [];

await Promise.all([run({ width: 1366, height: 768 }, false), run({ width: 390, height: 664 }, true), run({ width: 750, height: 342 }, true)]);
await browser.close();
const ok = report([...errors, ...run.pageErrors.flat()]);
process.exit(ok ? 0 : 1);
