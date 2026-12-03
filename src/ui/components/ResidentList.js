// Sağ üstteki "Kasaba Sakinleri" çekmecesi: herkesin portresi, adı, şu an ne yaptığı ve dikkat durumu.
// (37.0) Başlık altında özet satırı, süzgeçler (Tümü / Dikkat isteyenler / İzlenenler), tek öne çıkan durum
// simgesi (dikkat simgesi > ruh hali işareti), rank sıralaması (en çok 2 sn'de bir, fare üstündeyken durur)
// ve altta Yatak / Göç koşulları bağlantısı ('ui:openCivic' { section: 'welfare' }).
// Bütün mevcut DOM sınıfları ve dataset'leri korunur.
import { getCharacterPortraitURL, lookKey } from '../../art/sprites/index.js';
import { NEED_KEYS } from '../../data/characters.js';
import { getAnyIconURL } from '../../art/ui/index.js';
import { el } from '../dom.js';
import { moodMarkOf, markIconURL, MOOD_MARKS } from '../../rendering/ExpressionLayer.js';
import { WANTS } from '../../data/wants.js';
import { wantName } from '../../systems/Wants.js';
import { CIVIC_UI, CIVIC_TEXT } from '../../data/civic.js';
import { residentAttention } from '../../systems/Civic.js';
import { activePopulation } from '../../systems/LifeStages.js';
import { housingCapacity } from '../../systems/TownStatus.js';

// (29.8) çekmecedeki ruh hali işareti: Duygu Katmanı ile AYNI simge (30.2: ExpressionLayer.markIconURL) ve özel gün simgesi
const MARK_CLASS = { cloud: 'is-trauma', sparkle: 'is-positive', sweat: 'is-negative' };

const COLLAPSED_KEY = 'lmgame.ui.residentsCollapsed';

const DRAWER_CLOSE_MS = 180; // kapanma animasyonunun süresi (CSS drawer-out ile aynı)

// Telefon genişliğinde (tercih kaydedilmemişse) çekmece kapalı başlar; oyun alanı kapanmasın
const NARROW_SCREEN = 620;

function readCollapsed() {
  const narrow = typeof window !== 'undefined' && window.innerWidth <= NARROW_SCREEN;
  try {
    const stored = localStorage.getItem(COLLAPSED_KEY);
    return stored === null ? narrow : stored === '1';
  } catch {
    return narrow;
  }
}

function writeCollapsed(collapsed) {
  try {
    localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0');
  } catch {
    /* depolama erişilemez: tercih yalnızca bu oturumda geçerli */
  }
}

function readFilter() {
  try {
    const stored = localStorage.getItem(CIVIC_UI.residentsFilterPrefKey);
    return CIVIC_UI.residentFilters.includes(stored) ? stored : CIVIC_UI.defaultResidentFilter;
  } catch {
    return CIVIC_UI.defaultResidentFilter;
  }
}

function writeFilter(filter) {
  try {
    localStorage.setItem(CIVIC_UI.residentsFilterPrefKey, filter);
  } catch {
    /* depolama erişilemez */
  }
}

/** İhtiyaçların en düşüğüne göre ruh hâli: iyi / idare eder / kötü. */
function moodClass(character) {
  const lowest = Math.min(...NEED_KEYS.map((k) => character.needs[k]));
  if (lowest < 25) return 'is-bad';
  if (lowest < 50) return 'is-warn';
  return 'is-ok';
}

const noFocus = (b) => {
  b.tabIndex = -1;
  b.addEventListener('mousedown', (e) => e.preventDefault());
  return b;
};

