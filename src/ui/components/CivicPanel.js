// (37.0) Halk ve Krallık penceresi (N): üst çubuktaki Refah, Halkın Nabzı, Krallık İtibarı çipleri ya da N tuşu
// ekranın ortasında geniş bir pencere açar (ModalHost; ✕ / Esc / dışına tıklamak kapatır, oyun durmaz).
// Solda dört kart (Refah, Halkın Nabzı, Yönetim Güveni, Krallık İtibarı), sağda seçili kartın ayrıntısı:
// "Şu an nasıl?", "Neden böyle?", "Ne yapabilirim?".
// Yalnızca GameState'i okur; tek yazdığı şeyler mevcut UI olaylarıdır ('ui:relief', 'ui:selectBuilding',
// 'ui:scrollToCrown', 'ui:selectCharacter', 'ui:toggleGoals'). Tercih yalnızca localStorage'da.
import { el } from '../dom.js';
import { modalHeader } from '../dockButton.js';
import { getAnyIconURL } from '../../art/ui/index.js';
import { IMMIGRATION } from '../../data/town.js';
import { PARCEL_TEXT } from '../../data/parcels.js';
import { TRUST, REVOLT, RELIEF, PETITION_KINDS } from '../../data/citizens.js';
import { DECREES } from '../../data/crown.js';
import { CIVIC_UI, CIVIC_TEXT, DIRECTION_ICONS, PULSE_LEVELS, PULSE_ARROWS, PULSE_ARROW_TEXT } from '../../data/civic.js';
import { civicSummary, welfareReasons, hallOf } from '../../systems/Civic.js';
import { townHappiness, happinessLevel, immigrationStatus, immigrationBreakdown } from '../../systems/TownStatus.js';
import { trustValue, trustLevel } from '../../systems/Citizens.js';
import { reliefStatus } from '../../systems/TrustSystem.js';
import { reasonsText } from '../../systems/Loyalty.js';
import { formatRemaining } from '../../systems/Petitions.js';
import { levyAmount } from '../../systems/Crown.js';
import { engineOn } from '../../systems/Engines.js';
import { renownSummary, renownLines, grantStatusText } from './renownCards.js';
import { educationRenownLine } from './universityCards.js';
import { clubRenownLine } from './clubCards.js';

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
    this.cards = new Map();

    this.list = el('div', { className: 'civic-list' });
    this.buildCards();

    this.head = el('div', { className: 'civic-detail-head' });
    this.barFill = el('span', { className: 'civic-bar-fill' });
    this.barMark = el('span', { className: 'civic-bar-mark', hidden: true });
    this.barWrap = el('div', { className: 'civic-bar-wrap' }, [
      el('div', { className: 'civic-bar' }, [this.barFill, this.barMark]),
    ]);
    this.sections = el('div', { className: 'civic-sections' });
    this.detail = el('div', { className: 'civic-detail' }, [this.head, this.barWrap, this.sections]);

    this.window = el('div', { className: 'panel civic-window ui-interactive', hidden: true }, [
      modalHeader(CIVIC_TEXT.title, () => this.setOpen(false), { icon: CIVIC_UI.windowIcon }),
      el('div', { className: 'civic-layout' }, [this.list, this.detail]),
    ]);
    this.modal = { id: 'civic', element: this.window };

    game.events.on('ui:toggleCivic', () => this.setOpen(!this.open));
    game.events.on('ui:openCivic', (payload) => this.setOpen(true, payload?.section));
  }

  buildCards() {
    for (const key of CIVIC_UI.sections) {
      const icon = el('img', { className: 'civic-card-icon', alt: '' });
      const name = el('span', { className: 'civic-card-name' });
      const arrowImg = el('img', { alt: '' });
      const arrow = el('span', { className: 'civic-card-arrow' }, [arrowImg]);
      const value = el('span', { className: 'civic-card-value' });
      const status = el('span', { className: 'civic-card-status' });
      const button = noFocus(
        el('button', { className: 'civic-card', type: 'button', dataset: { section: key } }, [
          icon,
          el('span', { className: 'civic-card-head' }, [name, arrow]),
          value,
          status,
        ])
      );
      button.addEventListener('click', () => this.select(key));
      this.list.append(button);
      this.cards.set(key, { button, icon, name, arrow, arrowImg, value, status });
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
      if (card.value.textContent !== item.valueText) card.value.textContent = item.valueText;
      if (card.status.textContent !== item.statusText) card.status.textContent = item.statusText;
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
    const headKey = `${card.key}|${card.icon}|${card.name}|${hint}|${card.barPct}|${card.status}|${card.off}`;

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
    }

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
    const section = (title, rows) =>
      el('div', { className: 'civic-section' }, [
        el('div', { className: 'civic-section-title', text: title }),
        ...rows,
      ]);

    const hallBtn = (scrollToCrown = false) => {
      const b = noFocus(el('button', { className: 'hud-btn civic-hall-btn', type: 'button', text: CIVIC_TEXT.buttons.openHall, title: CIVIC_TEXT.buttons.openHallTip }));
      b.addEventListener('click', () => this.openHall(scrollToCrown));
      return el('div', { className: 'civic-actions' }, [b]);
    };

    if (card.key === 'welfare') {
      const hap = Math.round(townHappiness(state));
      const lvl = happinessLevel(hap);
      const reasons = welfareReasons(state);
      const imm = immigrationStatus(state);
      const limit = immigrationBreakdown(state);
      const key = `${hap}|${reasons.avg}|${reasons.bonus}|${reasons.aestheticPct}|${reasons.aestheticScore}|${reasons.missing.map((m) => m.key).join()}|${reasons.buffs.map((b) => b.key).join()}|${imm.checks.map((c) => `${c.ok}:${c.text}`).join('|')}|${limit.total}:${limit.parcels}`;

      const nowRows = [
        row(CIVIC_TEXT.welfare.nowLine(hap, lvl.name), `is-${lvl.key}`),
        row(CIVIC_TEXT.welfare.minImmigration(IMMIGRATION.minHappiness), 'civic-row-note'),
      ];
      const whyRows = [
        row(CIVIC_TEXT.welfare.avgBase(reasons.avg)),
        ...(reasons.bonus !== 0 ? [row(CIVIC_TEXT.welfare.bonusTotal(reasons.bonus))] : []),
        row(reasons.aestheticPct > 0 ? CIVIC_TEXT.welfare.aesthetic(reasons.aestheticPct, reasons.aestheticScore) : CIVIC_TEXT.welfare.noAesthetic),
        ...(reasons.missing.length ? [row(CIVIC_TEXT.welfare.missingLuxury(reasons.missing.map((m) => m.name).join(', '), reasons.missingLoss), 'is-bad')] : []),
        ...reasons.buffs.map((b) => row(CIVIC_TEXT.welfare.buffHappiness(b.name, b.happiness), b.happiness > 0 ? 'is-good' : 'is-bad')),
      ];
      const actionRows = [
        el('div', { className: 'civic-sub-title', text: CIVIC_TEXT.welfare.immigrationSub }),
        ...imm.checks.map((c) => el('div', { className: `civic-row civic-check-row ${c.ok ? 'is-good' : 'is-bad'}` }, [
          el('img', {
            className: 'civic-check-icon',
            src: getAnyIconURL(c.ok ? CIVIC_UI.checkIcons.ok : CIVIC_UI.checkIcons.no),
            alt: c.ok ? CIVIC_UI.checkIcons.okAlt : CIVIC_UI.checkIcons.noAlt,
          }),
          c.text,
        ])),
        row(PARCEL_TEXT.limitLine(limit), 'civic-row-note'),
        row(CIVIC_TEXT.welfare.advice, 'civic-row-note'),
      ];
      return {
        key,
        nodes: [
          section(CIVIC_TEXT.sections.now, nowRows),
          section(CIVIC_TEXT.sections.why, whyRows),
          section(CIVIC_TEXT.sections.action, actionRows),
        ],
      };
    }

    if (card.key === 'pulse') {
      if (!engineOn('discontent') || !discontent) {
        return {
          key: 'off',
          nodes: [
            section(CIVIC_TEXT.sections.now, [row(CIVIC_TEXT.pulse.offStatus, 'civic-row-note'), row(CIVIC_TEXT.pulse.offDetail, 'civic-row-note')]),
            section(CIVIC_TEXT.sections.why, [row(CIVIC_TEXT.pulse.offWhy, 'civic-row-note')]),
            section(CIVIC_TEXT.sections.action, [row(CIVIC_TEXT.pulse.offAction, 'civic-row-note'), hallBtn(false)]),
          ],
        };
      }
      const p = discontent.summary();
      const avg = Math.round(p.avg);
      const levels = ['bitter', 'grumbling', 'calm', 'pleased', 'loyal'];
      const topLine = p.top.length ? reasonsText(p.top) : '';
      const key = `${p.face}|${p.dir}|${avg}|${levels.map((k) => p.counts[k]).join()}|${topLine}`;

      const nowRows = [
        row(CIVIC_TEXT.pulse.nowLine(p.name, PULSE_ARROWS[p.dir], avg, PULSE_ARROW_TEXT[p.dir]), `is-${card.status}`),
        ...levels.map((k) => row(CIVIC_TEXT.pulse.levelRow(PULSE_LEVELS[k], p.counts[k]))),
      ];
      const whyRows = p.top.length
        ? p.top.map((r) => row(reasonsText([r])))
        : [row(CIVIC_TEXT.pulse.noReason, 'civic-row-note')];
      const actionRows = [
        row(CIVIC_TEXT.pulse.advice, 'civic-row-note'),
        hallBtn(false),
      ];
      return {
        key,
        nodes: [
          section(CIVIC_TEXT.sections.now, nowRows),
          section(CIVIC_TEXT.sections.why, whyRows),
          section(CIVIC_TEXT.sections.action, actionRows),
        ],
      };
    }

    if (card.key === 'trust') {
      const trust = Math.round(trustValue(state));
      const tl = trustLevel(trust);
      const revolt = state.trust?.revolt ?? null;
      const leader = Number.isFinite(revolt?.leaderId) ? state.characters.find((c) => c.id === revolt.leaderId)?.name ?? null : null;
      const petitions = state.petitions?.list ?? [];
      const foodSt = reliefStatus(state, 'food');
      const goldSt = reliefStatus(state, 'gold');
      const key = `${trust}|${Boolean(revolt)}|${revolt?.rioters?.length ?? 0}|${leader ?? ''}|${petitions.map((p) => `${p.id}:${p.kind}:${Math.floor((p.deadline - state.totalMinutes) / 60)}`).join(',')}|${foodSt.ok}:${foodSt.cost}:${foodSt.reason ?? ''}|${goldSt.ok}:${goldSt.cost}:${goldSt.reason ?? ''}`;

      const nowRows = [
        row(CIVIC_TEXT.trust.nowLine(trust, tl.name), `is-${card.status}`),
        ...(revolt ? [row(CIVIC_TEXT.trust.revoltActive(revolt.rioters.length, leader), 'is-bad')] : []),
      ];
      const whyRows = [
        row(CIVIC_TEXT.trust.whyMain(TRUST.welfareDrift[2].min)),
        row(CIVIC_TEXT.trust.whyRevolt(REVOLT.critical, REVOLT.graceHours, REVOLT.endTrust), 'civic-row-note'),
      ];

      const petitionNodes = petitions.length
        ? [
            el('div', { className: 'civic-sub-title', text: CIVIC_TEXT.trust.openPetitions }),
            ...petitions.map((p) => {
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
            }),
          ]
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

      const actionRows = [
        ...petitionNodes,
        reliefBlock('food', foodSt),
        reliefBlock('gold', goldSt),
        hallBtn(false),
      ];

      return {
        key,
        nodes: [
          section(CIVIC_TEXT.sections.now, nowRows),
          section(CIVIC_TEXT.sections.why, whyRows),
          section(CIVIC_TEXT.sections.action, actionRows),
        ],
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
    const key = `${lines.join('|')}|${Boolean(cr.notice)}|${levy}|${levyLeft}|${decree ? `${decree.id}:${Math.floor((decree.deadline - state.totalMinutes) / 60)}` : ''}|${grantText}`;

    const nowRows = [
      row(lines[0], `is-${card.status}`),
      row(lines[1]),
    ];
    const whyRows = [
      row(lines[2]),
      ...(eduLine ? [row(eduLine)] : []),
      ...(clubLine ? [row(clubLine)] : []),
    ];
    const actionRows = [
      row(lines.at(-1)),
      row(cr.notice ? CIVIC_TEXT.renown.noticeLine(levy, levyLeft) : CIVIC_TEXT.renown.levyLine(levy, levyLeft), cr.notice ? 'is-warn' : ''),
      ...(decree ? [row(CIVIC_TEXT.renown.decreeLine(DECREES[decree.kind].name, formatRemaining(decree.deadline - state.totalMinutes)))] : []),
      ...(grantText ? [row(grantText, 'civic-row-note')] : []),
      hallBtn(true),
    ];

    return {
      key,
      nodes: [
        section(CIVIC_TEXT.sections.now, nowRows),
        section(CIVIC_TEXT.sections.why, whyRows),
        section(CIVIC_TEXT.sections.action, actionRows),
      ],
    };
  }
}
