// (35.2) Sürü yapılarının (Koyun Ağılı, Tavuk Kümesi, Keçi Ağılı) Yapı Bilgi Paneli satırları: hayvan ve yavru sayısı,
// uyuyanlar / kümese girenler, mevsim notu ve yem durumu. Paneli yalnızca okur. Metinler data/herds.js -> HERD_TEXT.
import { HERD_SPECIES, HERD_TEXT } from '../../data/herds.js';
import { RESOURCES } from '../../data/resources.js';
import { getSeason } from '../../data/seasons.js';
import { effectiveFeedPer } from '../../systems/Herds.js';

const lower = (t) => (t ?? '').toLocaleLowerCase('tr');
const num = (n) => String(n).replace('.', ',');

/** Yem kuralının ve durumunun satırı (yem istemeyen yapıda null). */
export function feedLine(building, state = null) {
  const def = building.definition;
  const feed = def.production?.feed;
  if (!feed) return null;
  const feedName = feed.keys.map((k) => lower(RESOURCES[k]?.name)).filter(Boolean).join(' / ');
  if (building.feedShort === 'guard') return HERD_TEXT[building.type]?.feedGuard ?? HERD_TEXT.feed.guard;
  if (building.feedShort === 'none') return HERD_TEXT.feed.none(feedName);
  const seasonKey = state ? getSeason(state.time.day).key : null;
  const per = seasonKey ? effectiveFeedPer(feed, seasonKey) : feed.per;
  const winter = feed.seasonal?.winter;
  const note = winter === 2 ? HERD_TEXT.feed.winterDouble : winter > 1 ? HERD_TEXT.feed.winterMore(num(winter)) : '';
  return HERD_TEXT.feed.rule(num(per), lower(RESOURCES[def.production.resource]?.name), feedName, note);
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
  const seasonKey = state ? getSeason(state.time.day).key : null;
  if (seasonKey && def.production?.extra?.meat && (!def.production.extraSeasons?.meat || def.production.extraSeasons.meat.includes(seasonKey))) {
    lines.push(HERD_TEXT.autumnMeatLine(building.extraTodayBy?.meat ?? 0));
  }
  const feed = feedLine(building, state);
  if (feed) lines.push(feed);
  return lines.filter(Boolean);
}
