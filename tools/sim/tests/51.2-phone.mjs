// Aşama 51 (Bölüm 0) testi: büyük kasabayla (fikstür save-v42: Gün 71, 31 sakin, 8+ olay) iki telefon boyutu ve masaüstü.
// Kullanım: node tools/sim/tests/51.2-phone.mjs [--verbose]
import fs from 'fs';
import { createChecks, BASE_URL } from '../lib.mjs';
import { launch, rest, until } from '../touch.mjs';

const { check, report } = createChecks();
const errors = [];
const save = fs.readFileSync(new URL('../fixtures/save-v42.json', import.meta.url), 'utf8');
const browser = await launch();
const J = JSON.stringify;

/** Kaydı sayfanın deposuna koyar, "Kaldığın Yerden Devam Et" ile açar; oyun duraklar. */
const resume = async (page) => {
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('lmgame.save.v2', s); }, save);
};
const openBig = async (page, tapResume) => {
  await page.goto(`${BASE_URL}/`);
  await tapResume(page.getByText('Kaldığın Yerden Devam Et').first());
  await page.waitForFunction(() => game?.scenes?.current?.world && !document.querySelector('#ui-layer').classList.contains('is-title') && game.state.characters.length > 25, null, { timeout: 30000 });
  await page.evaluate(() => { game.state.time.paused = true; });
  await rest(page, 900);
};
const box = (page, q) => page.evaluate((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r?.width ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; }, q);
const cross = (a, b) => Boolean(a && b && Math.min(a.r, b.r) > Math.max(a.l, b.l) && Math.min(a.b, b.b) > Math.max(a.t, b.t));

