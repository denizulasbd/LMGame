// (32.6a) İlişki puanının SAF yardımcıları (durum yazmaz). RelationshipSystem.js'ten ayrıldı: Clubs.js dost çekimi için bunları
// RelationshipSystem'den alınca Clubs → RelationshipSystem → TownStatus → Landscape → Clubs döngüsü oluşuyordu. Yalnızca
// data/relationships.js'e bağlıdır; RelationshipSystem.js aynı adlarla yeniden dışa aktarır.
import { RELATIONSHIP_LEVELS, HOUSEMATE_START, FAMILY_START } from '../data/relationships.js';

export function pairKey(idA, idB) {
  return idA < idB ? `${idA}-${idB}` : `${idB}-${idA}`;
}

/** Ebeveyn-çocuk ya da kardeş mi? (aşık olamazlar, dost başlarlar; ölen ebeveynin çocukları da kardeş kalır) */
export function isFamily(a, b) {
  const pa = [...new Set([...(a.parentIds ?? []), ...(a.parents ?? [])])];
  const pb = [...new Set([...(b.parentIds ?? []), ...(b.parents ?? [])])];
  if (pa.includes(b.id) || pb.includes(a.id)) return true;
  return pa.some((id) => pb.includes(id));
}

/** İki karakter arasındaki varsayılan başlangıç puanı (kayıtta yoksa bu değer döner). */
export function defaultFriendship(a, b) {
  if (isFamily(a, b)) return FAMILY_START;
  return a.homeId !== null && a.homeId === b.homeId ? HOUSEMATE_START : 0;
}

/** İki karakter arasındaki ilişki puanı. */
export function getFriendship(state, a, b) {
  const stored = state.relationships[pairKey(a.id, b.id)];
  if (stored !== undefined) return stored;
  return defaultFriendship(a, b);
}

/**
 * (45.1) Kayda yazarken varsayılan puanla aynı olan nötr ilişki girdilerini ve artık kasabada olmayan
 * sakinlere ait girdileri atar; yüklemede getFriendship varsayılan değeri geri verir.
 */
export function pruneFriendshipsForSave(relationships, characters) {
  const out = {};
  if (!relationships || typeof relationships !== 'object') return out;
  const byId = new Map((characters ?? []).map((c) => [c.id, c]));
  for (const [key, score] of Object.entries(relationships)) {
    const dash = key.indexOf('-');
    if (dash <= 0) continue;
    const a = byId.get(Number(key.slice(0, dash)));
    const b = byId.get(Number(key.slice(dash + 1)));
    if (!a || !b) continue;
    if (score === defaultFriendship(a, b)) continue;
    out[key] = score;
  }
  return out;
}

export function levelIndexFor(score) {
  let index = 0;
  for (let i = 0; i < RELATIONSHIP_LEVELS.length; i++) if (score >= RELATIONSHIP_LEVELS[i].min) index = i;
  return index;
}

export function levelForScore(score) {
  return RELATIONSHIP_LEVELS[levelIndexFor(score)];
}
