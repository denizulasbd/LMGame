// Aşama 34.4 — döngü güvenliği: hata fırlatan çizim katmanı / sistem döngüyü durdurmaz; bozuk kamera meydana döner;
// sekme odağı kaybolunca tuşlar bırakılır; Home kasabaya döndürür.
// Kullanım: node tools/sim/tests/34.4-safety.mjs [--verbose]
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 5 });
const { results, report } = createChecks();
const out = await page.evaluate(async () => {
  const { sim, game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const scene = game.scenes.current;
  const logged = [];
  const origError = console.error;
  console.error = (...a) => { logged.push(a.join(' ')); };
  const plaza = scene.world.landmarks.plaza;
  const T = 16;
  const plazaPx = { x: plaza.centerX * T, y: plaza.centerY * T };
  const viewCenter = () => ({
    x: scene.camera.x + game.renderer.width / scene.camera.zoom / 2,
    y: scene.camera.y + game.renderer.height / scene.camera.zoom / 2,
  });

  sim.step(300);
  game.render(0);
  check('başlangıç: kare çizilir, hata yok', logged.length === 0, logged.join(' | '));

  // --- 1. hata fırlatan çizim katmanı: karedeki öteki katmanlar yine çizilir, hata bir kez yazılır
  let flyDraws = 0;
  const realDraw = scene.fireflies.draw.bind(scene.fireflies);
  scene.fireflies.draw = () => { throw new Error('deneme-çizim-hatası'); };
  const realRain = scene.weatherFx.drawRain.bind(scene.weatherFx);
  let rainDraws = 0;
  scene.weatherFx.drawRain = (...a) => { rainDraws++; return realRain(...a); };
  const realCursor = scene.drawSelectedBuilding.bind(scene);
  let selectedDraws = 0;
  scene.drawSelectedBuilding = (...a) => { selectedDraws++; return realCursor(...a); };
  let threw = false;
  try { for (let i = 0; i < 5; i++) game.render(0); } catch { threw = true; }
  check('çizim katmanı hata fırlatınca render dışarı hata atmaz', !threw);
  check('hata konsola yalnızca bir kez yazıldı (5 karede)', logged.filter((l) => l.includes('deneme-çizim-hatası')).length === 1, `${logged.filter((l) => l.includes('deneme-çizim-hatası')).length}`);
  check('bozuk katmandan sonraki katmanlar çizildi', rainDraws === 5 && selectedDraws === 5, `yağmur ${rainDraws}, seçim ${selectedDraws}`);
  check('çizim kuyruğu temiz (artık öğe yok)', scene.queue.count === 0, `${scene.queue.count}`);
  // hata fırlatan bir queued çizim öğesi (34.3b türü): kuyruk boşaltılır, sonraki kare çalışır
  scene.queue.addCustom(0, () => { throw new Error('deneme-kuyruk-hatası'); });
  for (let i = 0; i < 2; i++) game.render(0);
  check('kuyruktaki öğe hata fırlatsa da sonraki kare çizilir', scene.queue.count === 0 && logged.some((l) => l.includes('deneme-kuyruk-hatası')));
  scene.fireflies.draw = realDraw;
  scene.weatherFx.drawRain = realRain;
  scene.drawSelectedBuilding = realCursor;
  const before = logged.length;
  game.render(0);
  check('katman onarılınca yeniden çizilir, yeni hata yok', logged.length === before);

  // --- 2. hata fırlatan sistem: döngü sürer, öteki sistemler çalışır
  let goodUpdates = 0;
  const bad = { update() { throw new Error('deneme-sistem-hatası'); } };
  const good = { update() { goodUpdates++; } };
  scene.systems.push(bad, good);
  const t0 = game.state.totalMinutes;
  sim.step(120);
  check('hata fırlatan sistemle oyun saati ilerler', game.state.totalMinutes > t0, `${t0} -> ${game.state.totalMinutes}`);
  check('hata fırlatan sistemden sonraki sistem de çalışır', goodUpdates === 120, `${goodUpdates}`);
  check('sistem hatası bir kez yazıldı (120 adımda)', logged.filter((l) => l.includes('deneme-sistem-hatası')).length === 1);
  scene.systems.splice(scene.systems.indexOf(bad), 1);
  scene.systems.splice(scene.systems.indexOf(good), 1);

  // --- 2b. GameLoop son çare: update hata fırlatsa da bir sonraki kare istenir
  let raf = 0;
  const realRaf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => { raf++; return 0; };
  const { GameLoop } = await import('/src/core/GameLoop.js');
  let calls = 0;
  const loop = new GameLoop({ tickRate: 60, update: () => { calls++; throw new Error('deneme-döngü-hatası'); }, render: () => { throw new Error('deneme-döngü-çizim'); } });
  loop.running = true;
  loop.lastTime = 0;
  loop.frame(50);
  window.requestAnimationFrame = realRaf;
  check('GameLoop: güncelleme ve çizim hatasında da sonraki kare istenir', raf === 1 && calls >= 1, `raf ${raf}, çağrı ${calls}`);

  // --- 3. bozuk kamera meydana döner
  scene.camera.x = NaN;
  scene.camera.y = 50;
  sim.step(2);
  game.render(0);
  let c = viewCenter();
  check('NaN kamera x: meydana döner', Number.isFinite(scene.camera.x) && Math.abs(c.x - plazaPx.x) < 40 * T && Math.abs(c.y - plazaPx.y) < 40 * T, `${c.x},${c.y}`);
  scene.camera.x = 1e9;
  scene.camera.y = -1e9;
  game.render(0);
  c = viewCenter();
  check('dünya dışı kamera: meydana döner', Math.abs(c.x - plazaPx.x) < 40 * T && Math.abs(c.y - plazaPx.y) < 40 * T, `${c.x},${c.y}`);
  scene.camera.zoom = NaN;
  sim.step(2);
  check('NaN yakınlaştırma düzelir', Number.isFinite(scene.camera.zoom) && scene.camera.zoom > 0, `${scene.camera.zoom}`);
  // normal gezinti bozulma sayılmaz: A tuşuna uzun süre basılı tutmak kamerayı kenarda durdurur, meydana ışınlamaz
  scene.returnToTown();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA' }));
  sim.step(900);
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyA' }));
  const r = scene.cameraRect();
  const edge = viewCenter();
  check('uzun gezinti: kamera kenarda durur, meydana ışınlanmaz', scene.camera.x >= r.left - 1 && Math.hypot(edge.x - plazaPx.x, edge.y - plazaPx.y) > 3 * T, `${edge.x},${edge.y}`);

  // --- 4. blur sonrası tuşlar bırakılır
  const { input } = game;
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }));
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp' }));
  check('tuşlar basılı (önkoşul)', input.isDown('right') && input.isDown('up'));
  window.dispatchEvent(new Event('blur'));
  check('blur: basılı tuşlar bırakıldı', !input.isDown('right') && !input.isDown('up') && input.keys.size === 0);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA' }));
  check('tuş yeniden basılı (önkoşul)', input.isDown('left'));
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  document.dispatchEvent(new Event('visibilitychange'));
  check('sekme gizlenince (visibilitychange) tuşlar bırakıldı', !input.isDown('left') && input.keys.size === 0);
  delete document.hidden;
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyA' }));

  // --- 5. Home kasabaya döndürür
  scene.returnToTown(); // kamerayı meydana al, sonra uzaklaştır
  scene.camera.x = scene.cameraRect().left;
  scene.camera.y = scene.cameraRect().top;
  scene.clampCamera(scene.camera);
  const far = viewCenter();
  check('önkoşul: kamera meydandan uzakta', Math.hypot(far.x - plazaPx.x, far.y - plazaPx.y) > 10 * T, `${far.x},${far.y}`);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Home' }));
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Home' }));
  sim.step(2);
  c = viewCenter();
  check('Home: kamera meydanın ortasına geldi', Math.hypot(c.x - plazaPx.x, c.y - plazaPx.y) < 3 * T, `${c.x},${c.y} / ${plazaPx.x},${plazaPx.y}`);
  const hasRow = (await import('/src/ui/components/SettingsPanel.js')).CONTROLS.some(([keys]) => keys.includes('Home'));
  check('Ayarlar kısayol listesinde Home satırı var', hasRow);

  console.error = origError;
  out.push({ name: '_logged', ok: true, detail: logged.join('\n') });
  return out;
});
const logged = out.find((o) => o.name === '_logged')?.detail ?? '';
results.push(...out.filter((o) => o.name !== '_logged'));
// Bu testin kasıtlı hataları sayfa hatası sayılmaz
const real = errors.filter((e) => !/deneme-|LMGame\] (çizim katmanı|sistem|güncelleme|çizim)/.test(e));
const ok = report(real);
if (!ok && logged) console.log('Günlük:\n' + logged);
await browser.close();
process.exit(ok ? 0 : 1);
