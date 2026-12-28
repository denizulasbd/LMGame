// Başlangıç ekranı: arka planda kasaba sessizce yaşarken ortada pixel-art menü.
//   - "Kaldığın Yerden Devam Et": son elle / otomatik kayıt (yoksa soluk)
//   - "Kasabalarım": raftaki kasabalar (TownShelfList ortak bileşeni; Aç, Dosya olarak indir, 2 adımlı Sil)
//   - "Yeni Kasaba Kur": kasaba adı (rastgele Türkçe ad önerilir, zar yenisini getirir) ve isteğe bağlı tohum
//   - "Dosyadan yükle" ve (varsa) "Yedeklenen kayıtlar" ile bozuk kayıt görünür uyarı satırı
// Sahne 'title:show' / 'title:hide' yayınlar; menü açıkken diğer arayüz gizlenir. Seçimler
// 'ui:continueGame' ve 'ui:startNewTown' { name, seed } olarak yayınlanır (SaveSystem uygular).
import { CONFIG } from '../../config.js';
import { SAVE_TEXT } from '../../data/save.js';
import { TOWN_NAMES, TOWN_NAME_MAX_LENGTH } from '../../data/town.js';
import { getStructureSprite, getCharacterSprite } from '../../art/sprites/index.js';
import { getObjectSprite } from '../../art/tiles/index.js';
import { el } from '../dom.js';
import { pointerMode, onPointerMode } from '../../core/PointerMode.js'; // (50.0)
import { TOUCH_TEXT } from '../../data/touch.js';
import { TownShelfList } from './TownShelfList.js';

const LOGO_SCALE = 3;

