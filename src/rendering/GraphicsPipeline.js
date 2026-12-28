// (G) Grafik kanalı: sahne ile efektler arasındaki ince köprü. TownScene yalnızca iki yerde çağırır:
//   beforeObjects  : derinlik kuyruğu boşaltılmadan hemen önce (gölgeler zemine, nesnelerin altına; su için nesne aynası)
//   drawAtmosphere : eski "gece ve ışıklar" katmanının yerinde (gerçek ışık, su, parıltı, renk, kenar kararması)
// Bütün efektler kapalıyken ya da WebGL yoksa çizim bugünküyle aynıdır (klasik DayNightOverlay).
import { CONFIG } from '../config.js';
import { AMBIENT_KEYS, GRADE_KEYS, GRADE, LIGHT, BLOOM, GFX_QUALITY } from '../data/graphics.js';
import { getAmbientColor } from './DayNightOverlay.js';
import { getGraphicsSettings } from './GraphicsSettings.js';
import { SunShadows, sunShadow } from './SunShadows.js';
import { PostFX } from './PostFX.js';
import { WaterReflections } from './WaterReflections.js';
import { limitLights } from './LightLimit.js'; // (54.1)
import { clamp, lerp } from '../utils/math.js';

const NIGHT_ALPHA = 0.55;

/** Anahtar kareler arasında doğrusal geçiş: keys [[saat, ...değerler]] -> değerler. */
export function sampleKeys(keys, hour, out = []) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < keys.length - 2 && h > keys[i + 1][0]) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const t = b[0] === a[0] ? 0 : clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
  out.length = a.length - 1;
  for (let k = 1; k < a.length; k++) out[k - 1] = lerp(a[k], b[k], t);
  return out;
}

/** Gerçek ışıkta ortam ışığı (çarpan): saat + bulut/yağmur + mevsim rengi. */
export function ambientLight(hour, weather = null, seasonTint = null) {
  const [r, g, b] = sampleKeys(AMBIENT_KEYS, hour);
  const cloud = clamp(weather?.cloud ?? 0, 0, 1);
  const rain = clamp(weather?.rain ?? 0, 0, 1);
  const dim = 1 - cloud * LIGHT.overcastDim - rain * LIGHT.rainDim;
  const out = [r * dim, g * dim, b * dim];
  for (let k = 0; k < 3; k++) out[k] = lerp(out[k], out[k] * LIGHT.overcastTint[k], cloud);
  if (seasonTint && seasonTint.a > 0) {
    const day = 1 - clamp(getAmbientColor(hour).a / NIGHT_ALPHA, 0, 1);
    const t = clamp(seasonTint.a * LIGHT.seasonTintGain * day, 0, 1);
    const tint = [seasonTint.r / 255, seasonTint.g / 255, seasonTint.b / 255];
    for (let k = 0; k < 3; k++) out[k] = lerp(out[k], out[k] * tint[k], t);
  }
  return out;
}

export class GraphicsPipeline {
  constructor() {
    this.settings = getGraphicsSettings();
    this.shadows = new SunShadows();
    this.reflections = new WaterReflections();
    this.reflCanvas = null;
    this.postfx = new PostFX();
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d');
    this.mask = { x0: 0, y0: 0, w: 0, h: 0, data: new Uint8Array(4) };
    this.stats = { fxMs: 0, fps: 0, frames: 0, last: 0, active: false };
    this.grade = [];
    this.params = {};
  }

  /** Efekt kanalı kullanılabilir mi (WebGL var ve çökmedi). */
  get shaderReady() {
    return this.settings.support?.webgl !== false && !this.postfx.failed && !this.settings.failed;
  }