export class ResidentList {
  constructor(game) {
    this.slot = 'drawer';
    this.collapsed = false;
    this.selectedId = null;
    this.rows = new Map(); // karakter kimliği -> { row, status, mood, mark, attention, special, wish, ... }
    this.rosterKey = '';
    this.filter = readFilter();
    this.hovering = false;
    this.lastSortAt = -Infinity;
    this.needsSort = false;
    this.orderKey = '';
    this.lastSummary = '';
    this.lastFooter = '';

    this.title = el('span', { className: 'resident-title' });
    // (30.2 / 37.0) "?" ipucu: satır simgelerinin ve dikkat simgelerinin anlamı
    const legendRow = (src, text) => el('div', {}, [el('img', { src, alt: '' }), el('span', { text })]);
    this.helpTip = el('div', { className: 'panel resident-help-tip ui-interactive', hidden: true }, [
      ...CIVIC_TEXT.residents.legend.map((item) => legendRow(getAnyIconURL(item.icon), item.text)),
      ...Object.entries(MOOD_MARKS).map(([key, def]) => legendRow(markIconURL(key), def.name)),
      legendRow(getAnyIconURL('star'), 'Yakından izleniyor (satırdaki yıldızla aç / kapat)'),
      legendRow(getAnyIconURL('flower'), 'Bugün özel günü'),
      legendRow(getAnyIconURL('sparkle'), 'Açık bir dileği var (simge dileğin türünü gösterir)'),
    ]);
    this.helpButton = noFocus(el('button', { className: 'hud-btn resident-help-btn', type: 'button', text: '?', title: 'Simgeler ne demek?' }));
    this.helpButton.addEventListener('click', () => (this.helpTip.hidden = !this.helpTip.hidden));
    this.helpWrap = el('span', { className: 'resident-help' }, [this.helpButton, this.helpTip]);
    this.toggle = noFocus(el('button', { className: 'hud-btn resident-toggle', type: 'button', text: '▸', title: 'Listeyi gizle' }));
    this.toggle.setAttribute('aria-label', 'Sakinler listesini gizle');
    this.toggle.addEventListener('click', () => this.setCollapsed(true));

    this.summary = el('div', { className: 'resident-summary' });
    this.filterButtons = new Map();
    this.filterBar = el(
      'div',
      { className: 'resident-filters' },
      CIVIC_UI.residentFilters.map((id) => {
        const label = id === 'attention' ? CIVIC_TEXT.residents.filters.attention(0) : CIVIC_TEXT.residents.filters[id];
        const b = noFocus(el('button', { className: 'hud-btn resident-filter-btn', type: 'button', text: label, dataset: { filter: id } }));
        b.addEventListener('click', () => this.setFilter(id));
        this.filterButtons.set(id, b);
        return b;
      })
    );

    this.list = el('div', { className: 'resident-list' });
    this.list.addEventListener('mouseenter', () => (this.hovering = true));
    this.list.addEventListener('mouseleave', () => (this.hovering = false));
    this.emptyMsg = el('div', { className: 'resident-empty', hidden: true });
    this.footerBtn = noFocus(el('button', { className: 'resident-footer', type: 'button', title: CIVIC_TEXT.residents.footerTip }));
    this.footerBtn.addEventListener('click', () => this.events.emit('ui:openCivic', { section: 'welfare' }));

    this.panel = el('div', { className: 'panel residents ui-interactive' }, [
      el('div', { className: 'resident-header' }, [el('img', { className: 'resident-title-icon', src: getAnyIconURL('people'), alt: '' }), this.title, this.helpWrap, this.toggle]),
      this.summary,
      this.filterBar,
      this.list,
      this.emptyMsg,
      this.footerBtn,
    ]);
    // Kapalıyken kalan ince sekme
    this.tabCount = el('span', { className: 'resident-tab-count' });
    this.tab = noFocus(
      el('button', { className: 'hud-btn resident-tab ui-interactive', type: 'button', title: 'Kasaba Sakinleri listesini aç' }, [
        el('img', { src: getAnyIconURL('people'), alt: '' }),
        this.tabCount,
        el('span', { className: 'resident-tab-caret', text: '◂' }),
      ])
    );
    this.tab.setAttribute('aria-label', 'Sakinler listesini aç');
    this.tab.addEventListener('click', () => this.setCollapsed(false));
    this.element = el('div', { className: 'resident-drawer' }, [this.tab, this.panel]);
    this.setCollapsed(readCollapsed(), false);

    this.events = game.events;
    game.events.on('ui:toggleResidents', () => this.setCollapsed(!this.collapsed));
    game.events.on('character:selected', (id) => {
      this.selectedId = id;
      for (const [rowId, { row }] of this.rows) row.classList.toggle('is-selected', rowId === id);
    });
  }

  setFilter(id) {
    this.filter = CIVIC_UI.residentFilters.includes(id) ? id : CIVIC_UI.defaultResidentFilter;
    writeFilter(this.filter);
    this.lastSummary = '';
    if (this.gameRef) this.applyFilters(this.gameRef.state);
  }

  setCollapsed(collapsed, remember = true) {
    const changed = collapsed !== this.collapsed;
    this.collapsed = collapsed;
    clearTimeout(this.closeTimer);
    this.element.classList.toggle('is-collapsed', collapsed);
    this.panel.setAttribute('aria-hidden', String(collapsed));
    this.tab.hidden = !collapsed;
    this.panel.classList.remove('is-opening', 'is-closing');
    if (collapsed) {
      // Sağa doğru kayarak kapanır, ardından tamamen gizlenir (ekran dışında görünmez bir panel kalmaz)
      if (changed && this.panel.offsetParent !== null) {
        void this.panel.offsetWidth;
        this.panel.classList.add('is-closing');
        this.closeTimer = setTimeout(() => (this.panel.hidden = true), DRAWER_CLOSE_MS);
      } else {
        this.panel.hidden = true;
      }
    } else {
      this.panel.hidden = false;
      // Açılırken sağdan kayarak gelir (animasyon her açılışta yeniden başlar)
      if (changed) {
        void this.panel.offsetWidth;
        this.panel.classList.add('is-opening');
      }
    }
    if (remember) writeCollapsed(collapsed);
    if (!collapsed) this.rosterKey = ''; // kapalıyken güncellenmeyen satırlar yenilensin
  }

