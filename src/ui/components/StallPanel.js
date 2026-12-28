// (54.1) Şenlik Tezgâhı penceresi: takas penceresinin düzeninde (sağdaki bilgi kartı; telefonda alttaki sayfa) dört ürün. Her satırda ürünün
// resmi, adı, ne işe yaradığı tek cümle, fiyatı ve düğmesi. 'ui:openStall' açar; düğmeler 'ui:buyStall' { kind } yayınlar, kuralları
// StallSystem uygular. Alınan süsün düğmesi "Yerleştir" olur ve olağan yerleştirmeyi başlatır. Tezgâh toplanınca kendiliğinden kapanır.
import { getStallSprite, getSurpriseSprite, getKeepsakeSprite } from '../../art/sprites/stall.js';
import { getStructureSprite, getCharacterPortraitURL } from '../../art/sprites/index.js';
import { getIconDataURL } from '../../art/ui/index.js';
import { STALL_TEXT as TX } from '../../data/stall.js';
import { SEASON_FESTIVALS } from '../../data/festivals.js';
import { FAIRS } from '../../data/fair.js';
import { stallOf, stallGoods, stallStart } from '../../systems/Stall.js';
import { bagCount, bagTone } from '../../systems/StallBag.js';
import { el } from '../dom.js';

const MODEL = { hair: 'short', hairColor: 'brown', skin: 'light', shirt: 'forest', pants: 'navy' };
const pad = (n) => `${String(n).padStart(2, '0')}:00`;

/** Ürünün resmi (veri adresi). */
export function goodsImage(row, year) {
  if (row.kind === 'decor') return getStructureSprite(row.item.building, { tone: row.tone, lit: true, season: row.season }).toDataURL();
  if (row.kind === 'wear') return getCharacterPortraitURL({ ...MODEL, hair: row.item.kind === 'ribbon' ? 'long' : 'short' }, { child: false, coat: false, bag: false, outfit: null, stage: null, wear: `${row.item.kind}:${row.tone}` });
  if (row.kind === 'surprise') return getSurpriseSprite(row.season).toDataURL();
  return getKeepsakeSprite(row.season, year).toDataURL();
}

export class StallPanel {
  constructor(game) {
    this.slot = 'cards';
    this.events = game.events;
    this.open = false;
    this.lastKey = '';
    this.portrait = el('img', { className: 'trade-portrait stall-portrait', alt: '' });
    this.name = el('h2', { className: 'character-name', text: TX.title });
    this.meta = el('div', { className: 'character-meta' });
    this.who = el('div', { className: 'stall-who' });
    this.offers = el('div', { className: 'trade-offers' });
    this.next = el('div', { className: 'stall-next', text: TX.next });
    const close = el('button', { className: 'hud-btn character-close', type: 'button', text: '✕', title: 'Kapat', tabIndex: -1 });
    close.addEventListener('mousedown', (e) => e.preventDefault());
    close.addEventListener('click', () => this.setOpen(false));
    this.element = el('div', { className: 'panel character-panel trade-panel stall-panel ui-interactive', hidden: true }, [
      close,
      el('div', { className: 'character-header' }, [el('div', { className: 'trade-portrait-frame stall-frame' }, [this.portrait]), el('div', { className: 'character-identity' }, [this.name, this.meta, this.who])]),
      this.offers,
      this.next,
    ]);
    game.events.on('ui:openStall', () => this.setOpen(true));
    game.events.on('stall:closed', () => this.setOpen(false));
    game.events.on('ui:openTrade', () => this.setOpen(false)); // aynı yerde iki dükkân penceresi üst üste durmasın
  }

  setOpen(open) {
    this.open = open;
    this.element.hidden = !open;
    this.lastKey = '';
    if (open) this.element.parentElement?.scrollTo({ top: 0 });
  }

  render(game) {
    if (!this.open) return;
    const { state } = game;
    const stall = stallOf(state);
    if (!stall) {
      this.setOpen(false);
      return;
    }
    const rows = stallGoods(state);
    const seller = state.events.festival.active && stall.by !== undefined ? state.characters.find((c) => c.id === stall.by)?.name : null;
    const key = JSON.stringify([stall.d, state.resources.gold, seller, rows.map((r) => [r.price, r.why]), state.stall.bag]);
    if (key === this.lastKey) return;
    this.lastKey = key;
    const festival = (stall.fair ? FAIRS : SEASON_FESTIVALS)[stall.k];
    this.portrait.src = getStallSprite(stall.k).toDataURL();
    this.meta.textContent = TX.sub(festival.name, stall.fair ? TX.untilEnd.fair : TX.untilEnd.season);
    this.who.textContent = seller ? TX.seller(seller) : state.time.hour < stallStart(stall) ? TX.sign(pad(stallStart(stall))) : '';
    this.offers.replaceChildren(...rows.map((r) => this.row(state, r, stall.y)));
  }

  row(state, r, year) {
    const waiting = r.kind === 'decor' && r.sold && bagCount(state, r.item.building) > 0;
    const button = el('button', { className: 'hud-btn trade-button stall-buy', type: 'button', text: waiting ? TX.place : r.sold ? TX.got : TX.buy, tabIndex: -1 });
    button.dataset.kind = r.kind;
    button.disabled = !waiting && !r.ok;
    button.addEventListener('mousedown', (e) => e.preventDefault());
    button.addEventListener('click', () => {
      if (!waiting) this.events.emit('ui:buyStall', { kind: r.kind });
      if (r.kind === 'decor' && bagCount(state, r.item.building) > 0) {
        this.setOpen(false);
        this.events.emit('ui:setTool', { tool: 'build', buildType: r.item.building });
      }
    });
    const why = waiting ? TX.gotDecor : r.why === 'poor' ? TX.poor(r.short) : r.why === 'late' ? TX.late : '';
    button.title = why || (r.ok ? `${r.item.name}: ${r.price} altın` : TX.got);
    return el('div', { className: `trade-row stall-row${r.sold ? ' is-done' : ''}`, dataset: { kind: r.kind } }, [
      el('div', { className: `stall-thumb is-${r.kind}` }, [el('img', { src: goodsImage(waiting ? { ...r, tone: bagTone(state, r.item.building) } : r, year), alt: '' })]),
      el('div', { className: 'trade-info' }, [
        el('div', { className: 'stall-name', text: r.item.name }),
        el('div', { className: 'trade-description', text: r.item.text }),
        ...(why ? [el('div', { className: 'stall-why', text: why })] : []),
      ]),
      el('div', { className: 'trade-side' }, [
        el('span', { className: `build-cost luxury-price${r.why === 'poor' ? ' is-missing' : ''}` }, [el('img', { src: getIconDataURL('coin'), alt: 'Altın' }), String(r.price)]),
        button,
      ]),
    ]);
  }
}
