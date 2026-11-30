// (34.4) Ekran görüntüleri: yapı taşıma. Panelde Taşı düğmesi (ve taşınamazda pasif düğme + neden), yerleştirme önizlemesi (eski yer mavi),
// "Taşınıyor" şantiyesi, taşınmış yapı. Gerçek fare ve düğme tıklamalarıyla. Çıktı docs/playtest/img34.4/.
// Kullanım: node tools/sim/shots34.4.mjs [--seed 42] [--out klasör]
import fs from 'fs';
import { openGame, parseArgs } from './lib.mjs';

const { options } = parseArgs();
const out = options.out ?? 'docs/playtest/img34.4';
const seed = Number(options.seed ?? 42);
fs.mkdirSync(out, { recursive: true });
const { browser, page, errors } = await openGame({ seed, stopLoop: false, viewport: { width: 1280, height: 800 } });
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => { await wait(500); await page.screenshot({ path: `${out}/${name}.png` }); console.log(`${out}/${name}.png`); };

const plan = await page.evaluate(() => {
  const { game, sim } = window;
  const sc = game.scenes.current;
  game.state.guide = { done: [], off: true };
  game.state.time.hour = 11;
  game.state.weather.cloud = 0;
  sim.give({ wood: 60, stone: 40, food: 60, gold: 200 });
  const cabin = game.state.buildings.find((b) => b.type === 'cabin' && b.functional && !b.starter);
  let target = null;
  for (let r = 4; r < 14 && !target; r++) for (let dy = -r; dy <= r && !target; dy++) for (let dx = -r; dx <= r && !target; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = cabin.tileX + dx; const y = cabin.tileY + dy;
    if (sc.construction.checkMove(cabin, x, y).ok && sc.world.isReachable(x, y)) target = { x, y };
  }
  return { id: cabin.id, from: { x: cabin.tileX, y: cabin.tileY }, target };
});
console.log(JSON.stringify(plan));

const focusOn = async (x, y, zoom = 3) => {
  await page.evaluate(({ x, y, zoom }) => {
    const sc = window.game.scenes.current;
    sc.camera.zoom = zoom;
    sc.camera.centerOn((x + 1) * 16, (y + 1) * 16, window.game.renderer.width, window.game.renderer.height);
  }, { x, y, zoom });
  await wait(300);
  return page.evaluate(({ x, y }) => {
    const c = window.game.scenes.current.camera;
    return { sx: (x * 16 + 16 - c.x) * c.zoom, sy: (y * 16 + 16 - c.y) * c.zoom };
  }, { x, y });
};

// 1. Yapıya gerçek tıkla: panelde Taşı düğmesi (bedel ipucunda)
const mid = { x: Math.round((plan.from.x + plan.target.x) / 2), y: Math.round((plan.from.y + plan.target.y) / 2) };
let p = await focusOn(plan.from.x, plan.from.y);
await page.mouse.click(p.sx, p.sy);
await wait(400);
await page.hover('.building-move-btn');
await wait(300);
await shot('1-tasi-dugmesi');
console.log(await page.evaluate(() => document.querySelector('.building-move-btn')?.title));

// 2. Taşı'ya bas, hedefe gel: yerleştirme önizlemesi
await page.click('.building-move-btn');
await wait(300);
p = await focusOn(plan.target.x, plan.target.y);
await page.mouse.move(p.sx, p.sy);
await wait(500);
await shot('2-yerlestirme-onizlemesi');

// 3. Tıkla: "Taşınıyor" şantiyesi (eski yapı yerinde)
await page.mouse.click(p.sx, p.sy);
await wait(300);
await page.mouse.move(40, 760);
p = await focusOn(mid.x, mid.y, 2);
await shot('3-tasiniyor-santiyesi');
// şantiyeyi seç: panelde "Taşınıyor: Kulübe"
const site = await page.evaluate(() => { const s = window.game.state.buildings.find((b) => b.moveFor !== null); return s ? { x: s.tileX, y: s.tileY } : null; });
p = await focusOn(site.x, site.y);
await page.mouse.click(p.sx, p.sy);
await wait(400);
await shot('3b-tasiniyor-paneli');
await page.keyboard.press('Escape');

// 4. Bitir: yapı yeni yerde, eski yer boş
await page.evaluate(() => {
  const { game } = window;
  game.loop.stop();
  const sc = game.scenes.current;
  const site = game.state.buildings.find((b) => b.moveFor !== null);
  const job = sc.jobs.jobs.find((j) => j.buildingId === site.id);
  if (job) sc.jobs.cancel(job);
  sc.construction.complete(site);
  game.loop.start();
});
p = await focusOn(mid.x, mid.y, 2);
await page.mouse.move(40, 760);
await shot('4-tasinmis-yapi');

// 5. Taşınamaz: meydan havuzu, pasif düğme ve neden
const fountain = await page.evaluate(() => { const f = window.game.state.buildings.find((b) => b.type === 'fountain'); return { x: f.tileX, y: f.tileY }; });
p = await focusOn(fountain.x, fountain.y);
await page.mouse.click(p.sx, p.sy);
await wait(500);
await shot('5-tasinamaz-havuz');

console.log(errors.length ? errors.join('\n') : 'sayfa hatası yok');
await browser.close();