const phone = async (viewport) => {
  const name = `${viewport.width}x${viewport.height}`;
  const portrait = viewport.width < 620;
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
  const seeded = await context.newPage();
  await seeded.goto(`${BASE_URL}/styles/fonts.css`); // oyunsuz sayfa: kayıt oyun açılmadan depoya girer
  await resume(seeded);
  await seeded.close();
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
  await openBig(page, (b) => b.tap());
  const cdp = await context.newCDPSession(page);
  const tap = async (p) => {
    const at = Date.now() / 1000; // olayın kendi saati: yük altında da 50 ms'lik dokunuş
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', timestamp: at, touchPoints: [p] });
    await page.waitForTimeout(50);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', timestamp: at + 0.05, touchPoints: [] });
    await rest(page, 200);
  };
  const mid = (b) => ({ x: (b.l + b.r) / 2, y: (b.t + b.b) / 2 });

  // Kaplama: üst çubuk en çok üç satır, en çok iki önemli çip
  const top = await box(page, '.hud.topbar');
  const chips = await box(page, '.hud-buffs');
  const seen = await page.evaluate(() => [...document.querySelectorAll('.hud-buffs > .buff-chip')].map((c) => c.textContent));
  const share = chips.b / viewport.height;
  check(`${name}: en çok iki önemli çip ve "Olaylar"`, seen.length === 2 && await page.evaluate(() => Boolean(document.querySelector('.is-more').offsetParent)), J(seen));
  if (portrait) {
    check(`${name}: üst çubuk en çok üç satır`, top.b - top.t <= 150, `${top.b - top.t} px`);
    check(`${name}: üst çubuk ve çipler ekranın en çok %38'i`, share <= 0.38, `%${(share * 100).toFixed(1)}`);
  } else check(`${name}: çipler tek satır`, chips.b - chips.t <= 42, `${chips.b - chips.t} px`);

  // En uzun metinler ve dolu değerlerle de taşmaz
  await page.evaluate(() => {
    game.state.townName = 'Büyükçamlıca Gümüşpınarı';
    game.state.resources.gold = 88888;
    document.querySelectorAll('.hud-buffs > .buff-chip').forEach((c) => { c.lastChild.textContent = 'Ferman · Kraliyet Tersanesi İçin Kereste ve Taş · 2 gün 23 saat'; });
  });
  await rest(page, 700);
  const long = [await box(page, '.hud.topbar'), await box(page, '.hud-buffs'), await box(page, '.is-more')];
  check(`${name}: uzun ad, uzun çip ve büyük hazineyle de yer aynı`, long[0].b <= top.b + 1 && long[1].b <= chips.b + 1 && long[2].r <= viewport.width, J(long.map((b) => [Math.round(b.r), Math.round(b.b)])));

  // Hiçbir olay ulaşılmaz değil: liste açılır, kayar, sonuncusuna dokunulur
  const total = await page.evaluate(() => game.ui.components.find((c) => c.chipList)?.chipList.length);
  await tap(mid(await box(page, '.is-more')));
  const list = await page.evaluate(() => {
    const l = document.querySelector('.hud-more-list');
    const r = l.getBoundingClientRect();
    l.scrollTop = 9999;
    const last = l.lastElementChild.getBoundingClientRect();
    const hit = document.elementFromPoint(last.left + last.width / 2, last.top + last.height / 2);
    return { n: l.children.length, box: [r.left, r.top, r.right, r.bottom].map(Math.round), by: hit?.className, inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, hit: l.lastElementChild.contains(hit) };
  });
  check(`${name}: öteki olayların hepsi listede, sonuncusuna da dokunulur`, list.n === total - 2 && total >= 8 && list.inside && list.hit, J({ ...list, total }));
  await tap(mid(await box(page, '.is-more')));

  // Bildirimler rehber kartının üstüne gelmez; "Anladım" gerçekten çalışır
  await page.evaluate(() => { for (const t of ['Yiyecek deposu doldu! Kiler ya da Ürün Silosu kurarak kapasiteyi artırabilirsin.', 'Taş deposu doldu! Kiler kurarak kapasiteyi artırabilirsin.']) game.events.emit('toast', { text: t, tone: 'warn', icon: 'food' }); });
  await rest(page, 400);
  const guide = await box(page, '.guide-card');
  const toasts = await box(page, '.toasts');
  check(`${name}: rehber kartı görünür; dock'a, çiplere ve bildirimlere değmez`, guide && toasts && !cross(guide, toasts) && !cross(guide, await box(page, '.dock.build-bar')) && !cross(guide, await box(page, '.hud-buffs')), J({ guide, toasts }));
  if (!portrait) {
    await page.evaluate(() => game.events.emit('ui:selectCharacter', game.state.characters[0].id));
    await rest(page, 400);
    const card = await box(page, '.ui-cards > .panel:not([hidden])');
    const g2 = await box(page, '.guide-card');
    check(`${name}: sakin kartı açıkken de rehber, kart ve bildirim ayrı durur`, g2 && card && !cross(g2, card) && !cross(g2, await box(page, '.toasts')) && !cross(card, await box(page, '.toasts')), J({ g2, card }));
    await page.evaluate(() => game.events.emit('ui:selectCharacter', null));
    await rest(page, 300);
  }
  const step = await page.evaluate(() => document.querySelector('.guide-card').dataset.step);
  await tap(mid(await box(page, '.guide-ok')));
  await until(page, (step) => { const g = document.querySelector('.guide-card'); return g.hidden || g.dataset.step !== step; }, step);
  const after = await page.evaluate(() => { const g = document.querySelector('.guide-card'); return g.hidden ? '' : g.dataset.step; });
  check(`${name}: "Anladım" düğmesine dokunulur ve kart kapanır`, step && after !== step, J([step, after]));

  // Uzun basınca "Dokun:"
  const p = mid(await box(page, '.is-more'));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
  await until(page, () => !document.querySelector('.hover-tip').hidden);
  const tip = await page.evaluate(() => document.querySelector('.hover-tip').textContent);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  check(`${name}: ipucunda "Dokun:" yazar`, tip.includes('Dokun: ') && !/tıkla/i.test(tip), tip.slice(0, 160));
  await context.close();
};

const desktop = async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const seeded = await context.newPage();
  await seeded.goto(`${BASE_URL}/styles/fonts.css`);
  await resume(seeded);
  await seeded.close();
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
  await openBig(page, (b) => b.click());
  const d = await page.evaluate(() => ({
    chips: document.querySelectorAll('.hud-buffs > .buff-chip').length,
    pop: Boolean(document.querySelector('.hud-zone-res > .hud-pop:last-child')),
    mute: Boolean(document.querySelector('.hud-zone-time > .hud-mute:last-child')),
    tip: document.querySelector('.is-more').title,
  }));
  check('masaüstü: dört çip, sakin sayısı ve ses düğmesi yerinde, ipucu "Tıkla:"', d.chips === 4 && d.pop && d.mute && d.tip.includes('Tıkla: '), J(d));
  await context.close();
};

const parts = [() => phone({ width: 750, height: 342 }), () => phone({ width: 390, height: 664 }), desktop];
for (const r of await Promise.allSettled(parts.map((p) => p()))) if (r.status === 'rejected') check('bölüm sonuna dek koştu', false, String(r.reason?.stack ?? r.reason).slice(0, 400));
const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
