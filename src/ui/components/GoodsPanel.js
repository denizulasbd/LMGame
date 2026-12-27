// (35.0) Mallar penceresi: üst çubuktaki "Mallar" düğmesi (ya da E) ekranın ortasında geniş bir pencere açar (ModalHost;
// ✕ / Esc / dışına tıklamak kapatır, oyun durmaz). Solda kategoriler altında bütün mallar kart ızgarası (simge, ad,
// miktar / depo sınırı, doluluk çubuğu), sağda seçili malın ayrıntısı: depo, nereden gelir, nerede kullanılır, satış ve takas.
// Burası yalnızca GameState'i okur (hesaplar systems/Goods.js'te, metinler ve kategoriler data/goods.js'te); tek yazdığı
// şey 'ui:setTool' olayıdır ("İnşa et"). Hiçbir mal adı burada sabit yazılmaz: yeni mal data/resources.js'e girince kendiliğinden görünür.
// Olaylar: 'ui:toggleGoods' (aç / kapat), 'ui:openGoods' ({ resource } ile o malı seçerek aç).
// Tercihler (seçili mal, süzgeç) yalnızca localStorage'da.
import { el } from '../dom.js';
import { modalHeader } from '../dockButton.js';
import { getAnyIconURL } from '../../art/ui/index.js';
import { goodsCatalog, goodsDetail, goodsKeys, goodsDiet } from '../../systems/Goods.js';
import { marketSummary } from '../../systems/TradePost.js'; // (40.2, 44) Yıllık Piyasa + pazar doydu cümlesi
import { GOODS_UI, GOODS_TEXT, GOODS_USE_GROUPS } from '../../data/goods.js';

function readPref(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function writePref(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* depolama erişilemez: tercih yalnızca bu oturumda geçerli */
  }
}

const fmt = (n) => (Number.isFinite(n) ? Math.floor(n).toLocaleString('tr-TR') : '∞');
const noFocus = (b) => {
  b.tabIndex = -1;
  b.addEventListener('mousedown', (e) => e.preventDefault());
  return b;
};

export class GoodsPanel {
  constructor(game) {
    this.game = game;
    this.events = game.events;
    this.open = false;
    this.modalHost = null; // UIManager bağlar
    this.selected = readPref(GOODS_UI.prefKey, null);
    const savedFilter = readPref(GOODS_UI.filterPrefKey, GOODS_UI.defaultFilter);
    this.filter = GOODS_UI.filters.includes(savedFilter) ? savedFilter : GOODS_UI.defaultFilter;
    this.refreshAt = -Infinity;
    this.gridKey = '';
    this.detailHeadKey = '';
    this.sectionsKey = '';
    this.cards = new Map(); // key -> { button, amount, fill }

    this.dietInfo = el('span', { className: 'goods-diet' }); // (35.1) Sofra: dün N çeşit (ipucunda gruplar)
    this.dietKey = '';
    this.marketInfo = el('div', { className: 'goods-market' }); // (40.2) Yılın Piyasası tek satır
    this.marketKey = '';
    this.treasury = el('span', { className: 'goods-treasury' });
    this.filterButtons = GOODS_UI.filters.map((id) => {
      const b = noFocus(el('button', { className: 'hud-btn goods-filter-btn', type: 'button', text: GOODS_TEXT.filters[id], dataset: { filter: id } }));
      b.addEventListener('click', () => this.setFilter(id));
      return [id, b];
    });
    this.list = el('div', { className: 'goods-list' });
    this.detail = el('div', { className: 'goods-detail' });
    this.head = el('div', { className: 'goods-detail-head' });
    this.storage = el('div', { className: 'goods-storage' });
    this.sections = el('div', { className: 'goods-sections' });
    this.detail.append(this.head, this.storage, this.sections);
    this.window = el('div', { className: 'panel goods-window ui-interactive', hidden: true }, [
      modalHeader(GOODS_TEXT.title, () => this.setOpen(false), { icon: 'bread', extra: [this.dietInfo, this.treasury] }),
      el('div', { className: 'goods-filter' }, [...this.filterButtons.map(([, b]) => b), this.marketInfo]),
      el('div', { className: 'goods-layout' }, [this.list, this.detail]),
    ]);
    this.modal = { id: 'goods', element: this.window };

    game.events.on('ui:toggleGoods', () => this.setOpen(!this.open));
    game.events.on('ui:openGoods', (payload) => this.setOpen(true, payload?.resource));
  }

