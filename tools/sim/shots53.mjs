// (53) docs/playtest/img53 görüntüleri. Kullanım: node tools/sim/shots53.mjs [klasör]
import { spawnSync } from 'child_process';
import { openGame } from './lib.mjs';
import { festivalTown } from './scene53.mjs';
import { openTown } from './festival-probe.mjs';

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

const hideUi = (page) => page.evaluate(() => document.querySelectorAll('#ui-layer').forEach((e) => { e.style.display = 'none'; }));

/** Gerçek kasaba kaydı: kamera şenliğin sahnesinin (20 x 12 karo) ortasında, 3x; perdenin ortasında. */
async function town(name, tag) {
  const { browser, page } = await openGame({ seed: 5, viewport: { width: 1000, height: 620 } });
  await openTown(page, name, false);
  await hideUi(page);
  for (const [key, file, t] of [['halay', 'halay', 0.45], ['give', 'cicek-verme', 0.5], ['couples', 'esli-dans', 0.5]]) {
    await page.evaluate(({ key, t }) => {
      const a = probe.acts().find((x) => x.key === key);
      probe.to(a.start + (a.end - a.start) * t);
      const { win } = game.scenes.current.festivalScene.stage;
      const cam = game.scenes.current.camera;
      cam.zoom = 3;
      cam.centerOn((win.x0 + 10) * 16, (win.y0 + 6) * 16, innerWidth, innerHeight);
      game.render(0);
    }, { key, t });
    await page.screenshot({ path: `${dir}/${tag}-${file}.png` });
  }
  // Dizi halayının film şeridi: çeşmenin önündeki caddede, 0,45 sn arayla 6 kare
  if (tag === '3-kasaba') {
    const p2 = await openGame({ seed: 5, viewport: { width: 640, height: 170 } });
    await openTown(p2.page, name, false);
    await hideUi(p2.page);
    const frames = [];
    await p2.page.evaluate(() => { const a = probe.acts().find((x) => x.key === 'halay'); probe.to(a.start + (a.end - a.start) * 0.35); });
    for (let i = 0; i < 6; i++) {
      await p2.page.evaluate(() => {
        for (const c of game.state.characters) c.speech = null;
        for (let k = 0; k < 27; k++) game.update(1 / 60);
        const { row } = game.scenes.current.festivalScene.stage.rings.filter((x) => x.row).sort((x, y) => y.row.n - x.row.n)[0];
        const cam = game.scenes.current.camera;
        cam.zoom = 3;
        cam.centerOn((row.x + row.n / 2) * 16, row.y * 16 + 2, innerWidth, innerHeight);
        game.render(0);
      });
      frames.push((await p2.page.screenshot()).toString('base64'));
    }
    await p2.page.setViewportSize({ width: 1284, height: 518 });
    await p2.page.setContent(`<body style="margin:0;background:#1b1423;display:grid;grid-template-columns:repeat(2,640px);gap:4px">${frames.map((f) => `<img src="data:image/png;base64,${f}">`).join('')}</body>`);
    await p2.page.screenshot({ path: `${dir}/5-dizi-halayi-serit.png` });
    await p2.browser.close();
  }
  await browser.close();
}

/** Telefonda halay (arayüzle). */
async function phone() {
  const { browser, page } = await openGame({ seed: 5, viewport: { width: 390, height: 664 } });
  await festivalTown(page, { people: 24, venue: 'fountain' });
  // Bildirimler solsun, ipucu kapansın diye arayüz gerçek zamanda biraz işler (oyun duraklatılmış)
  await page.evaluate(() => { fest.calm(); fest.to(0.4); fest.center(2); game.state.time.speed = 1; game.state.time.paused = true; game.loop.start(); });
  await page.getByRole('button', { name: 'Anladım' }).click({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(6500);
  await page.evaluate(() => { game.loop.stop(); game.state.time.paused = false; for (let i = 0; i < 60; i++) game.update(1 / 60); fest.center(2); game.render(0); });
  await page.screenshot({ path: `${dir}/4-telefon-halay.png` });
  await browser.close();
}

await Promise.all([table(), town('v42', '2-sehir'), town('v42-takvim', '3-kasaba'), phone()]);

// Dosyalar 500 KB'ı geçmesin: 256 renge indirilir (Pillow yoksa olduğu gibi kalır)
spawnSync('python3', ['-c', 'import sys,glob\nfrom PIL import Image\nfor f in glob.glob(sys.argv[1]+"/[235]-*.png"): Image.open(f).convert("RGB").quantize(256, dither=0).save(f, optimize=True)', dir]);
