// Kasaba Arşivi (13. aşama): dock'ta "Arşiv" (I) ve "Fotoğraf" (F) düğmeleri; Arşiv düğmesi ekranın ortasında
// bir pencere açar (17. aşama: ModalHost; ✕ / Esc / dışına tıklamak kapatır). Pencerede son 32 günün dört küçük grafiği (Nüfus, Ortalama Refah, Stok Toplamı, Kasaba Hazinesi;
// canvas'a piksel çizgisiyle) ve kasabanın toplam istatistikleri (üretilen ekmek, düğünler, doğan çocuklar, atlatılan
// kışlar, sergilenen yadigârlar...) yer alır. Veriyi StatsSystem (state.history) ve diğer sistemler (state.stats,
// state.trade, state.luxury, state.research) yazar; burası yalnızca GameState'i okur.
// (15. aşama) "Usta İşi Eserler" vitrini: ustaların çıkardığı eserler; her biri sergilenir (kalıcı +1 refah) ya da
// limandan / tüccara satılır. Düğmeler yalnızca 'ui:exhibitMasterwork' / 'ui:sellMasterwork' yayınlar.
// (20. aşama) Pencerenin üstünde sekmeler ((52) üçüncüsü "Yıllık": YearbookView.js): "Kasaba Arşivi" (grafikler, tarih, eserler) ve "Tarihçe Kütüğü": kasabanın
// gurur tablosu (berat): kurucu sakinler, ilk evlenen çift, ilk usta işi eser, Ulu Saat Kulesi'nin aşamaları ve baş
// ustası (altın harflerle), Altın Çağ. Veriyi GoldenAgeSystem (state.chronicle, state.goldenAge) yazar.
import { YearbookView } from './YearbookView.js'; // (52)
import { YEARBOOK_TEXT } from '../../data/yearbook.js'; // (52)
import { standHint } from './exhibitCards.js'; // (47.3)
import { CRAFT_EXHIBIT_TEXT } from '../../data/craftExhibit.js';
import { exhibitStands, isOnStand } from '../../systems/CraftExhibit.js';
import { towerOf, towerMasterOf, isGoldenAge } from '../../systems/GoldenAge.js';
import { BUILDINGS } from '../../data/buildings.js';
import { CONFIG } from '../../config.js';
import { RELIC_KEYS } from '../../data/luxury.js';
import { RESEARCH_KEYS } from '../../data/research.js';
import { getAnyIconURL } from '../../art/ui/index.js';
import { townSnapshot } from '../../systems/StatsSystem.js';
import { MASTERPIECES, MASTERWORK } from '../../data/masterpieces.js';
import { masterworkSaleStatus, masterworkHappiness, bestMasterworkBuyer } from '../../systems/Masterworks.js';
import { el } from '../dom.js';
import { dockButton, modalHeader } from '../dockButton.js';
import { engineOn } from '../../systems/Engines.js';
import { royalLedger } from './renownCards.js'; // (32.3)
import { universityLedger } from './universityCards.js'; // (32.4)
import { clubLedger } from './clubCards.js'; // (32.5)
import { chronicleEntries } from '../../systems/StoryArcs.js'; // (40.5)
import { CHRONICLE_GEN_TEXT } from '../../data/lineage.js'; // (45.1)
import { HEARTH_MONUMENT_TEXT } from '../../data/hearthMonument.js'; // (45.2, Bölüm 5)
import { monumentsInTown } from '../../systems/HearthMonument.js'; // (45.2, Bölüm 5)