  /** Derinlik kuyruğu boşaltılmadan önce: güneş gölgeleri (WebGL gerektirmez) ve su için nesne aynası. */
  beforeObjects(renderer, camera, queue, hour, weather) {
    this.reflCanvas = null;
    if (this.shaderReady && this.settings.effect('water') > 0) this.reflCanvas = this.reflections.build(renderer, camera, queue);
    const amount = this.settings.effect('shadows');
    if (amount <= 0) return;
    const sun = sunShadow(hour, weather?.cloud ?? 0);
    if (sun) this.shadows.draw(renderer, camera, queue, sun, amount);
  }

  /**
   * Eski "gece ve ışıklar" katmanı. dayNight: klasik örtü (gerçek ışık kapalıyken ya da WebGL yoksa çizilir).
   * @param {{ hour:number, lights:object[], weather:object, seasonTint:object, map:object, time:number, dayNight:object, camera:object }} f
   */
  drawAtmosphere(renderer, f) {
    this.tickFps();
    const s = this.settings;
    const ready = this.shaderReady;
    const light = ready ? s.effect('light') : 0;
    if (light <= 0) f.dayNight.render(renderer, f.camera, f.hour, f.lights, f.weather, f.seasonTint, f.snow);
    const bloom = ready ? s.effect('bloom') : 0;
    const water = ready ? s.effect('water') : 0;
    const grading = ready ? s.effect('grading') : 0;
    const vignette = ready ? s.effect('vignette') : 0;
    this.stats.active = light + bloom + water + grading + vignette > 0;
    if (!this.stats.active) return;
    const started = performance.now();
    try {
      if (!this.postfx.init()) return;
      this.postfx.apply(renderer, this.frameParams(renderer, f, { light, bloom, water, grading, vignette }));
    } catch (error) {
      // Efekt kanalı çöktü: bu oturumda klasik görünüm; kare bozulmasın diye klasik örtüyü şimdi çiz
      s.failed = true;
      if (light > 0) f.dayNight.render(renderer, f.camera, f.hour, f.lights, f.weather, f.seasonTint, f.snow);
      throw error;
    }
    const ms = performance.now() - started;
    this.stats.fxMs = this.stats.fxMs ? this.stats.fxMs * 0.9 + ms * 0.1 : ms;
  }

  tickFps() {
    const now = performance.now();
    const st = this.stats;
    st.frames++;
    if (!st.last) st.last = now;
    if (now - st.last >= 1000) {
      st.fps = Math.round((st.frames * 1000) / (now - st.last));
      st.frames = 0;
      st.last = now;
    }
  }

  frameParams(renderer, f, amounts) {
    const quality = GFX_QUALITY[this.settings.get().quality] ?? GFX_QUALITY.medium;
    const { camera, hour, weather } = f;
    const darkness = clamp(getAmbientColor(hour).a / NIGHT_ALPHA, 0, 1);
    const day = 1 - darkness;
    const p = this.params;
    p.zoom = camera.zoom;
    p.camPx = [Math.round(camera.x * camera.zoom), Math.round(camera.y * camera.zoom)];
    p.tile = CONFIG.TILE_SIZE;
    p.time = f.time;
    p.day = day * (1 - clamp(weather?.cloud ?? 0, 0, 1) * 0.7);
    p.night = darkness;
    p.bloomDiv = quality.bloomDiv;
    p.blurPasses = quality.blurPasses;

    // Gerçek ışık
    p.lightCanvas = null;
    p.lightOn = amounts.light > 0;
    p.ambient = [1, 1, 1];
    p.lightGain = 0;
    p.airGlow = 0;
    if (amounts.light > 0) {
      const wet = clamp(weather?.rain ?? 0, 0, 1);
      // Gündüz ışık haritası boştur: hiç kurulmaz (yalnızca ortam ışığı)
      p.lightCanvas = darkness > 0.02 && f.lights.length ? this.buildLightMap(renderer, camera, f.lights, darkness, quality.lightDiv, wet, f.snow) : null;
      p.ambient = ambientLight(hour, weather, f.seasonTint);
      p.lightGain = LIGHT.gain * amounts.light;
      p.airGlow = LIGHT.airGlow * amounts.light;
    }

    // Su
    p.water = amounts.water;
    p.mask = amounts.water > 0 ? this.buildWaterMask(renderer, camera, f.map) : null;
    p.reflCanvas = this.reflCanvas;

    // Parıltı: gündüz zayıf ve yüksek eşikli, gece güçlü
    p.bloom = amounts.bloom > 0 ? BLOOM.gain * amounts.bloom * lerp(BLOOM.dayFactor, 1, darkness) : 0;
    p.bloomThreshold = lerp(BLOOM.thresholdDay, BLOOM.thresholdNight, darkness);

    // Atmosfer ve renk
    const [sat, contrast, warmth, haze] = sampleKeys(GRADE_KEYS, hour, this.grade);
    const cloud = clamp(weather?.cloud ?? 0, 0, 1);
    p.grade = amounts.grading;
    p.sat = sat - cloud * GRADE.overcastDesat;
    p.contrast = contrast;
    p.warm = [1 + GRADE.warmth[0] * warmth, 1 + GRADE.warmth[1] * warmth, 1 + GRADE.warmth[2] * warmth];
    p.hazeColor = GRADE.hazeColor;
    p.haze = haze;
    p.vignette = amounts.vignette;
    return p;
  }

