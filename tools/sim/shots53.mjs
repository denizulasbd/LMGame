// (53) docs/playtest/img53 görüntüleri. Kullanım: node tools/sim/shots53.mjs [klasör]
import { openGame } from './lib.mjs';
import { festivalTown } from './scene53.mjs';

const dir = process.argv[2] ?? 'docs/playtest/img53';

/** 1) Hareket tablosu: bütün kareler 6 kat büyük; yetişkin, bilge, çocuk, usta fırıncı, usta madenci. */
async function table() {
  const { browser, page } = await openGame({ seed: 5 });
  const size = await page.evaluate(async () => {
    const { getCharacterSprite } = await import('/src/art/sprites/characters.js');
    const { GESTURE_FRAMES } = await import('/src/art/sprites/gestureFrames.js');
    const names = Object.keys(GESTURE_FRAMES);
    const plain = { child: false, coat: false, bag: false, outfit: null, stage: null };
    const A = (o) => ({ hair: 'short', hairColor: 'brown', skin: 'light', shirt: 'red', pants: 'navy', ...o });
    const rows = [
      [A(), plain], [A({ hair: 'bun', shirt: 'plum' }), { ...plain, stage: 'elder' }], [A({ hair: 'spiky', shirt: 'sky', skin: 'tan' }), { ...plain, child: true }],
      [A({ shirt: 'forest' }), { ...plain, outfit: 'baker:3' }], [A({ skin: 'deep' }), { ...plain, outfit: 'miner:3' }],
    ];
    const s = 6, per = 13, cw = 23 * s, ch = 19 * s, head = 22;
    const blocks = Math.ceil(names.length / per);
    const cv = document.createElement('canvas');
    cv.width = per * cw;
    cv.height = blocks * (rows.length * ch + head);
    const x = cv.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.fillStyle = '#4a9a46';
    x.fillRect(0, 0, cv.width, cv.height);
    x.font = '16px monospace';
    names.forEach((n, i) => {
      const ox = (i % per) * cw;
      const oy = Math.floor(i / per) * (rows.length * ch + head);
      x.fillStyle = '#fff3b0';
      x.fillText(n, ox + 28, oy + 16);
      rows.forEach(([a, l], k) => { const sp = getCharacterSprite(a, /duet|give|carry/.test(n) ? 'right' : 'down', n, l); x.drawImage(sp, ox + (cw - sp.width * s) / 2, oy + head + (k + 1) * ch - sp.height * s, sp.width * s, sp.height * s); });
    });
    document.body.innerHTML = '';
    document.body.style.cssText = 'margin:0;overflow:auto';
    document.body.append(cv);
    cv.style.cssText = 'display:block';
    return [cv.width, cv.height];
  });
  await page.setViewportSize({ width: size[0], height: size[1] });
  await page.screenshot({ path: `${dir}/1-hareket-tablosu.png` });
  await browser.close();
}

async function scene(viewport, people, act) {
  const { browser, page } = await openGame({ seed: 5, viewport });
  await festivalTown(page, { people, venue: 'fountain' });
  await act(page);
  await browser.close();
}
const hideUi = (page) => page.evaluate(() => document.querySelectorAll('#ui-layer').forEach((e) => { e.style.display = 'none'; }));
const shot = async (page, share, name, zoom) => {
  await page.evaluate(({ share, zoom }) => { fest.calm(); fest.to(share); game.state.time.speed = 1; for (let i = 0; i < 20; i++) game.update(1 / 60); fest.center(zoom); game.render(0); game.state.time.speed = 4; }, { share, zoom });
  await page.screenshot({ path: `${dir}/${name}.png` });
};

await Promise.all([
  table(),
  // 2) Halay film şeridi: aynı bölgeden art arda 8 kare (her biri 0,3 sn = bir vuruş)
  scene({ width: 300, height: 300 }, 20, async (page) => {
    await hideUi(page);
    const frames = [];
    await page.evaluate(() => { fest.calm(); fest.to(0.4); game.state.time.speed = 1; });
    for (let i = 0; i < 8; i++) {
      await page.evaluate(() => { for (let k = 0; k < 18; k++) game.update(1 / 60); fest.center(3); game.scenes.current.camera.y += 28; game.render(0); });
      frames.push((await page.screenshot()).toString('base64'));
    }
    await page.setViewportSize({ width: 1212, height: 604 });
    await page.setContent(`<body style="margin:0;background:#1b1423;display:grid;grid-template-columns:repeat(4,300px);gap:4px">${frames.map((f) => `<img src="data:image/png;base64,${f}">`).join('')}</body>`);
    await page.screenshot({ path: `${dir}/2-halay-serit.png` });
  }),
  // 3) Çiçek yarışı, çiçek verme, eşli dans
  scene({ width: 960, height: 640 }, 30, async (page) => {
    await hideUi(page);
    await shot(page, 0.235, '3a-cicek-yarisi', 3);
    await shot(page, 0.46, '2b-halay', 3);
    await shot(page, 0.674, '3b-cicek-verme', 4);
    await shot(page, 0.87, '3c-esli-dans', 4);
  }),
  // 4) Telefonda halay (arayüzle)
  scene({ width: 390, height: 664 }, 24, async (page) => {
    // Bildirimler solsun, ipucu kapansın diye arayüz gerçek zamanda biraz işler (oyun duraklatılmış)
    await page.evaluate(() => { fest.calm(); fest.to(0.4); fest.center(2); game.state.time.speed = 1; game.state.time.paused = true; game.loop.start(); });
    await page.getByRole('button', { name: 'Anladım' }).click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(6500);
    await page.evaluate(() => { game.loop.stop(); game.state.time.paused = false; for (let i = 0; i < 60; i++) game.update(1 / 60); fest.center(2); game.render(0); });
    await page.screenshot({ path: `${dir}/4-telefon-halay.png` });
  }),
]);
