// (47.2) Kasabanın güvenlik özeti: SAF hesaplar (durum değiştirmez, DOM bilmez). Metinler data/security.js'te.
import { SECURITY, SECURITY_TEXT as T } from '../data/security.js';
import { BANDIT, CRISIS } from '../data/crisis.js';
import { CRIME_ECHO } from '../data/crimeEcho.js';
import { defenseStatus, raidHoursLeft, towerOf, guardsOnDuty, crisisRate } from './Crisis.js';
import { uneasyPeople } from './CrimeEcho.js';
import { caseText, courtOf } from './Justice.js';

/** Kasabada güvenlik açısından şu anki durum. */
export function securityState(state) {
  const adults = state.characters.filter((c) => !c.role && !c.isChild).length;
  const uneasy = uneasyPeople(state).length;
  return {
    raid: state.crisis?.raid ?? null,
    hours: raidHoursLeft(state),
    burning: state.buildings.filter((b) => b.isBurning),
    uneasy,
    manyUneasy: adults > 0 && uneasy >= Math.max(2, Math.ceil(adults * CRIME_ECHO.townShare)),
    defense: defenseStatus(state),
    tower: towerOf(state),
    guards: guardsOnDuty(state),
    court: courtOf(state),
  };
}

/** Halk ve Krallık penceresindeki "Güvenlik" kartı. */
export function securityCard(state, name) {
  const s = securityState(state);
  const K = T.card;
  let valueText = s.defense.ok ? K.ready : K.open;
  let status = s.defense.ok ? 'good' : 'ok';
  let statusText = '';
  if (s.burning.length) [valueText, status] = [K.fire, 'danger'];
  else if (s.raid) {
    [valueText, status] = [K.raid, s.defense.ok ? 'warn' : 'danger'];
    statusText = `${s.hours} sa`;
  } else if (s.manyUneasy) [valueText, status] = [K.uneasy, 'warn'];
  return { key: 'security', name, icon: s.raid ? 'bandit' : SECURITY.icon, value: s.uneasy, valueText, statusText, status, arrow: '', arrowDir: 'flat', barPct: 0, noBar: true, off: false, hidden: false };
}

/** Haydut izi yokken yazılacak açıklama. */
export function calmText(state) {
  if (crisisRate(state) <= 0) return T.calmOff;
  if (state.time.day < CRISIS.banditStartDay) return T.calmEarly(CRISIS.banditStartDay);
  return T.calmWhen(...BANDIT.intervalDays);
}

/** Son olaylar (en yeni önce): haydut, yangın ve suç. [{ day, icon, text }] */
export function recentEvents(state) {
  const from = state.time.day - SECURITY.recentDays;
  const rows = [];
  for (const l of state.crisis?.log ?? []) {
    if (l.day <= from || !SECURITY.logKinds.includes(l.kind)) continue;
    rows.push({ day: l.day, at: l.hour ?? 0, icon: SECURITY.logIcons[l.kind] ?? SECURITY.fireIcon, text: l.text });
  }
  const j = state.justice;
  for (const k of [...(j?.log ?? []), ...(j?.cases ?? [])]) {
    if (k.day <= from) continue;
    const open = k.unsolved && !k.revealed;
    rows.push({ day: k.day, at: Math.floor((k.minute % 1440) / 60), icon: SECURITY.logIcons.crime, text: open ? `${caseText(k, 'journalUnsolved').split(';')[0]}: ${T.unsolved}` : caseText(k, 'caught') });
  }
  return rows.sort((a, b) => b.day - a.day || b.at - a.at).slice(0, SECURITY.recentMax);
}

/** Baskın raporunun satırları (CrisisSystem 'crisis:raidResolved' yükünden). */
export function raidReport(state, r) {
  const R = T.report;
  const lines = [];
  if (r.auto && R.auto[r.choice]) lines.push(R.auto[r.choice]);
  if (r.loot) lines.push(R.loot(r.loot));
  if (r.paidGold) lines.push(R.paidGold(r.paidGold));
  if (r.paidFood) lines.push(R.paidFood(r.paidFood));
  if (r.choice === 'caught') {
    const what = [r.stolenGold ? `${r.stolenGold} altın` : '', r.stolenFood ? `${r.stolenFood} yiyecek` : ''].filter(Boolean).join(' ve ');
    lines.push(what ? R.stolen(what) : R.nothing);
  }
  const damaged = state.buildings.find((b) => b.id === r.damagedId) ?? null;
  if (damaged) lines.push(R.damaged(damaged.name));
  const hurt = state.characters.find((c) => c.id === r.injured);
  lines.push(hurt ? R.injured(hurt.name) : R.unhurt);
  if (r.trust) lines.push(R.trust(r.trust));
  lines.push(R.next(...BANDIT.intervalDays));
  return { title: R.title[r.choice] ?? '', lines, damaged, good: r.choice !== 'caught' };
}
