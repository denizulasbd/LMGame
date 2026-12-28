// (37.0 / 37.1) Halk ve Krallık penceresi (N): üst çubuktaki Refah, Halkın Nabzı, Krallık İtibarı çipleri ya da N tuşu
// ekranın ortasında pencere açar (ModalHost; ✕ / Esc / dışına tıklamak kapatır, oyun durmaz).
// Üstte dört eşit özet kartı (700 px altında 2×2), altta seçili kartın ayrıntısı.
// Yalnızca GameState'i okur; tek yazdığı şeyler mevcut UI olaylarıdır ('ui:relief', 'ui:selectBuilding',
// 'ui:scrollToCrown', 'ui:selectCharacter', 'ui:toggleGoals', 'ui:setTaxRate', 'ui:deliverDecree', 'ui:rejectDecree',
// 'ui:civicProject', 'ui:goldDecree', 'ui:launchExpedition', 'ui:rallyBell', 'ui:setTool'). Tercih yalnızca localStorage'da.
import { isGoldenAge } from '../../systems/GoldenAge.js'; // (51)
import { el } from '../dom.js';
import { modalHeader } from '../dockButton.js';
import { getAnyIconURL } from '../../art/ui/index.js';
import { PARCEL_TEXT } from '../../data/parcels.js';
import { REVOLT, RELIEF, PETITION_KINDS } from '../../data/citizens.js';
import { DECREES } from '../../data/crown.js';
import { CIVIC_UI, CIVIC_TEXT, DIRECTION_ICONS, PULSE_LEVELS, PULSE_ARROW_TEXT } from '../../data/civic.js';
import { civicSummary, welfareReasons, hallOf, townHallOf } from '../../systems/Civic.js';
import { townHappiness, immigrationStatus, immigrationBreakdown } from '../../systems/TownStatus.js';
import { trustValue } from '../../systems/Citizens.js';
import { reliefStatus } from '../../systems/TrustSystem.js';
import { reasonsText } from '../../systems/Loyalty.js';
import { formatRemaining } from '../../systems/Petitions.js';
import { levyAmount } from '../../systems/Crown.js';
import { renownReasonsText } from '../../systems/Renown.js';
import { engineOn } from '../../systems/Engines.js';
import { renownSummary, renownLines, grantStatusText } from './renownCards.js';
import { educationRenownLine } from './universityCards.js';
import { clubRenownLine } from './clubCards.js';
import { buildCivicHallDetail } from './hallCards.js';
import { ResidentList } from './ResidentList.js';
import { buildSecurityDetail } from './securityCards.js';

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

const noFocus = (b) => {
  b.tabIndex = -1;
  b.addEventListener('mousedown', (e) => e.preventDefault());
  return b;
};

function isValidSection(section) {
  if (!CIVIC_UI.sections.includes(section)) return false;
  if (section === 'renown' && !engineOn('renown')) return false;
  return true;
}

export class CivicPanel {
  constructor(game) {
    this.game = game;
    this.events = game.events;
    this.open = false;
    this.modalHost = null; // UIManager bağlar
    const saved = readPref(CIVIC_UI.prefKey, CIVIC_UI.defaultSection);
    this.selected = isValidSection(saved) ? saved : CIVIC_UI.defaultSection;
    this.refreshAt = -Infinity;
    this.detailKey = '';
    this.detailHeadKey = '';
    this.taxArm = { armed: false, timer: 0 };
    this.cards = new Map();
    this.residents = new ResidentList(game); // (Sakinler bölümü) liste kendi satırlarını yönetir; burada yalnızca takılır

    this.list = el('div', { className: 'civic-list' });
    this.buildCards();

    this.head = el('div', { className: 'civic-detail-head' });
    this.barFill = el('span', { className: 'civic-bar-fill' });
    this.barMark = el('span', { className: 'civic-bar-mark', hidden: true });
    this.barLabel = el('div', { className: 'civic-bar-label' });
    this.barWrap = el('div', { className: 'civic-bar-wrap' }, [
      el('div', { className: 'civic-bar' }, [this.barFill, this.barMark]),
      this.barLabel,
    ]);
    this.sections = el('div', { className: 'civic-sections' });
    this.detail = el('div', { className: 'civic-detail' }, [this.head, this.barWrap, this.sections]);

    this.window = el('div', { className: 'panel civic-window ui-interactive', hidden: true }, [
      modalHeader(CIVIC_TEXT.title, () => this.setOpen(false), { icon: CIVIC_UI.windowIcon }),
      el('div', { className: 'civic-layout' }, [this.list, this.detail]),
    ]);
    this.modal = { id: 'civic', element: this.window };

    game.events.on('ui:toggleCivic', () => this.setOpen(!this.open));
    // Üst çubuktaki sakin sayısı: pencere Sakinler bölümündeyken kapatır, değilse o bölümde açar
    game.events.on('ui:toggleResidents', () => (this.open && this.selected === 'residents' ? this.setOpen(false) : this.setOpen(true, 'residents')));
    game.events.on('ui:openCivic', (payload) => this.setOpen(true, payload?.section));
  }

