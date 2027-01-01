// (57.1) docs/playtest/img57-1 görüntüleri: her dertten bekleyen sakin, seçimin anı ve dönüş (gerçek kayıt, yakından), karar
// penceresi (masaüstü ve telefon). Bildirim ve kartlar gizlenir. Sunucu açık olmalı.
//   node tools/sim/shots57-1.mjs [--only soup,...] [--dir klasör] [--save save-v42-takvim]
import fs from 'fs';
import { openGame, parseArgs } from './lib.mjs';
import { readSave, installEcho } from './scene57.mjs';
import { installTrouble } from './trouble57.mjs';

const { options } = parseArgs();
const dir = options.dir ?? 'docs/playtest/img57-1';
fs.mkdirSync(dir, { recursive: true });
// dert, seçenek, hangi kasaba
const PLAN = [
  ['shy', 'tell', 'save-v42'], ['night', 'move', 'save-v42'], ['tired', 'help', 'save-v42'], ['lonely', 'bench', 'save-v42-takvim'], ['path', 'own', 'save-v42-takvim'],
  ['crowded', 'move', 'save-v42'], ['pup', 'keep', 'save-v42'], ['purse', 'job', 'save-v42'], ['soup', 'both', 'save-v42-takvim'], ['retired', 'teach', 'save-v42'],
];
const only = options.only ? String(options.only).split(',') : null;
const { browser, page, errors } = await openGame({ seed: 42, viewport: { width: 640, height: 420 } });
await installEcho(page);
await installTrouble(page);
await page.addStyleTag({ content: '#ui-layer { display: none !important; }' });
await page.evaluate(() => {
  window.shot = {
    look(x, y, zoom = 4) {
      const sc = game.scenes.current;
      for (const c of game.state.characters) { c.bubble = null; if (!String(c._inMahalle ?? '').startsWith('echo') && c._inMahalle !== 'trouble') c.speech = null; }
      sc.camera.zoom = zoom;
      sc.camera.centerOn(x * 16 + 8, y * 16 - 2, innerWidth, innerHeight);
      game.render(0);
    },
    /** Sahne sürerken, biri konuşurken. */
    scene(kind, key) {
      const H = echo57;
      const sc = () => game.scenes.current;
      const find = () => sc().echoes.scenes.find((s) => s.kind === kind && H.E.keyOf(s.echo) === key);
      // Seçimin anı kendi vaktinde yaşanır (akşam, ertesi sabah): günü atlatmadan beklenir; yalnız dönüş için geceler geçilir
      const skip = () => { if (kind === 'back' && !find() && game.state.time.hour >= 20) H.nights(1); };
      for (let i = 0; i < 60000 && !find(); i++) {
        H.tick();
        skip();
      }
      let s = find();
      if (!s) return null;
      const there = () => s.folk.filter((f) => f.c && f.m?.arrived);
      // Anı bir alarm bölebilir ve ertesi gün yeniden kurulabilir: her adımda güncel sahne alınır
      for (let i = 0; i < 60000 && !(find()?.phase === 'play'); i++) {
        H.tick();
        skip();
      }
      s = find() ?? s;
      game.state.time.speed = 1;
      // Herkes yerindeyken biri konuşurken; yetişmeyen olursa ilk söz anında
      let i = 0;
      for (; i < 6000 && s.phase === 'play' && !(there().length >= Math.min(2, s.def.folk.length) && there().some((f) => f.c.speech)); i++) {
        H.tick();
        if (i > 2000 && there().some((f) => f.c.speech)) break;
      }
      H.tick(2);
      shot.look(s.x, s.y);
      game.state.time.speed = 4;
      return { people: there().length, saying: s.folk.map((f) => f.c?.speech?.text).filter(Boolean) };
    },
  };
});

for (const [k, o, save] of PLAN.filter(([k]) => !only || only.includes(k))) {
  const raw = readSave(options.save ?? save);
  const called = await page.evaluate(({ raw, k, o }) => {
    const H = trouble57;
    H.load(raw);
    sim.give({ wood: 100, gold: 100 });
    H.prepare(k, o);
    const call = H.call(k, { o });
    if (call.fail) return call;
    echo57.tick(20);
    const c = game.scenes.current.troubles.holding;
    shot.look(c.tileX, c.tileY);
    return call;
  }, { raw, k, o });
  if (called.fail) { console.log(k, called.fail); continue; }
  await page.screenshot({ path: `${dir}/${k}-1-bekliyor.png` });
  const key = await page.evaluate(({ o }) => { trouble57.window(); const chosen = trouble57.choose(o); return chosen && echo57.E.keyOf(chosen.echo); }, { o });
  if (!key) { console.log(k, 'seçilemedi'); continue; }
  const moment = await page.evaluate(({ key }) => shot.scene('day', key), { key });
  await page.screenshot({ path: `${dir}/${k}-2-an.png` });
  const back = await page.evaluate(({ key }) => {
    const e = game.state.echoes.q.find((x) => echo57.E.keyOf(x) === key);
    while (game.state.time.day < e.u) echo57.nights(1);
    return shot.scene('back', key);
  }, { key });
  await page.screenshot({ path: `${dir}/${k}-3-donus.png` });
  console.log(k, key, JSON.stringify({ moment, back }));
}

if (!only || only.includes('pencere')) {
  await page.evaluate(() => document.querySelectorAll('style').forEach((s) => { if (s.textContent.includes('#ui-layer { display: none')) s.remove(); }));
  for (const [name, vp] of [['karar-penceresi-masaustu', { width: 1280, height: 800 }], ['karar-penceresi-telefon', { width: 390, height: 664 }]]) {
    await page.setViewportSize(vp);
    await page.evaluate((raw) => {
      const H = trouble57;
      H.load(raw);
      H.prepare('crowded');
      H.call('crowded');
      const c = game.scenes.current.troubles.holding;
      game.scenes.current.camera.zoom = 2;
      game.scenes.current.camera.centerOn(c.x, c.y, innerWidth, innerHeight);
      H.window();
      game.loop.start();
    }, readSave('save-v42'));
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${dir}/${name}.png` });
    await page.evaluate(() => { game.loop.stop(); game.events.emit('ui:chooseDilemma', { optionId: game.state.dilemma.active?.defaultId }); });
  }
}
if (errors.length) console.log(errors.slice(0, 3));
await browser.close();
