// (54.1) docs/playtest/img54-1 görüntüleri. Kullanım: node tools/sim/shots54-1.mjs [--dir klasör] [--only urunler,giysi,pencere,telefon,surpriz,isik] [--base eski kodun adresi]
// isik: "önce" yarısı için eski kodun çalıştığı bir sunucu gerekir (--base http://localhost:8090); yoksa yalnızca yenisi çekilir.
import { spawnSync } from 'child_process';
import { openGame, parseArgs } from './lib.mjs';
import { openTown } from './festival-probe.mjs';

const { options } = parseArgs();
const dir = options.dir ?? 'docs/playtest/img54-1';
const only = options.only ? String(options.only).split(',') : null;
const noUi = (page) => page.evaluate(() => document.querySelectorAll('#ui-layer').forEach((e) => { e.style.display = 'none'; }));
const save = (images, file, cols, gap = 6) => {
  const py = `
import sys, json, base64, io
from PIL import Image
fr = [Image.open(io.BytesIO(base64.b64decode(b))).convert('RGB') for b in json.load(sys.stdin)]
cols, gap = int(sys.argv[2]), int(sys.argv[3])
w, h = fr[0].size
rows = (len(fr) + cols - 1) // cols
out = Image.new('RGB', (cols * w + (cols - 1) * gap, rows * h + (rows - 1) * gap), (20, 16, 26))
for i, f in enumerate(fr): out.paste(f, ((i % cols) * (w + gap), (i // cols) * (h + gap)))
out.quantize(256, dither=Image.Dither.NONE).save(sys.argv[1], optimize=True)`;
  const r = spawnSync('python3', ['-c', py, `${dir}/${file}.png`, String(cols), String(gap)], { input: JSON.stringify(images), maxBuffer: 1e9 });
  if (r.status) console.log(String(r.stderr));
};
const shot = async (page) => (await page.screenshot()).toString('base64');

/** Sayfayı verilen tuvalle değiştirir ve çeker. */
async function sheet(draw, file) {
  const { browser, page } = await openGame({ seed: 5 });
  const [w, h] = await page.evaluate(draw);
  await page.setViewportSize({ width: w, height: h });
  save([await shot(page)], file, 1);
  await browser.close();
}

/** On altı ürün: adı, fiyatı (Köy / Şehir) ve resmi; kalıcı süslerin üç rengi. */
const products = () => sheet(async () => {
  const { STALL_ITEMS, STALL_KINDS, STALL } = await import('/src/data/stall.js');
  const { goodsImage } = await import('/src/ui/components/StallPanel.js');
  const { getStructureSprite } = await import('/src/art/sprites/index.js');
  const { SEASON_FESTIVALS } = await import('/src/data/festivals.js');
  const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
  const cw = 262, ch = 232, head = 36;
  const cv = document.createElement('canvas');
  cv.width = cw * 4 + 20;
  cv.height = (ch + head) * 4 + 10;
  const x = cv.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.fillStyle = '#f3e3bf';
  x.fillRect(0, 0, cv.width, cv.height);
  let y = 6;
  for (const [season, items] of Object.entries(STALL_ITEMS)) {
    x.fillStyle = '#5a3a1c';
    x.font = 'bold 19px sans-serif';
    x.fillText(SEASON_FESTIVALS[season].name, 14, y + 24);
    y += head;
    for (const [k, kind] of STALL_KINDS.entries()) {
      const ox = 10 + k * cw;
      x.fillStyle = '#a9d58a';
      x.fillRect(ox, y, cw - 8, 158);
      if (kind === 'decor') for (const tone of [0, 1, 2]) { const sp = getStructureSprite(items.decor.building, { tone, lit: true, season: 'summer' }); const s = items.decor.building === 'festivalArch' ? 2.4 : 3.4; x.drawImage(sp, ox + 6 + tone * 82 + (76 - sp.width * s) / 2, y + 152 - sp.height * s, sp.width * s, sp.height * s); }
      else { const img = await load(goodsImage({ kind, item: items[kind], season, tone: 0 }, 3)); const s = Math.floor(146 / img.height); x.drawImage(img, ox + (cw - 8 - img.width * s) / 2, y + 152 - img.height * s, img.width * s, img.height * s); }
      x.fillStyle = '#2b1a0c';
      x.font = 'bold 15px sans-serif';
      x.fillText(items[kind].name, ox + 4, y + 178);
      x.font = '13px sans-serif';
      x.fillText(`Köy ${STALL.prices[kind][1]} · Şehir ${STALL.prices[kind][3]} altın`, ox + 4, y + 197);
    }
    y += ch;
  }
  document.body.innerHTML = '';
  document.body.style.cssText = 'margin:0;overflow:auto';
  document.body.append(cv);
  cv.style.display = 'block';
  return [cv.width, cv.height];
}, '1-on-alti-urun');

