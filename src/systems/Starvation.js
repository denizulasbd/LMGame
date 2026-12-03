// (36.2, NPC-04) Uzun açlıkta göç: saf hesaplar (durum değiştirmez, olay yaymaz, rastgelelik yok).
// Sayılar ve metinler src/data/crown.js -> STARVING / STARVING_TEXT'te; olaylar ve ayrılış DesertionSystem.js'te.
import { EXODUS, STARVING } from '../data/crown.js';

/** Kayıttan gelen aç gün / saat sayacını temizler (eski kayıtta yoksa 0). */
export function sanitizeHungryCount(value) {
  return Math.max(0, Math.floor(Number(value) || 0));
}

/** Bu saat sakin için "aç saat" sayılır mı? */
export function isHungryHour(c) {
  return Boolean(c && !c.role && !c.away && !c.emigrating && (c.needs?.hunger ?? 100) < STARVING.hungerBelow);
}

/** O gün boyunca biriken aç saat sayısı bir "aç gün" sayılır mı? */
export function isHungryDay(hoursToday) {
  return (Number(hoursToday) || 0) >= STARVING.hoursPerDay;
}

/** Gün dönümünde sakinin yeni ardışık aç gün sayısı (aç olmayan gün sayacı sıfırlar). */
export function nextHungryDays(currentDays, hoursToday) {
  return isHungryDay(hoursToday) ? sanitizeHungryCount(currentDays) + 1 : 0;
}

/**
 * Gün dönümünde uzun açlık nedeniyle kimin ayrılacağını ve kimin uyarılacağını hesaplar.
 * - Terk ediş (state.exodus.active) sürerken ya da sakin zaten yoldaysa (c.emigrating) yeni ayrılış başlatılmaz.
 * - Ailesi varsa familyOf(c) ile ailecek ayrılır; kasabada her koşulda en az EXODUS.core (3) sakin kalır.
 * - Son aç günden bir gün önce (hungryDays === STARVING.days - 1) ayrılış mümkünse uyarı listesine girer.
 */
export function starvationPlan(characters, familyOf, { exodusActive = false } = {}) {
  if (exodusActive) return { warnings: [], departures: [] };
  const staying = characters.filter((c) => !c.role && !c.emigrating);
  const adults = staying.filter((c) => !c.isChild && !c.away && !c.newcomer);

  const departures = [];
  const taken = new Set();
  let remaining = staying.length;

  const ready = adults
    .filter((c) => sanitizeHungryCount(c.hungryDays) >= STARVING.days)
    .sort((a, b) => sanitizeHungryCount(b.hungryDays) - sanitizeHungryCount(a.hungryDays) || a.id - b.id);

  for (const c of ready) {
    if (taken.has(c.id)) continue;
    const group = familyOf(c).filter((m) => !taken.has(m.id));
    if (group.length === 0 || remaining - group.length < EXODUS.core) continue;
    departures.push(group);
    remaining -= group.length;
    for (const m of group) taken.add(m.id);
  }

  const warnings = [];
  const warned = new Set();
  const warnDay = Math.max(1, STARVING.days - 1);
  const near = adults
    .filter((c) => !taken.has(c.id) && sanitizeHungryCount(c.hungryDays) === warnDay)
    .sort((a, b) => a.id - b.id);

  for (const c of near) {
    if (warned.has(c.id)) continue;
    const group = familyOf(c).filter((m) => !taken.has(m.id));
    if (group.length === 0 || remaining - group.length < EXODUS.core) continue;
    warnings.push(c);
    for (const m of group) warned.add(m.id);
  }

  return { warnings, departures };
}
