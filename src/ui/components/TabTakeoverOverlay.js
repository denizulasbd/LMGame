// (48.1) Oyun başka bir sekmede açıldığında eski sekmede görünen duraklama perdesi.
// "Burada sürdür" en yeni kaydı açar ve bu sekmeyi yeniden etkin yapar.
import { SAVE_TEXT } from '../../data/save.js';
import { el } from '../dom.js';

export class TabTakeoverOverlay {
  constructor(game) {
    this.slot = 'free';
    this.events = game.events;

    this.resumeBtn = el('button', {
      className: 'hud-btn title-btn is-primary tab-takeover-btn',
      type: 'button',
      text: SAVE_TEXT.tabResumeHere,
    });
    this.resumeBtn.addEventListener('click', () => {
      this.resumeBtn.disabled = true;
      this.events.emit('ui:resumeTabHere');
    });

    this.element = el('div', { className: 'tab-takeover ui-interactive', hidden: true }, [
      el('div', { className: 'panel tab-takeover-panel' }, [
        el('div', { className: 'tab-takeover-title', text: SAVE_TEXT.tabActiveElsewhere }),
        el('p', { className: 'tab-takeover-note', text: SAVE_TEXT.tabPausedNote }),
        this.resumeBtn,
      ]),
    ]);

    game.events.on('tab:superseded', ({ active }) => {
      this.element.hidden = !active;
      this.resumeBtn.disabled = false;
    });
  }
}