  /** Pencereyi aç / kapat; `resource` verilirse o mal seçili açılır. */
  setOpen(open, resource) {
    if (open && resource && goodsKeys().includes(resource)) this.select(resource, false);
    const was = this.open;
    this.open = open;
    this.window.hidden = !open;
    this.refreshAt = -Infinity;
    this.gridKey = '';
    this.detailHeadKey = '';
    this.sectionsKey = '';
    if (open) {
      this.modalHost?.opened('goods');
      this.refresh();
      if (resource || !was) this.cards.get(this.selected)?.button.scrollIntoView?.({ block: 'nearest' });
    } else {
      this.modalHost?.closed('goods');
    }
  }

  setFilter(id) {
    this.filter = id;
    writePref(GOODS_UI.filterPrefKey, id);
    this.gridKey = '';
    this.refresh();
  }

  select(key, refresh = true) {
    this.selected = key;
    writePref(GOODS_UI.prefKey, key);
    if (refresh && this.open) this.refresh();
  }

  render() {
    if (!this.open) return;
    const now = performance.now();
    if (now - this.refreshAt < GOODS_UI.refreshMs) return;
    this.refresh();
  }

  /** Içeriği şimdi yenile (anahtar dizesi değişmediyse DOM'a dokunmaz). */
  refresh() {
    this.refreshAt = performance.now();
    const state = this.game.state;
    const catalog = goodsCatalog(state);
    const keys = catalog.flatMap((c) => c.items.map((i) => i.key));
    if (!keys.includes(this.selected)) this.selected = keys[0] ?? null; // kayıtlı seçim artık yoksa ilk mala düş
    this.treasury.textContent = GOODS_TEXT.treasury(fmt(state.resources.gold ?? 0));
    const diet = goodsDiet(state);
    const dietKey = `${diet.text}|${diet.tip}`;
    if (dietKey !== this.dietKey) {
      this.dietKey = dietKey;
      this.dietInfo.textContent = diet.text;
      this.dietInfo.title = diet.tip;
    }
    const market = marketSummary(state);
    const marketKey = `${market.line}|${market.tip}`;
    if (marketKey !== this.marketKey) {
      this.marketKey = marketKey;
      this.marketInfo.textContent = market.line;
      this.marketInfo.title = market.tip;
      this.marketInfo.classList.toggle('is-active', market.active);
    }
    for (const [id, b] of this.filterButtons) b.classList.toggle('is-active', id === this.filter);
    this.renderGrid(catalog);
    this.renderDetail(state);
  }

  renderGrid(catalog) {
    const shown = catalog
      .map((c) => ({ ...c, items: this.filter === 'owned' ? c.items.filter((i) => i.amount > 0) : c.items }))
      .filter((c) => c.items.length);
    const structure = JSON.stringify([this.filter, shown.map((c) => [c.key, c.items.map((i) => [i.key, i.name, i.icon, i.locked])])]);
    if (structure !== this.gridKey) {
      this.gridKey = structure;
      this.cards = new Map();
      if (!shown.length) {
        this.list.replaceChildren(el('div', { className: 'goods-empty', text: GOODS_TEXT.emptyFilter }));
      } else {
        this.list.replaceChildren(
          ...shown.map((category) =>
            el('div', { className: 'goods-category', dataset: { category: category.key } }, [
              el('div', { className: 'goods-category-title' }, [el('img', { src: getAnyIconURL(category.icon), alt: '' }), category.name]),
              el('div', { className: 'goods-grid' }, category.items.map((item) => this.buildCard(item))),
            ])
          )
        );
      }
    }
    for (const category of shown) {
      for (const item of category.items) {
        const card = this.cards.get(item.key);
        if (!card) continue;
        const limitText = Number.isFinite(item.limit) ? `${fmt(item.amount)}/${fmt(item.limit)}` : fmt(item.amount);
        if (card.amount.textContent !== limitText) card.amount.textContent = limitText;
        const pct = Number.isFinite(item.limit) && item.limit > 0 ? Math.min(100, (item.amount / item.limit) * 100) : 0;
        card.fill.style.width = `${pct}%`;
        card.button.classList.toggle('is-full', item.full);
        card.button.classList.toggle('is-empty', item.empty);
        card.button.classList.toggle('is-selected', item.key === this.selected);
      }
    }
  }