  buildCards() {
    for (const key of CIVIC_UI.sections) {
      const icon = el('img', { className: 'civic-card-icon', alt: '' });
      const name = el('span', { className: 'civic-card-name' });
      const arrowImg = el('img', { alt: '' });
      const arrow = el('span', { className: 'civic-card-arrow' }, [arrowImg]);
      const meta = el('span', { className: 'civic-card-meta' });
      const button = noFocus(
        el('button', { className: 'civic-card', type: 'button', dataset: { section: key } }, [
          el('span', { className: 'civic-card-top' }, [icon, name, arrow]),
          meta,
        ])
      );
      button.addEventListener('click', () => this.select(key));
      this.list.append(button);
      this.cards.set(key, { button, icon, name, arrow, arrowImg, meta });
    }
  }

  /** Pencereyi aç / kapat; geçerli bir `section` verilirse o kart seçili açılır. */
  setOpen(open, section) {
    if (open && isValidSection(section)) this.select(section, false);
    this.open = open;
    this.window.hidden = !open;
    this.refreshAt = -Infinity;
    this.detailKey = '';
    if (open) {
      this.modalHost?.opened('civic');
      this.refresh();
    } else {
      this.modalHost?.closed('civic');
    }
  }

  select(key, refresh = true) {
    if (!isValidSection(key)) return;
    this.selected = key;
    writePref(CIVIC_UI.prefKey, key);
    this.detailKey = '';
    if (refresh && this.open) this.refresh();
  }

  render() {
    if (!this.open) return;
    const now = performance.now();
    if (now - this.refreshAt < CIVIC_UI.refreshMs) return;
    this.refresh();
  }

  refresh() {
    this.refreshAt = performance.now();
    const state = this.game.state;
    const discontent = this.game.scenes?.current?.discontent ?? null;
    const summary = civicSummary(state, discontent);

    if (!isValidSection(this.selected)) {
      this.selected = CIVIC_UI.defaultSection;
    }

    for (const item of summary) {
      const card = this.cards.get(item.key);
      if (!card) continue;
      card.button.hidden = item.hidden;
      if (item.hidden) continue;
      card.icon.src = getAnyIconURL(item.icon);
      if (card.name.textContent !== item.name) card.name.textContent = item.name;
      const metaText = CIVIC_TEXT.metaLine(item.valueText, item.statusText);
      if (card.meta.textContent !== metaText) card.meta.textContent = metaText;
      const showArrow = (item.key === 'pulse' || item.key === 'renown') && !item.off;
      card.arrow.hidden = !showArrow;
      if (showArrow) {
        const dirWord = PULSE_ARROW_TEXT[item.arrowDir];
        card.arrowImg.src = getAnyIconURL(DIRECTION_ICONS[item.arrowDir]);
        card.arrow.dataset.dir = item.arrowDir;
        card.arrow.title = dirWord;
        card.arrow.setAttribute('aria-label', dirWord);
        card.arrow.className = `civic-card-arrow is-${item.arrowDir}`;
      }
      card.button.className = `civic-card is-${item.status}${item.off ? ' is-off' : ''}${item.key === this.selected ? ' is-selected' : ''}`;
    }

    const active = summary.find((x) => x.key === this.selected) ?? summary[0];
    this.renderDetail(state, discontent, active);
  }

