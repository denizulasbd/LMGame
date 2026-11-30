// (34.4) Yapı Bilgi Paneli'nin "Taşı" bölümü: düğme (bedel ipucunda), taşınamıyorsa pasif düğme ve nedeni, taşıma sürerken
// "Taşımayı İptal Et". Paneli yalnızca okur; istekleri olay olarak yayınlar: ui:startMove { id }, ui:cancelMove { id }.
import { el } from '../dom.js';
import { MOVE_TEXT } from '../../data/moving.js';
import { RESOURCES } from '../../data/resources.js';
import { moveBlock, moveCost, moveCostText } from '../../systems/Moving.js';

/** Taşıma şantiyesi (moveFor) kendi iptal düğmesini taşır; bu bölüm onda çizilmez. */
function moveStatus(building, state) {
  if (building.moveFor !== null) return null;
  if (building.move) {
    const site = state.buildings.find((b) => b.id === building.move.siteId);
    return { mode: 'cancel', percent: site ? Math.floor(site.buildRatio * 100) : 0 };
  }
  const reason = moveBlock(building);
  if (reason) return { mode: 'blocked', reason };
  const cost = moveCost(building.type);
  const missing = Object.entries(cost).filter(([r, v]) => (state.resources[r] ?? 0) < v).map(([r]) => RESOURCES[r].name);
  if (missing.length) return { mode: 'poor', reason: `Yetersiz kaynak: ${missing.join(', ')}` };
  return { mode: 'ready' };
}

/** Panel yenileme anahtarı: durum değişince bölüm yeniden çizilir. */
export function moveKey(building, state) {
  const status = moveStatus(building, state);
  return status ? `${status.mode}:${status.reason ?? ''}:${status.percent ?? ''}` : '';
}

/** Bölümün düğümleri (boşsa gizlenir). */
export function moveSection(building, state, { emit }) {
  const status = moveStatus(building, state);
  if (!status) return [];
  const button = (label, title, onClick, disabled = false) => {
    const b = el('button', { className: 'hud-btn building-move-btn', type: 'button', text: label, title, tabIndex: -1 });
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', onClick);
    b.disabled = disabled;
    return b;
  };
  if (status.mode === 'cancel') {
    return [
      el('div', { className: 'building-line building-move-note', text: `${MOVE_TEXT.moving} · yeni yerde %${status.percent} tamamlandı` }),
      button(MOVE_TEXT.cancelButton, MOVE_TEXT.cancelTip, () => emit('ui:cancelMove', { id: building.id })),
    ];
  }
  const tip = MOVE_TEXT.buttonTip(moveCostText(building.type));
  const nodes = [button(MOVE_TEXT.button, status.reason ?? tip, () => emit('ui:startMove', { id: building.id }), status.mode !== 'ready')];
  nodes[0].dataset.tip = tip;
  if (status.reason) nodes.push(el('div', { className: 'building-line building-move-note', text: status.reason }));
  else nodes.push(el('div', { className: 'building-line building-move-note', text: tip }));
  return nodes;
}