  buildCard(item) {
    const amount = el('span', { className: 'goods-card-amount' });
    const fill = el('span', { className: 'goods-bar-fill' });
    const button = noFocus(
      el('button', { className: `goods-card${item.locked ? ' is-locked' : ''}`, type: 'button', dataset: { resource: item.key }, title: item.name }, [
        el('img', { className: 'goods-card-icon', src: getAnyIconURL(item.icon), alt: '' }),
        el('span', { className: 'goods-card-name', text: item.name }),
        amount,
        ...(item.locked ? [el('span', { className: 'goods-card-lock', text: GOODS_TEXT.locked })] : []), // (49.0) miktar satırının sağında: ada binmez
        el('span', { className: 'goods-bar' }, [fill]),
      ])
    );
    button.addEventListener('click', () => this.select(item.key));
    this.cards.set(item.key, { button, amount, fill });
    return button;
  }

  renderDetail(state) {
    if (!this.selected) {
      this.head.replaceChildren(el('div', { className: 'goods-empty', text: GOODS_TEXT.empty }));
      this.storage.replaceChildren();
      this.sections.replaceChildren();
      return;
    }
    const d = goodsDetail(state, this.selected);
    const headKey = `${d.key}|${d.longName}|${d.categoryName}|${d.hint}|${d.icon}`;
    if (headKey !== this.detailHeadKey) {
      this.detailHeadKey = headKey;
      this.head.replaceChildren(
        el('img', { className: 'goods-detail-icon', src: getAnyIconURL(d.icon), alt: '' }),
        el('div', { className: 'goods-detail-title' }, [
          el('div', { className: 'goods-detail-name', text: d.longName }),
          el('div', { className: 'goods-detail-category', text: d.categoryName }),
        ]),
        el('div', { className: 'goods-detail-hint', text: d.hint })
      );
    }
    this.renderStorage(d);
    const sectionsKey = JSON.stringify([d.key, d.today, d.producing, d.heating, d.foodValue, d.spoil, d.sources, d.uses, d.prices]);
    if (sectionsKey !== this.sectionsKey) {
      this.sectionsKey = sectionsKey;
      this.sections.replaceChildren(...this.buildSections(d));
    }
  }

  /** Depo satırı ve çubuğu (miktar değişince yerinde güncellenir). */
  renderStorage(d) {
    if (!this.storageText) {
      this.storageText = el('div', { className: 'goods-storage-text' });
      this.storageFill = el('span', { className: 'goods-bar-fill' });
      this.storageExtra = el('div', { className: 'goods-storage-extra' });
      this.storage.append(
        el('div', { className: 'goods-section-title', text: GOODS_TEXT.sections.storage }),
        this.storageText,
        el('span', { className: 'goods-bar goods-bar-wide' }, [this.storageFill]),
        this.storageExtra
      );
    }
    const text = Number.isFinite(d.limit) ? GOODS_TEXT.storage(fmt(d.amount), fmt(d.limit)) : fmt(d.amount);
    if (this.storageText.textContent !== text) this.storageText.textContent = text;
    this.storageFill.style.width = `${Number.isFinite(d.limit) && d.limit > 0 ? Math.min(100, (d.amount / d.limit) * 100) : 0}%`;
    this.storage.classList.toggle('is-full', d.amount >= d.limit);
    this.storage.classList.toggle('is-empty', d.amount === 0);
    const spoilText = d.spoil
      ? d.spoil.protected
        ? GOODS_TEXT.spoilProtected
        : d.spoil.when === 'always'
          ? (d.foodGroup?.key === 'dairy' ? GOODS_TEXT.spoilMilk : GOODS_TEXT.spoilAlways)(d.spoil.safeStock, String(Math.round(d.spoil.perHour * 1000) / 10).replace('.', ','))
          : GOODS_TEXT.spoilCrop(d.spoil.safeStock, String(Math.round(d.spoil.perHour * 1000) / 10).replace('.', ','))
      : null;
    const extra = [
      d.foodValue ? GOODS_TEXT.foodValue(d.foodValue) : null,
      d.foodGroup ? GOODS_TEXT.foodGroup(d.foodGroup.name) : null,
      spoilText,
      d.heating ? GOODS_TEXT.heating(String(d.heating).replace('.', ',')) : null,
    ].filter(Boolean);
    const extraKey = extra.join('|');
    if (extraKey !== this.storageExtraKey) {
      this.storageExtraKey = extraKey;
      this.storageExtra.replaceChildren(...extra.map((t) => el('div', { className: 'goods-row', text: t })));
    }
  }

