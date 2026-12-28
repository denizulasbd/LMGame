// (47.2) Halk ve Krallık > Güvenlik bölümü ve baskın raporu. Yalnızca durumu okur, olay yayınlar ('ui:raidChoice', 'ui:selectBuilding',
// 'ui:setTool').
import { el } from '../dom.js';
import { getAnyIconURL } from '../../art/ui/index.js';
import { BUILDINGS } from '../../data/buildings.js';
import { TOWN_TIERS } from '../../data/town.js';
import { SECURITY_TEXT as T } from '../../data/security.js';
import { securityState, recentEvents, calmText, raidReport } from '../../systems/Security.js';
import { raidCard } from './crisisCards.js';
import { touchWords } from '../../core/PointerMode.js'; // (51)

const line = (text, cls = '') => el('div', { className: `civic-row ${cls}`.trim(), text });
const iconLine = (icon, text) => el('div', { className: 'civic-row security-event' }, [el('img', { src: getAnyIconURL(icon), alt: '' }), el('span', { text })]);
const button = (text, title, onClick, disabled = false) => {
  const b = el('button', { className: 'hud-btn', type: 'button', text, title, tabIndex: -1 });
  b.disabled = disabled;
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', onClick);
  return b;
};
const section = (title, nodes, wide = false) => el('div', { className: `civic-section${wide ? ' is-wide' : ''}` }, [el('div', { className: 'civic-section-title', text: title }), ...nodes]);

/** Bölümün gövdesi: { key, nodes }. close: pencereyi kapatır (haritada iş yapılacaksa). */
export function buildSecurityDetail(state, { emit, close }) {
  const s = securityState(state);
  const events = recentEvents(state);
  const tier = state.town?.tier ?? 1;
  const key = JSON.stringify([s.raid, s.hours, s.burning.map((b) => [b.id, Math.round(b.fireProgress ?? 0)]), s.uneasy, s.defense.ok, s.defense.reason, s.tower?.id ?? 0, s.guards, s.court?.id ?? 0, tier, s.raid ? [state.resources.gold, state.resources.food] : 0, events.map((e) => e.text), calmText(state)]);

  const now = [];
  for (const b of s.burning) {
    const row = button(touchWords(T.burning(b.name, Math.round(b.fireProgress ?? 0))), '', () => { close(); emit('ui:selectBuilding', b.id); });
    now.push(row);
  }
  if (s.raid) now.push(raidCard(state, emit));
  else now.push(line(T.calm, 'is-good'), line(calmText(state), 'civic-row-note'));
  if (s.uneasy) now.push(line(T.uneasy(s.uneasy), 'is-bad'));

  const defense = [
    line(s.defense.ok ? T.willRepel : T.willFail(s.defense.reason), s.defense.ok ? 'is-good' : 'is-bad'),
    line(s.tower ? T.tower(s.guards) : T.noTower),
    line(s.court ? T.court : T.noCourt),
  ];

  const work = (type, own, buildText, openText) => {
    if (own) return button(openText, '', () => { close(); emit('ui:selectBuilding', own.id); });
    const need = BUILDINGS[type].requiresTier ?? 1;
    const locked = tier < need;
    return button(buildText, locked ? T.buttons.lockedTip(TOWN_TIERS[need - 1].name) : T.buttons.buildTip, () => { close(); emit('ui:setTool', { tool: 'build', buildType: type }); }, locked);
  };
  const actions = el('div', { className: 'civic-actions' }, [
    work('guardTower', s.tower, T.buttons.buildTower, T.buttons.openTower),
    work('courthouse', s.court, T.buttons.buildCourt, T.buttons.openCourt),
  ]);

  return {
    key,
    nodes: [
      section(T.nowTitle, now, Boolean(s.raid)),
      section(T.defenseTitle, defense),
      section(T.actionTitle, [actions]),
      section(T.recentTitle, events.length ? events.map((e) => iconLine(e.icon, T.row(e.day, e.text))) : [line(T.noRecent, 'civic-row-note')], true),
    ],
  };
}

/** Baskın bitince: ne oldu, neye mal oldu, sırada ne var. */
export function raidReportCard(state, result, { emit, close }) {
  const r = raidReport(state, result);
  return el('div', { className: `decree luxury-card${r.good ? '' : ' is-raid'} raid-report` }, [
    el('div', { className: 'decree-head' }, [el('img', { src: getAnyIconURL(r.good ? 'shield' : 'bandit'), alt: '' }), r.title]),
    ...r.lines.map((text) => el('div', { className: 'upgrade-text', text })),
    el('div', { className: 'civic-actions' }, [
      ...(r.damaged ? [button(T.report.goBuilding, '', () => { close(); emit('ui:selectBuilding', r.damaged.id); })] : []),
      button(T.report.close, '', close),
    ]),
  ]);
}