const CHART_W = 236;
const CHART_H = 84;
const PAD = { left: 4, right: 4, top: 8, bottom: 6 };
const CHARTS = [
  { key: 'population', title: 'Nüfus', icon: 'heart', color: '#e8463c', fill: 'rgba(232, 70, 60, 0.22)', unit: 'sakin' },
  { key: 'welfare', title: 'Ortalama Refah', icon: 'smile', color: '#5cc46a', fill: 'rgba(56, 160, 70, 0.22)', unit: '%', min: 0, max: 100 },
  { key: 'stock', title: 'Stok Toplamı', icon: 'wood', color: '#d69a5c', fill: 'rgba(214, 154, 92, 0.2)', unit: 'birim' },
  { key: 'gold', title: 'Kasaba Hazinesi', icon: 'coin', color: '#ffd23f', fill: 'rgba(255, 210, 63, 0.2)', unit: 'altın' },
  // (32.3) Krallık İtibarı (şalter açıkken; eski arşiv satırlarında değer yoksa o günler atlanır)
  ...(engineOn('renown') ? [{ key: 'reputation', title: 'Krallık İtibarı', icon: 'crown', color: '#c9a2ff', fill: 'rgba(160, 120, 230, 0.22)', unit: '%', min: 0, max: 100, optional: true }] : []),
  // (32.4) Darülfünun öğrencileri ve yaşayan mezunlar (şalter açıkken; değer yoksa o günler atlanır)
  ...(engineOn('university') ? [
    { key: 'students', title: 'Darülfünun Öğrencisi', icon: 'book', color: '#7fb3ff', fill: 'rgba(110, 160, 240, 0.2)', unit: 'öğrenci', min: 0, optional: true },
    { key: 'graduates', title: 'Darülfünun Mezunu', icon: 'star', color: '#ffb84d', fill: 'rgba(255, 184, 77, 0.2)', unit: 'mezun', min: 0, optional: true },
  ] : []),
  // (32.5) Kulüp üyesi sakin (hobi evi kurulduktan sonra; değer yoksa o günler atlanır)
  ...(engineOn('clubs') ? [{ key: 'clubMembers', title: 'Kulüp Üyesi', icon: 'heart', color: '#7fd08a', fill: 'rgba(110, 200, 130, 0.2)', unit: 'üye', min: 0, optional: true }] : []),
];

const formatNumber = (n) => Math.round(n).toLocaleString('tr-TR');

export class StatsPanel {
  constructor(game) {
    this.events = game.events;
    this.open = false;
    this.lastKey = '';
    this.modalHost = null; // UIManager bağlar

    // (17. aşama) Arşiv ve Fotoğraf düğmeleri alt dock'ta
    this.toggle = dockButton({ icon: 'chart', label: 'Arşiv', key: 'I', tip: 'Kasaba Arşivi: grafikler, tarih ve usta işi eserler', onClick: () => this.setOpen(!this.open), className: 'archive-toggle' });
    this.photo = dockButton({ icon: 'camera', label: 'Fotoğraf', key: 'F', tip: 'Fotoğraf modu: arayüzü gizle, kasabayı seyret', onClick: () => this.events.emit('ui:toggleCinematic'), className: 'photo-toggle' });
    this.dockButtons = [this.toggle, this.photo];

    // Pencere: ekranın ortasında (ModalHost)
    this.subtitle = el('div', { className: 'archive-subtitle' });
    this.charts = CHARTS.map((spec) => {
      const canvas = el('canvas', { className: 'archive-canvas', width: CHART_W, height: CHART_H });
      const value = el('span', { className: 'archive-value' });
      const change = el('span', { className: 'archive-change' });
      const range = el('div', { className: 'archive-range' });
      const box = el('div', { className: 'archive-chart' }, [
        el('div', { className: 'archive-chart-head' }, [el('img', { src: getAnyIconURL(spec.icon), alt: '' }), el('span', { className: 'archive-chart-title', text: spec.title }), value, change]),
        canvas,
        range,
      ]);
      return { spec, canvas, value, change, range, box };
    });
    this.totals = el('div', { className: 'archive-totals' });
    this.vitrineInfo = el('div', { className: 'archive-subtitle masterwork-info' });
    this.vitrine = el('div', { className: 'masterwork-list' });
    this.lastVitrine = '';
    // (20. aşama) Sekmeler: Kasaba Arşivi | Tarihçe Kütüğü
    this.tab = 'archive';
    this.tabButtons = [
      ['archive', 'Kasaba Arşivi', 'chart'],
      ['chronicle', 'Tarihçe Kütüğü', 'wonder'],
      ['yearbook', YEARBOOK_TEXT.tab, 'book'], // (52)
    ].map(([id, label, icon]) => {
      const b = el('button', { className: 'hud-btn archive-tab', type: 'button', tabIndex: -1, dataset: { tab: id } }, [el('img', { src: getAnyIconURL(icon), alt: '' }), label]);
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => this.setTab(id));
      return [id, b];
    });
    this.archiveView = el('div', { className: 'archive-view' }, [
      this.subtitle,
      el('div', { className: 'archive-grid' }, this.charts.map((c) => c.box)),
      el('div', { className: 'building-section-title', text: 'Kasabanın tarihi' }),
      this.totals,
      el('div', { className: 'building-section-title', text: 'Usta İşi Eserler' }),
      this.vitrineInfo,
      this.vitrine,
    ]);
    this.chronicleView = el('div', { className: 'chronicle-view', hidden: true });
    this.lastChronicle = '';
    this.yearbook = new YearbookView(game); // (52)
    this.window = el('div', { className: 'panel archive-panel ui-interactive', hidden: true }, [
      modalHeader('Kasaba Arşivi', () => this.setOpen(false), { icon: 'chart' }),
      el('div', { className: 'archive-tabs' }, this.tabButtons.map(([, b]) => b)),
      this.archiveView,
      this.chronicleView,
      this.yearbook.element,
    ]);
    this.setTab('archive');
    this.modal = { id: 'archive', element: this.window };

