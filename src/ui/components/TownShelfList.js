// (48.2) Ortak "Kasabalarım" listesi bileşeni: hem başlangıç ekranında hem Ayarlar penceresinde kullanılır.
// Yalnızca raftaki (etkin olmayan) kasabaları gösterir. "Sil" iki adımlı onay ister.
import { SAVE_LIMITS, SAVE_TEXT } from '../../data/save.js';
import { el } from '../dom.js';

function formatSavedDate(ts) {
  if (!Number.isFinite(ts) || ts <= 0) return '';
  try {
    return new Date(ts).toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export class TownShelfList {
  /**
   * @param {import('../../core/Game.js').Game} game
   * @param {{ className?: string, onBeforeOpen?: () => void }} [options]
   */
  constructor(game, { className = '', onBeforeOpen = null } = {}) {
    this.events = game.events;
    this.onBeforeOpen = onBeforeOpen;
    this.items = [];
    this.confirmKey = null;
    this.confirmTimer = null;

    this.list = el('div', { className: 'town-shelf-list' });
    this.element = el('div', { className: `town-shelf ${className}`.trim(), hidden: true }, [
      el('div', { className: 'building-section-title town-shelf-heading', text: 'Kasabalarım' }),
      this.list,
    ]);
  }

  button(text, title, onClick, cls = '') {
    const b = el('button', { className: `hud-btn settings-btn ${cls}`.trim(), type: 'button', text, title, tabIndex: -1 });
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', onClick);
    return b;
  }

  resetConfirm() {
    clearTimeout(this.confirmTimer);
    this.confirmTimer = null;
    if (this.confirmKey !== null) {
      this.confirmKey = null;
      this.render();
    }
  }

  askDelete(key) {
    clearTimeout(this.confirmTimer);
    this.confirmKey = key;
    this.render();
    this.confirmTimer = setTimeout(() => {
      this.confirmKey = null;
      this.render();
    }, SAVE_LIMITS.confirmTimeoutMs);
  }

  update(items = []) {
    this.items = Array.isArray(items) ? items : [];
    if (this.confirmKey && !this.items.some((i) => i.key === this.confirmKey)) {
      clearTimeout(this.confirmTimer);
      this.confirmKey = null;
    }
    this.render();
  }

  render() {
    this.element.hidden = this.items.length === 0;
    this.list.replaceChildren(
      ...this.items.map((item) => {
        const title = item.townTitle ?? item.townName ?? 'Kasaba';
        const date = formatSavedDate(item.savedAt);
        const metaParts = [];
        if (item.unreadable) {
          metaParts.push(item.reason === 'newerVersion' ? SAVE_TEXT.shelfNewerVersionNote : SAVE_TEXT.shelfUnreadableNote);
          if (Number.isFinite(item.day)) metaParts.push(`Gün ${item.day}`);
        } else {
          metaParts.push(`Gün ${item.day}`, `${item.population} sakin`);
        }
        if (date) metaParts.push(date);

        const confirming = this.confirmKey === item.key;
        const canDelete = item.source !== 'main';
        let actions;
        if (confirming && canDelete) {
          actions = [
            this.button(
              'Evet, sil',
              'Bu kasabayı defterden kalıcı olarak siler',
              () => {
                clearTimeout(this.confirmTimer);
                this.confirmKey = null;
                this.events.emit('ui:deleteShelfTown', { key: item.key });
              },
              'is-danger town-shelf-delete-confirm'
            ),
            this.button('Vazgeç', 'Silmekten vazgeç', () => this.resetConfirm(), 'town-shelf-delete-cancel'),
          ];
        } else {
          const openBtn = this.button(
            'Aç',
            item.unreadable
              ? (item.reason === 'newerVersion' ? SAVE_TEXT.shelfNewerVersionNote : SAVE_TEXT.shelfUnreadableNote)
              : 'Bu kasabaya geç (mevcut kasaban defterinde saklanır)',
            () => {
              if (item.unreadable) return;
              this.onBeforeOpen?.();
              this.events.emit('ui:openShelfTown', { key: item.key });
            },
            'town-shelf-open'
          );
          if (item.unreadable) openBtn.disabled = true;
          actions = [
            openBtn,
            this.button(
              'Dosya olarak indir',
              'Bu kasabanın kaydını JSON dosyası olarak indirir',
              () => this.events.emit('ui:downloadShelfTown', { key: item.key }),
              'town-shelf-download'
            ),
            ...(canDelete
              ? [
                  this.button(
                    'Sil',
                    'Bu kasabayı defterden sil (onay ister)',
                    () => this.askDelete(item.key),
                    'town-shelf-delete'
                  ),
                ]
              : []),
          ];
        }

        return el('div', { className: `town-shelf-item${item.unreadable ? ' is-unreadable' : ''}`, 'data-key': item.key }, [
          el('div', { className: 'town-shelf-info' }, [
            el('div', { className: 'town-shelf-name', text: title }),
            el('div', { className: 'town-shelf-meta', text: metaParts.join(' · ') }),
          ]),
          el('div', { className: 'town-shelf-actions' }, actions),
        ]);
      })
    );
  }
}
