// (G) Grafik tercihleri: hazır ayar ve her efektin açık/kapalı + gücü. Yalnızca bu cihazda (localStorage) saklanır,
// oyun kaydına girmez. Adreste ?gfx=off|low|medium|high o oturum için hazır ayarı zorlar (kaydedilmez; testler için).
import { GFX_STORAGE_KEY, GFX_EFFECTS, GFX_PRESETS, GFX_DEFAULT_PRESET, GFX_SOFTWARE_PRESET, GFX_SOFTWARE_RENDERER } from '../data/graphics.js';

const clampAmount = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

/** Hazır ayardan tam bir ayar nesnesi üretir. */
export function presetSettings(key) {
  const preset = GFX_PRESETS[key] ?? GFX_PRESETS[GFX_DEFAULT_PRESET];
  const effects = {};
  for (const { key: k } of GFX_EFFECTS) {
    const [on, amount] = preset.effects[k];
    effects[k] = { on, amount };
  }
  return { preset: GFX_PRESETS[key] ? key : GFX_DEFAULT_PRESET, quality: preset.quality, effects };
}

/** Kaydedilmiş metni doğrular; bozuksa null (varsayılana dönülür). */
export function parseSettings(text) {
  try {
    const raw = JSON.parse(text);
    if (!raw || typeof raw !== 'object') return null;
    const base = presetSettings(GFX_PRESETS[raw.preset] ? raw.preset : GFX_DEFAULT_PRESET);
    const out = { preset: GFX_PRESETS[raw.preset] || raw.preset === 'custom' ? raw.preset : base.preset, quality: ['low', 'medium', 'high'].includes(raw.quality) ? raw.quality : base.quality, effects: base.effects };
    for (const { key } of GFX_EFFECTS) {
      const e = raw.effects?.[key];
      if (e && typeof e === 'object') out.effects[key] = { on: e.on === true, amount: clampAmount(e.amount ?? base.effects[key].amount) };
    }
    return out;
  } catch {
    return null;
  }
}

function readStored() {
  try {
    const text = localStorage.getItem(GFX_STORAGE_KEY);
    return text ? parseSettings(text) : null;
  } catch {
    return null;
  }
}

function readUrlPreset() {
  try {
    const key = new URLSearchParams(location.search).get('gfx');
    return key && GFX_PRESETS[key] ? key : null;
  } catch {
    return null;
  }
}

export class GraphicsSettings {
  /** @param {{ software?: boolean }} env software: ekran kartı yok (yazılım çizici) */
  constructor({ software = false } = {}) {
    this.listeners = [];
    this.persist = true;
    const forced = readUrlPreset();
    if (forced) {
      this.value = presetSettings(forced);
      this.persist = false;
    } else {
      this.value = readStored() ?? presetSettings(software ? GFX_SOFTWARE_PRESET : GFX_DEFAULT_PRESET);
    }
  }

  get() {
    return this.value;
  }

  effect(key) {
    const e = this.value.effects[key];
    return e && e.on ? e.amount / 100 : 0;
  }

  anyOn() {
    return GFX_EFFECTS.some(({ key }) => this.effect(key) > 0);
  }

  onChange(fn) {
    this.listeners.push(fn);
  }

  setPreset(key) {
    if (!GFX_PRESETS[key]) return;
    this.value = presetSettings(key);
    this.commit();
  }

  /** Bir efekti açar/kapatır ya da gücünü değiştirir; hazır ayar "Özel" olur (değerler bir hazır ayarla birebir aynıysa onun adı kalır). */
  setEffect(key, { on, amount } = {}) {
    const e = this.value.effects[key];
    if (!e) return;
    if (on !== undefined) e.on = Boolean(on);
    if (amount !== undefined) e.amount = clampAmount(amount);
    this.value.preset = this.matchPreset();
    this.commit();
  }

  matchPreset() {
    for (const key of Object.keys(GFX_PRESETS)) {
      const p = presetSettings(key);
      if (p.quality !== this.value.quality) continue;
      if (GFX_EFFECTS.every(({ key: k }) => p.effects[k].on === this.value.effects[k].on && p.effects[k].amount === this.value.effects[k].amount)) return key;
    }
    return 'custom';
  }

  commit() {
    if (this.persist) {
      try {
        localStorage.setItem(GFX_STORAGE_KEY, JSON.stringify(this.value));
      } catch {
        /* depolama dolu ya da kapalı: tercih bu oturumda kalır */
      }
    }
    for (const fn of this.listeners) fn(this.value);
  }
}

/** (G) WebGL desteğini bir kez yoklar: { webgl, software } (software: ekran kartı yerine yazılım çizici). */
export function probeWebGL() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl');
    if (!gl) return { webgl: false, software: false };
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { webgl: true, software: GFX_SOFTWARE_RENDERER.test(name) };
  } catch {
    return { webgl: false, software: false };
  }
}

let shared = null;
/** Oyun boyunca tek grafik ayarı (sahne ve Ayarlar penceresi aynı nesneyi kullanır). */
export function getGraphicsSettings() {
  if (!shared) {
    const support = probeWebGL();
    shared = new GraphicsSettings({ software: support.software });
    shared.support = support;
    shared.failed = false; // efekt kanalı bu oturumda çöktüyse true (klasik görünüme dönülür)
  }
  return shared;
}
