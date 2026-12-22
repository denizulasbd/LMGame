// (47.3) Zanaat Sergisi'nin panel bölümü ve Kasaba Arşivi'ndeki "sergi kur" ipucu. Yalnızca okur; istekleri olay olarak yayınlar:
// ui:exhibitMasterwork { id }, ui:toggleStats, ui:setTool, ui:selectCharacter.
import { el } from '../dom.js';
import { getAnyIconURL } from '../../art/ui/index.js';
import { MASTERPIECES, MASTERWORK } from '../../data/masterpieces.js';
import { CRAFT_EXHIBIT as X, CRAFT_EXHIBIT_TEXT as T } from '../../data/craftExhibit.js';
import { worksOn, overflowCount, exhibitStands } from '../../systems/CraftExhibit.js';
import { storedMasterworks, exhibitedMasterworks, masterworkHappiness } from '../../systems/Masterworks.js';

const btn = (label, title, onClick) => {
  const b = el('button', { className: 'hud-btn masterwork-btn', type: 'button', text: label, title, tabIndex: -1 });
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', onClick);
  return b;
};
const note = (text) => el('div', { className: 'upgrade-text', text });

function row(item, actions = []) {
  const piece = MASTERPIECES[item.type];
  return el('div', { className: `masterwork-row is-${item.status}`, title: piece.description }, [
    el('img', { src: getAnyIconURL(piece.icon), alt: '' }),
    el('div', { className: 'masterwork-text' }, [el('span', { className: 'masterwork-name', text: piece.name }), el('span', { className: 'masterwork-meta', text: T.meta(item.maker, item.day) })]),
    el('div', { className: 'masterwork-actions' }, actions),
  ]);
}

export function exhibitKey(building, state) {
  return `${worksOn(state, building).map((i) => i.id).join()}|${storedMasterworks(state).map((i) => i.id).join()}|${overflowCount(state)}`;
}

export function exhibitSection(building, state, emit) {
  const works = worksOn(state, building);
  const stored = storedMasterworks(state);
  const over = overflowCount(state);
  return [
    el('div', { className: 'building-section-title', text: T.title }),
    ...(works.length ? [el('div', { className: 'masterwork-list' }, works.map((i) => row(i)))] : [note(T.empty)]),
    ...(works.length ? [note(T.bonus(masterworkHappiness(state), MASTERWORK.maxExhibitHappiness))] : []),
    ...(over > 0 ? [note(T.overflow(over))] : []),
    ...(stored.length
      ? [el('div', { className: 'building-section-title', text: T.storedTitle }), el('div', { className: 'masterwork-list' }, stored.map((i) => row(i, [btn(T.show, T.showTip(MASTERWORK.exhibitHappiness), () => emit('ui:exhibitMasterwork', { id: i.id }))])))]
      : []),
    btn(T.archive, '', () => emit('ui:toggleStats')),
  ];
}

/** Kasaba Arşivi: eser sergileniyor ama haritada sergi yoksa ipucu ve kurma düğmesi (yoksa null). */
export function standHint(state, onBuild) {
  if (!exhibitedMasterworks(state).length || exhibitStands(state).length || state.buildings.some((b) => b.type === X.type)) return null;
  return el('div', { className: 'masterwork-hint' }, [note(T.noStand), btn(T.build, '', onBuild)]);
}
