// (38.0) Sakin Kartı — Özet sekmesi düzeni ve yaşam evresi / ihtiyaç yardımcıları.
import { NEED_KEYS, NEEDS } from '../../data/characters.js';
import { CARD_UI, CARD_TEXT } from '../../data/cardUi.js';
import { stageSummary } from '../../systems/CardInfo.js';
import { getAnyIconURL } from '../../art/ui/index.js';
import { el } from '../dom.js';
import { adoptTip } from './HoverTip.js';

/** Özet sekmesinin 4 kompakt ihtiyaç satırını (2x2 ızgara hücreleri) oluşturur. */
export function buildCompactNeeds() {
  const needRows = {};
  const nodes = NEED_KEYS.map((key) => {
    const icon = adoptTip(el('img', { className: 'need-icon', src: getAnyIconURL(CARD_UI.needIcons[key]), alt: NEEDS[key].name }));
    const fill = el('span', { className: `need-fill need-${key}` });
    const value = el('span', { className: 'need-value' });
    const row = el('div', { className: 'need-row' }, [
      icon,
      el('span', { className: 'need-bar' }, [fill]),
      value,
    ]);
    needRows[key] = { row, icon, fill, value };
    return row;
  });
  return { needRows, needsBox: el('div', { className: 'character-needs' }, nodes) };
}

/** Özet ihtiyaç çubuklarını, sayılarını ve kritik yanıp sönmeyi günceller. */
export function updateNeeds(needRows, character, lastNeeds) {
  for (const key of NEED_KEYS) {
    const value = Math.round(character.needs[key]);
    if (lastNeeds[key] === value) continue;
    lastNeeds[key] = value;
    const { row, icon, fill, value: label } = needRows[key];
    fill.style.width = `${value}%`;
    label.textContent = String(value);
    icon.title = CARD_TEXT.needTip(NEEDS[key].name, value);
    row.classList.toggle('is-low', value < CARD_UI.lowNeed);
  }
}

/** Yaşam evresi rozeti + yaşı tek satırda (Saygın Büyük kısa etiketi ve ipucuyla) çizer. */
export function renderLifeStageRow(container, character, lifeNoteOf) {
  const { key, stage, note, title, ageTip } = stageSummary(character);
  const soon = lifeNoteOf(character);
  const stageBadge = adoptTip(el('span', { className: `life-stage-badge is-${key}`, title }, [el('img', { src: getAnyIconURL(stage.icon), alt: '' }), stage.name]));
  const ageEl = adoptTip(el('span', { className: 'life-stage-age', text: `${character.age} yaşında`, title: ageTip }));
  const children = [stageBadge, ageEl];
  if (note) children.push(adoptTip(el('span', { className: 'life-stage-note', text: key === 'elder' ? (character.retired ? 'Emekli' : 'Gönüllü') : note, title: note })));
  if (soon) children.push(el('span', { className: `life-stage-soon is-${soon.key}`, text: soon.text }));
  if (character.isVenerable) {
    children.push(adoptTip(el('span', { className: 'life-stage-venerable', text: CARD_TEXT.venerableLabel, title: CARD_TEXT.venerableTip })));
  }
  container.replaceChildren(...children);
}

/** Özet sekmesinin tüm gövdesini kompakt düzende kurar. */
export function buildSummaryBody(ctx) {
  return [
    el('div', { className: 'character-header' }, [
      el('div', { className: 'character-portrait-column' }, [el('div', { className: 'character-portrait-frame' }, [ctx.portrait])]),
      el('div', { className: 'character-identity' }, [ctx.name, ctx.nameInput, ctx.stageBadge, ctx.meta]),
    ]),
    el('div', { className: 'character-chips-row' }, [ctx.craftBadge, ctx.traits]),
    ctx.traitHint,
    el('div', { className: 'character-status' }, [
      ctx.status,
      el('div', { className: 'character-status-mood' }, [ctx.moodBadge, ctx.summaryLine]),
      ctx.conditions,
    ]),
    ctx.talkBox,
    ctx.petitionBox,
    ctx.loyaltyBox,
    ctx.needsBox,
    ctx.desireSection,
    el('div', { className: 'character-actions' }, [ctx.followButton, ctx.watchButton]),
  ];
}
