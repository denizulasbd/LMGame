// (52) docs/playtest/img52 görüntüleri: gerçek bir otopilot kaydından çeker (measure52.sh'in s101off kaydı: Gün 90, 4. yılın dilekleri hâlâ açık).
// Kullanım: node tools/sim/shots52.mjs <kayit.json> <klasör>
import fs from 'fs';
import { BASE_URL } from './lib.mjs';
import { launch, rest } from './touch.mjs';

const [file, dir] = process.argv.slice(2);
const save = fs.readFileSync(file, 'utf8');
const browser = await launch();
const shoot = async (viewport, phone, names) => {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: phone, isMobile: phone });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/?seed=5&life=5`);
  await page.waitForFunction(() => window.game?.scenes?.current?.world, null, { timeout: 30000 });
  await page.evaluate(async (save) => {
    game.loop.stop();
    localStorage.setItem('lmgame.save.v2', save);
    game.events.emit('ui:load');
    const s = game.state;
    s.time.speed = 4;
    s.dilemma.nextDay = 1e6;
    for (let i = 0; i < 225 * 9; i++) game.update(1 / 60); // sıradaki sabahın ilk saatleri: kart yeniden çıkar
    s.time.paused = true;
    game.loop.start();
  }, save);
  await rest(page, 5000);
  if (names.card) await page.screenshot({ path: `${dir}/${names.card}.png` });
  await page.evaluate(() => game.events.emit('ui:openYearbook'));
  await rest(page, 900);
  if (names.page) await page.screenshot({ path: `${dir}/${names.page}.png` });
  if (names.wish) {
    await page.evaluate(() => { const p = document.querySelector('.archive-panel'); p.scrollTop = p.scrollHeight; });
    await rest(page, 500);
    await page.screenshot({ path: `${dir}/${names.wish}.png` });
  }
  await context.close();
};
await Promise.all([
  shoot({ width: 1366, height: 768 }, false, { card: 'hikaye-karti', page: 'yillik-masaustu', wish: 'uc-dilek' }),
  shoot({ width: 390, height: 664 }, true, { page: 'telefon-dikey' }),
  shoot({ width: 750, height: 342 }, true, { page: 'telefon-yatay' }),
]);
await browser.close();
