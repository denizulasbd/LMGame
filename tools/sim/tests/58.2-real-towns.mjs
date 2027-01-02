// Aşama 58.2 testi: dört oyun iki gerçek kasabada (save-v42, save-v42-takvim) mevsim şenliğinde ve panayırda baştan sona: davet, oyun,
// sonuç, haritaya yansıma; dört ekran boyunda (telefon dik / yatay, masaüstü) taşma yok, hedefler en az 44 piksel; atlama tek dokunuş.
// Hızlı kapıda iki oyun (iki kasaba, iki tür); --full hepsini (16 oyun ve her oyunun atlanması) koşar.
// Kullanım: node tools/sim/tests/58.2-real-towns.mjs [--full] [--verbose]
import { createChecks, FULL } from '../lib.mjs';
import { openTownPage } from '../scene53.mjs';
import { openTown } from '../festival-probe.mjs';
import { clickJoin, runUntilOpen, runUntilStar, playBot, inputs, frames, layout, VIEWS } from '../minigame-lib.mjs';

const { results, report } = createChecks();
const all = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

const SEASONS = { flower: 'spring', tug: 'summer', pumpkin: 'autumn', snowball: 'winter' };
const NAMES = { flower: 'çiçek yarışı', tug: 'halat çekme', pumpkin: 'kabak yarışı', snowball: 'kartopu' };
const matrix = [];
for (const town of ['v42', 'v42-takvim']) for (const golden of [false, true]) for (const key of Object.keys(SEASONS)) matrix.push({ town, golden, key });
const quick = new Set(['v42|false|flower', 'v42-takvim|true|tug']);
const runs = FULL ? matrix : matrix.filter((m) => quick.has(`${m.town}|${m.golden}|${m.key}`));

async function sizes(page, resize) {
  const out = [];
  for (const view of VIEWS) {
    await page.setViewportSize({ width: view[0], height: view[1] });
    await page.waitForFunction((w) => window.innerWidth === w, view[0]);
    await page.waitForTimeout(60);
    await frames(page, resize, 100);
    out.push(await layout(page));
  }
  return out;
}

async function one({ town, golden, key }) {
  const o = await openTownPage();
  const { page } = o;
  await openTown(page, town, golden, SEASONS[key]);
  await page.evaluate(() => {
    window.__clock = 100000;
    const m = game.ui.components.find((c) => c.stage && c.bubbles);
    m.clock = () => window.__clock;
    window.__frame = (ms) => { window.__clock += ms; game.ui.render(); };
    for (let i = 0; i < 3; i++) { game.update(1 / 60); game.ui.render(); }
  });
  const r = { town, golden, key, invite: false };
  try {
    await clickJoin(page);
    r.invite = true;
    r.opened = await runUntilOpen(page);
    if (r.opened) {
      r.session = await page.evaluate(() => { const s = game.scenes.current.minigame.session; return { key: s.key, mode: s.mode ?? null }; });
      await frames(page, 2500, 100);
      r.play_layout = await sizes(page, 900);
      await page.setViewportSize({ width: 390, height: 664 });
      await page.waitForFunction(() => window.innerWidth === 390);
      await page.waitForTimeout(60);
      await frames(page, 900, 100);
      Object.assign(r, await playBot(page, r.session.key, 'good', { input: await inputs(page, 'touch') }));
      r.end_layout = await sizes(page, 10);
      await page.locator('.minigame-skip').click();
      r.star = await runUntilStar(page);
      r.after = await page.evaluate((w) => {
        const name = game.state.characters.find((c) => c.id === w)?.name;
        return { name, journal: game.state.journal.slice(-12).map((e) => e.text ?? e).some((t) => t.includes(name)), closed: !game.scenes.current.minigame.session };
      }, r.play?.w ?? -1);
    }
  } catch (e) {
    r.error = String(e).slice(0, 300);
  }
  await page.setViewportSize({ width: 1000, height: 640 });
  await page.waitForFunction(() => window.innerWidth === 1000);
  await o.browser.close();
  all.push(...o.errors);
  return r;
}

/** Atlama: her oyunda tek dokunuş, 1 saniyeden kısa; yarışma kendi kuralıyla biter. */
async function skip(key) {
  const o = await openTownPage();
  const { page } = o;
  await openTown(page, 'v42', false, SEASONS[key]);
  await page.evaluate(() => { for (let i = 0; i < 3; i++) { game.update(1 / 60); game.ui.render(); } });
  await clickJoin(page);
  const opened = await runUntilOpen(page);
  const t0 = Date.now();
  await page.locator('.minigame-skip').click();
  const r = await page.evaluate(() => { game.ui.render(); return { closed: document.querySelector('.minigame-screen').hidden && !game.scenes.current.minigame.session }; });
  const ms = Date.now() - t0;
  const star = await runUntilStar(page);
  const play = await page.evaluate(() => game.state.festivalScene.run.play ?? null);
  await o.browser.close();
  all.push(...o.errors);
  return { key, opened, ms, ...r, star: Boolean(star), play };
}

const queue = [...runs];
const done = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) done.push(await one(queue.shift()));
}));
for (const r of done) {
  const tag = `58.2 ${r.town} ${r.golden ? 'panayır' : 'mevsim şenliği'} ${NAMES[r.key]}`;
  check(`${tag}: davet, oyun, sonuç ve haritaya yansıma`,
    r.invite && r.opened && r.session.key === r.key && r.phase === 'tell' && r.play && r.star?.id === r.play.w && r.after.journal && r.after.closed && !r.error,
    JSON.stringify({ invite: r.invite, opened: r.opened, session: r.session, play: r.play, star: r.star, after: r.after, error: r.error }));
  check(`${tag}: dört ekran boyunda oyunda ve sonuçta taşma yok, hedefler en az 44 piksel`,
    r.play_layout?.every((l) => l.ok) && r.end_layout?.every((l) => l.ok),
    JSON.stringify([r.play_layout, r.end_layout].map((list) => list?.filter((l) => !l.ok).slice(0, 2))));
}
for (const key of FULL ? Object.keys(SEASONS) : []) { // atlama penceresi ortaktır; 58.0 her koşuda sınar
  const r = await skip(key);
  check(`58.2 ${NAMES[key]}: "Atla" tek dokunuşla 1 saniyeden kısa sürede kapatır; yarışma kendi kuralıyla biter`, r.opened && r.closed && r.ms < 1000 && r.star && !r.play, JSON.stringify(r));
}
check('58.2: sayfa hatası ve uyarı yok', all.length === 0, all.slice(0, 3).join(' | '));
process.exit(report(all) ? 0 : 1);
