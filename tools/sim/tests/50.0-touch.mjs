// Aşama 50 (Bölüm 1) testi: gerçek dokunma olaylarıyla harita (kaydırma, kıstırma, seçme, uzun basma), araçlar (Kur / Vazgeç, Topla, Yık)
// ve fare davranışının değişmediği.  Kullanım: node tools/sim/tests/50.0-touch.mjs [--verbose]
import { createChecks } from '../lib.mjs';
import { launch, openTouch, calm, frames, until, SIZES } from '../touch.mjs';

const { check, report } = createChecks();
const errors = [];
const browser = await launch();
const J = JSON.stringify;
const cam = (page) => page.evaluate(() => { const c = game.scenes.current.camera; return { x: c.x, y: c.y, zoom: c.zoom }; });

// ---- a) üç boyutta kaydırma ve kıstırma (oyunun iç yapısına dayanmaz: eski kodda da koşar ve orada düşer)
const sizes = async (viewport) => {
  const { context, page, errors: errs, touch } = await openTouch(browser, { viewport });
  const name = `${viewport.width}x${viewport.height}`;
  await page.evaluate(() => { game.state.time.paused = true; });
  const c = { x: viewport.width / 2, y: Math.round(viewport.height * 0.42) };
  const before = await cam(page);
  await touch.drag(c, { x: c.x + 90, y: c.y + 48 });
  const after = await cam(page);
  const moved = { x: (before.x - after.x) * before.zoom, y: (before.y - after.y) * before.zoom };
  check(`a) ${name}: tek parmak haritayı parmak kadar kaydırır`, Math.abs(moved.x - 90) < 2 && Math.abs(moved.y - 48) < 2, J(moved));
  const world = (k) => ({ x: k.x + c.x / k.zoom, y: k.y + c.y / k.zoom });
  await touch.pinch(c, 80, 150);
  const zoomed = await cam(page);
  const [p, q] = [world(after), world(zoomed)];
  check(`a) ${name}: kıstırma açınca yakınlaştırır, sabit nokta parmakların ortası`, zoomed.zoom > after.zoom && Number.isInteger(zoomed.zoom) && Math.hypot(p.x - q.x, p.y - q.y) < 1, `${after.zoom} -> ${zoomed.zoom}, kayma ${Math.hypot(p.x - q.x, p.y - q.y).toFixed(2)}`);
  await touch.pinch(c, 200, 60);
  check(`a) ${name}: kıstırma kapanınca uzaklaştırır`, (await cam(page)).zoom === 2, `${zoomed.zoom} -> ${(await cam(page)).zoom}`);
  errors.push(...errs);
  await context.close();
};