  /** Işık haritası: ekranın küçük bir kopyasında her ışığın renkli halkası (toplamsal). */
  buildLightMap(renderer, camera, lights, darkness, div, wet, snow = false) {
    const w = Math.max(1, Math.ceil(renderer.width / div));
    const h = Math.max(1, Math.ceil(renderer.height / div));
    const canvas = this.lightCanvas;
    const ctx = this.lightCtx;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    if (darkness <= 0.02 || !lights.length) return canvas;
    ctx.globalCompositeOperation = 'lighter';
    const scale = camera.zoom / div;
    const spread = 1 + wet * LIGHT.wetGain;
    const onScreen = (this.onScreen ??= []);
    onScreen.length = 0;
    for (const light of lights) {
      const x = (light.x - camera.x) * scale;
      const y = (light.y - camera.y) * scale;
      const r = light.radius * scale * spread;
      if (x + r >= 0 && y + r >= 0 && x - r <= w && y - r <= h) onScreen.push(light);
    }
    limitLights(onScreen, snow); // (54.1) üst üste binenlerin toplamına tavan
    for (const light of onScreen) {
      const x = (light.x - camera.x) * scale;
      const y = (light.y - camera.y) * scale;
      const r = light.radius * scale * spread;
      const k = clamp(light.beam * darkness, 0, 1);
      const [lr, lg, lb] = light.color;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${lr}, ${lg}, ${lb}, ${k.toFixed(3)})`);
      g.addColorStop(0.5, `rgba(${lr}, ${lg}, ${lb}, ${(k * 0.45).toFixed(3)})`);
      g.addColorStop(1, `rgba(${lr}, ${lg}, ${lb}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    return canvas;
  }

  /** Su maskesi: görünen alanda karo başına bir piksel (R = su). Ekranda su yoksa null. */
  buildWaterMask(renderer, camera, map) {
    const size = CONFIG.TILE_SIZE;
    const view = camera.getViewBounds(renderer.width, renderer.height);
    const x0 = Math.floor(view.left / size) - 1;
    const y0 = Math.floor(view.top / size) - 1;
    const w = Math.max(1, Math.ceil(view.right / size) + 1 - x0);
    const h = Math.max(1, Math.ceil(view.bottom / size) + 1 - y0);
    const m = this.mask;
    if (m.data.length !== w * h * 4) m.data = new Uint8Array(w * h * 4);
    const data = m.data;
    let any = false;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const water = map.get(x0 + x, y0 + y) === 'water';
        data[i] = water ? 255 : 0;
        data[i + 3] = 255;
        if (water) any = true;
      }
    }
    m.x0 = x0;
    m.y0 = y0;
    m.w = w;
    m.h = h;
    return any ? m : null;
  }
}