    game.events.on('ui:toggleStats', () => this.setOpen(!this.open));
    // (52) hikâye kartı ve Hedefler'deki dilek satırı doğrudan Yıllık sekmesini açar
    game.events.on('ui:openYearbook', ({ year } = {}) => {
      this.setTab('yearbook');
      this.yearbook.show(year ?? null);
      this.setOpen(true);
    });
  }

  /** (20. aşama) Sekme seç: 'archive' | 'chronicle' | (52) 'yearbook'. */
  setTab(tab) {
    this.tab = tab;
    for (const [id, b] of this.tabButtons) b.classList.toggle('is-active', id === tab);
    this.archiveView.hidden = tab !== 'archive';
    this.chronicleView.hidden = tab !== 'chronicle';
    this.yearbook.element.hidden = tab !== 'yearbook';
    this.yearbook.show(null);
    this.lastKey = '';
    this.lastVitrine = '';
    this.lastChronicle = '';
  }

  setOpen(open) {
    this.open = open;
    this.window.hidden = !open;
    this.toggle.classList.toggle('is-active', open);
    this.lastKey = '';
    this.lastVitrine = '';
    if (open) this.modalHost?.opened('archive');
    else this.modalHost?.closed('archive');
  }

  render(game) {
    if (!this.open) return;
    const state = game.state;
    if (this.tab === 'yearbook') {
      this.yearbook.render(state);
      return;
    }
    if (this.tab === 'chronicle') {
      this.renderChronicle(state);
      return;
    }
    this.renderVitrine(state);
    // Grafiklerin son noktası her zaman bugünün anlık değeri (arşiv her sabah yazılır)
    const now = townSnapshot(state);
    const history = state.history.filter((h) => h.day < now.day).slice(-(CONFIG.HISTORY_CHART_DAYS - 1));
    const points = [...history, now];
    const key = JSON.stringify([points, state.stats, state.trade.shipments, state.luxury, Object.keys(state.research.done).length]);
    if (key === this.lastKey) return;
    this.lastKey = key;

    const first = points[0];
    this.subtitle.textContent = `${state.townName} · Gün ${first.day} – Gün ${now.day} (${points.length} gün)`;
    for (const chart of this.charts) this.drawChart(chart, points);
    this.renderTotals(state);
  }

  drawChart({ spec, canvas, value, change, range }, allPoints) {
    const points = spec.optional ? allPoints.filter((p) => Number.isFinite(p[spec.key])) : allPoints;
    if (!points.length) return;
    const values = points.map((p) => p[spec.key] ?? 0);
    const last = values[values.length - 1];
    const firstValue = values[0];
    value.textContent = `${spec.unit === '%' ? `%${formatNumber(last)}` : `${formatNumber(last)} ${spec.unit}`}`;
    const delta = last - firstValue;
    change.textContent = points.length > 1 ? `${delta >= 0 ? '▲' : '▼'} ${formatNumber(Math.abs(delta))}` : '';
    change.className = `archive-change${delta > 0 ? ' is-up' : delta < 0 ? ' is-down' : ''}`;

    let lo = spec.min ?? Math.min(...values);
    let hi = spec.max ?? Math.max(...values);
    if (spec.min === undefined) lo = Math.max(0, Math.floor(lo - (hi - lo) * 0.1));
    if (hi - lo < 1) hi = lo + 1;
    range.textContent = `en düşük ${formatNumber(Math.min(...values))} · en yüksek ${formatNumber(Math.max(...values))}`;

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, CHART_W, CHART_H);
    // (17. aşama) Koyu parşömen zemin ve yatay kılavuz çizgileri
    ctx.fillStyle = '#231813';
    ctx.fillRect(0, 0, CHART_W, CHART_H);
    ctx.fillStyle = 'rgba(242, 228, 196, 0.1)';
    const plotH = CHART_H - PAD.top - PAD.bottom;
    const plotW = CHART_W - PAD.left - PAD.right;
    for (let i = 0; i <= 4; i++) ctx.fillRect(PAD.left, Math.round(PAD.top + (plotH * i) / 4), plotW, 1);
    const xAt = (i) => Math.round(PAD.left + (points.length === 1 ? plotW : (plotW * i) / (points.length - 1)));
    const yAt = (v) => Math.round(PAD.top + plotH - ((v - lo) / (hi - lo)) * plotH);

    // Alan dolgusu
    ctx.fillStyle = spec.fill;
    ctx.beginPath();
    ctx.moveTo(xAt(0), PAD.top + plotH);
    values.forEach((v, i) => ctx.lineTo(xAt(i), yAt(v)));
    ctx.lineTo(xAt(values.length - 1), PAD.top + plotH);
    ctx.closePath();
    ctx.fill();
    // Piksel çizgi: noktalar arası 2 piksellik basamaklı çizgi
    ctx.fillStyle = spec.color;
    for (let i = 0; i < values.length; i++) {
      const x0 = xAt(i);
      const y0 = yAt(values[i]);
      if (i > 0) {
        const xp = xAt(i - 1);
        const yp = yAt(values[i - 1]);
        const steps = Math.max(Math.abs(x0 - xp), Math.abs(y0 - yp), 1);
        for (let s = 0; s <= steps; s++) {
          ctx.fillRect(Math.round(xp + ((x0 - xp) * s) / steps), Math.round(yp + ((y0 - yp) * s) / steps), 2, 2);
        }
      }
    }
    // Gün noktaları (son nokta büyük)
    ctx.fillStyle = '#f2e4c4';
    values.forEach((v, i) => {
      const big = i === values.length - 1;
      ctx.fillRect(xAt(i) - (big ? 2 : 1), yAt(v) - (big ? 2 : 1), big ? 5 : 3, big ? 5 : 3);
    });
    ctx.fillStyle = spec.color;
    ctx.fillRect(xAt(values.length - 1) - 1, yAt(last) - 1, 3, 3);
  }

  /** (15. aşama) Usta işi eserler: depodakiler (Sergile / Sat), sergilenenler ve satılanların özeti. */
  renderVitrine(state) {
    const mw = state.masterworks;
    const buyer = bestMasterworkBuyer(state);
    const stands = exhibitStands(state).length;
    const key = JSON.stringify([mw.items.map((i) => `${i.id}${i.status}`), buyer, stands, state.buildings.length]);
    if (key === this.lastVitrine) return;
    this.lastVitrine = key;
    const shown = mw.items.filter((i) => i.status !== 'sold');
    const bonus = masterworkHappiness(state);
    this.vitrineInfo.textContent = mw.made
      ? `${mw.made} eser yapıldı · ${mw.items.filter((i) => i.status === 'exhibited').length} sergileniyor (refah +${bonus}/${MASTERWORK.maxExhibitHappiness}) · ${mw.sold} satıldı (+${formatNumber(mw.goldEarned)} altın)`
      : 'Henüz eser yok. Usta (Lv.3) sakinler kendi iş yerlerinde çalışırken nadiren usta işi bir eser ortaya koyar.';
    const row = (item) => {
      const piece = MASTERPIECES[item.type];
      const actions = [];
      if (item.status === 'stored') {
        actions.push(this.vitrineButton('Sergile', `Vitrinde sergile: kasaba refahına kalıcı +${MASTERWORK.exhibitHappiness}`, () => this.events.emit('ui:exhibitMasterwork', { id: item.id })));
        const source = buyer ?? 'harbor';
        const sale = masterworkSaleStatus(state, item.id, source);
        const sell = this.vitrineButton(`Sat ${sale.price} altın`, sale.ok ? `${source === 'harbor' ? 'Limandan ihraç et' : 'Gezgin tüccara sat'}: +${sale.price} altın` : `Satılamıyor: ${sale.reason}`, () =>
          this.events.emit('ui:sellMasterwork', { id: item.id, source })
        );
        sell.disabled = !sale.ok;
        actions.push(sell);
      } else {
        actions.push(el('span', { className: 'masterwork-state', text: isOnStand(state, item.id) ? CRAFT_EXHIBIT_TEXT.onStand : CRAFT_EXHIBIT_TEXT.inArchive })); // (47.3)
      }
      return el('div', { className: `masterwork-row is-${item.status}`, title: piece.description }, [
        el('img', { src: getAnyIconURL(piece.icon), alt: '' }),
        el('div', { className: 'masterwork-text' }, [
          el('span', { className: 'masterwork-name', text: piece.name }),
          el('span', { className: 'masterwork-meta', text: `Usta ${item.maker} · Gün ${item.day}` }),
        ]),
        el('div', { className: 'masterwork-actions' }, actions),
      ]);
    };
    const hint = standHint(state, () => { this.setOpen(false); this.events.emit('ui:setTool', { tool: 'build', buildType: 'craftExhibit' }); }); // (47.3)
    this.vitrine.replaceChildren(...(hint ? [hint] : []), ...shown.sort((a, b) => (a.status === b.status ? b.id - a.id : a.status === 'stored' ? -1 : 1)).map(row));
  }

  /** (20. aşama) Tarihçe Kütüğü: kasabanın gurur tablosu, altın harflerle. */
  renderChronicle(state) {
    const ch = state.chronicle ?? {};
    const ga = state.goldenAge ?? {};
    const tower = towerOf(state);
    const leader = towerMasterOf(state);
    const monuments = monumentsInTown(state, { functionalOnly: true });
    const key = JSON.stringify([ch, ga.since, ga.chimes, ga.books, tower?.wonderStage, tower?.underConstruction, leader, state.townName, state.heirloom?.archive?.length, state.rites?.held, state.rites?.names?.length, state.justice?.exiles?.length, state.storyArcs, monuments.map((m) => `${m.id}:${m.hearthName}:${m.builtDay}`)]);
    if (key === this.lastChronicle) return;
    this.lastChronicle = key;
    const when = (v) => (v && Number.isFinite(v.day) ? `Gün ${v.day}${Number.isFinite(v.hour) ? `, ${String(v.hour).padStart(2, '0')}:00` : ''}` : '');
    const gold = (text) => el('span', { className: 'chronicle-gold', text });
    const pending = (text) => el('span', { className: 'chronicle-pending', text });
    const entry = (icon, title, body, meta = '') =>
      el('div', { className: 'chronicle-entry' }, [
        el('img', { src: getAnyIconURL(icon), alt: '' }),
        el('div', { className: 'chronicle-text' }, [el('div', { className: 'chronicle-title', text: title }), el('div', { className: 'chronicle-body' }, body), ...(meta ? [el('div', { className: 'chronicle-meta', text: meta })] : [])]),
      ]);

    const stages = BUILDINGS.wonder.wonder.stages;
    const stageRows = stages.map((s, i) => {
      const done = ch.towerStages?.[i + 1];
      return el('li', { className: done ? 'is-done' : '' }, [`${i + 1}. ${s.name}: `, done ? gold(done.unknown ? 'tamamlandı' : when(done)) : pending('bekliyor')]);
    });
    let towerBody;
    if (ch.towerMaster) towerBody = [gold(ch.towerMaster.name), ` kulenin baş ustası (${formatNumber(ch.towerMaster.work)} emek)`];
    else if (leader) towerBody = ['Kule yükseliyor; şu an en çok emek veren: ', gold(leader.name), ` (${formatNumber(leader.work)})`];
    else towerBody = [pending(tower ? 'Kule yükseliyor; henüz kimsenin emeği yazılmadı' : 'Kasaba 20 sakine ve Kasaba seviyesine ulaşınca Ulu Saat Kulesi başlatılabilir')];

    const genHead = (n) =>
      el('div', {
        className: `chronicle-gen-head gen-${Math.min(3, n)}`,
        text: CHRONICLE_GEN_TEXT.sections[n] ?? CHRONICLE_GEN_TEXT.sections.later(n),
      });
    const log = Array.isArray(ch.lineageLog) ? ch.lineageLog : [];
    const logEntriesFor = (minGen, maxGen = minGen) => {
      const items = log.filter((e) => e.gen >= minGen && e.gen <= maxGen);
      if (!items.length) return [];
      const text = items
        .slice(-6)
        .reverse()
        .map((e) => `${e.text} (Gün ${e.day})`)
        .join(' · ');
      return [entry('book', CHRONICLE_GEN_TEXT.ongoingTitle, [text], `${items.length} kayıt`)];
    };
    const gen2Wedding = ch.firstWeddingByGen?.[2] ?? ch.firstGen2Couple;
    const gen3Wedding = ch.firstWeddingByGen?.[3] ?? null;
    const laterGens = Object.keys(ch.firstWeddingByGen ?? {})
      .map(Number)
      .filter((g) => g >= 4)
      .sort((a, b) => a - b);
    const maxLogGen = log.reduce((m, e) => Math.max(m, e.gen ?? 1), 3);
    const extraGenSet = new Set(laterGens);
    for (let g = 4; g <= maxLogGen; g++) extraGenSet.add(g);
    const extraGenNodes = [];
    for (const g of [...extraGenSet].sort((a, b) => a - b)) {
      const wed = ch.firstWeddingByGen?.[g];
      extraGenNodes.push(genHead(g));
      if (wed) extraGenNodes.push(entry('ring', CHRONICLE_GEN_TEXT.firstGenWeddingTitle(g), [gold(`${wed.a} & ${wed.b}`)], when(wed)));
      extraGenNodes.push(...logEntriesFor(g, g));
    }

    this.chronicleView.replaceChildren(
      el('div', { className: 'chronicle-scroll' }, [
        el('div', { className: 'chronicle-head' }, [
          el('div', { className: 'chronicle-seal', text: '✦' }),
          el('div', { className: 'chronicle-town', text: `${state.townName} Tarihçe Kütüğü` }),
          el('div', { className: 'chronicle-sub', text: isGoldenAge(state) ? `Altın Çağ · ${when(ga.since)}'den beri · kule saati ${ga.chimes ?? 0} kez çaldı` : 'Kasabanın gurur tablosu' }),
        ]),
        genHead(1),
        entry('heart', 'Kurucu Sakinler', ch.founders?.length ? [gold(ch.founders.map((f) => f.name).join(', '))] : [pending('Henüz yazılmadı')], 'Kasabayı ilk kuran ve ilk kulübelere yerleşenler'),
        entry('ring', 'İlk Evlenen Çift', ch.firstCouple ? [gold(`${ch.firstCouple.a} ile ${ch.firstCouple.b}`)] : [pending('Henüz kimse evlenmedi')], when(ch.firstCouple)),
        entry('masterpiece', 'İlk Usta Eseri', ch.firstMasterwork ? [gold(ch.firstMasterwork.maker), ` · ${ch.firstMasterwork.piece}`] : [pending('Henüz bir usta eser vermedi')], when(ch.firstMasterwork)),
        entry('wonder', 'Ulu Saat Kulesi', towerBody),
        el('ul', { className: 'chronicle-stages' }, stageRows),
        entry('bell', 'Altın Çağ', isGoldenAge(state) ? [gold(`${when(ch.goldenAge ?? ga.since)}`), ' · çalışma şevki +%10, refah +%10', ...(ga.books ? [` · kitaplıkta ${ga.books} antik kitap`] : [])] : [pending('Kule tamamlanınca başlar')]),
        // (26.1) Tamamlanan ilk mevsimlik panayır
        entry('sparkle', 'İlk Meydan Panayırı', ch.firstFair ? [gold(ch.firstFair.name), ` meydanda coşkuyla kutlandı (${ch.firstFair.count} sakin)`] : [pending('Altın Çağ\'dan sonra bir mevsimin son gününde kutlanacak')], when(ch.firstFair)),
        // (29.7) Anma törenleri ve kitabe
        ...(state.rites?.names?.length ? [entry('candle', 'Kitabe: Anılanlar', [gold(state.rites.names.slice(-12).map((n) => `${n.name} (${n.age})`).join(', ')), ...(state.rites.names.at(-1).story ? [` · ${state.rites.names.at(-1).name}: ${state.rites.names.at(-1).story}`] : [])], `${state.rites.held} anma töreni · son: ${when(state.rites.names.at(-1))}`)] : []),
        // (32.2) Adalet Sarayı'nın sürgünleri
        ...(state.justice?.exiles?.length ? [entry('bundle', 'Sürgünler', [state.justice.exiles.slice(-6).map((e) => `${e.name} (Gün ${e.day})`).join(', ')], `${state.justice.exiles.length} sakin Adalet Sarayı kararıyla kasabadan sürüldü`)] : []),
        // (32.3) Kraliyet Lütufları ve (Kraliyet Arşivi kurulunca) Kasabanın Kraliyet Defteri
        ...(state.renown?.grants?.length && engineOn('renown') ? [entry('decree', 'Kraliyet Lütufları', [gold(state.renown.grants.map((g) => `${BUILDINGS[g.key].name} (Gün ${g.day})`).join(', '))], 'Krallık İtibarı uzun süre Kraliyet Gözdesi kaldı')] : []),
        ...((l) => (l ? [entry('crown', l.title, [l.body.join(' · ')], l.meta)] : []))(royalLedger(state)),
        ...((l) => (l ? [entry('book', l.title, [l.body.join(' · ')], l.meta)] : []))(universityLedger(state)), // (32.4)
        ...((l) => (l ? [entry('heart', l.title, [l.body.join(' · ')], l.meta)] : []))(clubLedger(state)), // (32.5)
        // (40.5) Çok Günlü Hikâye Zincirleri ve Kalıcı Dünya İzleri
        ...chronicleEntries(state).map((e) => entry(e.icon, e.title, [e.pending ? pending(e.body) : gold(e.body)], e.meta)),
        // (45.2, Bölüm 5) Ocak Çeşmeleri kalıcı tarihçe satırı
        ...(monuments.length ? [entry('sparkle', HEARTH_MONUMENT_TEXT.chronicleTitle, [gold(monuments.map((m) => `${m.name}${m.builtDay ? ` (Gün ${m.builtDay})` : ''}`).join(', '))], `${monuments.length} ocak çeşmesi kasabada kalıcı`)] : []),
        genHead(2),
        // (25.4) Kasabanın ilk 2. kuşak düğünü
        entry('ring', CHRONICLE_GEN_TEXT.firstGenWeddingTitle(2), gen2Wedding ? [gold(`${gen2Wedding.a} & ${gen2Wedding.b}`)] : [pending('Kasabada doğan kuşaktan henüz kimse evlenmedi')], when(gen2Wedding)),
        // (25.5) İlk kuşak mirası
        entry('heart', 'İlk Kuşak Mirası Devredildi', ch.firstHeirloom ? [gold(`${ch.firstHeirloom.elder}`), ` ${ch.firstHeirloom.item} yadigârını `, gold(ch.firstHeirloom.heir), ` adlı mirasçısına teslim etti!`] : [pending('Henüz bir aile yadigârı el değiştirmedi')], when(ch.firstHeirloom)),
        ...(state.heirloom?.archive?.length ? [entry('book', 'Kasaba Arşivindeki Yadigârlar', [state.heirloom.archive.map((a) => a.name).join(', ')])] : []),
        ...logEntriesFor(2, 2),
        genHead(3),
        entry('heart', CHRONICLE_GEN_TEXT.firstGen3BirthTitle, ch.firstGen3Birth ? [gold(ch.firstGen3Birth.name), ...(ch.firstGen3Birth.parents?.length ? [` (${ch.firstGen3Birth.parents.join(' & ')})`] : [])] : [pending(CHRONICLE_GEN_TEXT.firstGen3BirthPending)], when(ch.firstGen3Birth)),
        entry('ring', CHRONICLE_GEN_TEXT.firstGenWeddingTitle(3), gen3Wedding ? [gold(`${gen3Wedding.a} & ${gen3Wedding.b}`)] : [pending(CHRONICLE_GEN_TEXT.firstGenWeddingPending(3))], when(gen3Wedding)),
        ...logEntriesFor(3, 3),
        ...extraGenNodes,
      ])
    );
  }

  vitrineButton(label, title, onClick) {
    const b = el('button', { className: 'hud-btn masterwork-btn', type: 'button', text: label, title, tabIndex: -1 });
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', onClick);
    return b;
  }

  renderTotals(state) {
    const stats = state.stats;
    const goods = stats.goods ?? {};
    const relics = RELIC_KEYS.filter((id) => state.luxury.relics[id]).length;
    const rows = [
      ['bread', 'Fırından çıkan ekmek', goods.bread ?? 0],
      ['wool', 'Kırkılan yün', goods.wool ?? 0],
      ['iron', 'Çıkarılan demir', goods.iron ?? 0],
      ['flax', 'Toplanan keten', goods.flax ?? 0],
      ['hops', 'Toplanan şerbetçiotu', goods.hops ?? 0],
      ['cloth', 'Dokunan kumaş', goods.cloth ?? 0],
      ['sherbet', 'Handa içilen şerbet', stats.sherbetServed ?? 0],
      ['food', 'Pişen sıcak yemek', stats.mealsCooked ?? 0],
      ['love', 'Kıyılan düğün', stats.weddings ?? 0],
      ['heart', 'Doğan çocuk', stats.births ?? 0],
      ['winter', 'Atlatılan kış', stats.wintersSurvived ?? 0],
      ['hammer', 'Tamamlanan yapı', stats.buildingsCompleted ?? 0],
      ['sparkle', 'Tüccarla takas', stats.trades ?? 0],
      ['boat', 'İhracat seferi', state.trade.shipments ?? 0],
      ['coin', 'Ticaretten kazanılan altın', state.trade.goldEarned ?? 0],
      ['spice', 'Lüks ve fermanlara harcanan altın', state.luxury.goldSpent ?? 0],
      ['relicSun', 'Sergilenen yadigâr', `${relics}/${RELIC_KEYS.length}`],
      ['book', 'Tamamlanan araştırma', `${Object.keys(state.research.done).length}/${RESEARCH_KEYS.length}`],
      ['remedy', 'Şifacıda iyileşen', stats.cured ?? 0],
      ['map', 'Verilen karar', stats.dilemmas ?? 0],
      ['handshake', 'Barışan küsler', stats.reconciliations ?? 0],
      ['masterpiece', 'Usta işi eser', state.masterworks?.made ?? 0],
      ['map', 'Keşif seferi', state.exploration?.expeditions ?? 0],
      ['mountain', 'Atlatılan macera', stats.adventures ?? 0],
      ['adventure', 'Handa anlatılan hikâye', stats.talesTold ?? 0],
      ['scheme', 'Çözülen kadim yazıt', `${Object.values(state.exploration?.inscriptions ?? {}).filter((i) => i.status === 'decoded').length}/3`],
    ];
    this.totals.replaceChildren(
      ...rows.map(([icon, label, v]) =>
        el('div', { className: 'archive-total' }, [
          el('img', { src: getAnyIconURL(icon), alt: '' }),
          el('span', { className: 'archive-total-label', text: label }),
          el('span', { className: 'archive-total-value', text: typeof v === 'number' ? formatNumber(v) : v }),
        ])
      )
    );
  }
}
