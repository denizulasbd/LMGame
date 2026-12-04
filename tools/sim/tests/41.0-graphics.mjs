// Aşama 41.0 — Grafik efektleri (gerçek ışık, parıltı, güneş gölgeleri, su yansımaları, renk, kenar kararması).
// Kullanım: node tools/sim/tests/41.0-graphics.mjs [--verbose]   ya da   node tools/sim/gate.mjs --quick --only 41.0
// Başsız Chromium yazılımla çizer (SwiftShader): varsayılan hazır ayar "Kapalı" olmalı; efektler elle açılınca çalışmalı.
import { openGame, createChecks } from '../lib.mjs';

const { browser, page, errors } = await openGame({ seed: 42 });
const { results, report } = createChecks();
const out = await page.evaluate(async () => {
  const { game } = window;
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const sc = game.scenes.current;
  const gfx = sc.gfx;
  const settings = gfx.settings;
  const { sunShadow } = await import('/src/rendering/SunShadows.js');
  const { parseSettings, presetSettings } = await import('/src/rendering/GraphicsSettings.js');
  const { GFX_STORAGE_KEY } = await import('/src/data/graphics.js');

  // Ekranın seyrek bir ızgarasından parlaklık toplamı ve imzası (iki çizimi karşılaştırmak için)
  const sample = () => {
    const { width, height } = game.renderer;
    const data = game.renderer.ctx.getImageData(0, 0, width, height).data;
    let sum = 0;
    let sig = 0;
    for (let y = 4; y < height; y += 23) {
      for (let x = 4; x < width; x += 19) {
        const i = (y * width + x) * 4;
        sum += data[i] + data[i + 1] + data[i + 2];
        sig = (sig * 31 + data[i] * 7 + data[i + 1] * 3 + data[i + 2]) % 1000000007;
      }
    }
    return { sum, sig };
  };
  const frame = (hour) => {
    game.state.time.hour = Math.floor(hour);
    game.state.time.minute = Math.round((hour % 1) * 60);
    game.state.weather.cloud = 0;
    game.state.weather.rain = 0;
    sc.render(game.renderer);
    return sample();
  };

  // 1. Varsayılan: yazılım çizicide Kapalı, klasik görünüm
  check('WebGL yoklandı (başsız: yazılım çizici)', settings.support?.webgl === true && settings.support?.software === true, JSON.stringify(settings.support));
  check('varsayılan: yazılım çizicide hazır ayar Kapalı', settings.get().preset === 'off' && !settings.anyOn(), settings.get().preset);
  const offNoon = frame(12);
  check('Kapalı: efekt kanalı çalışmaz', gfx.stats.active === false);

  // 2. Ayar doğrulama
  check('bozuk ayar metni reddedilir', parseSettings('{bozuk') === null && parseSettings('42') === null);
  const partial = parseSettings(JSON.stringify({ preset: 'custom', quality: 'high', effects: { bloom: { on: true, amount: 250 } } }));
  check('kısmi ayar tamamlanır, güç 0-100', partial.effects.bloom.amount === 100 && partial.effects.light.on === presetSettings('medium').effects.light.on && partial.quality === 'high');

  // 3. Güneş geometrisi
  const dawn = sunShadow(7);
  const noon = sunShadow(12.6);
  const dusk = sunShadow(18.5);
  check('gece güneş gölgesi yok', sunShadow(23) === null && sunShadow(3) === null);
  check('sabah gölge batıya, akşam doğuya, öğlen kısa', dawn.dx < -0.5 && dusk.dx > 0.5 && Math.abs(noon.dx) < 0.1 && noon.up < dawn.up, `${dawn.dx.toFixed(2)} ${noon.dx.toFixed(2)} ${dusk.dx.toFixed(2)}`);
  check('bulut gölgeyi siliktirir', sunShadow(12, 1).alpha < noon.alpha);

  // 4. Yalnız gölge: WebGL gerektirmez, öğle görüntüsünü değiştirir
  settings.setPreset('off');
  settings.setEffect('shadows', { on: true, amount: 100 });
  const shadowMorning = frame(8);
  settings.setPreset('off');
  const plainMorning = frame(8);
  check('güneş gölgeleri çizime girer', shadowMorning.sig !== plainMorning.sig && shadowMorning.sum < plainMorning.sum, `${shadowMorning.sum} < ${plainMorning.sum}`);
  check('hazır ayar dışı değişiklik "Özel" olur', (() => { settings.setEffect('bloom', { on: true }); const p = settings.get().preset; settings.setPreset('off'); return p === 'custom'; })());

  // 5. Bütün efektler (Yüksek): gece ve gündüz kanal çalışır, çöküş yok
  settings.setPreset('high');
  const highNight = frame(22);
  check('Yüksek: efekt kanalı çalıştı', gfx.stats.active === true && !settings.failed && !gfx.postfx.failed, `fx ${gfx.stats.fxMs.toFixed(1)} ms`);
  settings.setPreset('off');
  const offNight = frame(22);
  check('gece: efektler görüntüyü değiştirir', highNight.sig !== offNight.sig, `${highNight.sum} / ${offNight.sum}`);
  settings.setPreset('high');
  const highNoon = frame(12);
  check('gündüz: görüntü kararmaz (efektler ±%25 içinde)', highNoon.sum > offNoon.sum * 0.75 && highNoon.sum < offNoon.sum * 1.25, `${highNoon.sum} / ${offNoon.sum}`);

  // 6. Su maskesi: kameradaki nehir bulunur
  const map = sc.map;
  let water = null;
  for (let y = map.y0; y < map.y1 && !water; y++) for (let x = map.x0; x < map.x1 && !water; x++) if (map.get(x, y) === 'water') water = { x, y };
  sc.camera.centerOn(water.x * 16, water.y * 16, game.renderer.width, game.renderer.height);
  const mask = gfx.buildWaterMask(game.renderer, sc.camera, map);
  check('su maskesi nehri bulur', mask && mask.data.some((v, i) => i % 4 === 0 && v === 255), mask ? `${mask.w}x${mask.h}` : 'yok');
  frame(10);
  check('su ekrandayken nesne aynası kurulur', gfx.reflCanvas !== null);

  // 7. Çöküş: klasik görünüme dönülür
  settings.failed = true;
  frame(22);
  check('kanal çöktüyse klasik görünüm', gfx.stats.active === false);
  settings.failed = false;

  // 8. Kayıt: grafik tercihi oyun kaydına girmez, cihazda saklanır
  const json = JSON.stringify(game.state.toJSON());
  check('kayıtta grafik alanı yok', !/"graphics"|"gfx"|bloom/.test(json));
  check('tercih localStorage\'da', JSON.parse(localStorage.getItem(GFX_STORAGE_KEY) ?? 'null')?.preset === 'high');

  // 9. Ayarlar penceresi
  game.events.emit('ui:toggleSettings');
  const section = document.querySelector('.settings-graphics');
  section?.querySelector('[data-preset="low"]')?.click();
  check('Ayarlar > Grafik: hazır ayar düğmesi çalışır', settings.get().preset === 'low' && section.querySelector('[data-preset="low"]').classList.contains('is-active'));
  section?.querySelector('.settings-gfx-row[data-effect="water"] .settings-gfx-toggle')?.click();
  check('Ayarlar > Grafik: efekt aç/kapat', settings.get().effects.water.on === false && settings.get().preset === 'custom');
  check('Ayarlar > Grafik: 6 efekt satırı', section.querySelectorAll('.settings-gfx-row').length === 6);
  game.events.emit('ui:toggleSettings');
  settings.setPreset('off');
  return out;
});
results.push(...out);
// Yazılım çizicinin "GPU stall" sürücü notları ve bu testin kendi piksel okumalarının uyarısı hata sayılmaz
const ok = report(errors.filter((e) => !e.includes('GL Driver Message') && !e.includes('willReadFrequently')));
await browser.close();
process.exit(ok ? 0 : 1);