  buildSections(d) {
    const out = [];
    const section = (title, rows) => {
      if (rows.length) out.push(el('div', { className: 'goods-section' }, [el('div', { className: 'goods-section-title', text: title }), ...rows]));
    };
    const row = (text, cls = '') => el('div', { className: `goods-row ${cls}`.trim(), text });

    // Nereden gelir
    const from = [];
    for (const b of d.sources.buildings) {
      const label = b.detail ? `${b.name} (${b.detail})` : b.name;
      const status = b.have > 0 ? `${GOODS_TEXT.builtTag} ×${b.have}` : b.statusText;
      const children = [el('span', { className: 'goods-row-main', text: label }), el('span', { className: `goods-row-status is-${b.status}`, text: status })];
      if (b.input) children.push(el('span', { className: 'goods-row-sub', text: b.input }));
      if (b.canBuild) {
        const btn = noFocus(el('button', { className: 'hud-btn goods-build', type: 'button', text: GOODS_TEXT.buildBtn, title: GOODS_TEXT.buildTip, dataset: { build: b.type } }));
        btn.addEventListener('click', () => {
          this.setOpen(false);
          this.events.emit('ui:setTool', { tool: 'build', buildType: b.type });
        });
        children.push(btn);
      }
      from.push(el('div', { className: 'goods-row has-actions' }, children));
    }
    if (d.sources.buildings.length) from.push(row(`${d.producing ? GOODS_TEXT.working(d.producing) : GOODS_TEXT.noneWorking}${d.producing ? ` · ${GOODS_TEXT.today(d.today)}` : ''}`, 'goods-row-note'));
    for (const m of d.sources.merchant) from.push(row(m.text));
    for (const m of d.sources.imports) from.push(row(m.text));
    if (!from.length) from.push(row(GOODS_TEXT.noProducer));
    section(GOODS_TEXT.sections.sources, from);

    // Neler üretilir / nerede kullanılır
    const uses = [];
    for (const [group, title] of GOODS_USE_GROUPS) {
      let list = d.uses[group] ?? [];
      if (!list.length) continue;
      const more = group === 'buildings' && list.length > GOODS_UI.maxBuildingUses ? list.length - GOODS_UI.maxBuildingUses : 0;
      if (more) list = list.slice(0, GOODS_UI.maxBuildingUses);
      uses.push(el('div', { className: 'goods-use-group', dataset: { group } }, [
        el('div', { className: 'goods-use-title', text: title }),
        ...list.map((u) => row(u.text)),
        ...(more ? [row(GOODS_TEXT.moreBuildings(more), 'goods-row-note')] : []),
      ]));
    }
    section(GOODS_TEXT.sections.uses, uses);

    // Satış ve takas
    const sell = [];
    const p = d.prices;
    if (p.export) {
      const hasKeep = p.export.crateKeep !== null && p.export.crateKeep !== undefined;
      const line = hasKeep
        ? (p.harborBuilt ? GOODS_TEXT.exportCrateLine(p.export.value, p.export.crateKeep) : GOODS_TEXT.exportCrateNoHarbor(p.export.value, p.export.crateKeep))
        : (p.harborBuilt ? GOODS_TEXT.exportLine(p.export.value) : GOODS_TEXT.exportNoHarbor(p.export.value));
      sell.push(row(line));
    }
    if (p.contract) {
      const saturated = p.contract.multiplier < 1 ? ` · ${GOODS_TEXT.contractSaturated(Math.round(p.contract.multiplier * 100))}` : '';
      const line = p.contract.regional
        ? `${GOODS_TEXT.regional(p.contract.qty, p.contract.gold, p.contract.buyer)} (${p.contract.produced ? GOODS_TEXT.regionalOpen : GOODS_TEXT.regionalLocked})`
        : GOODS_TEXT.contract(p.contract.qty, p.contract.gold, p.contract.buyer);
      sell.push(row(`${line}${saturated}`));
    }
    for (const m of p.merchantSell) sell.push(row(m.text));
    if (p.import) sell.push(row(p.import.text));
    section(GOODS_TEXT.sections.prices, sell);
    return out;
  }
}
