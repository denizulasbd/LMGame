// (39.0) Uyarı kartı: herkes sabit işindeyken verilen inşaat / toplama emirlerinde sol alt sütunda belirir.
// Oyunu durdurmaz, modal değildir. Durumu yalnızca HireSystem yönetir ('hire:offer' / 'hire:clear');
// düğmeler yalnızca olay yayınlar ('ui:callOvertime', 'ui:callCrew', 'ui:snoozeHire').
import { el } from '../dom.js';
import { HIRE_TEXT } from '../../data/hire.js';
import { countJobKinds } from '../../systems/Hire.js';

const noFocus = (btn) => {
  btn.tabIndex = -1;
  btn.addEventListener('mousedown', (e) => e.preventDefault());
  return btn;
};

export class HireCard {
  constructor(game) {
    this.slot = 'left';
    this.game = game;
    this.events = game.events;
    this.offer = null;

    this.subtitle = el('p', { className: 'hire-sub' });

    this.otTitle = el('span', { className: 'hire-opt-title' });
    this.otNames = el('span', { className: 'hire-opt-names' });
    this.otHint = el('span', { className: 'hire-opt-hint' });
    this.otRisk = el('span', { className: 'hire-opt-risk', hidden: true, text: HIRE_TEXT.overtimeHeavy });
    this.otBtn = noFocus(
      el('button', { className: 'hire-opt hire-opt-overtime', type: 'button' }, [
        this.otTitle,
        this.otNames,
        this.otHint,
        this.otRisk,
      ])
    );
    this.otBtn.addEventListener('click', () => this.events.emit('ui:callOvertime', {}));

    this.crewTitle = el('span', { className: 'hire-opt-title' });
    this.crewHint = el('span', { className: 'hire-opt-hint', text: HIRE_TEXT.crewHint });
    this.crewReason = el('span', { className: 'hire-opt-reason', hidden: true });
    this.crewBtn = noFocus(
      el('button', { className: 'hire-opt hire-opt-crew', type: 'button' }, [
        this.crewTitle,
        this.crewHint,
        this.crewReason,
      ])
    );
    this.crewBtn.addEventListener('click', () => this.events.emit('ui:callCrew', {}));

    this.waitBtn = noFocus(el('button', { className: 'hud-btn hire-wait', type: 'button', text: HIRE_TEXT.wait }));
    this.waitBtn.addEventListener('click', () => this.events.emit('ui:snoozeHire', {}));

    this.element = el('div', { className: 'panel hire-card ui-interactive', hidden: true, role: 'status' }, [
      el('div', { className: 'hire-head' }, [
        el('span', { className: 'hire-badge', text: HIRE_TEXT.badge }),
        el('span', { className: 'hire-title', text: HIRE_TEXT.title }),
      ]),
      this.subtitle,
      el('div', { className: 'hire-options' }, [this.otBtn, this.crewBtn]),
      el('div', { className: 'hire-footer' }, [this.waitBtn]),
    ]);

    game.events.on('hire:offer', (offer) => this.applyOffer(offer));
    game.events.on('hire:clear', () => this.applyOffer(null));
    game.events.on('title:show', () => this.applyOffer(null));
  }

  applyOffer(offer) {
    this.offer = offer ?? null;
    if (!this.offer) {
      this.element.hidden = true;
      return;
    }
    const { jobs, overtime, crew } = this.offer;
    const kinds = countJobKinds(jobs);
    this.subtitle.textContent = HIRE_TEXT.subtitle(kinds);

    const workers = overtime?.workers ?? [];
    const heavy = Boolean(overtime?.risk?.heavy);
    this.otTitle.textContent = HIRE_TEXT.overtimeTitle(workers.length);
    this.otNames.textContent = workers.map((w) => w.name).join(', ');
    this.otNames.hidden = workers.length === 0;
    this.otHint.textContent = workers.length > 0 ? HIRE_TEXT.overtimeHint : HIRE_TEXT.overtimeNone;
    this.otRisk.hidden = !(heavy && workers.length > 0);
    this.otBtn.disabled = workers.length === 0;
    this.otBtn.classList.toggle('is-heavy', heavy && workers.length > 0);

    this.crewTitle.textContent = HIRE_TEXT.crewTitle(crew.n, crew.price);
    const reason = !crew.reachable
      ? HIRE_TEXT.crewNoPath
      : !crew.affordable
        ? HIRE_TEXT.crewNoGold(crew.missing)
        : '';
    this.crewReason.textContent = reason;
    this.crewReason.hidden = !reason;
    this.crewBtn.disabled = Boolean(reason);

    this.element.hidden = this.isSuppressed();
  }

  isSuppressed() {
    const root = this.element.closest('#ui-layer');
    return Boolean(
      this.game.state.dilemma?.active ||
      root?.classList.contains('is-title') ||
      root?.classList.contains('is-cinematic') ||
      root?.classList.contains('has-modal')
    );
  }

  render() {
    if (!this.offer) {
      if (!this.element.hidden) this.element.hidden = true;
      return;
    }
    const hide = this.isSuppressed();
    if (this.element.hidden !== hide) this.element.hidden = hide;
  }
}
