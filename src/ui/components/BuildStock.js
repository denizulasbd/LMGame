// (49.0) "Elde: 638 odun, 512 taş" satırı (BuildMenu'nün yapı listesinde ve ince şeridinde birer tane). Yalnızca okur; yetmeyen mal kırmızı.
import { el } from '../dom.js';
import { getIconDataURL } from '../../art/ui/index.js';
import { RESOURCES } from '../../data/resources.js';
import { BUILD_STOCK } from '../../data/buildStock.js';

export class BuildStock {
  constructor() {
    this.key = '';
    this.list = el('span', { className: 'build-stock-list' });
    this.element = el('div', { className: 'build-stock' }, [el('span', { className: 'build-stock-label', text: BUILD_STOCK.label }), this.list]);
  }

  render(resources, cost = {}) {
    const keys = Object.keys(cost).length ? Object.keys(cost) : BUILD_STOCK.base;
    const rows = keys.map((r) => ({ r, have: Math.floor(resources[r] ?? 0), need: cost[r] ?? 0 }));
    const key = rows.map((x) => `${x.r}:${x.have}:${x.need}`).join('|');
    if (key === this.key) return;
    this.key = key;
    this.list.replaceChildren(
      ...rows.map(({ r, have, need }) =>
        el('span', { className: `build-stock-item${have < need ? ' is-missing' : ''}`, dataset: { resource: r }, title: BUILD_STOCK.tip(RESOURCES[r].name, have, need) }, [
          el('img', { src: getIconDataURL(RESOURCES[r].icon), alt: RESOURCES[r].name }),
          have.toLocaleString('tr-TR'),
        ])
      )
    );
  }
}
