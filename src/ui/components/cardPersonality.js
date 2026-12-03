// (38.0) Sakin Kartı — "Kişilik" katlanır bölümü: Kişilik Eksenleri ve Kişilik Değişim Günlüğü.
// Ayrı modülde tutulur; açık/kapalı tercihi yalnızca localStorage'da (try/catch).
import { TRAITS } from '../../data/characters.js';
import { EVOLUTION_AXES, DEEP_TRAITS, CAUSE_TEXT, EVOLUTION_TEXT } from '../../data/evolution.js';
import { CARD_UI, CARD_TEXT } from '../../data/cardUi.js';
import { getAnyIconURL } from '../../art/ui/index.js';
import { el } from '../dom.js';

const upperFirst = (t) => (t ? t.charAt(0).toLocaleUpperCase('tr') + t.slice(1) : t);

function readPersonalityOpen() {
  try {
    return localStorage.getItem(CARD_UI.personalityPrefKey) === '1';
  } catch {
    return false;
  }
}

function writePersonalityOpen(open) {
  try {
    localStorage.setItem(CARD_UI.personalityPrefKey, open ? '1' : '0');
  } catch {
    /* depolama erişilemez */
  }
}

export class CardPersonalitySection {
  constructor() {
    this.axisList = el('div', { className: 'axis-list' });
    this.axisSection = el('div', { className: 'relations card-fold-sub' }, [this.axisList]);
    this.evolutionList = el('div', { className: 'relations-list evolution-log' });
    this.evolutionSection = el('div', { className: 'relations card-fold-sub' }, [
      el('div', { className: 'card-fold-sub-title', text: 'Değişim Günlüğü' }),
      this.evolutionList,
    ]);

    this.summary = el('summary', { className: 'card-fold-summary' }, [
      el('span', { className: 'card-fold-title', text: CARD_TEXT.titles.personality }),
      el('span', { className: 'card-fold-hint', text: CARD_TEXT.inner.personalityHint }),
    ]);

    this.fold = el('details', { className: 'card-fold' }, [
      this.summary,
      el('div', { className: 'card-fold-body' }, [this.axisSection, this.evolutionSection]),
    ]);
    this.fold.open = readPersonalityOpen();
    this.fold.addEventListener('toggle', () => writePersonalityOpen(this.fold.open));

    this.lastAxes = null;
    this.lastEvolutions = null;
  }

  reset() {
    this.lastAxes = null;
    this.lastEvolutions = null;
  }

  render(character) {
    const hidden = character.isChild || Boolean(character.role);
    this.fold.hidden = hidden;
    this.renderAxes(character, hidden);
    this.renderEvolutions(character, hidden);
  }

  renderAxes(character, hidden = character.isChild || Boolean(character.role)) {
    const key = hidden ? 'hidden' : `${character.id}:${(character.growth ?? []).join(',')}`;
    if (key === this.lastAxes) return;
    this.lastAxes = key;
    this.axisSection.hidden = hidden;
    if (hidden) return;
    this.axisList.replaceChildren(
      ...EVOLUTION_AXES.map((axis, i) => {
        const v = Math.max(-100, Math.min(100, Math.round(character.growth?.[i] ?? 0)));
        const half = Math.abs(v) / 2;
        const fill = el('span', {
          className: 'axis-fill',
          style: v >= 0 ? `left: 50%; width: ${half}%` : `left: ${50 - half}%; width: ${half}%`,
        });
        return el('div', { className: 'axis-row', title: `${TRAITS[axis.minus].name} ↔ ${TRAITS[axis.plus].name}: ${v > 0 ? '+' : ''}${v}` }, [
          el('span', { className: 'axis-minus', text: TRAITS[axis.minus].name }),
          el('span', { className: 'axis-track' }, [el('span', { className: 'axis-mid' }), fill]),
          el('span', { className: 'axis-plus', text: TRAITS[axis.plus].name }),
        ]);
      })
    );
  }

  renderEvolutions(character, hidden = character.isChild || Boolean(character.role)) {
    const log = character.evolutions ?? [];
    const key = hidden ? 'hidden' : `${character.id}:${log.map((e) => `${e.day}${e.kind}${e.to}`).join(',')}`;
    if (key === this.lastEvolutions) return;
    this.lastEvolutions = key;
    this.evolutionSection.hidden = hidden;
    if (hidden) return;
    if (!log.length) {
      this.evolutionList.replaceChildren(el('div', { className: 'relations-empty', text: CARD_TEXT.inner.noEvolution }));
      return;
    }
    this.evolutionList.replaceChildren(
      ...[...log].reverse().map((e) => {
        const text = EVOLUTION_TEXT.memory[e.kind]
          .replace('{cause}', upperFirst(CAUSE_TEXT[e.cause] ?? EVOLUTION_TEXT.noCause))
          .replace('{from}', TRAITS[e.from]?.name ?? '')
          .replace('{to}', TRAITS[e.to]?.name ?? e.to)
          .replace('{deep}', DEEP_TRAITS[e.to]?.name ?? '');
        return el('div', { className: 'memory-row' }, [
          el('img', { src: getAnyIconURL('sparkle'), alt: '' }),
          el('span', { className: 'memory-day', text: `Gün ${e.day}` }),
          el('span', { text }),
        ]);
      })
    );
  }
}