  renderDetail(state, discontent, card) {
    const def = CIVIC_TEXT.cards[card.key];
    const hint = typeof def.definition === 'function' ? def.definition(REVOLT.critical, REVOLT.graceHours) : def.definition;
    const barText = CIVIC_TEXT.metaLine(card.valueText, card.statusText);
    const headKey = `${card.key}|${card.icon}|${card.name}|${hint}|${card.barPct}|${card.status}|${card.off}|${barText}`;

    if (headKey !== this.detailHeadKey) {
      this.detailHeadKey = headKey;
      this.head.replaceChildren(
        el('img', { className: 'civic-detail-icon', src: getAnyIconURL(card.icon), alt: '' }),
        el('div', { className: 'civic-detail-title' }, [
          el('div', { className: 'civic-detail-name', text: card.name }),
          el('div', { className: 'civic-detail-hint', text: hint }),
        ])
      );
      this.barFill.style.width = `${Math.max(0, Math.min(100, card.barPct))}%`;
      this.barFill.className = `civic-bar-fill is-${card.status}`;
      this.barMark.hidden = card.key !== 'trust';
      if (card.key === 'trust') this.barMark.style.left = `${card.markPct ?? REVOLT.critical}%`;
      this.barLabel.textContent = barText;
      this.barLabel.className = `civic-bar-label is-${card.status}`;
    }

    this.barWrap.hidden = Boolean(card.noBar);
    if (card.key === 'residents') this.residents.render(this.game);
    const { key, nodes } = this.buildDetailBody(state, discontent, card);
    const fullKey = `${card.key}|${key}`;
    if (fullKey !== this.detailKey) {
      this.detailKey = fullKey;
      this.sections.replaceChildren(...nodes);
    }
  }

  openHall(scrollToCrown = false) {
    const hall = hallOf(this.game.state);
    this.setOpen(false);
    if (hall) {
      this.events.emit('ui:selectBuilding', hall.id);
      if (scrollToCrown) this.events.emit('ui:scrollToCrown');
    } else {
      this.events.emit('ui:toggleGoals');
    }
  }

