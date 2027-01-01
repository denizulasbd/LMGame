// (57.1 düzeltme) Telefonda "Git": sakin kartların üstünde, açık alanda görünür; ona da karta da dokunmak pencereyi açar.
import { createChecks, FULL } from '../lib.mjs';
import { launch, openTouch, rest } from '../touch.mjs';
import { installEcho, readSave } from '../scene57.mjs';
import { installTrouble } from '../trouble57.mjs';

const { results, report } = createChecks();
const browser = await launch();
const errors = [];

// Hızlı kapıda tek boy; --full küçük telefonu da dener
for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 640 }].slice(0, FULL ? 2 : 1)) {
  const { context, page, errors: errs, touch } = await openTouch(browser, { viewport });
  const name = `${viewport.width}x${viewport.height}`;
  const check = (n, ok, detail = '') => results.push({ name: `${name}: ${n}`, ok: Boolean(ok), detail });
  await installEcho(page);
  await installTrouble(page);
  const call = () => page.evaluate((raw) => {
    const H = trouble57;
    H.load(raw);
    H.prepare('soup', 'both');
    const c = H.call('soup', { o: 'both' });
    game.state.time.paused = true;
    // ekranın ortasını dolduran kartlar (gerçek olayla, uzun sözlerle)
    for (let i = 0; i < 3; i++) game.events.emit('trouble:moment', { k: `d${i}`, text: 'Meydanda uzun uzun anlatılan bir akşam; herkes bir şey ekledi, sohbet geç vakte kadar sürdü, kimse kalkmak istemedi.', who: null, place: null });
    return c.fail ?? null;
  }, readSave('save-v42-takvim'));
  const fail = await call();
  check('derdi olan meydanda bekliyor', !fail, fail ?? '');
  await page.evaluate(() => { const cam = game.scenes.current.camera; cam.x = 0; cam.y = 0; });
  await rest(page, 900);
  const center = (sel) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r?.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; }, sel);
  /** Bekleyen sakinin ekrandaki yeri ve o noktada haritanın açık olup olmadığı. */
  const seen = () => page.evaluate(() => {
    const sc = game.scenes.current;
    const c = sc.troubles.holding;
    const r = game.renderer;
    const box = r.canvas.getBoundingClientRect();
    const x = box.left + (((c.x - sc.camera.x) * sc.camera.zoom) / r.width) * box.width;
    const y = box.top + (((c.y - c.spriteHeight / 2 - sc.camera.y) * sc.camera.zoom) / r.height) * box.height;
    const top = document.elementFromPoint(x, y);
    return { x, y, open: top === r.canvas, over: top?.className ?? null };
  });
  const go = await center('.story-card[data-event="trouble:waiting"] .story-go');
  check('dert kartında Git düğmesi var', go, '');
  if (go) {
    await touch.tap(go.x, go.y);
    await rest(page, 2500);
    const at = await seen();
    check('Git sakini kartların altında bırakmaz (açık alanda)', at.open, `${Math.round(at.x)},${Math.round(at.y)} ${at.over}`);
    await touch.tap(at.x, at.y);
    await rest(page, 300);
    check('sakine dokunmak pencereyi açar', await page.evaluate(() => game.state.dilemma.active?.kind === 'trouble'));
  }
  await call();
  await rest(page, 900);
  const text = await center('.story-card[data-event="trouble:waiting"] .story-text');
  if (text) await touch.tap(text.x, text.y);
  await rest(page, 300);
  check('karta dokunmak pencereyi açar', await page.evaluate(() => game.state.dilemma.active?.kind === 'trouble'), text ? '' : 'kart yok');
  errors.push(...errs);
  await context.close();
}

const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
