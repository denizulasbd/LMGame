// Sakinler arası ilişki puanları (-50 ile 100 arası), romantizm ve evlilik.
//
//   - Aynı toplanma yerinde sohbet eden ya da aynı şantiye / binada birlikte çalışan her çift,
//     oyun dakikası başına puan kazanır (src/data/relationships.js -> RELATIONSHIP_RATES); zıt
//     kişilikliler yarı puan kazanır. Puan atışmalarla düşer (ConflictSystem).
//   - Puan seviyeyi belirler (Rakip, Hoşlanmıyor, Yabancı, Tanıdık, Dost, En İyi Arkadaş); seviye
//     değişince 'relationship:levelUp' / 'relationship:levelDown' { a, b, level, previous } yayınlanır
//   - Seviye, sohbetin sosyallik ve keyif kazancını değiştirir (bondFor)
//   - Romantizm: ROMANCE.minScore'u geçmiş iki bekâr yetişkin sohbet ederken / şenlikte aşık olabilir:
//     'relationship:partnered' { a, b, building }
//   - Evlilik: bir süredir partner olan çift akşam bir toplanma yerinde ya da şenlikte evlenir (bir süre
//     daha geçerse 18:00'de meydanda küçük bir törenle): 'relationship:married' { a, b, venue, festival }
//     Evliliğin sonuçlarını (aynı eve taşınma, Mutlu Yuva, çocuk) FamilySystem uygular.
//   - (29.1) Sosyal Kimya: sohbette puan ve keyif kazancı çiftin kimyasına göre çarpılır (+2 / +3: 1,5 kat; eksi: gergin).
//     Aşk zarı kimyaya bakar: kimyası 0 ya da eksi olanlar aşık olamaz; +2 / +3 daha düşük puanla ve çok daha hızlı aşık olur.
//     Kırgın / kıskanç sakinin sohbeti puan kazandırmaz (systems/Chemistry.js, data/chemistry.js).
//
// Puanlar GameState.relationships içinde "küçükId-büyükId" anahtarıyla saklanır; kaydedilen
// çift yoksa aynı evde yaşayanlar HOUSEMATE_START, aile (ebeveyn-çocuk, kardeş) FAMILY_START ile başlar.
// Aşağıdaki saf yardımcılar arayüz ve diğer sistemler tarafından da kullanılır.
import { renownRomanceFactor } from './RoyalEffects.js'; // (32.3) Kraliyet Gül Bahçesi (32.6a döngüsüz modül)
import { pairKey, isFamily, getFriendship, levelIndexFor, levelForScore } from './Friendship.js';
import { ACTIVITIES } from '../data/activities.js';
import {
  RELATIONSHIP_LEVELS,
  RELATIONSHIP_RATES,
  RELATIONSHIP_PACE,
  MAX_FRIENDSHIP,
  MIN_FRIENDSHIP,
  ROMANCE,
  MARRIAGE,
} from '../data/relationships.js';
import { CONFLICT } from '../data/family.js';
import { clashingTraits } from '../ai/TraitProfile.js';
import { clamp } from '../utils/math.js';
import { buffMultiplier } from './TownStatus.js';
import { ageGap } from './LifeStages.js';
import { closeKin } from './Lineage.js';
import { chemistryOf, chemistryLevel, hasTag, lastStepAt, markStep, clearSteps, stepOldEnough } from './Chemistry.js';
import { EMOTION_RULES } from '../data/chemistry.js';
import { feudCount, gainFactor, canStepUp } from './Grudge.js';

const FESTIVAL_NEAR_PIXELS = 34; // şenlikte iki karodan yakın olanlar

// (32.6a) ilişki puanının saf yardımcıları Friendship.js'te (Clubs / Wants buradan değil oradan alır: içe aktarma döngüsü olmasın)
export { pairKey, isFamily, getFriendship, levelIndexFor, levelForScore };

/** Sakinin partneri ya da eşi (yoksa null). */
export function partnerOf(state, character) {
  if (character.partnerId === null) return null;
  return state.characters.find((c) => c.id === character.partnerId) ?? null;
}

/** İki kişi şu an sevgili / eş mi? */
export function arePartners(a, b) {
  return a.partnerId === b.id && b.partnerId === a.id;
}

/** Sakinin çocukları (büyümüş olsalar da). */
export function childrenOf(state, character) {
  return state.characters.filter((c) => c.parentIds.includes(character.id));
}

