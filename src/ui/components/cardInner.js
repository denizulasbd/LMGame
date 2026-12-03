// (38.0) Sakin Kartı — "Ruh Hali" sekmesi: üst hüküm bloğu, kompakt ruh hali çipleri (+N daha),
// tek listede Arzular ve Korkular (yardım metinli) ve katlanır Kişilik bölümü.
import { MOODLETS, TIER_NAMES } from '../../data/moodlets.js';
import { WANTS, FEARS, WANT_CAPS } from '../../data/wants.js';
import { CARD_UI, CARD_TEXT, WANT_HELP, FEAR_HELP } from '../../data/cardUi.js';
import { effectText, reasonText, remainingHours, soothingOf } from '../../systems/Moodlets.js';
import { satisfactionTier, wantName, remainingText } from '../../systems/Wants.js';
import { satisfactionVerdict } from '../../systems/CardInfo.js';
import { getAnyIconURL } from '../../art/ui/index.js';
import { el } from '../dom.js';
import { adoptTip } from './HoverTip.js';

export class CardInnerSection {
  constructor(personality) {
    this.personality = personality;
    this.showAllMoods = false;
    this.lastMoodId = null;
    this.lastMoodVersion = -1;
    this.lastMoodHour = -1;
    this.lastWantKey = null;

    this.verdictText = el('div', { className: 'verdict-text' });
    this.satisfactionFill = el('span', { className: 'satisfaction-fill' });
    this.satisfactionLabel = el('span', { className: 'satisfaction-label' });
    this.satisfactionBar = el('div', { className: 'satisfaction-bar' }, [
      el('span', { className: 'satisfaction-track' }, [this.satisfactionFill]),
      this.satisfactionLabel,
    ]);
    this.verdictAdvice = el('div', { className: 'verdict-advice', text: CARD_TEXT.inner.satisfactionAdvice });
    this.verdictBox = el('div', { className: 'inner-verdict' }, [
      this.verdictText,
      this.satisfactionBar,
      this.verdictAdvice,
    ]);

    this.moodList = el('div', { className: 'moodlet-list' });
    this.moodToggle = el('button', { className: 'hud-btn mood-more-btn', type: 'button', tabIndex: -1, hidden: true });
    this.moodToggle.addEventListener('mousedown', (e) => e.preventDefault());
    this.moodToggle.addEventListener('click', () => {
      this.showAllMoods = !this.showAllMoods;
      this.lastMoodVersion = -1;
      if (this._lastChar && this._lastState) this.renderMood(this._lastChar, this._lastState);
    });
    this.moodSection = el('div', { className: 'relations' }, [
      el('div', { className: 'relations-title', text: CARD_TEXT.titles.mood }),
      this.moodList,
      this.moodToggle,
    ]);

    this.driveList = el('div', { className: 'want-list' });
    this.wantBox = el('div', { className: 'want-box' }, [this.driveList]);
    this.wantSection = el('div', { className: 'relations' }, [
      el('div', { className: 'relations-title', text: CARD_TEXT.titles.wants }),
      this.wantBox,
    ]);

    this.nodes = [this.verdictBox, this.moodSection, this.wantSection, this.personality.fold];
  }

  reset() {
    this.lastMoodId = null;
    this.lastMoodVersion = -1;
    this.lastMoodHour = -1;
    this.lastWantKey = null;
    this.personality.reset();
  }

  render(character, state) {
    this._lastChar = character;
    this._lastState = state;
    this.renderMood(character, state);
    this.renderWants(character, state);
    this.personality.render(character);
  }