export class TitleMenu {
  constructor(game) {
    this.slot = 'free';
    this.events = game.events;
    this.save = null;
    this.inForm = false;

    this.logo = el('canvas', { className: 'title-logo-art', width: 112 * LOGO_SCALE, height: 44 * LOGO_SCALE });
    this.warningBanner = el('div', { className: 'title-save-warning', hidden: true });
    this.continueButton = this.button('Kaldığın Yerden Devam Et', () => this.events.emit('ui:continueGame'));
    this.continueInfo = el('span', { className: 'title-save-info' });
    this.continueButton.append(this.continueInfo);
    const newButton = this.button('Yeni Kasaba Kur', () => this.showForm(true));

    this.importInput = el('input', { className: 'title-import-input', type: 'file', accept: '.json,application/json', hidden: true });
    this.importInput.addEventListener('change', async () => {
      const file = this.importInput.files?.[0];
      this.importInput.value = '';
      if (file) this.events.emit('ui:importSave', { text: await file.text() });
    });
    this.importButton = this.button('Dosyadan yükle', () => this.importInput.click());
    this.importButton.classList.add('title-small', 'title-import');

    this.shelfList = new TownShelfList(game, { className: 'title-shelf' });

    this.brokenList = el('div', { className: 'title-broken-list' });
    this.brokenSection = el('div', { className: 'title-broken', hidden: true }, [
      el('div', { className: 'building-section-title town-shelf-heading', text: 'Yedeklenen kayıtlar' }),
      el('div', { className: 'settings-note', text: SAVE_TEXT.brokenSectionNote }),
      this.brokenList,
    ]);

    this.nameInput = el('input', { className: 'title-input', type: 'text', maxLength: TOWN_NAME_MAX_LENGTH, placeholder: 'Kasabanın adı' });
    const dice = this.button('Başka Ad', () => this.suggestName());
    dice.classList.add('title-small');
    this.seedInput = el('input', { className: 'title-input title-seed', type: 'text', inputMode: 'numeric', placeholder: 'Rastgele', maxLength: 10 });
    this.keepNote = el('p', { className: 'title-hint title-keep-note', hidden: true });
    const start = this.button('Kasabayı Kur', () => this.startNewTown());
    start.classList.add('is-primary');
    const back = this.button('Geri', () => this.showForm(false));
    back.classList.add('title-small');
    for (const input of [this.nameInput, this.seedInput]) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') this.startNewTown();
        if (e.key === 'Escape') this.showForm(false);
      });
    }

    this.mainButtons = el('div', { className: 'title-buttons' }, [
      this.continueButton,
      newButton,
      el('div', { className: 'title-tools-row' }, [this.importButton, this.importInput]),
      this.shelfList.element,
      this.brokenSection,
    ]);
    this.form = el('div', { className: 'title-form', hidden: true }, [
      el('label', { className: 'title-label', text: 'Kasabanın adı' }),
      el('div', { className: 'title-row' }, [this.nameInput, dice]),
      el('label', { className: 'title-label', text: 'Harita tohumu (isteğe bağlı)' }),
      el('div', { className: 'title-row' }, [this.seedInput]),
      el('p', { className: 'title-hint title-seed-note', text: 'Aynı tohum aynı haritayı verir; sakinler her yeni kasabada farklıdır.' }),
      this.keepNote,
      el('div', { className: 'title-row title-actions' }, [back, start]),
    ]);

    this.controlsHint = el('p', { className: 'title-hint title-controls-hint' });
    const writeHint = () => { this.controlsHint.textContent = pointerMode.touch ? TOUCH_TEXT.titleHint : 'İpucu: oyunda B ile inşa et, H ile kaynak topla; O hedefler, J günlük, Esc pencereyi kapatır.'; };
    writeHint();
    onPointerMode(writeHint);
    this.element = el('div', { className: 'title-screen ui-interactive', hidden: true }, [
      el('div', { className: 'panel title-panel' }, [
        this.logo,
        el('h1', { className: 'title-name', text: CONFIG.GAME_TITLE }),
        el('p', { className: 'title-tagline', text: 'Küçük bir kasaba kur, sakinlerini mutlu et, mevsimleri birlikte karşılayın.' }),
        this.warningBanner,
        this.mainButtons,
        this.form,
        this.controlsHint,
      ]),
    ]);

    game.events.on('title:show', () => this.setVisible(true));
    game.events.on('title:hide', () => this.setVisible(false));
    game.events.on('save:changed', (info) => {
      this.save = info;
      this.updateSaveViews();
    });
  }

  button(text, onClick) {
    const b = el('button', { className: 'hud-btn title-btn', type: 'button', text, tabIndex: -1 });
    b.addEventListener('mousedown', (e) => {
      if (e.target === b) e.preventDefault();
    });
    b.addEventListener('click', onClick);
    return b;
  }

  smallAction(text, title, onClick, cls = '') {
    const b = el('button', { className: `hud-btn settings-btn ${cls}`.trim(), type: 'button', text, title, tabIndex: -1 });
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', onClick);
    return b;
  }

  setVisible(visible) {
    this.element.hidden = !visible;
    this.element.parentElement?.classList.toggle('is-title', visible);
    if (visible) {
      this.showForm(false);
      this.drawLogo();
    } else {
      this.shelfList.resetConfirm();
    }
  }

  updateSaveViews() {
    const exists = Boolean(this.save?.exists);
    this.continueButton.disabled = !exists;
    this.continueInfo.textContent = exists
      ? `${this.save.townTitle ?? this.save.townName ?? 'Kasaban'} · ${this.save.label}${this.save.population ? ` · ${this.save.population} sakin` : ''}`
      : 'Henüz kayıt yok';

    const warning = this.save?.brokenWarning ?? null;
    this.warningBanner.hidden = !warning;
    this.warningBanner.textContent = warning?.text ?? '';

    this.shelfList.update(this.save?.shelf ?? []);
    this.renderBroken(this.save?.broken ?? [], this.save?.unreadableSlots ?? []);

    if (exists && this.save.townName) {
      this.keepNote.hidden = false;
      this.keepNote.textContent = SAVE_TEXT.newTownReassurance(this.save.townName);
    } else {
      this.keepNote.hidden = true;
      this.keepNote.textContent = '';
    }
  }

  renderBroken(broken = [], unreadableSlots = []) {
    this.brokenSection.hidden = broken.length === 0 && unreadableSlots.length === 0;
    const unreadableNodes = unreadableSlots.map((u) =>
      el('div', { className: 'town-shelf-item title-unreadable-item', 'data-slot': u.slot }, [
        el('div', {
          className: 'town-shelf-meta',
          text: `${SAVE_TEXT.brokenSlotLabel(u.slot)} kaydı (yuvada korunuyor) · ${Math.max(1, Math.round(u.size / 1024))} KB`,
        }),
        el('div', { className: 'town-shelf-actions' }, [
          this.smallAction('Dosya olarak indir', 'Ham kaydı JSON dosyası olarak indirir', () => this.events.emit('ui:downloadUnreadableSlot', { slot: u.slot }), 'title-unreadable-download'),
        ]),
      ])
    );
    const brokenNodes = broken.map((b) =>
      el('div', { className: 'town-shelf-item title-broken-item', 'data-key': b.key }, [
        el('div', {
          className: 'town-shelf-meta',
          text: `${SAVE_TEXT.brokenSlotLabel(b.slot)} kaydı · ${new Date(b.ts).toLocaleString('tr-TR')} · ${Math.max(1, Math.round(b.size / 1024))} KB`,
        }),
        el('div', { className: 'town-shelf-actions' }, [
          this.smallAction('Yeniden dene', 'Yüklemeyi tekrar dener; başarılıysa yedek silinir', () => this.events.emit('ui:retryBroken', { key: b.key }), 'title-broken-retry'),
          this.smallAction('Dosya olarak indir', 'Yedeği JSON dosyası olarak indirir', () => this.events.emit('ui:downloadBroken', { key: b.key }), 'title-broken-download'),
        ]),
      ])
    );
    this.brokenList.replaceChildren(...unreadableNodes, ...brokenNodes);
  }

  showForm(show) {
    this.inForm = show;
    this.form.hidden = !show;
    this.mainButtons.hidden = show;
    if (show) {
      this.shelfList.resetConfirm();
      this.suggestName();
      this.seedInput.value = '';
      if (pointerMode.touch) return; // (50.0) telefonda klavye kendiliğinden açılıp formu örtmesin
      this.nameInput.focus();
      this.nameInput.select();
    }
  }

  suggestName() {
    const current = this.nameInput.value;
    const choices = TOWN_NAMES.filter((n) => n !== current);
    this.nameInput.value = choices[Math.floor(Math.random() * choices.length)];
  }

  startNewTown() {
    const name = this.nameInput.value.trim().slice(0, TOWN_NAME_MAX_LENGTH) || TOWN_NAMES[0];
    const seedText = this.seedInput.value.trim();
    const seed = seedText ? Number.parseInt(seedText.replace(/\D/g, ''), 10) : NaN;
    this.events.emit('ui:startNewTown', { name, seed: Number.isFinite(seed) ? seed : null });
  }

  /** Logo resmi: iki ağaç arasında bir kulübe ve önünde selamlaşan iki sakin. */
  drawLogo() {
    const ctx = this.logo.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, this.logo.width, this.logo.height);
    ctx.save();
    ctx.scale(LOGO_SCALE, LOGO_SCALE);
    ctx.fillStyle = '#6cc04a';
    ctx.fillRect(0, 38, 112, 6);
    ctx.fillStyle = '#4a9a46';
    ctx.fillRect(0, 42, 112, 2);
    ctx.drawImage(getObjectSprite('oak', 'summer'), 8, 20);
    ctx.drawImage(getObjectSprite('pine', 'summer'), 88, 20);
    ctx.drawImage(getStructureSprite('cabin', { windowsLit: true, tone: 0 }), 40, 2);
    ctx.drawImage(getCharacterSprite({ hair: 'long', hairColor: 'auburn', skin: 'light', shirt: 'rose', pants: 'navy' }, 'right', 'idle0'), 26, 24);
    ctx.drawImage(getCharacterSprite({ hair: 'hat', hairColor: 'ginger', skin: 'light', shirt: 'red', pants: 'denim' }, 'left', 'idle0'), 74, 24);
    ctx.restore();
  }
}
