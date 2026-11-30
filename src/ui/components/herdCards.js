// (35.2) Sürü yapılarının (Koyun Ağılı, Tavuk Kümesi, Keçi Ağılı) Yapı Bilgi Paneli satırları: hayvan ve yavru sayısı,
// uyuyanlar / kümese girenler, mevsim notu ve yem durumu. Paneli yalnızca okur. Metinler data/herds.js -> HERD_TEXT.
import { HERD_SPECIES, HERD_TEXT } from '../../data/herds.js';
import { RESOURCES } from '../../data/resources.js';

const lower = (t) => (t ?? '').toLocaleLowerCase('tr');
const num = (n) => String(n).replace('.', ',');

/** Yem kuralının ve durumunun satırı (yem istemeyen yapıda null). */
export function feedLine(building) {
  const def = building.definition;
  const feed = def.production?.feed;
  if (!feed) return null;
  const feedName = lower(RESOURCES[feed.keys[0]]?.name);
  if (building.feedShort === 'guard') return HERD_TEXT[building.type]?.feedGuard ?? HERD_TEXT.feed.guard;
  if (building.feedShort === 'none') return HERD_TEXT.feed.none(feedName);
  return HERD_TEXT.feed.rule(num(feed.per), lower(RESOURCES[def.production.resource]?.name), feedName);
}

/** Panelin sürü satırları. */
export function herdLines(building, state) {
  const def = building.definition;
  const spec = HERD_SPECIES[def.flock.species];
  const text = HERD_TEXT[building.type] ?? {};
  const flock = building.flock;
  const lines = [];
  if (building.damaged) lines.push(text.damaged);
  else lines.push(`${text.place} ${flock ? flock.animals.length : def.flock.count} ${spec.plural}${flock?.young.length ? ` ${text.youngLine}` : ''}`);
  if (flock?.sleepers().length || flock?.roosting()) lines.push(text.sleeping);
  if (text.seasonLine) lines.push(text.seasonLine);
  const feed = feedLine(building);
  if (feed) lines.push(feed);
  return lines.filter(Boolean);
}
