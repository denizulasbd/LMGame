// (35.6) Şaraphane'nin Yapı Bilgi Paneli bölümü: mahzen doluluğu, en yakın olgunlaşma günü,
// fıçı sırası (yaş / doluluk), mahzen payı düğmeleri (Hepsi satışa / Yarısı mahzene / Hepsi mahzene)
// ve satış fiyatı ipucu. Paneli yalnızca okur; pay seçimini olay olarak yayınlar: ui:setCellarShare.
import { el } from '../dom.js';
import { CELLAR_SHARE_KEYS, WINE_TEXT } from '../../data/wine.js';
import { EXPORT } from '../../data/trade.js';
import { cellarSummary } from '../../systems/Cellar.js';

/** Panel yenileme anahtarı: fıçılar, pay, gün veya kiler dolu durumu değişince yenilenir. */
export function cellarKey(building, state) {
  if (!building?.cellar || building.underConstruction || building.ruined) return '';
  const sum = cellarSummary(building, state);
  if (!sum) return '';
  return [
    sum.share,
    sum.count,
    sum.ripe,
    sum.waitingForRoom ? 1 : 0,
    building.cellar.casks.join(','),
    state.time.day,
  ].join(':');
}

/** Mahzen bölümü DOM düğümleri (şaraphane olmayan / şantiye / harabe yapıda boş dizi). */
export function cellarSection(building, state, { emit }) {
  if (!building?.cellar || building.underConstruction || building.ruined) return [];
  const sum = cellarSummary(building, state);
  if (!sum) return [];

  const nodes = [
    el('div', { className: 'building-section-title', text: WINE_TEXT.title }),
    el('div', { className: 'upgrade-text is-active cellar-status', text: WINE_TEXT.casksLine(sum.count, sum.capacity, sum.nextDays) }),
  ];

  // Fıçı sırası: en eski fıçılar solda, boş yerler sağda
  const ordered = [...sum.casks].sort((a, b) => a.day - b.day);
  const slots = [];
  for (let i = 0; i < sum.capacity; i++) {
    const cask = ordered[i];
    if (cask) {
      const pct = Math.max(15, Math.round(cask.ratio * 100));
      slots.push(
        el(
          'div',
          {
            className: `cellar-cask is-filled${cask.ripe ? ' is-ripe' : ''}`,
            title: WINE_TEXT.caskTip(cask.age, sum.ageDays, cask.left),
          },
          [el('span', { className: 'cellar-cask-fill', style: `height: ${pct}%` })]
        )
      );
    } else {
      slots.push(el('div', { className: 'cellar-cask', title: WINE_TEXT.emptyCaskTip }));
    }
  }
  nodes.push(el('div', { className: 'cellar-casks' }, slots));

  if (sum.waitingForRoom) {
    nodes.push(el('div', { className: 'upgrade-text is-warn cellar-warn', text: WINE_TEXT.waitingRoom }));
  } else if (sum.full) {
    nodes.push(el('div', { className: 'upgrade-text cellar-full', text: WINE_TEXT.cellarFull }));
  }

  const buttons = CELLAR_SHARE_KEYS.map((key) => {
    const b = el('button', {
      className: 'hud-btn craft-mode crop-mode cellar-share-mode',
      type: 'button',
      text: WINE_TEXT.shares[key],
      title: WINE_TEXT.shareTips[key],
      tabIndex: -1,
    });
    b.dataset.cellarShare = key;
    b.classList.toggle('is-active', sum.share === key);
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => emit('ui:setCellarShare', { buildingId: building.id, share: key }));
    return b;
  });

  nodes.push(
    el('div', { className: 'building-section-title is-sub', text: WINE_TEXT.shareTitle }),
    el('div', { className: 'craft-modes crop-modes cellar-share-modes' }, buttons),
    el('div', { className: 'upgrade-text cellar-price-hint', text: WINE_TEXT.priceHint(EXPORT.values.wine, EXPORT.values.agedWine) })
  );

  return nodes;
}