/** Dört giysi: yetişkin, yaşlı, çocuk, meslek kıyafetli; önden, yandan, arkadan; içine kapanığın sadesi. */
const clothes = () => sheet(async () => {
  const { getCharacterSprite } = await import('/src/art/sprites/index.js');
  const { STALL_ITEMS } = await import('/src/data/stall.js');
  const plain = { child: false, coat: false, bag: false, outfit: null, stage: null };
  const A = (o) => ({ hair: 'short', hairColor: 'brown', skin: 'light', shirt: 'red', pants: 'navy', ...o });
  const people = [['yetişkin', A({ hair: 'long', hairColor: 'blond', skin: 'tan', shirt: 'forest' }), plain], ['kısa saçlı', A(), plain], ['yaşlı', A({ hair: 'bun', shirt: 'plum', pants: 'brown' }), { ...plain, stage: 'elder' }], ['çocuk', A({ hair: 'long', shirt: 'sky' }), { ...plain, child: true }], ['fırıncı', A({ skin: 'dark' }), { ...plain, outfit: 'baker:3' }], ['çiftçi', A({ hair: 'spiky', hairColor: 'black' }), { ...plain, outfit: 'farmer:3' }]];
  const s = 5, cw = 66, ch = 112, left = 132;
  const cv = document.createElement('canvas');
  cv.width = left + people.length * 3 * cw + 70;
  cv.height = 34 + 4 * ch;
  const x = cv.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.fillStyle = '#5cad4c';
  x.fillRect(0, 0, cv.width, cv.height);
  x.fillStyle = '#fff3b0';
  x.font = 'bold 15px sans-serif';
  people.forEach(([name], i) => x.fillText(name, left + i * 3 * cw + 50, 22));
  x.fillText('sade', left + people.length * 3 * cw + 10, 22);
  Object.values(STALL_ITEMS).forEach(({ wear }, r) => {
    x.fillText(wear.name, 8, 34 + r * ch + 64);
    const put = (a, look, facing, ox, tone) => { const sp = getCharacterSprite(a, facing, 'idle0', { ...look, wear: `${wear.kind}:${tone}` }); x.drawImage(sp, ox + (cw - sp.width * s) / 2, 34 + (r + 1) * ch - 8 - sp.height * s, sp.width * s, sp.height * s); };
    people.forEach(([, a, look], i) => ['down', 'right', 'up'].forEach((f, k) => put(a, look, f, left + (i * 3 + k) * cw, i % 3)));
    put(A(), plain, 'down', left + people.length * 3 * cw, 'p');
  });
  document.body.innerHTML = '';
  document.body.style.margin = '0';
  document.body.append(cv);
  cv.style.display = 'block';
  return [cv.width, cv.height];
}, '2-dort-giysi');

/** Dört sürpriz, gerçek kasabada, "İzle" kamerasıyla. */
async function shows() {
  const one = async ([town, golden, season, p]) => {
    const { browser, page } = await openGame({ seed: 5, viewport: { width: 760, height: 470 } });
    await openTown(page, town, golden, season);
    await noUi(page);
    await page.evaluate((p) => {
      const sc = game.scenes.current;
      game.state.resources.gold = 5000;
      game.events.emit('ui:buyStall', { kind: 'surprise' });
      let n = 0;
      while (!(sc.stall.show?.p >= p) && n++ < 60000 && game.state.events.festival.active) game.update(1 / 60);
      for (const c of game.state.characters) c.bubble = null;
      const e = sc.festivalScene.eye();
      sc.camera.zoom = 3;
      sc.camera.centerOn(e.x, e.y, innerWidth, innerHeight);
      game.render(0);
    }, p);
    const b = await shot(page);
    await browser.close();
    return b;
  };
  save(await Promise.all([['v42-takvim', false, 'spring', 0.55], ['v42-takvim', false, 'summer', 0.7], ['v42', true, 'autumn', 0.45], ['v42', true, 'winter', 0.45]].map(one)), '3-dort-surpriz', 2);
}