  rebuild(characters, watched = []) {
    this.list.replaceChildren();
    this.rows.clear();
    // (30.2) izlenenler en üstte (kendi aralarında izleme sırasıyla), ötekiler listedeki sırada
    const ordered = [...watched.map((id) => characters.find((c) => c.id === id)).filter(Boolean), ...characters.filter((c) => !watched.includes(c.id))];
    for (const c of ordered) {
      const status = el('span', { className: 'resident-status' });
      const mood = el('span', { className: 'status-dot resident-mood' });
      const mark = el('img', { className: 'resident-mark resident-mood-mark', alt: '', hidden: true });
      const attention = el('img', { className: 'resident-mark resident-attention', alt: '', hidden: true });
      const isWatched = watched.includes(c.id);
      const watchBtn = el('span', { className: 'resident-watch', role: 'button', title: isWatched ? 'Yakından izlemeyi bırak' : 'Yakından izle (en çok 3 sakin)' }, [el('img', { src: getAnyIconURL('star'), alt: 'Yakından izle' })]);
      watchBtn.addEventListener('mousedown', (e) => e.preventDefault());
      watchBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.events.emit('ui:toggleWatch', { id: c.id });
      });
      const wish = el('img', { className: 'resident-wish', alt: '', hidden: true });
      const special = el('img', { className: 'resident-mark resident-special', src: getAnyIconURL('flower'), alt: '', title: 'Bugün onun özel günü', hidden: true });
      const row = noFocus(
        el('button', { className: 'resident-row', type: 'button', dataset: { id: String(c.id) } }, [
          el('img', { className: `resident-portrait${c.isChild ? ' is-child' : ''}`, src: getCharacterPortraitURL(c.appearance, c.look), alt: '' }),
          el('span', { className: 'resident-text' }, [el('span', { className: 'resident-name', text: c.name }), status]),
          watchBtn,
          wish,
          special,
          attention,
          mark,
          mood,
        ])
      );
      row.classList.toggle('is-watched', isWatched);
      row.addEventListener('click', () => this.events.emit('ui:selectCharacter', c.id));
      row.classList.toggle('is-selected', c.id === this.selectedId);
      this.list.append(row);
      this.rows.set(c.id, { row, status, mood, mark, attention, special, wish, lastStatus: '', lastMood: '', lastMark: undefined, lastAttn: undefined, lastSpecial: undefined, lastWish: undefined });
    }
    this.orderKey = ordered.map((c) => c.id).join(',');
    this.needsSort = true;
  }

  applyFilters(state, attnMap = null) {
    const characters = state.characters;
    const watched = state.watched ?? [];
    let attentionCount = 0;
    let visibleCount = 0;
    for (const c of characters) {
      const entry = this.rows.get(c.id);
      if (!entry) continue;
      const attn = attnMap ? attnMap.get(c.id) : residentAttention(state, c);
      if (attn) attentionCount++;
      const show =
        this.filter === 'all' ? true
          : this.filter === 'attention' ? Boolean(attn)
          : watched.includes(c.id);
      entry.row.hidden = !show;
      if (show) visibleCount++;
    }
    const summaryText = attentionCount > 0 ? CIVIC_TEXT.residents.summary(characters.length, attentionCount) : CIVIC_TEXT.residents.summaryCalm(characters.length);
    const summaryKey = `${this.filter}|${summaryText}|${visibleCount}`;
    if (summaryKey !== this.lastSummary) {
      this.lastSummary = summaryKey;
      this.summary.textContent = summaryText;
      const attBtn = this.filterButtons.get('attention');
      if (attBtn) attBtn.textContent = CIVIC_TEXT.residents.filters.attention(attentionCount);
      for (const [id, b] of this.filterButtons) b.classList.toggle('is-active', id === this.filter);
      this.emptyMsg.hidden = visibleCount > 0;
      if (visibleCount === 0) {
        this.emptyMsg.textContent = this.filter === 'watched' ? CIVIC_TEXT.residents.emptyWatched : CIVIC_TEXT.residents.emptyAttention;
      }
    }
  }

  render(game) {
    this.gameRef = game;
    const state = game.state;
    const characters = state.characters;
    const watched = state.watched ?? [];
    const rosterKey = `${watched.join('.')}|${characters.map((c) => `${c.id}:${lookKey(c.look)}`).join(',')}`;
    if (rosterKey !== this.rosterKey) {
      this.rosterKey = rosterKey;
      this.title.textContent = `Kasaba Sakinleri (${characters.length})`;
      this.tabCount.textContent = String(characters.length);
      this.rebuild(characters, watched);
    }
    if (this.collapsed) return;

    const attnMap = new Map();
    for (const c of characters) {
      const entry = this.rows.get(c.id);
      if (!entry) continue;
      if (entry.lastStatus !== c.activityLabel) {
        entry.lastStatus = c.activityLabel;
        entry.status.textContent = c.activityLabel;
      }
      const attn = residentAttention(state, c);
      attnMap.set(c.id, attn);
      const attnKey = attn ? `${attn.key}:${attn.icon}:${attn.name}` : null;
      const markKey = c.mood?.feel === 'Dengeli' ? null : moodMarkOf(c);
      if (entry.lastAttn !== attnKey || entry.lastMark !== markKey) {
        entry.lastAttn = attnKey;
        entry.lastMark = markKey;
        if (attn) {
          entry.attention.hidden = false;
          entry.attention.src = getAnyIconURL(attn.icon);
          entry.attention.title = entry.attention.alt = attn.name;
          entry.attention.dataset.attention = attn.key;
          entry.mark.hidden = true;
        } else {
          entry.attention.hidden = true;
          delete entry.attention.dataset.attention;
          entry.mark.hidden = !markKey;
          if (markKey) {
            entry.mark.src = markIconURL(markKey);
            entry.mark.className = `resident-mark resident-mood-mark ${MARK_CLASS[markKey]}`;
            entry.mark.dataset.mark = markKey;
            entry.mark.title = `Ruh hali: ${MOOD_MARKS[markKey].name}`;
            entry.mark.alt = entry.mark.title;
          }
        }
      }
      // (30.2) açık dileği olan sakinde dilek simgesi (dileğin kendi simgesi)
      const want = c.wants?.length ? c.wants[0] : null;
      const wishKey = want ? want.key : null;
      if (entry.lastWish !== wishKey) {
        entry.lastWish = wishKey;
        const def = want ? WANTS[want.key] : null;
        entry.wish.hidden = !def;
        if (def) {
          entry.wish.src = getAnyIconURL(def.icon);
          entry.wish.title = entry.wish.alt = `Dileği: ${wantName('want', want)}`;
        }
      }
      const special = c.specialDay && c.specialDay.day === state.time.day ? c.specialDay.kind ?? 'birthday' : false;
      if (entry.lastSpecial !== special) {
        entry.lastSpecial = special;
        entry.special.hidden = !special;
        // (29.10) özel gün işaretinin açıklaması türüne göre
        if (special) entry.special.title = entry.special.alt = special === 'anniversary' ? 'Özel gün: bugün evlilik yıl dönümü' : 'Özel gün: bugün doğum günü';
      }
      const mood = moodClass(c);
      if (entry.lastMood !== mood) {
        entry.lastMood = mood;
        entry.mood.className = `status-dot resident-mood ${mood}`;
      }
    }

    this.applyFilters(state, attnMap);

    const footerText = CIVIC_TEXT.residents.footerBeds(activePopulation(state), housingCapacity(state));
    if (footerText !== this.lastFooter) {
      this.lastFooter = footerText;
      this.footerBtn.textContent = footerText;
    }

    // (37.0) Sıralama: izlenenler (izleme sırasıyla) > dikkat isteyenler (rank sırasıyla) > kalanlar (mevcut sırada).
    // Fare liste üzerindeyken ve 2 saniye dolmadan yeniden sıralama yapılmaz.
    const now = performance.now();
    if (!this.hovering && (this.needsSort || now - this.lastSortAt >= CIVIC_UI.reorderIntervalMs)) {
      this.lastSortAt = now;
      this.needsSort = false;
      const watchedRows = watched.map((id) => characters.find((c) => c.id === id)).filter(Boolean);
      const unwatched = characters.filter((c) => !watched.includes(c.id));
      const attentive = unwatched.filter((c) => attnMap.get(c.id)).sort((a, b) => attnMap.get(a.id).rank - attnMap.get(b.id));
      const calm = unwatched.filter((c) => !attnMap.get(c.id));
      const ordered = [...watchedRows, ...attentive, ...calm];
      const nextKey = ordered.map((c) => c.id).join(',');
      if (nextKey !== this.orderKey) {
        this.orderKey = nextKey;
        for (const c of ordered) {
          const entry = this.rows.get(c.id);
          if (entry) this.list.append(entry.row);
        }
      }
    }
  }
}