/** Aşık olabilirler mi: ikisi de bekâr yetişkin, aile değiller ve yaşları birbirine yakın. */
export function canRomance(a, b) {
  if (a.isChild || b.isChild || a.partnerId !== null || b.partnerId !== null) return false;
  if (a.role || b.role) return false;
  // (25.1) yaşlar artık ilerlediği için fark kuşak yaşına göre ölçülür (katılım / büyüme anındaki yaş; zamanla değişmez)
  // (25.4) birinci derece kan bağı doğum kaydından da denetlenir (köyden ayrılan ebeveynin çocukları kardeş kalır)
  return !isFamily(a, b) && !closeKin(a, b) && ageGap(a, b) <= ROMANCE.maxAgeGap;
}

/**
 * Bir karakterin en yakın arkadaşları: en az `minLevel` seviyesindeki en yüksek puanlı `count` kişi.
 * `exclude` içindeki kimlikler atlanır (ör. paneldeki eş). Dönüş: [{ character, score, level }]
 */
export function topFriends(state, character, count, minLevel = 'acquaintance', exclude = []) {
  const minIndex = RELATIONSHIP_LEVELS.findIndex((l) => l.key === minLevel);
  return state.characters
    .filter((other) => other !== character && !exclude.includes(other.id))
    .map((other) => {
      const score = getFriendship(state, character, other);
      return { character: other, score, level: levelForScore(score) };
    })
    .filter((entry) => levelIndexFor(entry.score) >= minIndex)
    .sort((x, y) => y.score - x.score)
    .slice(0, count);
}

/** En kötü ilişkisi (puanı `below`'un altındaysa): { character, score, level } ya da null. */
export function worstRelation(state, character, below) {
  let worst = null;
  for (const other of state.characters) {
    if (other === character) continue;
    const score = getFriendship(state, character, other);
    if (score < below && (!worst || score < worst.score)) worst = { character: other, score, level: levelForScore(score) };
  }
  return worst;
}

function isEvening(hour, from, to) {
  return hour >= from || hour < to;
}

/**
 * Şu an aynı yerde aynı işi yapan sakin grupları (sohbet, şenlik, birlikte çalışma).
 * Dönüş: [{ id, kind: 'chat' | 'festival' | 'work', activity, buildingId, rate, near, members }]
 */
export function activityGroups(characters) {
  const groups = new Map();
  for (const c of characters) {
    const key = groupKey(c);
    if (!key) continue;
    if (!groups.has(key.id)) groups.set(key.id, { ...key, members: [] });
    groups.get(key.id).members.push(c);
  }
  return [...groups.values()];
}

/** Karakterin şu an hangi sohbet / çalışma grubunda olduğu, yoksa null. */
function groupKey(c) {
  const task = c.task;
  if (!task || task.phase !== 'perform' || !c.visible) return null;
  const activity = ACTIVITIES[task.activity];
  if (activity.kind === 'social' || activity.kind === 'festival') {
    // Han ve şenlik gibi yerlerde arkadaşlık daha hızlı gelişir
    const multiplier = activity.friendshipMultiplier ?? 1;
    const festival = activity.kind === 'festival';
    return {
      id: task.meetup ? `chat:meetup:${task.meetup.key}` : `chat:${task.activity}:${task.buildingId}`, // (47.4)
      kind: festival ? 'festival' : 'chat',
      activity: task.activity,
      buildingId: task.buildingId,
      rate: RELATIONSHIP_RATES.chat * multiplier,
      near: festival ? FESTIVAL_NEAR_PIXELS : null,
    };
  }
  if (activity.kind === 'work') {
    const target = task.jobId ? `job:${task.jobId}` : `building:${task.workBuildingId}`;
    return {
      id: `work:${target}`,
      kind: 'work',
      activity: task.activity,
      buildingId: task.workBuildingId ?? task.buildingId ?? null,
      rate: RELATIONSHIP_RATES.work,
      near: null,
    };
  }
  return null;
}

/** Sohbet edilen yerin aşk / evlilik olasılığı çarpanı (13. aşama: çardak). */
function romanceMultiplier(group) {
  return ACTIVITIES[group.activity]?.romanceMultiplier ?? 1;
}