  renderMood(character, state) {
    if (this.lastMoodId !== character.id) this.showAllMoods = false;
    const mood = character.mood;
    const hour = Math.floor(state.totalMinutes / 60);
    if (this.lastMoodId === character.id && this.lastMoodVersion === mood.version && this.lastMoodHour === hour) return;
    this.lastMoodId = character.id;
    this.lastMoodVersion = mood.version;
    this.lastMoodHour = hour;

    const list = character.moodlets ?? [];
    if (list.length === 0) {
      this.moodToggle.hidden = true;
      this.moodList.replaceChildren(el('div', { className: 'relations-empty', text: CARD_TEXT.inner.noMoods }));
      return;
    }

    const soothing = soothingOf(character);
    const order = { core: 0, action: 1, need: 2 };
    const sorted = [...list].sort((a, b) => order[MOODLETS[a.key].layer] - order[MOODLETS[b.key].layer] || MOODLETS[b.key].weight - MOODLETS[a.key].weight);
    const limit = this.showAllMoods ? sorted.length : CARD_UI.maxMoodChips;
    const shown = sorted.slice(0, limit);
    const hiddenCount = Math.max(0, sorted.length - CARD_UI.maxMoodChips);

    this.moodList.replaceChildren(
      ...shown.map((m) => {
        const def = MOODLETS[m.key];
        const left = remainingHours(m, state.totalMinutes);
        const effect = effectText(m, soothing);
        const reason = reasonText(m);
        const timeStr = left === null ? 'sürüyor' : `${left} sa`;
        const tip = [
          `${def.name}${m.tier !== 'minor' ? ` · ${TIER_NAMES[m.tier]}` : ''}`,
          reason,
          ...(effect ? [effect] : []),
          timeStr,
        ].filter(Boolean).join('\n');
        return adoptTip(el('div', { className: `moodlet-chip is-${def.tone} layer-${def.layer}`, title: tip }, [
          el('img', { className: 'moodlet-icon', src: getAnyIconURL(def.icon), alt: '' }),
          el('span', { className: 'moodlet-name', text: `${def.name}${m.tier !== 'minor' ? ` · ${TIER_NAMES[m.tier]}` : ''}` }),
        ]));
      })
    );

    if (hiddenCount > 0) {
      this.moodToggle.hidden = false;
      this.moodToggle.textContent = this.showAllMoods ? CARD_TEXT.inner.lessMoods : CARD_TEXT.inner.moreMoods(hiddenCount);
    } else {
      this.moodToggle.hidden = true;
    }
  }

  renderWants(character, state) {
    const hour = Math.floor(state.totalMinutes / 60);
    const hidden = character.isChild || Boolean(character.role);
    const key = hidden ? `${character.id}:hidden` : `${character.id}:${character.name}:${character.drive.version}:${character.satisfaction}:${hour}`;
    if (key === this.lastWantKey) return;
    this.lastWantKey = key;
    this.verdictBox.hidden = hidden;
    this.wantSection.hidden = hidden;
    if (hidden) return;

    const value = character.satisfaction;
    const tier = satisfactionTier(value);
    this.verdictText.textContent = satisfactionVerdict(character.name, tier);
    this.verdictText.className = `verdict-text is-${tier.key}`;
    this.satisfactionFill.style.width = `${value}%`;
    this.satisfactionBar.className = `satisfaction-bar is-${tier.key}`;
    this.satisfactionBar.title = CARD_TEXT.inner.satisfactionTip(value, tier.name);
    this.satisfactionLabel.textContent = `${value} · ${tier.name}`;

    const now = state.totalMinutes;
    const makeRow = (kind, entry) => {
      const isFear = kind === 'fear';
      const def = (isFear ? FEARS : WANTS)[entry.key];
      const help = (isFear ? FEAR_HELP[entry.key] : WANT_HELP[entry.key]) ?? '';
      const left = remainingText(entry, now);
      const pts = def.points;
      const title = wantName(kind, entry);
      const tipMain = isFear
        ? CARD_TEXT.inner.fearTip(pts, left, def.burnedPoints)
        : CARD_TEXT.inner.wantTip(pts, left);
      const tip = [title, tipMain, help].filter(Boolean).join('\n');

      return adoptTip(el('div', { className: isFear ? 'fear-chip' : 'want-chip', title: tip }, [
        el('div', { className: 'want-row-top' }, [
          el('img', { className: 'moodlet-icon', src: getAnyIconURL(def.icon), alt: '' }),
          el('span', { className: 'want-name', text: wantName(kind, entry) }),
          el('span', { className: `want-delta ${isFear ? 'is-fear' : 'is-want'}`, text: isFear ? CARD_TEXT.inner.fearPoints(pts) : CARD_TEXT.inner.wantPoints(pts) }),
        ]),
        ...(help ? [el('div', { className: 'want-help', text: help, title: help })] : []),
      ]));
    };

    const wants = (character.wants ?? []).slice(0, WANT_CAPS.wants);
    const fears = (character.fears ?? []).slice(0, WANT_CAPS.fears);
    const rows = [
      ...wants.map((w) => makeRow('want', w)),
      ...fears.map((f) => makeRow('fear', f)),
    ];
    if (!rows.length) {
      rows.push(el('div', { className: 'relations-empty', text: CARD_TEXT.inner.noWantsOrFears }));
    }
    this.driveList.replaceChildren(...rows);
  }
}