const tools = async () => {
  const { context, page, errors: errs, touch } = await openTouch(browser, { viewport: SIZES[2] });
  await calm(page);
  const ev = (fn, arg) => page.evaluate(fn, arg);

  // ---- b) seçim: bir dokunuş = bir işlem
  await ev(() => {
    window.log = [];
    for (const n of ['character:selected', 'building:selected', 'touch:hold']) game.events.on(n, (v) => log.push([n, v && typeof v === 'object' ? v.id ?? 'nokta' : v]));
    window.clicks = 0;
    const scene = game.scenes.current;
    const original = scene.game.input.consumeClick.bind(scene.game.input);
    scene.game.input.consumeClick = () => { const c = original(); if (c) window.clicks++; return c; };
  });
  const cabin = await ev(() => { const b = game.state.buildings.find((x) => x.type === 'cabin'); T.center(b.tileX, b.tileY + 1); return { id: b.id, ...T.screen(b.tileX, b.tileY + 1) }; });
  await touch.tap(cabin.x, cabin.y);
  await until(page, () => clicks > 0 && document.documentElement.classList.contains('is-touch'));
  await frames(page, 5); // gecikmeli gelebilecek ikinci (sahte) tıklama da işlensin
  let s = await ev(() => ({ sel: game.scenes.current.selectedBuildingId, clicks, touch: document.documentElement.classList.contains('is-touch') }));
  check('b) dokunuş yapıyı seçer ve yalnızca bir kez işlenir (sahte fare tıklaması yok)', s.sel === cabin.id && s.clicks === 1 && s.touch, J(s));
  // Takılan sayfa: parmak 50 ms basılıyken 700 ms donma; kısa dokunuş uzun basma sayılmaz (haritada ve düğmede)
  await ev(() => {
    game.events.emit('ui:selectBuilding', null);
    window.addEventListener('pointerdown', () => { if (!window.freeze) return; setTimeout(() => { const t = performance.now(); while (performance.now() - t < 700); }, 0); }, true);
    window.freeze = true;
  });
  await touch.tap(cabin.x, cabin.y);
  await until(page, (id) => game.scenes.current.selectedBuildingId === id, cabin.id);
  await frames(page);
  const gear = await page.locator('.settings-toggle').boundingBox();
  s = await ev(() => ({ sel: game.scenes.current.selectedBuildingId }));
  await touch.tap(gear.x + gear.width / 2, gear.y + gear.height / 2);
  await until(page, () => document.querySelector('#ui-layer').classList.contains('has-modal'));
  s.settings = await ev(() => { window.freeze = false; const open = document.querySelector('#ui-layer').classList.contains('has-modal'); game.ui.modals.closeCurrent(); return open; });
  check('b) sayfa takılsa da kısa dokunuş uzun basma sayılmaz (harita ve düğme)', s.sel === cabin.id && s.settings, J(s));
  await ev(() => game.events.emit('ui:selectBuilding', null));
  const who = await ev(() => {
    const scene = game.scenes.current;
    const ch = game.state.characters.find((x) => x.visible) ?? game.state.characters[0];
    ch.visible = true;
    T.center(Math.floor(ch.x / 16), Math.floor(ch.y / 16));
    const c = scene.camera;
    for (let dy = 0; dy < 24; dy += 2) if (scene.world.findCharacterAt(ch.x, ch.y - dy)?.id === ch.id) return { id: ch.id, x: (ch.x - c.x) * c.zoom, y: (ch.y - dy - c.y) * c.zoom };
    return null;
  });
  if (who) await touch.tap(who.x, who.y);
  if (who) await until(page, (id) => game.scenes.current.selectedId === id, who.id);
  check('b) dokunuş sakini seçer', who && (await ev(() => game.scenes.current.selectedId)) === who.id, J(who));
  await ev(() => { game.events.emit('ui:selectCharacter', null); window.clicks = 0; log.length = 0; });
  await frames(page);
  const p1 = await ev(() => { const b = game.state.buildings.find((x) => x.type === 'cabin'); T.center(b.tileX, b.tileY + 1); return T.screen(b.tileX, b.tileY + 1); });
  await touch.drag(p1, { x: p1.x + 60, y: p1.y });
  s = await ev(() => ({ clicks, b: game.scenes.current.selectedBuildingId, c: game.scenes.current.selectedId }));
  check('b) sürükleme seçim yapmaz', s.clicks === 0 && s.b === null && s.c === null, J(s));

  // Uzun basma: harita ipucu; parmak kalkınca kaybolur, seçim yapmaz
  const p2 = await ev(() => { const b = game.state.buildings.find((x) => x.type === 'cabin'); T.center(b.tileX, b.tileY + 1); return T.screen(b.tileX, b.tileY + 1); });
  await touch.down(p2);
  await until(page, () => { const t = document.querySelector('.map-tooltip'); return !t.hidden && t.textContent.length > 5; });
  const tip = () => ev(() => { const t = document.querySelector('.map-tooltip'); const r = t.getBoundingClientRect(); return { hidden: t.hidden, text: t.textContent, bottom: r.bottom }; });
  const shown = await tip();
  await touch.up();
  await until(page, () => document.querySelector('.map-tooltip').hidden);
  await frames(page);
  const gone = await tip();
  s = await ev(() => ({ clicks, b: game.scenes.current.selectedBuildingId }));
  check('uzun basma harita ipucunu parmağın üstünde gösterir; kalkınca kaybolur, seçim yapmaz', !shown.hidden && shown.text.length > 5 && shown.bottom < p2.y && gone.hidden && s.clicks === 0 && s.b === null, J([shown, gone, s]));

  // ---- c) kurma
  const spotOf = (type, roads = false) => ev(([type, roads]) => {
    const scene = game.scenes.current;
    const o = scene.map.openBounds;
    const pl = scene.world.landmarks.plaza;
    let best = null;
    for (let y = o.y0; y < o.y1; y++) for (let x = o.x0; x < o.x1; x++) {
      const a = scene.construction.anchorFor(type, x, y);
      const r = scene.construction.checkPlacement(type, a.x, a.y, { roads: true });
      if (!r.ok || r.roads.length > 0 !== roads) continue;
      const d = Math.hypot(x - pl.centerX, y - pl.centerY);
      if (!best || d < best.d) best = { x, y, d };
    }
    if (!best) return null;
    T.center(best.x, best.y);
    return { ...best, at: T.screen(best.x, best.y) };
  }, [type, roads]);
  const snap = () => ev(() => ({ sites: T.sites(), wood: game.state.resources.wood, stone: game.state.resources.stone, gold: game.state.resources.gold }));
  const bar = () => ev(() => { const e = document.querySelector('.touch-confirm'); return { hidden: e.hidden, text: e.querySelector('.touch-confirm-text').textContent, ok: e.querySelector('.is-ok.touch-confirm-btn, .touch-confirm-btn.is-ok').textContent, off: e.querySelector('.touch-confirm-btn.is-ok').disabled }; });
  const press = async (sel) => { const b = await page.locator(sel).boundingBox(); await touch.tap(b.x + b.width / 2, b.y + b.height / 2); };
  const OK = '.touch-confirm-btn.is-ok';
  const NO = '.touch-confirm-btn.is-cancel';
  await ev(() => game.events.emit('ui:setTool', { tool: 'build', buildType: 'cabin' }));
  await frames(page);
  const start = await bar();
  check('c) kurma aracı: çubuk çıkar, yer seçilmeden Kur kapalı', !start.hidden && start.off && start.ok === 'Kur', J(start));
  let spot = await spotOf('cabin');
  const s0 = await snap();
  await touch.tap(spot.at.x, spot.at.y);
  await touch.tap(spot.at.x, spot.at.y);
  check('c) Kulübe: haritaya iki kez dokununca da kurulmaz, Kur açılır', J(await snap()) === J(s0) && !(await bar()).off, J(await bar()));
  const drag2 = await ev(({ x, y }) => T.screen(x + 1, y), spot);
  await touch.drag(spot.at, drag2);
  check('c) tek parmak sürükleme önizlemeyi taşır, kamerayı ve kaynakları değiştirmez', J(await snap()) === J(s0) && (await ev(() => game.scenes.current.tools.hovered.tileX)) === spot.x + 1);
  await touch.pinch({ x: 500, y: 330 }, 80, 130);
  check('c) kurarken iki parmak yalnızca yakınlaştırır; önizleme yerinde kalır', J(await snap()) === J(s0) && (await ev(() => game.scenes.current.tools.hovered?.tileX)) === spot.x + 1 && (await cam(page)).zoom > 3);
  await press(NO);
  s = await ev(() => game.scenes.current.tools.tool);
  check('c) Vazgeç: hiçbir şey harcanmaz, araç bırakılır', J(await snap()) === J(s0) && s === 'select' && (await bar()).hidden, s);
  await ev(() => game.events.emit('ui:setTool', { tool: 'build', buildType: 'cabin' }));
  spot = await spotOf('cabin');
  await touch.tap(spot.at.x, spot.at.y);
  await press(OK);
  const s1 = await snap();
  check('c) Kur: tek şantiye kurulur, bedel bir kez alınır', s1.sites === s0.sites + 1 && s1.wood === s0.wood - 25 && s1.stone === s0.stone - 10, J([s0, s1]));
  await touch.tap(spot.at.x, spot.at.y);
  const blocked = await bar();
  await press(OK);
  check('c) dolu yerde Kur kapalıdır ve nedeni yazar', blocked.off && blocked.text.length > 5 && (await snap()).sites === s1.sites, J(blocked));

  // yol üstüne: düğme sökümü söyler, tek basış yeter
  spot = await spotOf('cabin', true);
  await touch.tap(spot.at.x, spot.at.y);
  const road = await bar();
  const s2 = await snap();
  await frames(page);
  await press(OK);
  check('c) yol üstüne: düğme "Yolu sök ve kur" der, ikinci dokunuş istemez', road.ok === 'Yolu sök ve kur' && /yol karosu/.test(road.text) && s2.sites === s1.sites && (await snap()).sites === s2.sites + 1, J(road));

  // taşıma
  const mover = await ev(() => {
    const scene = game.scenes.current;
    const b = game.state.buildings.find((x) => x.type === 'cabin' && !scene.construction.moveBlocker(x));
    game.events.emit('ui:startMove', { id: b.id });
    return { id: b.id, tool: scene.tools.tool, moving: Boolean(scene.tools.moving) };
  });
  spot = await spotOf('cabin');
  const s3 = await snap();
  await touch.tap(spot.at.x, spot.at.y);
  const mbar = await bar();
  const s4 = await snap();
  await press(NO);
  check('c) taşıma: dokunuş taşımaz, düğme "Taşı"; Vazgeç hiçbir şey harcamaz', mover.moving && mbar.ok === 'Taşı' && !mbar.off && J(s3) === J(s4) && J(await snap()) === J(s3) && !(await ev((id) => game.scenes.current.world.getBuilding(id).move, mover.id)), J(mbar));
  await ev((id) => game.events.emit('ui:startMove', { id }), mover.id);
  await touch.tap(spot.at.x, spot.at.y);
  await press(OK);
  s = await ev((id) => ({ move: Boolean(game.scenes.current.world.getBuilding(id).move), tool: game.scenes.current.tools.tool }), mover.id);
  check('c) taşıma: Taşı düğmesiyle başlar, araç seçime döner', s.move && s.tool === 'select' && (await snap()).wood < s3.wood, J(s));

  // ---- d) Topla fırçası ve ikinci parmak
  const trees = () => ev(() => {
    const scene = game.scenes.current;
    const o = scene.map.openBounds;
    let best = null;
    for (let y = o.y0 + 4; y < o.y1 - 4; y++) for (let x = o.x0 + 4; x < o.x1 - 8; x++) {
      let n = 0;
      for (let i = 0; i < 6; i++) if (scene.jobs.harvestKind(x + i, y) === scene.jobs.harvestKind(x, y) && scene.jobs.isHarvestable(x + i, y) && !scene.jobs.jobAt(x + i, y)) n++;
      if (scene.jobs.isHarvestable(x, y) && !scene.jobs.jobAt(x, y) && (!best || n > best.n)) best = { x, y, n };
    }
    T.center(best.x + 2, best.y);
    return { ...best, a: T.screen(best.x, best.y), b: T.screen(best.x + 5, best.y) };
  });
  await ev(() => game.events.emit('ui:setTool', { tool: 'harvest' }));
  let row = await trees();
  let jobs = await ev(() => T.jobs());
  await touch.drag(row.a, row.b);
  s = await ev(() => T.jobs());
  check('d) Topla: tek parmak sürükleme emir verir', s >= jobs + Math.min(2, row.n), `${row.n} aday, ${jobs} -> ${s}`);
  row = await trees();
  jobs = await ev(() => T.jobs());
  const c0 = await cam(page);
  const other = { x: row.a.x + 120, y: row.a.y + 60 };
  await touch.down(row.a);
  await page.waitForTimeout(40);
  await touch.down(row.a, other);
  for (let i = 1; i <= 8; i++) { await touch.move({ x: row.a.x + i * 8, y: row.a.y }, { x: other.x + i * 8, y: other.y }); await page.waitForTimeout(16); }
  await touch.up();
  await frames(page);
  s = await ev(() => ({ jobs: T.jobs(), stroke: game.scenes.current.tools.stroke, phase: game.input.touch.phase, n: game.input.touch.pointers.size, held: game.input.mouse.leftHeld }));
  check('d) iki parmakla başlayan hareket hiç emir vermez, kamera kayar, basılı durum kalmaz', s.jobs === jobs && !s.stroke && s.phase === 'idle' && s.n === 0 && !s.held && Math.abs((c0.x - (await cam(page)).x) * c0.zoom - 64) < 3, J(s));
  row = await trees();
  await touch.drag(row.a, await ev(({ x, y }) => T.screen(x + 1, y), row), { end: false });
  jobs = await ev(() => T.jobs());
  const c1 = await cam(page);
  const f1 = await ev(({ x, y }) => T.screen(x + 1, y), row);
  const f2 = { x: f1.x, y: f1.y + 120 };
  await touch.down(f1, f2);
  for (let i = 1; i <= 10; i++) { await touch.move({ x: f1.x + i * 10, y: f1.y }, { x: f2.x + i * 10, y: f2.y }); await page.waitForTimeout(16); }
  const mid = await ev(() => ({ jobs: T.jobs(), stroke: Boolean(game.scenes.current.tools.stroke) }));
  await touch.up({ x: f1.x + 100, y: f1.y }); // yalnızca ikinci parmak kalkar
  await frames(page);
  await touch.up();
  await frames(page);
  s = await ev(() => ({ jobs: T.jobs(), stroke: Boolean(game.scenes.current.tools.stroke), phase: game.input.touch.phase }));
  check('d) fırça sırasında ikinci parmak: emir verme durur, kamera kayar, sonra basılı durum kalmaz', mid.jobs === jobs && !mid.stroke && s.jobs === jobs && !s.stroke && s.phase === 'idle' && Math.abs((c1.x - (await cam(page)).x) * c1.zoom - 100) < 4, J([jobs, mid, s, c1, await cam(page)]));
  // pointercancel, sekme değişimi, döndürme
  const held = async (end) => {
    row = await trees();
    await touch.drag(row.a, row.b, { end: false });
    await end();
    await frames(page);
    const r = await ev(() => ({ stroke: Boolean(game.scenes.current.tools.stroke), phase: game.input.touch.phase, n: game.input.touch.pointers.size }));
    await touch.cancel().catch(() => {});
    return !r.stroke && r.phase === 'idle' && r.n === 0;
  };
  const cancelled = await held(() => touch.cancel());
  const blurred = await held(() => ev(() => window.dispatchEvent(new Event('blur'))));
  const rotated = await held(() => page.setViewportSize({ width: 810, height: 1080 }));
  await page.setViewportSize(SIZES[2]);
  check('d) pointercancel, odak kaybı ve ekran döndürme basılı durum bırakmaz', cancelled && blurred && rotated, J({ cancelled, blurred, rotated }));

  // ---- e) Yık
  await ev(() => game.events.emit('ui:setTool', { tool: 'demolish' }));
  const target = await ev(() => { const c = game.scenes.current.construction; const b = game.state.buildings.find((x) => x.type === 'cabin' && x.underConstruction && x.moveFor === null); c.complete(b); // içinde kimse yaşamayan bitmiş kulübe
    T.center(b.tileX, b.tileY + 1); return { id: b.id, name: b.name, tx: b.tileX, ty: b.tileY + 1, ...T.screen(b.tileX, b.tileY + 1) }; });
  const exists = (id) => ev((id) => Boolean(game.scenes.current.world.getBuilding(id)), id);
  await touch.tap(target.x, target.y);
  await touch.tap(target.x, target.y);
  const ask = await bar();
  check('e) Yık: dokunuş (iki kez de) yapıyı yıkmaz; adıyla onay çıkar', (await exists(target.id)) && !ask.hidden && ask.ok === 'Yık' && ask.text.includes(target.name), J([ask, target, await ev((t) => [game.scenes.current.construction.describeDemolish(t.tx, t.ty).reason, T.free(t), game.input.touch.phase, document.elementFromPoint(t.x, t.y).className], target)]));
  await press(NO);
  check('e) Vazgeç yapıyı bırakır, araç açık kalır', (await exists(target.id)) && (await bar()).hidden && (await ev(() => game.scenes.current.tools.tool)) === 'demolish');
  await touch.drag(target, { x: target.x + 150, y: target.y });
  const site = await ev(() => { const b = game.state.buildings.find((x) => x.underConstruction && x.moveFor === null); T.center(b.tileX, b.tileY); return { id: b.id, ...T.screen(b.tileX, b.tileY) }; });
  await touch.tap(site.x, site.y);
  await touch.drag(site, { x: site.x + 150, y: site.y });
  check('e) yapıdan ve şantiyeden başlayan sürükleme de onları yıkmaz', (await exists(target.id)) && (await exists(site.id)));
  const again = await ev(({ tx, ty }) => { T.center(tx, ty); return T.screen(tx, ty); }, target);
  await touch.tap(again.x, again.y);
  await press(OK);
  check('e) Yık düğmesi yıkar', !(await exists(target.id)));
  await ev(() => game.events.emit('ui:setTool', { tool: 'select' }));

  // Sayfa kaymaz / büyümez
  const css = await ev(() => ({ canvas: getComputedStyle(document.querySelector('#game-canvas')).touchAction, root: getComputedStyle(document.documentElement).touchAction, over: getComputedStyle(document.body).overscrollBehaviorY }));
  check('sayfa kendisi kaymaz, büyümez, aşağı çekince yenilenmez', css.canvas === 'none' && css.root === 'pan-x pan-y' && css.over === 'none', J(css));
  await ev(() => game.events.emit('ui:toggleSettings'));
  await frames(page);
  await ev(() => Promise.all(document.querySelector('.modal-window:not([hidden])').getAnimations().map((a) => a.finished)));
  const list = await page.locator('.settings-panel').boundingBox();
  await touch.drag({ x: list.x + 30, y: list.y + list.height - 60 }, { x: list.x + 30, y: list.y + 80 });
  await until(page, () => document.querySelector('.settings-panel').scrollTop > 50);
  check('pencerelerin içi parmakla kayar', (await ev(() => document.querySelector('.settings-panel').scrollTop)) > 50);
  await ev(() => game.events.emit('ui:toggleSettings'));
  errors.push(...errs);
  await context.close();
};