export class RelationshipSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   * @param {import('../utils/random.js').Random} rng
   */
  constructor(game, world, rng) {
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    this.rng = rng;
    this.groups = []; // bu karenin sohbet / çalışma grupları (ConflictSystem ve FamilySystem de okur)
    this.bond = { socialBonus: 1, funBonus: 0 }; // bondFor'un yeniden kullandığı nesne (her adımda tahsisat yok)
    this.unsubscribers = [game.events.on('time:hour', (hour) => this.onHour(hour))];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  get(a, b) {
    return getFriendship(this.state, a, b);
  }

  /** Sohbetin kazanç çarpanları: { socialBonus, funBonus } (bu iki kişinin seviyesine göre). */
  bondFor(a, b) {
    const level = levelForScore(this.get(a, b));
    // (29.1) kimya: güçlü çekimde keyif 1,5 kat ve ek keyif; eksi kimyada sohbet gergin geçer (keyif kaçar)
    const chem = chemistryLevel(chemistryOf(this.state, a, b));
    const bond = this.bond;
    bond.socialBonus = level.socialBonus;
    bond.funBonus = (level.funBonus > 0 ? level.funBonus * chem.fun : level.funBonus) + chem.funFlat;
    const tags = a.relationships[b.id].tags;
    if (tags.length > 0) {
      if (tags.includes('resentful')) bond.funBonus += EMOTION_RULES.resentFun;
      if (tags.includes('jealous')) bond.funBonus += EMOTION_RULES.jealousFun;
      if (tags.includes('grateful') || tags.includes('admiration')) bond.funBonus += EMOTION_RULES.admireFun;
    }
    return bond;
  }

  /** (29.1) Sohbette ilişki puanı kazanç çarpanı: kimya ve (iki yönde) kırgınlık / kıskançlık. */
  chatMultiplier(a, b) {
    let m = chemistryLevel(chemistryOf(this.state, a, b)).chat;
    if (hasTag(a, b.id, 'resentful') || hasTag(b, a.id, 'resentful')) m *= EMOTION_RULES.resentChat;
    else if (hasTag(a, b.id, 'jealous') || hasTag(b, a.id, 'jealous')) m *= EMOTION_RULES.jealousChat;
    return m;
  }

  /** Çifte puan ekler (eksi olabilir); zıt kişilikliler yarı puan kazanır, yakın zamanda atışanlar yavaş yakınlaşır (47.1). Seviye değişirse olayı yayınlar. */
  add(a, b, amount) {
    let gain = amount > 0 && clashingTraits(a.traits, b.traits) ? amount * CONFLICT.clashGainMultiplier : amount;
    if (amount > 0 && a.relationships?.[b.id]?.feud) gain *= gainFactor(feudCount(a, b, this.state.totalMinutes));
    // Her adımda her çift için çağrılır: anahtar bir kez kurulur, önceki puan bir kez okunur
    const key = pairKey(a.id, b.id);
    const stored = this.state.relationships[key];
    const before = stored !== undefined ? stored : getFriendship(this.state, a, b);
    this.write(a, b, key, before, before + gain);
  }

  /** Puanı doğrudan ayarlar (barışma); seviye değişirse olayı yayınlar. */
  set(a, b, score) {
    this.write(a, b, pairKey(a.id, b.id), this.get(a, b), score);
  }

  /**
   * (42.1) Tempo: bir yazımda en çok bir "kapılı" basamağa (Dost, Yakın Arkadaş) çıkılır ve çiftin son basamağından bu yana en az
   * RELATIONSHIP_PACE.stepGapDays gün geçmediyse çıkılmaz. En çok çıkılabilecek seviye dizinini döndürür.
   */
  stepCap(a, b, from, to) {
    const now = this.state.totalMinutes;
    let level = from;
    while (level < to) {
      const next = level + 1;
      const gated = RELATIONSHIP_PACE.gated.includes(RELATIONSHIP_LEVELS[next].key);
      if (gated) {
        const last = lastStepAt(a, b);
        if (last !== undefined && now - last < RELATIONSHIP_PACE.stepGapDays * 1440) break;
        // (47.1) sık atışan ya da kimyası hiç tutmayan çift dost olmaz (eş ve aile dışında)
        if (!arePartners(a, b) && !isFamily(a, b) && !canStepUp(a, b, RELATIONSHIP_LEVELS[next].key, chemistryOf(this.state, a, b), now)) break;
      }
      level = next;
      if (gated) break; // aynı yazımda iki kapılı basamak atlanmaz
    }
    return level;
  }

  write(a, b, key, before, score) {
    let after = clamp(score, MIN_FRIENDSHIP, MAX_FRIENDSHIP);
    const from = levelIndexFor(before);
    let to = levelIndexFor(after);
    if (to > from) {
      const cap = this.stepCap(a, b, from, to);
      if (cap < to) {
        to = cap;
        after = Math.min(after, RELATIONSHIP_LEVELS[cap + 1].min - 0.001); // eşiğin hemen altında bekler
      }
    }
    this.state.relationships[key] = after;
    if (to === from) return;
    // (42.1) basamak saatleri: çıkışta yazılır, düşüşte silinir (isteğe bağlı alan)
    const now = this.state.totalMinutes;
    if (to > from) {
      for (let i = from + 1; i <= to; i++) if (RELATIONSHIP_PACE.gated.includes(RELATIONSHIP_LEVELS[i].key)) markStep(this.state, a, b, RELATIONSHIP_LEVELS[i].key, now);
    } else {
      const gone = RELATIONSHIP_PACE.gated.filter((k) => RELATIONSHIP_LEVELS.findIndex((l) => l.key === k) > to);
      if (gone.length) clearSteps(a, b, gone);
    }
    this.events.emit(to > from ? 'relationship:levelUp' : 'relationship:levelDown', {
      a,
      b,
      level: RELATIONSHIP_LEVELS[to],
      previous: RELATIONSHIP_LEVELS[from],
    });
  }

  update(tick) {
    if (tick.gameMinutes <= 0) return;
    this.groups = activityGroups(this.world.characters);
    const evening = isEvening(tick.hour, MARRIAGE.eveningFrom, MARRIAGE.eveningTo);
    for (const group of this.groups) {
      const { members, near } = group;
      // Büyük Panayır (11. aşama) sohbetlerde arkadaşlığı hızlandırır
      const rate = group.rate * (group.kind === 'work' ? 1 : buffMultiplier(this.state ?? this.world.state, 'friendship'));
      for (let i = 0; i < members.length; i++) {
        for (let j = i + 1; j < members.length; j++) {
          const a = members[i];
          const b = members[j];
          // Kalabalık şenlikte yalnızca yan yana dans edenler yakınlaşır
          if (near && Math.hypot(a.x - b.x, a.y - b.y) > near) continue;
          if (group.kind === 'work') {
            this.add(a, b, rate * tick.gameMinutes);
            continue;
          }
          this.add(a, b, rate * this.chatMultiplier(a, b) * tick.gameMinutes);
          this.tryRomance(a, b, group, tick.gameMinutes);
          if (evening) this.tryMarriage(a, b, group, tick.gameMinutes);
        }
      }
    }
  }

  /** Yakın iki bekâr sohbet ederken / dans ederken aşık olabilir. */
  tryRomance(a, b, group, minutes) {
    if (!canRomance(a, b) || a.mood.grief || b.mood.grief) return; // (29.2) yastaki sakin flörte girmez
    // (29.1) Aşk zarı kimyaya bakar: kimya 0 ya da eksiyse aşk yok; güçlü çekim daha düşük puanla ve daha hızlı aşık eder
    const chem = chemistryLevel(chemistryOf(this.state, a, b));
    if (chem.romance <= 0 || this.get(a, b) < chem.romanceScore) return;
    if (!stepOldEnough(a, b, 'friend', ROMANCE.minFriendDays, this.state.totalMinutes)) return; // (42.1) önce bir süre Dost kalmalı
    if (this.rng.next() >= ROMANCE.chancePerMinute * chem.romance * minutes * romanceMultiplier(group) * buffMultiplier(this.state, 'romance') * renownRomanceFactor(this.state)) return;
    this.pair(a, b, this.world.getBuilding(group.buildingId));
  }

  /** Bekâr ikili sevgili olur (flört zarı ya da (57.1) söylenen söz). */
  pair(a, b, building = null) {
    if (!canRomance(a, b)) return false;
    const now = this.state.totalMinutes;
    a.partnerId = b.id;
    b.partnerId = a.id;
    a.partnerSince = now;
    b.partnerSince = now;
    a.showBubble('love', 3);
    b.showBubble('love', 3);
    this.events.emit('relationship:partnered', { a, b, building });
    return true;
  }

  /** Bir süredir sevgili olan çift akşam birlikte vakit geçirirken evlenebilir. */
  tryMarriage(a, b, group, minutes) {
    if (!arePartners(a, b) || a.married) return;
    if (this.state.totalMinutes - a.partnerSince < MARRIAGE.minPartnerDays * 1440) return;
    if (this.rng.next() >= MARRIAGE.chancePerMinute * minutes * romanceMultiplier(group) * buffMultiplier(this.state, 'romance') * renownRomanceFactor(this.state)) return;
    this.marry(a, b, this.world.getBuilding(group.buildingId), group.kind === 'festival');
  }

  /** Uzun süredir evlenmeyen çiftler akşamüstü meydanda küçük bir törenle evlenir. */
  onHour(hour) {
    if (hour !== MARRIAGE.fallbackHour) return;
    const now = this.state.totalMinutes;
    const venue = this.world.getCompleted('fountain')[0] ?? null;
    for (const a of this.world.characters) {
      const b = partnerOf(this.state, a);
      if (!b || a.married || a.id > b.id) continue;
      if (now - a.partnerSince >= MARRIAGE.fallbackDays * 1440) this.marry(a, b, venue, false);
    }
  }

  marry(a, b, venue, festival) {
    const now = this.state.totalMinutes;
    for (const c of [a, b]) {
      c.married = true;
      c.marriedAt = now;
      c.showBubble('ring', 3.5);
    }
    this.events.emit('relationship:married', { a, b, venue, festival });
  }
}
