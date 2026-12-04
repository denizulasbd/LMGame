// (G) Ayarlar > Grafik bölümü: hazır ayar düğmeleri (Kapalı / Düşük / Orta / Yüksek; elle değiştirince "Özel") ve her efekt
// için Açık / Kapalı + güç kaydırıcısı. Tercih bu cihazda saklanır, kayda girmez. Kare hızı yalnızca pencere açıkken yazılır.
import { el } from '../dom.js';
import { GFX_EFFECTS, GFX_PRESETS, GFX_TEXT } from '../../data/graphics.js';

export class GraphicsSection {
  /** @param {import('../../rendering/GraphicsSettings.js').GraphicsSettings} settings */
  constructor(settings) {
    this.settings = settings;
    const button = (label, title, onClick, cls) => {
      const b = el('button', { className: `hud-btn settings-btn ${cls}`, type: 'button', text: label, title, tabIndex: -1 });
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', onClick);
      return b;
    };
    this.presetButtons = Object.entries(GFX_PRESETS).map(([key, def]) => {
      const b = button(def.name, def.hint, () => settings.setPreset(key), 'settings-gfx-preset');
      b.dataset.preset = key;
      return b;
    });
    this.customTag = el('span', { className: 'settings-note settings-gfx-custom', text: GFX_TEXT.custom });
    this.rows = GFX_EFFECTS.map(({ key, name, hint }) => {
      const toggle = button('', hint, () => settings.setEffect(key, { on: !settings.get().effects[key].on }), 'settings-gfx-toggle');
      const slider = el('input', { className: 'settings-gfx-slider', type: 'range', min: '0', max: '100', step: '5', title: `${name}: ${GFX_TEXT.amount}`, tabIndex: -1 });
      slider.addEventListener('input', () => settings.setEffect(key, { amount: Number(slider.value), on: true }));
      const value = el('span', { className: 'settings-note settings-gfx-value' });
      const row = el('div', { className: 'settings-row settings-gfx-row', dataset: { effect: key } }, [el('span', { className: 'settings-label settings-gfx-name', text: name, title: hint }), toggle, slider, value]);
      return { key, row, toggle, slider, value };
    });
    this.note = el('div', { className: 'settings-note settings-gfx-note' });
    this.fps = el('div', { className: 'settings-note settings-gfx-fps' });
    this.element = el('div', { className: 'settings-section settings-graphics' }, [
      el('div', { className: 'building-section-title', text: GFX_TEXT.section }),
      el('div', { className: 'settings-row' }, [el('span', { className: 'settings-label', text: GFX_TEXT.presetLabel }), ...this.presetButtons, this.customTag]),
      ...this.rows.map((r) => r.row),
      this.note,
      this.fps,
    ]);
    settings.onChange(() => this.sync());
    this.sync();
  }

  sync() {
    const v = this.settings.get();
    for (const b of this.presetButtons) b.classList.toggle('is-active', b.dataset.preset === v.preset);
    this.customTag.hidden = v.preset !== 'custom';
    for (const r of this.rows) {
      const e = v.effects[r.key];
      r.toggle.textContent = e.on ? GFX_TEXT.on : GFX_TEXT.off;
      r.toggle.classList.toggle('is-active', e.on);
      if (document.activeElement !== r.slider) r.slider.value = String(e.amount);
      r.row.classList.toggle('is-off', !e.on);
      r.value.textContent = `%${e.amount}`;
    }
  }

  /** Pencere açıkken her karede: destek notu ve kare hızı. stats: GraphicsPipeline.stats (sahne yoksa null). */
  render(stats) {
    const s = this.settings;
    const note = s.support?.webgl === false ? GFX_TEXT.unsupported : s.failed ? GFX_TEXT.failed : s.support?.software ? GFX_TEXT.software : '';
    if (this.note.textContent !== note) this.note.textContent = note;
    this.note.hidden = !note;
    const fps = stats ? (stats.active ? GFX_TEXT.fps(stats.fps, stats.fxMs.toFixed(1)) : GFX_TEXT.fpsIdle(stats.fps)) : '';
    if (this.fps.textContent !== fps) this.fps.textContent = fps;
  }
}