// ---- f) fare: davranış aynı; iki girdisi olan cihazda son kullanılan geçerli
const mouse = async () => {
  const { context, page, errors: errs, touch } = await openTouch(browser, { viewport: { width: 1280, height: 800 }, fine: true });
  await calm(page);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const find = (roads) => ev((roads) => {
    const scene = game.scenes.current;
    const pl = scene.world.landmarks.plaza;
    for (let r = 4; r < 24; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const a = scene.construction.anchorFor('cabin', pl.centerX + dx, pl.centerY + dy);
      const c = scene.construction.checkPlacement('cabin', a.x, a.y, { roads: true });
      if (c.ok && c.roads.length > 0 === roads) { T.center(pl.centerX + dx, pl.centerY + dy); return T.screen(pl.centerX + dx, pl.centerY + dy); }
    }
    return null;
  }, roads);
  const wait = () => frames(page);
  await page.mouse.move(640, 300);
  await ev(() => game.events.emit('ui:setTool', { tool: 'build', buildType: 'cabin' }));
  let at = await find(false);
  let n = await ev(() => T.sites());
  await page.mouse.move(at.x, at.y);
  await wait();
  const noBar = await ev(() => document.querySelector('.touch-confirm').hidden && !document.documentElement.classList.contains('is-touch'));
  await page.mouse.click(at.x, at.y);
  await wait();
  check('f) fare: tek tık kurar, dokunmatik çubuk görünmez', noBar && (await ev(() => T.sites())) === n + 1);
  at = await find(true);
  n = await ev(() => T.sites());
  await page.mouse.move(at.x, at.y);
  await wait();
  await page.mouse.click(at.x, at.y);
  await wait();
  const once = await ev(() => T.sites());
  await page.mouse.click(at.x, at.y);
  await wait();
  check('f) fare: yol üstünde ilk tık işaretler, ikinci tık kurar', once === n && (await ev(() => T.sites())) === n + 1);
  await ev(() => game.events.emit('ui:setTool', { tool: 'select' }));
  const c0 = await cam(page);
  await page.mouse.move(640, 300);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(700, 340, { steps: 4 });
  await page.mouse.up({ button: 'right' });
  await wait();
  const c1 = await cam(page);
  await page.mouse.down();
  await page.mouse.move(600, 300, { steps: 4 });
  await page.mouse.up();
  await wait();
  const c2 = await cam(page);
  await page.mouse.wheel(0, -100);
  await wait();
  check('f) fare: sağ tuş kaydırır, sol tuş kaydırmaz, tekerlek bir adım yakınlaştırır', Math.abs((c0.x - c1.x) * 3 - 60) < 2 && J(c1) === J(c2) && (await cam(page)).zoom === c2.zoom + 1, J([c0, c1, c2]));
  await page.mouse.wheel(0, 100);
  await wait();
  // Topla: basılı tutunca hemen boyar
  const tree = await ev(() => { const scene = game.scenes.current; const o = scene.map.openBounds; for (let y = o.y0 + 5; y < o.y1 - 5; y++) for (let x = o.x0 + 5; x < o.x1 - 5; x++) if (scene.jobs.isHarvestable(x, y) && !scene.jobs.jobAt(x, y)) { T.center(x, y); const p = T.screen(x, y); if (T.free(p)) return p; } return null; });
  await ev(() => game.events.emit('ui:setTool', { tool: 'harvest' }));
  n = await ev(() => T.jobs());
  await page.mouse.move(tree.x, tree.y);
  await page.mouse.down();
  await wait();
  const pressed = await ev(() => T.jobs());
  await page.mouse.up();
  check('f) fare: Topla basınca hemen emir verir', pressed === n + 1, `${n} -> ${pressed}`);
  await wait();
  // Aynı cihazda parmak, sonra yine fare
  await ev(() => game.events.emit('ui:setTool', { tool: 'build', buildType: 'cabin' }));
  at = await find(false);
  n = await ev(() => T.sites());
  await touch.tap(at.x, at.y);
  await until(page, () => !document.querySelector('.touch-confirm').hidden);
  await wait();
  const finger = await ev(() => ({ n: T.sites(), bar: !document.querySelector('.touch-confirm').hidden }));
  await page.mouse.move(at.x + 5, at.y + 5);
  await page.mouse.move(at.x, at.y);
  await until(page, () => document.querySelector('.touch-confirm').hidden);
  await wait();
  const back = await ev(() => document.querySelector('.touch-confirm').hidden);
  await page.mouse.click(at.x, at.y);
  await wait();
  check('f) iki girdili cihaz: parmakla Kur çubuğu, fareye dönünce tek tık', finger.n === n && finger.bar && back && (await ev(() => T.sites())) === n + 1, J([n, finger, back]));
  errors.push(...errs);
  await context.close();
};

// Bölümler ayrı sayfalarda, aynı anda koşar; --only-a yalnızca a (eski kodda denemek için)
const parts = process.argv.includes('--only-a') ? SIZES.map((v) => () => sizes(v)) : [...SIZES.map((v) => () => sizes(v)), tools, mouse];
for (const r of await Promise.allSettled(parts.map((p) => p()))) if (r.status === 'rejected') check('bölüm sonuna dek koştu', false, String(r.reason?.stack ?? r.reason).slice(0, 400));

const ok = report(errors);
await browser.close();
process.exit(ok ? 0 : 1);
