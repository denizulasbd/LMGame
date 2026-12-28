// (54) docs/playtest/img54 görüntüleri. Kullanım: node tools/sim/shots54.mjs [--dir klasör] [--only tablo,yaz,guz,kis,serit,kart]
import { spawnSync } from 'child_process';
import { openGame, parseArgs } from './lib.mjs';
import { openTown } from './festival-probe.mjs';

const { options } = parseArgs();
const dir = options.dir ?? 'docs/playtest/img54';
const only = options.only ? String(options.only).split(',') : null;
const hideUi = (page) => page.evaluate(() => document.querySelectorAll('#ui-layer').forEach((e) => { e.style.display = 'none'; }));

/** 1) Yeni hareketlerin tablosu: önden ve yandan yetişkin, paltolu bilge, çocuk. */
async function table() {
  const { browser, page } = await openGame({ seed: 5 });
  const size = await page.evaluate(async () => {
    const { getCharacterSprite } = await import('/src/art/sprites/characters.js');
    const { GESTURE_FRAMES } = await import('/src/art/sprites/gestureFrames.js');
    const all = Object.keys(GESTURE_FRAMES);
    const names = all.slice(all.indexOf('pull0'));
    const plain = { child: false, coat: false, bag: false, outfit: null, stage: null };
    const A = (o) => ({ hair: 'short', hairColor: 'brown', skin: 'light', shirt: 'red', pants: 'navy', ...o });
    const rows = [['down', A(), plain], ['right', A({ shirt: 'forest' }), { ...plain, outfit: 'baker:3' }], ['down', A({ hair: 'bun', shirt: 'plum' }), { ...plain, stage: 'elder', coat: true }], ['down', A({ hair: 'spiky', shirt: 'sky', skin: 'tan' }), { ...plain, child: true }]];
    const s = 4, per = 16, cw = 23 * s, ch = 20 * s, head = 18;
    const cv = document.createElement('canvas');
    cv.width = per * cw;
    cv.height = Math.ceil(names.length / per) * (rows.length * ch + head);
    const x = cv.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.fillStyle = '#4a9a46';
    x.fillRect(0, 0, cv.width, cv.height);
    x.font = '13px monospace';
    names.forEach((n, i) => {
      const ox = (i % per) * cw;
      const oy = Math.floor(i / per) * (rows.length * ch + head);
      x.fillStyle = '#fff3b0';
      x.fillText(n, ox + 14, oy + 14);
      rows.forEach(([d, a, l], k) => { const sp = getCharacterSprite(a, /^fall[12]/.test(n) ? 'down' : d, n, l); x.drawImage(sp, ox + (cw - sp.width * s) / 2, oy + head + (k + 1) * ch - sp.height * s, sp.width * s, sp.height * s); });
    });
    document.body.innerHTML = '';
    document.body.style.cssText = 'margin:0;overflow:auto';
    document.body.append(cv);
    cv.style.cssText = 'display:block';
    return [cv.width, cv.height];
  });
  await page.setViewportSize({ width: size[0], height: size[1] });
  await page.screenshot({ path: `${dir}/1-yeni-hareketler.png` });
  await browser.close();
}

/** Gerçek kasaba kaydı: verilen perdelerin verilen anları; kamera "İzle" kamerasının baktığı yerde. shots: [[perde, pay, dosya, yakınlık?, dx?, dy?]] */
async function town(name, season, golden, shots) {
  const { browser, page } = await openGame({ seed: 5, viewport: { width: 1000, height: 620 } });
  await openTown(page, name, golden, season);
  await hideUi(page);
  for (const [key, t, file, zoom = 3, dx = 0, dy = 0] of shots) {
    await page.evaluate(({ key, t, zoom, dx, dy }) => {
      const a = probe.acts().find((x) => x.key === key);
      probe.to(a.start + (a.end - a.start) * t);
      const sys = game.scenes.current.festivalScene;
      const e = sys.stage.focus ?? sys.eye();
      const cam = game.scenes.current.camera;
      cam.zoom = zoom;
      cam.centerOn(e.x + dx, e.y + dy, innerWidth, innerHeight);
      game.render(0);
    }, { key, t, zoom, dx, dy });
    await page.screenshot({ path: `${dir}/${file}.png` });
  }
  await browser.close();
}