/** Tezgâh penceresi: masaüstü ve telefon. */
async function panel(viewport, file, touch) {
  const { browser, page } = await openGame({ seed: 5, viewport });
  await openTown(page, 'v42-takvim', false, 'autumn');
  await page.evaluate((touch) => {
    const sc = game.scenes.current;
    if (touch) document.documentElement.classList.add('is-touch');
    game.state.resources.gold = 60;
    for (let i = 0; i < 500; i++) game.update(1 / 60);
    game.events.emit('ui:buyStall', { kind: 'decor' });
    game.events.emit('ui:openStall');
    for (const c of [...sc.storyDirector.visible]) if (c.event !== 'stall:opened') sc.storyDirector.dismiss(c.uid);
    const { site } = sc.stall;
    sc.camera.zoom = touch ? 2 : 3;
    sc.camera.centerOn(site.px + (touch ? 0 : 20), site.py + (touch ? 60 : 0), innerWidth, innerHeight);
    document.head.append(Object.assign(document.createElement('style'), { textContent: '.resource-delta, .toast, .hint-card { display: none !important; }' })); // hızlı sarımın biriken yazıları
    for (let i = 0; i < 3; i++) game.render(0);
  }, touch);
  await page.waitForTimeout(400);
  await page.evaluate(() => game.render(0));
  save([await shot(page)], file, 1);
  await browser.close();
}

/** Tezgâh başı (sakinler sırada, tezgâhtar içeride) ve süslerin haritadaki hâli, Yıllık'ta hatıralar. */
async function life() {
  const { browser, page } = await openGame({ seed: 5, viewport: { width: 1000, height: 620 } });
  await openTown(page, 'v42-takvim', false, 'spring');
  await noUi(page);
  await page.evaluate(() => {
    const sc = game.scenes.current;
    let n = 0;
    while (n++ < 9000 && !([...sc.stall.errands.values()].filter((e) => e.there && e.step !== 'sell').length >= 2 && [...sc.stall.errands.keys()].filter((id) => sc.world.getCharacter(id)?.speech).length <= 1)) game.update(1 / 60);
    for (const c of game.state.characters) if (!c.speech?.scene) c.bubble = null;
    const { site } = sc.stall;
    sc.camera.zoom = 4;
    sc.camera.centerOn(site.px, site.py - 4, innerWidth, innerHeight);
    game.render(0);
  });
  save([await shot(page)], '4-tezgah-basi', 1);
  await browser.close();
}

/** Kış panayırının ışığı: önce / sonra (aynı an). "Önce", eski kodun sunucusundan (--base) ayrı bir işlemde çekilir. */
async function light() {
  const { browser, page } = await openGame({ seed: 5, viewport: { width: 640, height: 470 } });
  await openTown(page, 'v42', true, 'winter');
  await noUi(page);
  await page.evaluate(() => {
    const a = probe.acts().find((x) => x.key === 'fireside');
    probe.to(a.start + (a.end - a.start) * 0.4);
    const sc = game.scenes.current;
    const v = sc.world.getBuilding(game.state.events.festival.venueId);
    for (const c of game.state.characters) { c.bubble = null; c.speech = null; }
    sc.camera.zoom = 3;
    sc.camera.centerOn(v.x + 60, v.y + 40, innerWidth, innerHeight);
    game.render(0);
  });
  const image = await shot(page);
  await browser.close();
  if (options.raw) return process.stdout.write(image);
  const old = options.base ? spawnSync(process.execPath, [process.argv[1], '--only', 'isik', '--raw'], { env: { ...process.env, LMGAME_URL: options.base }, maxBuffer: 1e9 }).stdout.toString() : null;
  save(old ? [old, image] : [image], '7-kis-isigi-once-sonra', 2);
  return true;
}

const jobs = {
  urunler: products,
  giysi: clothes,
  surpriz: shows,
  tezgah: life,
  pencere: () => panel({ width: 1000, height: 640 }, '5-pencere-masaustu', false),
  telefon: () => panel({ width: 390, height: 800 }, '6-pencere-telefon', true),
  isik: light,
};
for (const [k, fn] of Object.entries(jobs)) if (!only || only.includes(k)) await fn();
