// (47.3) Zanaat Sergisi: SAF hesaplar. Hangi eserin hangi rafta durduğu kaydedilmez, sergilenen eserlerden türetilir: en yeni eserler
// raflara, sığmayanlar Kasaba Arşivi'ne. Böylece eski kayıtlarda sergilenmiş eserler de yapı kurulur kurulmaz rafta belirir.
import { CRAFT_EXHIBIT as X, CRAFT_EXHIBIT_TEXT as T } from '../data/craftExhibit.js';
import { getFriendship } from './Friendship.js';
import { exhibitedMasterworks } from './Masterworks.js';

export const exhibitStands = (state) => state.buildings.filter((b) => b.type === X.type && b.functional);

/** Raflardaki eserler: Map(yapı kimliği -> eserler, eskiden yeniye). */
export function exhibitLayout(state) {
  const stands = exhibitStands(state);
  const items = exhibitedMasterworks(state).slice(-stands.length * X.slots || Infinity);
  return new Map(stands.map((b, i) => [b.id, stands.length ? items.slice(i * X.slots, (i + 1) * X.slots) : []]));
}

export function worksOn(state, building) {
  return exhibitLayout(state).get(building.id) ?? [];
}

/** Eser haritada bir rafta mı? */
export function isOnStand(state, itemId) {
  return [...exhibitLayout(state).values()].some((list) => list.some((i) => i.id === itemId));
}

/** Rafta yer kalmadığı için arşivde duran eser sayısı. */
export function overflowCount(state) {
  const shown = [...exhibitLayout(state).values()].reduce((n, l) => n + l.length, 0);
  return exhibitedMasterworks(state).length - shown;
}

const alive = (state, id) => state.characters.find((c) => c.id === id) ?? null;

/** Sakinin sergide önünde duracağı eser: en sevdiği ustanınki; hepsi yabancıysa sırayla (sakin + gün). Boşsa null. */
export function favouriteWork(state, c, works) {
  if (!works.length) return null;
  const own = works.find((w) => w.makerId === c.id);
  let best = null;
  for (const w of works) {
    const maker = w.makerId === c.id ? null : alive(state, w.makerId);
    if (!maker) continue;
    const score = getFriendship(state, c, maker);
    if (score >= X.friendScore && (!best || score > best.score)) best = { w, score };
  }
  return best?.w ?? own ?? works[(c.id + state.time.day) % works.length];
}

/** Boş zamanda sergiye gitme isteği (boş sergide 0). */
export function exhibitLeisureWeight(state, c, winter) {
  const works = [...exhibitLayout(state).values()].flat();
  if (!works.length) return 0;
  const L = X.leisure;
  let w = L.base * (winter ? L.winterMul : 1);
  if (works.some((i) => i.makerId === c.id)) w *= L.ownWork;
  else {
    const fav = favouriteWork(state, c, works);
    const maker = alive(state, fav.makerId);
    if (maker && getFriendship(state, c, maker) >= X.friendScore) w *= L.friendWork;
  }
  return w;
}

export const describeExhibit = (state, building) => T.describe(worksOn(state, building).length, X.slots);