/** Dansın film şeridi: 6 kare, step saniye arayla. */
async function strip(season, key, t, step, file, view, off = [0, 0]) {
  const { browser, page } = await openGame({ seed: 5, viewport: { width: view[0], height: view[1] } });
  await openTown(page, 'v42-takvim', false, season);
  await hideUi(page);
  await page.evaluate(({ key, t }) => { const a = probe.acts().find((x) => x.key === key); probe.to(a.start + (a.end - a.start) * t); if (key === 'harman') { const s = game.scenes.current.festivalScene.stage; for (let i = 0; i < 3000 && !s.solo?.shown; i++) game.update(1 / 60); } }, { key, t });
  const frames = [];
  for (let i = 0; i < 6; i++) {
    await page.evaluate(({ step, off, first }) => {
      if (!first) for (let k = 0; k < Math.round(step * 60); k++) game.update(1 / 60);
      for (const c of game.state.characters) { c.speech = null; c.bubble = null; }
      const { stage } = game.scenes.current.festivalScene;
      const r = stage.rings?.[0]?.row;
      const cam = game.scenes.current.camera;
      cam.zoom = 3;
      cam.centerOn((r ? (r.x + r.n / 2) * 16 : stage.focus.x) + off[0], (r ? r.y * 16 + 2 : stage.focus.y - 6) + off[1], innerWidth, innerHeight);
      game.render(0);
    }, { step, off, first: i === 0 });
    frames.push((await page.screenshot()).toString('base64'));
  }
  await browser.close();
  const py = `
import sys, json, base64, io
from PIL import Image
fr = [Image.open(io.BytesIO(base64.b64decode(b))).convert('RGB') for b in json.load(sys.stdin)]
w, h = fr[0].size
cols = 2 if w > 420 else 3
rows = (len(fr) + cols - 1) // cols
out = Image.new('RGB', (cols * w + (cols - 1) * 6, rows * h + (rows - 1) * 6), (20, 16, 26))
for i, f in enumerate(fr): out.paste(f, ((i % cols) * (w + 6), (i // cols) * (h + 6)))
out.save(sys.argv[1], optimize=True)`;
  spawnSync('python3', ['-c', py, `${dir}/${file}.png`], { input: JSON.stringify(frames), maxBuffer: 1e9 });
}

/** "İzle" kartı: arayüz açık, Hasat Bayramı'nın başı. */
async function card() {
  const { browser, page } = await openGame({ seed: 5, viewport: { width: 1000, height: 620 } });
  await openTown(page, 'v42-takvim', false, 'autumn');
  await page.evaluate(() => {
    const sc = game.scenes.current;
    const dir = sc.storyDirector;
    for (let i = 0; i < 6; i++) { const x = dir.visible.find((c) => c.event !== 'festival:started'); if (x) dir.dismiss(x.uid); }
    const a = probe.acts()[0];
    probe.to(a.start + (a.end - a.start) * 0.5);
    game.events.emit('ui:watchFestival');
    for (let i = 0; i < 240; i++) game.update(1 / 60);
    for (let i = 0; i < 3; i++) game.render(0);
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => game.render(0));
  await page.screenshot({ path: `${dir}/7-izle-karti.png` });
  await browser.close();
}

const jobs = {
  tablo: table,
  yaz: () => town('v42-takvim', 'summer', false, [['tug', 0.55, '2-yaz-halat-cekme'], ['lantern', 0.62, '2-yaz-fener-ani']]),
  guz: () => town('v42-takvim', 'autumn', false, [['pumpkin', 0.6, '3-guz-yilin-kabagi'], ['feast', 0.45, '3-guz-uzun-sofra']]),
  kis: () => town('v42-takvim', 'winter', false, [['snowball', 0.5, '4-kis-kartopu'], ['parade', 0.6, '4-kis-fener-alayi']]),
  serit: () => Promise.all([strip('summer', 'horon', 0.4, 0.3, '5-horon-serit', [560, 150]), strip('autumn', 'harman', 0.4, 0.35, '6-harman-serit', [400, 270])]),
  kart: card,
};
/** Dosyalar 500 KB'ı aşmasın: piksel resimde 256 renk yeter. */
function shrink() {
  spawnSync('python3', ['-c', `
import sys, glob, os
from PIL import Image
for f in glob.glob(sys.argv[1] + '/*.png'):
    if os.path.getsize(f) > 300000: Image.open(f).convert('RGB').quantize(256, dither=Image.Dither.NONE).save(f, optimize=True)`, dir]);
}

await Promise.all(Object.entries(jobs).filter(([k]) => !only || only.includes(k)).map(([, fn]) => fn()));
shrink();
