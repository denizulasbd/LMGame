// (50.0) Dokunmatik onay çubuğu: dock'un hemen üstünde kısa bir açıklama ve "Kur" / "Vazgeç" (taşımada "Taşı", yıkımda "Yık").
// İçeriği scenes/TouchTools.js söyler ('touch:confirm'); düğmeler yalnızca olay yayınlar. Farede hiç görünmez.
import { el } from '../dom.js';
import { TOUCH_TEXT } from '../../data/touch.js';

export class TouchConfirm {
  constructor(game) {
    this.slot = 'dock';
    const button = (cls, text, event) => {
      const b = el('button', { className: `hud-btn touch-confirm-btn ${cls}`, type: 'button', text, tabIndex: -1 });
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => game.events.emit(event));
      return b;
    };
    this.text = el('span', { className: 'touch-confirm-text', role: 'status' });
    this.ok = button('is-ok', TOUCH_TEXT.place, 'ui:touchConfirm');
    this.cancel = button('is-cancel', TOUCH_TEXT.cancel, 'ui:touchCancel');
    this.element = el('div', { className: 'panel touch-confirm ui-interactive', hidden: true }, [this.text, this.cancel, this.ok]);
    game.events.on('touch:confirm', (info) => {
      this.element.hidden = !info;
      if (!info) return;
      this.text.textContent = info.text;
      this.text.className = `touch-confirm-text is-${info.tone}`;
      this.ok.textContent = info.label;
      this.ok.disabled = !info.enabled;
      this.ok.classList.toggle('is-danger', info.kind === 'demolish');
    });
  }
}