  buildDetailBody(state, discontent, card) {
    const row = (text, cls = '') => el('div', { className: `civic-row ${cls}`.trim(), text });
    const section = (title, rows) => {
      const clean = (rows || []).filter(Boolean);
      if (!clean.length) return null;
      return el('div', { className: 'civic-section' }, [
        el('div', { className: 'civic-section-title', text: title }),
        ...clean,
      ]);
    };

    const hallBtn = (scrollToCrown = true, extras = []) => {
      const hasTownHall = Boolean(townHallOf(state));
      const b = noFocus(el('button', {
        className: 'hud-btn civic-hall-btn',
        type: 'button',
        text: hasTownHall ? CIVIC_TEXT.buttons.openHall : CIVIC_TEXT.buttons.openFountain,
        title: CIVIC_TEXT.buttons.openHallTip,
      }));
      b.addEventListener('click', () => this.openHall(scrollToCrown));
      return el('div', { className: 'civic-actions' }, [b, ...extras]);
    };

    const taxJumpBtn = () => {
      const b = noFocus(el('button', {
        className: 'hud-btn civic-tax-jump-btn',
        type: 'button',
        text: CIVIC_TEXT.hall.goToHallBtn,
        title: CIVIC_TEXT.hall.goToHallTip,
      }));
      b.addEventListener('click', () => this.select('hall'));
      return b;
    };

    if (card.key === 'residents') return { key: 'residents', nodes: [this.residents.element] };

    if (card.key === 'security') return buildSecurityDetail(state, { emit: (n, x) => this.events.emit(n, x), close: () => this.setOpen(false) }); // (47.2)

    if (card.key === 'hall') {
      const emit = (n, p) => {
        this.events.emit(n, p);
        if (this.open) {
          this.detailKey = '';
          this.refresh();
        }
      };
      return buildCivicHallDetail(state, {
        emit,
        armState: this.taxArm,
        onRefresh: () => {
          this.detailKey = '';
          if (this.open) this.refresh();
        },
        openHall: () => this.openHall(true),
        openBuildTownHall: () => {
          this.setOpen(false);
          this.events.emit('ui:setTool', { tool: 'build', buildType: 'townHall' });
        },
      });
    }

    if (card.key === 'welfare') {
      const hap = Math.round(townHappiness(state));
      const reasons = welfareReasons(state);
      const pts = reasons.points; // (51) toplamları hap'tır
      // Bonuslar payı aşınca tek tek puanları sayılmaz: yalnızca adları yazılır
      const insideNames = [...(reasons.aestheticPct > 0 ? [CIVIC_TEXT.welfare.beautyName] : []), ...(isGoldenAge(state) ? [CIVIC_TEXT.welfare.goldenName] : []), ...reasons.buffs.map((b) => b.name)];
      const imm = immigrationStatus(state);
      const limit = immigrationBreakdown(state);
      const needsHappinessAdvice = imm.checks.some((c) => c.key === 'happiness' && !c.ok);
      const key = `${hap}|${reasons.capped}|${Object.values(reasons.points).join()}|${reasons.heartCauses.join()}|${reasons.aestheticPct}|${reasons.missing.map((m) => m.key).join()}|${reasons.bonusMult}|${reasons.expectationHints.length}|${reasons.buffs.map((b) => b.key).join()}|${imm.checks.map((c) => `${c.ok}:${c.text}`).join('|')}|${limit.total}:${limit.parcels}|${needsHappinessAdvice}`;

      const whyRows = [
        row(CIVIC_TEXT.welfare.avgBase(pts.needs)),
        ...(pts.beauty !== 0 ? [row(CIVIC_TEXT.welfare.aesthetic(pts.beauty, reasons.aestheticPct))] : []),
        ...(pts.bonus !== 0 ? [row(CIVIC_TEXT.welfare.extraBonus(pts.bonus, reasons.capped))] : []),
        ...(reasons.capped
          ? [insideNames.length ? row(CIVIC_TEXT.welfare.inside(insideNames), 'civic-row-note') : null]
          : reasons.buffs.map((b) => row(CIVIC_TEXT.welfare.buffHappiness(b.name, b.happiness), 'civic-row-note'))),
        ...(pts.golden !== 0 ? [row(CIVIC_TEXT.welfare.golden(pts.golden))] : []),
        ...(pts.top !== 0 ? [row(CIVIC_TEXT.welfare.top(pts.top))] : []),
        ...(pts.heart !== 0 ? [row(CIVIC_TEXT.welfare.heart(pts.heart, reasons.heartCauses), pts.heart < 0 ? 'is-bad' : 'is-good')] : []),
        ...(pts.late !== 0 ? [row(CIVIC_TEXT.welfare.missingLuxury(reasons.missing.map((m) => m.name).join(', '), -pts.late), 'is-bad')] : []),
        ...(reasons.bonusMult < 1 ? [row(CIVIC_TEXT.welfare.expectation(reasons.expectationCauses.join('/'), Math.round(reasons.bonusMult * 100)), 'is-bad')] : []),
        ...reasons.expectationHints.map((h) => row(h, 'civic-row-note')), // (43.1) Kasaba: eksik olanın tek cümlesi
      ];
      const immRows = [
        ...imm.checks.map((c) => el('div', { className: `civic-row civic-check-row ${c.ok ? 'is-good' : 'is-bad'}` }, [
          el('img', {
            className: 'civic-check-icon',
            src: getAnyIconURL(c.ok ? CIVIC_UI.checkIcons.ok : CIVIC_UI.checkIcons.no),
            alt: c.ok ? CIVIC_UI.checkIcons.okAlt : CIVIC_UI.checkIcons.noAlt,
          }),
          c.text,
        ])),
        row(PARCEL_TEXT.limitLine(limit), 'civic-row-note'),
        ...(needsHappinessAdvice ? [row(CIVIC_TEXT.welfare.advice, 'civic-row-note')] : []),
      ];
      return {
        key,
        nodes: [
          section(CIVIC_TEXT.welfare.whyTitle, whyRows),
          section(CIVIC_TEXT.welfare.immTitle, immRows),
        ].filter(Boolean),
      };
    }

    if (card.key === 'pulse') {
      if (!engineOn('discontent') || !discontent) {
        return {
          key: 'off',
          nodes: [
            section(CIVIC_TEXT.pulse.offTitle, [row(CIVIC_TEXT.pulse.offDetail, 'civic-row-note'), hallBtn(true, [taxJumpBtn()])]),
          ].filter(Boolean),
        };
      }
      const p = discontent.summary();
      const levels = ['bitter', 'grumbling', 'calm', 'pleased', 'loyal'];
      const topLine = p.top.length ? reasonsText(p.top) : '';
      const key = `${p.face}|${p.dir}|${levels.map((k) => p.counts[k]).join()}|${topLine}`;

      const spreadRows = [
        el('div', { className: 'civic-pills' }, levels.map((k) =>
          el('span', {
            className: `civic-pill${p.counts[k] === 0 ? ' is-zero' : ''}`,
            text: CIVIC_TEXT.pulse.levelPill(PULSE_LEVELS[k], p.counts[k]),
          })
        )),
      ];
      const recentRows = p.top.length
        ? p.top.map((r) => row(reasonsText([r])))
        : [row(CIVIC_TEXT.pulse.noReason, 'civic-row-note')];
      const actionRows = [
        row(CIVIC_TEXT.pulse.advice, 'civic-row-note'),
        hallBtn(true, [taxJumpBtn()]),
      ];
      return {
        key,
        nodes: [
          section(CIVIC_TEXT.pulse.spreadTitle, spreadRows),
          section(CIVIC_TEXT.pulse.recentTitle, recentRows),
          section(CIVIC_TEXT.pulse.actionTitle, actionRows),
        ].filter(Boolean),
      };
    }

    if (card.key === 'trust') {
      const trust = Math.round(trustValue(state));
      const revolt = state.trust?.revolt ?? null;
      const leader = Number.isFinite(revolt?.leaderId) ? state.characters.find((c) => c.id === revolt.leaderId)?.name ?? null : null;
      const petitions = state.petitions?.list ?? [];
      const foodSt = reliefStatus(state, 'food');
      const goldSt = reliefStatus(state, 'gold');
      const key = `${trust}|${Boolean(revolt)}|${revolt?.rioters?.length ?? 0}|${leader ?? ''}|${petitions.map((p) => `${p.id}:${p.kind}:${Math.floor((p.deadline - state.totalMinutes) / 60)}`).join(',')}|${foodSt.ok}:${foodSt.cost}:${foodSt.reason ?? ''}|${goldSt.ok}:${goldSt.cost}:${goldSt.reason ?? ''}`;

      const revoltRows = revolt
        ? [
            row(CIVIC_TEXT.trust.revoltActive(revolt.rioters.length, leader), 'is-bad'),
            row(CIVIC_TEXT.trust.revoltCalm(REVOLT.endTrust), 'civic-row-note'),
            row(CIVIC_TEXT.trust.driftHint, 'civic-row-note'),
          ]
        : [
            trust > REVOLT.critical
              ? row(CIVIC_TEXT.trust.gapOk(trust - REVOLT.critical))
              : row(CIVIC_TEXT.trust.gapAtOrBelow(REVOLT.critical), 'is-bad'),
            row(CIVIC_TEXT.trust.driftHint, 'civic-row-note'),
          ];

      const petitionRows = petitions.length
        ? petitions.map((p) => {
            const btn = noFocus(
              el('button', {
                className: 'hud-btn civic-petition-row',
                type: 'button',
                text: CIVIC_TEXT.trust.petitionRow(p.name, PETITION_KINDS[p.kind].name, formatRemaining(p.deadline - state.totalMinutes)),
                title: CIVIC_TEXT.trust.petitionTip(p.text),
              })
            );
            btn.addEventListener('click', () => this.events.emit('ui:selectCharacter', p.characterId));
            return btn;
          })
        : [row(CIVIC_TEXT.trust.noPetitions, 'civic-row-note')];

      const reliefBlock = (kind, st) => {
        const def = RELIEF[kind];
        const btn = noFocus(
          el('button', {
            className: 'hud-btn civic-relief-btn',
            type: 'button',
            text: def.name,
            title: st.ok ? `${st.cost} · ${CIVIC_TEXT.trust.reliefTrust(def.trust)}` : st.reason,
            dataset: { relief: kind },
          })
        );
        btn.disabled = !st.ok;
        btn.addEventListener('click', () => this.events.emit('ui:relief', { kind }));
        return el('div', { className: 'civic-relief-row' }, [
          el('span', { className: `civic-relief-cost${st.ok ? '' : ' is-missing'}` }, [
            el('img', { src: getAnyIconURL(kind === 'food' ? 'food' : 'coin'), alt: '' }),
            String(st.cost),
          ]),
          btn,
          el('span', { className: 'civic-relief-meta', text: CIVIC_TEXT.trust.reliefTrust(def.trust) }),
          ...(!st.ok && st.reason ? [el('div', { className: 'civic-relief-reason', text: st.reason })] : []),
        ]);
      };

      const reliefRows = [
        reliefBlock('food', foodSt),
        reliefBlock('gold', goldSt),
        hallBtn(true),
      ];

      return {
        key,
        nodes: [
          section(CIVIC_TEXT.trust.revoltTitle, revoltRows),
          section(CIVIC_TEXT.trust.petitionsTitle, petitionRows),
          section(CIVIC_TEXT.trust.reliefTitle, reliefRows),
        ].filter(Boolean),
      };
    }

    // Krallık İtibarı
    const s = renownSummary(state);
    const lines = renownLines(state, s);
    const eduLine = educationRenownLine(state);
    const clubLine = clubRenownLine(state);
    const cr = state.crown ?? {};
    const levy = cr.notice?.amount ?? levyAmount(state);
    const levyLeft = formatRemaining((cr.nextLevyAt ?? state.totalMinutes) - state.totalMinutes);
    const decree = cr.decree ?? null;
    const grantText = grantStatusText(state);
    const reasonsTextClean = s.reasons.length ? renownReasonsText(s.reasons) : CIVIC_TEXT.renown.noReasons;
    const key = `${lines[1]}|${reasonsTextClean}|${eduLine ?? ''}|${clubLine ?? ''}|${lines.at(-1)}|${Boolean(cr.notice)}|${levy}|${levyLeft}|${decree ? `${decree.id}:${Math.floor((decree.deadline - state.totalMinutes) / 60)}` : ''}|${grantText}`;

    const eyesRows = [
      row(lines[1]),
      row(reasonsTextClean, s.reasons.length ? '' : 'civic-row-note'),
      ...(eduLine ? [row(eduLine)] : []),
      ...(clubLine ? [row(clubLine)] : []),
    ];
    const expectsRows = [
      row(lines.at(-1)),
      row(cr.notice ? CIVIC_TEXT.renown.noticeLine(levy, levyLeft) : CIVIC_TEXT.renown.levyLine(levy, levyLeft), cr.notice ? 'is-warn' : ''),
      ...(decree ? [row(CIVIC_TEXT.renown.decreeLine(DECREES[decree.kind].name, formatRemaining(decree.deadline - state.totalMinutes)))] : []),
      ...(grantText ? [row(grantText, 'civic-row-note')] : []),
      hallBtn(true),
    ];

    return {
      key,
      nodes: [
        section(CIVIC_TEXT.renown.eyesTitle, eyesRows),
        section(CIVIC_TEXT.renown.expectsTitle, expectsRows),
      ].filter(Boolean),
    };
  }
}
