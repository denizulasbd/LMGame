// (55) "Söz Sözü Açar" sohbet yöneticisi: karşılıklı, sırayla ilerleyen, konulu sohbetleri yürütür,
// kulaktan kulağa haberleri (Bölüm 3) dinleyip yayar, kart görünümünü ve küçük etkileri (Bölüm 4) sağlar.
// Saf kural motoru src/systems/Talk.js'te, tekrar süzgeci src/systems/SpeechFilter.js'te,
// kayıt temizliği src/systems/TalkNews.js'te, sayılar src/data/talk.js'tedir. Zar çekmez.
import { TALK_RULES, SOCIAL_VENUES, REST_VENUES } from '../data/talk.js';
import { ACTIVITIES } from '../data/activities.js';
import { isBedtime, isWorkHours } from '../ai/TraitProfile.js';
import { clamp } from '../utils/math.js';
import { pairKey } from './Friendship.js';
import { addMemory } from './MemorySystem.js';
import { recordLine, reserveLine, releaseLine, resetSpeechFilter, recordTalkStart } from './SpeechFilter.js';
import {
  isTownTalkSilenced,
  isCharacterSilenced,
  isLowMood,
  weatherBucket,
  buildConversation,
  gestureForTone,
  hurryClosingLine,
} from './Talk.js';
import {
  pushNews,
  expireTalkData,
  markNewsHeard,
  recordPairTopic,
  pairHadTalkMemory,
  recordTalkMemory,
} from './TalkNews.js';

const PLACE_NAMES = {
  inn: 'Kasaba Hanı',
  fountain: 'Meydan Çeşmesi',
  gazebo: 'Ahşap Çardak',
  campfire: 'Kamp Ateşi',
  meetup: 'Dost Buluşması',
  picnicTable: 'Piknik Masası',
  marbleDoubleBench: 'Mermer Bank',
  teaGarden: 'Çay Bahçesi',
  bench: 'Bank',
  shade: 'Ağaç Gölgesi',
  readBench: 'Fener Altı Bank',
  monument: 'Kasaba Anıtı',
  ancientSpring: 'Kadim Çeşme',
  shop: 'Pazar Yeri',
  clubSession: 'Kulüp Evi',
  weddingParty: 'Düğün Meydanı',
  ageCelebration: 'Çağ Kutlaması',
  rally: 'Meydan',
  play: 'Oyun Alanı',
};

const MAX_LOG = 140;

export class TalkSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   * @param {{ relationships: import('./RelationshipSystem.js').RelationshipSystem, moodlets?: import('./MoodletSystem.js').MoodletSystem }} services
   */
  constructor(game, world, { relationships, moodlets = null } = {}) {
    this.game = game;
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    this.relationships = relationships;
    this.moodlets = moodlets;

    this.active = [];                // süren sohbetler (kaydedilmez)
    this.nextConvId = 1;
    this.scanAcc = 0;                // yeni sohbet arama sayacı (oyun dakikası)
    this.workStep = 0;
    this.salt = 0;
    this.charCooldown = new Map();   // kimlik -> yeniden sohbete girebileceği totalMinutes
    this.pairCooldown = new Map();   // pairKey -> totalMinutes
    this.passCooldown = new Map();   // pairKey -> totalMinutes
    this.recentByChar = new Map();   // kimlik -> { partnerId, partnerName, thirdName, lines, active, holdLeft, topicId }
    this.log = [];                   // son biten sohbetler (playtest / ölçüm için; kaydedilmez)
    this.stats = {
      started: 0,
      naturalClosed: 0,
      interrupted: 0,
      replied: 0,
      newsSpread: 0,
      passStarted: 0,
      threeWay: 0,
      memories: 0,
    };
    this.lastSpeed = this.state.time?.speed ?? 1;
    this.lastMemoryAt = -9999;

    // Eski kayıt / yüklemeden temiz başla
    resetSpeechFilter(this.state);
    for (const c of this.world.characters) {
      c._inTalk = false;
      if (c.speech?.talk) c.speech = null;
    }

    const on = (name, fn) => game.events.on(name, fn);
    this.unsubscribers = [
      on('time:newDay', () => expireTalkData(this.state)),
      on('time:speedChanged', (speed) => this.onSpeedChanged(speed)),
      // Bölüm 3: Kulaktan kulağa haber dinleyicileri
      on('population:joined', ({ character } = {}) => {
        if (character) this.noteNews('arrived', character.name, null, null, this.witnessesNear(character.x, character.y, [character.id]));
      }),
      on('crisis:fireOut', ({ building, helpers = [] } = {}) => {
        if (building) this.noteNews('fire', building.name, null, 'out', this.witnessesNear(building.center?.x, building.center?.y, helpers));
      }),
      on('crisis:burnedDown', ({ building } = {}) => {
        if (building) this.noteNews('fire', building.name, null, 'burned', this.witnessesNear(building.center?.x, building.center?.y));
      }),
      on('crisis:raidWarning', () => {
        const plaza = this.plazaPoint();
        this.noteNews('raid', null, null, 'warn', this.witnessesNear(plaza.x, plaza.y));
      }),
      on('crisis:raidResolved', ({ choice } = {}) => {
        const plaza = this.plazaPoint();
        this.noteNews('raid', null, null, choice ?? 'defend', this.witnessesNear(plaza.x, plaza.y), 'warn');
      }),
      on('court:verdict', ({ character, band } = {}) => {
        const plaza = this.plazaPoint();
        this.noteNews('verdict', character?.name ?? null, null, band ?? 'fair', this.witnessesNear(plaza.x, plaza.y));
      }),
      on('building:completed', (b) => {
        if (b && !b.definition?.brush && !b.definition?.wonder && b.type !== 'berryBush') {
          this.noteNews('built', b.name, null, b.type, this.witnessesNear(b.center?.x, b.center?.y));
        }
      }),
      on('festival:star', ({ character } = {}) => {
        if (character) {
          const att = this.world.characters.filter((c) => c.task?.activity === 'festival').map((c) => c.id);
          this.noteNews('festivalStar', character.name, null, null, [character.id, ...att.slice(0, 12)]);
        }
      }),
      on('yearWish:chosen', ({ key, wish } = {}) => {
        const plaza = this.plazaPoint();
        this.noteNews('yearWish', wish?.k ?? key ?? wish?.key ?? null, null, 'chosen', this.witnessesNear(plaza.x, plaza.y), true);
      }),
      on('yearWish:done', ({ key, wish } = {}) => {
        const plaza = this.plazaPoint();
        this.noteNews('yearWish', wish?.k ?? key ?? wish?.key ?? null, null, 'done', this.witnessesNear(plaza.x, plaza.y), true);
      }),
      on('tax:rateChanged', ({ rate } = {}) => {
        const plaza = this.plazaPoint();
        this.noteNews('tax', null, null, rate ?? 'standard', this.witnessesNear(plaza.x, plaza.y), true);
      }),
      on('petition:resolved', ({ petition, outcome, character } = {}) => {
        if (petition) {
          const p = character ? { x: character.x, y: character.y } : this.plazaPoint();
          this.noteNews('petition', petition.name, null, outcome ?? 'fulfilled', this.witnessesNear(p.x, p.y, character ? [character.id] : []));
        }
      }),
      on('trade:shipArrived', ({ ship } = {}) => {
        const plaza = this.plazaPoint();
        const mode = ship?.mode === 'caravan' ? 'caravan' : 'boat';
        this.noteNews('caravan', null, null, mode, this.witnessesNear(plaza.x, plaza.y));
      }),
      on('harbor:boatDocked', ({ building } = {}) => {
        const p = building?.center ?? this.plazaPoint();
        this.noteNews('caravan', null, null, 'boat', this.witnessesNear(p.x, p.y));
      }),
      on('merchant:arrived', ({ name } = {}) => {
        const plaza = this.plazaPoint();
        this.noteNews('caravan', name ?? null, null, 'merchant', this.witnessesNear(plaza.x, plaza.y));
      }),
      on('town:tierUp', ({ tier } = {}) => {
        const plaza = this.plazaPoint();
        this.noteNews('tierUp', tier?.name ?? null, null, null, this.witnessesNear(plaza.x, plaza.y));
      }),
      // Karakter ayrılırsa aktif sohbetini hemen temizle
      on('population:left', ({ character } = {}) => character && this.dropCharacter(character.id)),
      on('population:dying', ({ character } = {}) => character && this.dropCharacter(character.id)),
    ];

    this.world.talk = this;
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
    for (const conv of [...this.active]) this.finish(conv, false);
    if (this.world.talk === this) this.world.talk = null;
  }

  // ---------------------------------------------------------------------------
  // Haber kaydı (Bölüm 3)
  // ---------------------------------------------------------------------------

  plazaPoint() {
    const p = this.world.landmarks?.plaza;
    return p ? { x: p.centerX * 16 + 8, y: p.centerY * 16 + 8 } : { x: 0, y: 0 };
  }

  witnessesNear(x, y, extraIds = []) {
    const out = new Set(extraIds.filter((id) => Number.isInteger(id) && id > 0));
    if (Number.isFinite(x) && Number.isFinite(y)) {
      const r2 = TALK_RULES.newsWitnessRadius * TALK_RULES.newsWitnessRadius;
      for (const c of this.world.characters) {
        if (!c.visible || c.away || c.isSleeping || c.role) continue;
        const dx = c.x - x;
        const dy = c.y - y;
        if (dx * dx + dy * dy <= r2) out.add(c.id);
      }
    }
    // En az 2 kişi bilsin ki haber kasabada yayılabilsin (olay gece olduysa en yakın uyanıklar)
    if (out.size < 2) {
      for (const c of this.world.characters) {
        if (c.role || c.away || c.isChild) continue;
        out.add(c.id);
        if (out.size >= 3) break;
      }
    }
    return [...out];
  }

  noteNews(k, a, b, p, witnesses, supersede = null) {
    return pushNews(this.state, { k, a, b, p, witnesses, supersede });
  }

  // ---------------------------------------------------------------------------
  // Hız değişimi (yarım kalmaz)
  // ---------------------------------------------------------------------------

  releaseTurns(turns, fromIndex = 0) {
    if (!turns) return;
    for (let i = fromIndex; i < turns.length; i++) {
      if (turns[i]?.reserved) {
        releaseLine(this.state, turns[i].text);
        turns[i].reserved = false;
      }
    }
  }

  onSpeedChanged(newSpeed) {
    this.lastSpeed = newSpeed;
    if (newSpeed < 2) return;
    for (const conv of this.active) {
      // Hız yükselince kalan sözleri sıkıştır: karşılık bekliyorsa karşılık son söz olur; yoksa mevcut sözle biter
      const minKeep = conv.index < 1 ? 2 : conv.index + 1;
      if (conv.turns.length > minKeep) {
        this.releaseTurns(conv.turns, minKeep);
        conv.turns.length = minKeep;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Güncelleme döngüsü
  // ---------------------------------------------------------------------------

  update(tick) {
    const dt = tick.dtSeconds ?? 0;
    const minutes = tick.gameMinutes ?? 0;
    if (dt <= 0 && minutes <= 0) return;

    const speed = this.state.time?.speed ?? 1;
    if (speed !== this.lastSpeed) this.onSpeedChanged(speed);

    // Karttaki "Az önce konuştu" tutma süresi gerçek saniye ile azalır
    for (const [cid, view] of this.recentByChar) {
      if (view.active) continue;
      view.holdLeft -= dt;
      if (view.holdLeft <= 0) this.recentByChar.delete(cid);
    }

    // Kasaba susmalıysa (şenlik sahnesi, yangın, baskın/isyan) aktif sohbetler sessizce kapanır
    if (isTownTalkSilenced(this.state)) {
      if (this.active.length) {
        for (const conv of [...this.active]) this.finish(conv, conv.spoken.length >= 2);
      }
      return;
    }

    // Süren sohbetleri ilerlet
    for (const conv of [...this.active]) {
      this.stepConversation(conv, tick);
    }

    // Yeni sohbet ara (her scanMinutes oyun dakikasında bir: adım maliyetini çok düşük tutar)
    this.scanAcc += minutes;
    if (this.scanAcc >= TALK_RULES.scanMinutes) {
      this.scanAcc = 0;
      this.tryStartConversations(tick);
    }
  }

  /** Bir sohbetin bir adımını yürütür. */
  stepConversation(conv, tick) {
    const members = conv.members.map((id) => this.world.getCharacter(id));
    if (members.some((c) => !c || isCharacterSilenced(this.state, c))) {
      this.finish(conv, conv.spoken.length >= 2);
      return;
    }
    const [a, b] = members;
    // Yolda karşılaşmada ilk söz çıktıktan sonra hızlı karşılık uzaktan da yetişir; normal sohbette mesafe sınırı sürer
    const spdNow = this.state.time?.speed >= 4 ? 4 : this.state.time?.speed >= 2 ? 2 : 1;
    if (conv.kind !== 'pass') {
      const maxDist = TALK_RULES.nearPixels * 2.4;
      if (Math.hypot(a.x - b.x, a.y - b.y) > maxDist) {
        this.finish(conv, conv.spoken.length >= 2);
        return;
      }
    } else if (conv.spoken.length < 1 && Math.hypot(a.x - b.x, a.y - b.y) > TALK_RULES.passPixels * (spdNow >= 4 ? 14 : 8)) {
      this.finish(conv, false);
      return;
    }

    // Buluşma bitmek üzereyse (iş / uyku / acil ihtiyaç aksamadan) birkaç dakika daha oyalan
    if (conv.kind !== 'pass') {
      for (const c of members) this.maybeLinger(c, conv, tick.hour);
    }

    // Acil bir iş / uyku / açlık yüzünden görevi bitmek üzere olan varsa kısa kapanışla bitir (aynı kişi üst üste konuşmaz; sendOff yalnızca ayrılış sözünden sonra!)
    const minBeforeHurry = conv.members.length >= 3 && conv.turns[2]?.who === conv.members[2] ? 3 : 2;
    const hurryReason = conv.kind !== 'pass' && !conv.hurrySet ? this.checkHurry(members, tick.hour) : null;
    if (hurryReason && conv.stage === 'gap' && conv.spoken.length >= minBeforeHurry && conv.index < conv.turns.length - 1) {
      const lastWho = conv.spoken.at(-1)?.who;
      const leavingSpeaks = lastWho !== hurryReason.who.id;
      const speaker = leavingSpeaks ? hurryReason.who : hurryReason.other;
      const listener = leavingSpeaks ? hurryReason.other : hurryReason.who;
      const reason = leavingSpeaks ? hurryReason.reason : 'wrapUp';
      const closing = hurryClosingLine(this.state, speaker, listener, reason);
      if (closing) {
        this.releaseTurns(conv.turns, conv.index);
        conv.turns = conv.turns.slice(0, conv.index);
        reserveLine(this.state, closing);
        conv.turns.push({ who: speaker.id, to: listener.id, text: closing, tone: 'wave', reserved: true });
        conv.hurrySet = true;
      }
    }

    conv.timer -= tick.dtSeconds;
    if (conv.stage === 'say') {
      const speaker = this.world.getCharacter(conv.currentWho);
      const speechGone = !speaker?.speech || speaker.speech.talk !== conv.id;
      if (conv.timer <= 0 || speechGone) {
        if (speaker?.speech?.talk === conv.id) speaker.speech = null;
        this.clearTalkGesture(conv);
        conv.index++;
        if (conv.index >= conv.turns.length) {
          this.finish(conv, true);
          return;
        }
        conv.stage = 'gap';
        const spd = this.state.time?.speed >= 4 ? 4 : this.state.time?.speed >= 2 ? 2 : 1;
        conv.timer = TALK_RULES.gapSecondsBySpeed[spd] ?? 0.2;
      }
      return;
    }

    // stage === 'gap': sıradaki sözü söyle
    if (conv.timer > 0) return;
    const turn = conv.turns[conv.index];
    if (!turn) {
      this.finish(conv, conv.spoken.length >= 2);
      return;
    }
    const speaker = this.world.getCharacter(turn.who);
    const listener = this.world.getCharacter(turn.to) ?? (turn.who === a.id ? b : a);
    if (!speaker || !listener) {
      this.finish(conv, conv.spoken.length >= 2);
      return;
    }

    // Yön ve hareket (söyleyen dinleyene döner; hareket varsa uygular)
    if (!speaker.waypoints && speaker.pose !== 'work') speaker.faceToward(listener.x, listener.y);
    if (!listener.waypoints && listener.pose === 'stand') listener.faceToward(speaker.x, speaker.y);
    const g = gestureForTone(speaker, turn.tone);
    if (g && !speaker.gesture) {
      speaker.gesture = g;
      conv.gesturedId = speaker.id;
      conv.gesturedKey = g;
    }

    const spd = this.state.time?.speed >= 4 ? 4 : this.state.time?.speed >= 2 ? 2 : 1;
    const durTable = conv.kind === 'pass' ? TALK_RULES.passTurnSecondsBySpeed : TALK_RULES.turnSecondsBySpeed;
    const dur = durTable[spd] ?? 2.4;
    if (turn.reserved) {
      releaseLine(this.state, turn.text);
      turn.reserved = false;
    }
    speaker.speech = { text: turn.text, at: -1, duration: dur, talk: conv.id };
    recordLine(this.state, speaker, turn.text);

    conv.currentWho = speaker.id;
    conv.stage = 'say';
    conv.timer = dur;
    conv.spoken.push({ who: speaker.id, name: speaker.name, text: turn.text });

    // 2. söz (karşılık) söylendiyse: haber öğrenildiyse işaretle
    if (conv.spoken.length === 2) {
      this.stats.replied++;
      if (conv.news && conv.learnedBy && markNewsHeard(conv.news, conv.learnedBy)) {
        this.stats.newsSpread++;
      }
    }

    this.syncCardView(conv, true);
  }

  /** Buluşma bitmek üzereyse birkaç dakika oyalan (iş, uyku ve acil ihtiyaçları aksatmadan; 4x hızda takvime dokunmaz). */
  maybeLinger(c, conv, hour) {
    if ((this.state.time?.speed ?? 1) >= 4) return;
    const task = c.task;
    if (!task || task.phase !== 'perform' || !Number.isFinite(task.duration)) return;
    if (task.duration - task.elapsed > 3) return;
    const already = conv.lingered[c.id] ?? 0;
    const maxLinger = Math.min(8, TALK_RULES.lingerMaxMinutes);
    if (already >= maxLinger) return;
    if (isBedtime(c.profile, hour)) return;
    const act = ACTIVITIES[task.activity];
    if (!c.isChild && !c.retired && isWorkHours(hour) && !task.onBreak && act?.kind !== 'work') return;
    if ((c.needs?.hunger ?? 100) < (c.profile?.thresholds?.hunger ?? 35) + 5) return;
    if ((c.needs?.energy ?? 100) < (c.profile?.thresholds?.energy ?? 22) + 5) return;
    const add = Math.min(3, maxLinger - already);
    task.duration += add;
    conv.lingered[c.id] = already + add;
  }

  checkHurry(members, hour) {
    for (let i = 0; i < members.length; i++) {
      const c = members[i];
      const other = members[i === 0 ? 1 : 0];
      if ((c.needs?.hunger ?? 100) < (c.profile?.thresholds?.hunger ?? 35) + 2) return { who: c, other, reason: 'hungry' };
      const taskSoon = !c.task || !Number.isFinite(c.task.duration) || (c.task.duration - c.task.elapsed <= 8);
      if (taskSoon && isBedtime(c.profile, hour)) return { who: c, other, reason: 'bed' };
      if (taskSoon && !c.isChild && !c.retired && isWorkHours(hour) && c.task && !c.task.onBreak && ACTIVITIES[c.task.activity]?.kind !== 'work') {
        return { who: c, other, reason: 'work' };
      }
    }
    return null;
  }

  clearTalkGesture(conv) {
    if (!conv.gesturedId) return;
    const c = this.world.getCharacter(conv.gesturedId);
    if (c && c.gesture === conv.gesturedKey) c.gesture = null;
    conv.gesturedId = null;
    conv.gesturedKey = null;
  }

  finish(conv, natural) {
    const idx = this.active.indexOf(conv);
    if (idx >= 0) this.active.splice(idx, 1);
    this.clearTalkGesture(conv);
    this.releaseTurns(conv.turns, 0);

    const now = this.state.totalMinutes;
    const members = conv.members.map((id) => this.world.getCharacter(id)).filter(Boolean);
    for (const c of members) {
      c._inTalk = false;
      this.charCooldown.set(c.id, now + TALK_RULES.charCooldownMinutes);
    }

    const [a, b] = members;
    if (a && b) {
      const pk = pairKey(a.id, b.id);
      if (conv.kind === 'pass') this.passCooldown.set(pk, now + TALK_RULES.passCooldownMinutes);
      else this.pairCooldown.set(pk, now + TALK_RULES.pairCooldownMinutes);
      if (conv.spoken.length >= 2 && conv.kind !== 'pass') {
        recordPairTopic(this.state, pk, conv.topicId);
      }
    }

    const okClose = natural && conv.spoken.length >= 2;
    if (okClose) {
      this.stats.naturalClosed++;
      if (a && b) this.applyEffects(conv, a, b);
    } else {
      this.stats.interrupted++;
    }

    this.syncCardView(conv, false);

    if (conv.spoken.length >= 1) {
      this.log.push({
        day: conv.startedDay,
        hour: conv.startedHour,
        minute: conv.startedMinute,
        place: conv.place,
        weather: conv.weather,
        kind: conv.kind,
        topicId: conv.topicId,
        family: conv.family,
        natural: okClose,
        members: conv.memberMeta,
        lines: conv.spoken,
      });
      if (this.log.length > MAX_LOG) this.log.splice(0, this.log.length - MAX_LOG);
    }

    this.events.emit('talk:ended', { conv, natural: okClose });
  }

  /** Bölüm 4: Küçük ve gerçek etkiler (var olan ilişki, keyif ve anı sistemleriyle). */
  applyEffects(conv, a, b) {
    if (!a || !b) return;
    let rel = TALK_RULES.effectRelWarm;
    let fun = TALK_RULES.effectFunWarm;
    if (conv.kind === 'pass') {
      rel = TALK_RULES.effectRelPass;
      fun = 0.08;
    } else if (conv.tone === 'confide') {
      rel = TALK_RULES.effectRelConfide;
      fun = TALK_RULES.effectFunConfide;
    } else if (conv.news) {
      rel = TALK_RULES.effectRelNews;
      fun = 0.15;
    }
    this.relationships?.add(a, b, rel);
    a.needs.fun = clamp(a.needs.fun + fun, 0, 100);
    b.needs.fun = clamp(b.needs.fun + fun, 0, 100);

    // Unutulmaz sohbet (barışma, büyük haber, açılma, doğum): arada bir anı olur (kasaba genelinde seyrek)
    const now = this.state.totalMinutes ?? 0;
    const specialMemory = conv.memorable && (
      conv.topicId === 'bond_old_quarrel'
      || conv.topicId === 'bond_love'
      || conv.topicId === 'self_birth'
      || conv.topicId === 'self_marriage'
      || conv.topicId === 'town_fire'
      || conv.topicId === 'town_raid'
      || (conv.tone === 'confide' && ((a.mood?.net ?? 0) <= -5 || (b.mood?.net ?? 0) <= -5))
    );
    if (specialMemory && conv.spoken.length >= 3 && conv.kind !== 'pass' && now - this.lastMemoryAt >= TALK_RULES.memoryTownCooldownMinutes) {
      const pk = pairKey(a.id, b.id);
      if (!pairHadTalkMemory(this.state, pk)) {
        recordTalkMemory(this.state, pk);
        this.lastMemoryAt = now;
        const textA = conv.tone === 'confide'
          ? `${b.name} ile içini döküp dertleşti`
          : conv.topicId === 'bond_old_quarrel'
            ? `${b.name} ile eski kırgınlığı konuşup tatlıya bağladı`
            : conv.topicId === 'bond_love'
              ? `${b.name} ile gönülden bir sohbet etti`
              : `${b.name} ile unutulmaz bir sohbet etti`;
        const textB = conv.tone === 'confide'
          ? `${a.name} dertleşirken onu can kulağıyla dinledi`
          : conv.topicId === 'bond_old_quarrel'
            ? `${a.name} ile eski kırgınlığı konuşup tatlıya bağladı`
            : conv.topicId === 'bond_love'
              ? `${a.name} ile gönülden bir sohbet etti`
              : `${a.name} ile unutulmaz bir sohbet etti`;
        addMemory(this.state, a, textA, 'chat', { kind: 'life', fond: true, whoId: b.id });
        addMemory(this.state, b, textB, 'chat', { kind: 'life', fond: true, whoId: a.id });
        this.stats.memories++;
      }
    }
  }

  dropCharacter(id) {
    for (const conv of [...this.active]) {
      if (conv.members.includes(id)) this.finish(conv, conv.spoken.length >= 2);
    }
    this.recentByChar.delete(id);
  }

  // ---------------------------------------------------------------------------
  // Yeni sohbet başlatma (bütçe duyarlı!)
  // ---------------------------------------------------------------------------

  maxConcurrent() {
    const w = this.game?.renderer?.width ?? 1280;
    return w < 700 ? TALK_RULES.maxActiveNarrow : TALK_RULES.maxActiveWide;
  }

  selectedId() {
    return this.game?.scenes?.current?.selectedId ?? null;
  }

  /** Belirli hızda ve söz sayısında sohbetin karşılık bulması için gereken oyun dakikası. */
  neededMinutes(speed, turns = 2, kind = 'social') {
    const spd = speed >= 4 ? 4 : speed >= 2 ? 2 : 1;
    const durTable = kind === 'pass' ? TALK_RULES.passTurnSecondsBySpeed : TALK_RULES.turnSecondsBySpeed;
    const dur = durTable[spd] ?? 2.4;
    const gap = TALK_RULES.gapSecondsBySpeed[spd] ?? 0.2;
    const minPerSec = 4 * spd; // 1x'te 1 oyun saati = 15 gerçek sn -> 4 oyun dk/sn
    // En az `turns` sözün söylenip kısa süre ekranda kalması için gereken süre
    const secs = (turns - 1) * (dur + gap) + dur * 0.45;
    return Math.ceil(secs * minPerSec) + 2;
  }

  /** Bütçe duyarlı sohbet seçimi:
   * - Ekranda aynı anda en çok maxConcurrent sohbet yürür (her birinde tek kişi konuştuğu için cevap bütçeden düşmez!).
   * - Seçili sakin uygunsa her zaman önceliklidir.
   */
  tryStartConversations(tick) {
    const limit = this.maxConcurrent();
    const selId = this.selectedId();
    const selBusy = selId !== null && this.active.some((x) => x.members.includes(selId));
    if (this.active.length >= limit && (selId === null || selBusy)) return;

    const now = this.state.totalMinutes;
    const hour = tick.hour ?? this.state.time.hour;
    const speed = this.state.time?.speed ?? 1;
    const canJoin = (c) => {
      if (!c || c._inTalk || c.speech) return false;
      if (isCharacterSilenced(this.state, c)) return false;
      if ((this.charCooldown.get(c.id) ?? -1) > now && c.id !== selId) return false;
      return true;
    };
    // Hıza ve söz sayısına göre gereken süreyi hesapla; yetmiyorsa sohbeti hiç açma (4x'te görev uzatılmaz!)
    const hasTimeForChat = (c, turns = 2, kind = 'social') => {
      const need = this.neededMinutes(speed, turns, kind);
      const t = c.task;
      const needBuf = speed >= 4 ? 8 : 3;
      if ((c.needs?.hunger ?? 100) < (c.profile?.thresholds?.hunger ?? 35) + needBuf) return false;
      if ((c.needs?.energy ?? 100) < (c.profile?.thresholds?.energy ?? 22) + needBuf) return false;
      const endHour = (hour + need / 60) % 24;
      if (speed >= 4 && (isBedtime(c.profile, hour) || isBedtime(c.profile, endHour))) return false;
      if (!t || t.phase !== 'perform' || !Number.isFinite(t.duration)) return true;
      const rem = t.duration - t.elapsed;
      if (rem >= need) return true;
      // 4x'te görev uzatılmaz: kalan süre yetmiyorsa hiç açma
      if (speed >= 4) return false;
      // 1x/2x'te en çok 7 dk oyalanma payı: iş / uyku / acil ihtiyaç aksamadan oyalanabiliyorsa izin ver
      if (rem < Math.max(6, need - 7)) return false;
      if (isBedtime(c.profile, hour) || isBedtime(c.profile, endHour)) return false;
      const act = ACTIVITIES[t.activity];
      if (!c.isChild && !c.retired && isWorkHours(hour) && !t.onBreak && act?.kind !== 'work') return false;
      if ((c.needs?.hunger ?? 100) < (c.profile?.thresholds?.hunger ?? 35) + 6) return false;
      if ((c.needs?.energy ?? 100) < (c.profile?.thresholds?.energy ?? 22) + 6) return false;
      return true;
    };

    const candidates = [];

    // 1) Sosyal gruplar (han, çeşme, çardak, kamp ateşi, dost buluşması, kulüp, çay bahçesi...)
    const groups = this.relationships?.groups ?? [];
    for (const group of groups) {
      if (group.kind === 'festival') continue;
      if (group.kind === 'work') {
        this.workStep++;
        if (this.workStep % TALK_RULES.workChatChanceStep !== 0) continue;
      }
      const eligible = group.members.filter((c) => canJoin(c) && hasTimeForChat(c, 2, group.kind === 'work' ? 'work' : 'social'));
      if (eligible.length < 2) continue;
      eligible.sort((x, y) => (y.id === selId) - (x.id === selId) || x.id - y.id);
      const rLimit = group.kind === 'work' ? TALK_RULES.nearPixels : TALK_RULES.nearPixels * 1.45;
      const usedInGroup = new Set();
      for (let i = 0; i < eligible.length; i++) {
        const a = eligible[i];
        if (usedInGroup.has(a.id)) continue;
        let b = null;
        let bestD = Infinity;
        for (let j = i + 1; j < eligible.length; j++) {
          const o = eligible[j];
          if (usedInGroup.has(o.id)) continue;
          const d = Math.hypot(o.x - a.x, o.y - a.y);
          if (d <= rLimit && d < bestD && (this.pairCooldown.get(pairKey(a.id, o.id)) ?? -1) <= now) {
            bestD = d;
            b = o;
          }
        }
        if (!b) continue;
        usedInGroup.add(a.id);
        usedInGroup.add(b.id);
        let third = null;
        // Üçüncü kişi yalnızca söz hakkı olacaksa eklenir: 4x'te, düşük ruh hâlinde ve 3 sözlük vakit yoksa hiç eklenmez
        const canThreeWay = speed < 4
          && group.kind !== 'work'
          && !isLowMood(a) && !isLowMood(b)
          && hasTimeForChat(a, 3, 'social')
          && hasTimeForChat(b, 3, 'social');
        if (canThreeWay && eligible.length - usedInGroup.size >= 1) {
          third = eligible.find((o) =>
            !usedInGroup.has(o.id)
            && !isLowMood(o)
            && hasTimeForChat(o, 3, 'social')
            && Math.hypot(o.x - a.x, o.y - a.y) <= TALK_RULES.nearPixels
          ) ?? null;
          if (third) usedInGroup.add(third.id);
        }
        const place = this.placeNameOf(a, group);
        const prio = (a.id === selId || b.id === selId || third?.id === selId ? 100 : 0) + (group.kind === 'chat' ? 35 : 10);
        candidates.push({ a, b, third, kind: group.kind === 'work' ? 'work' : 'social', place, prio });
        if (group.kind === 'work') break;
      }
    }

    // 2) Bank, iş arası (onBreak), Pazar kuyruğu, ağaç gölgesi, oyun alanı: yakın duranlar
    const resters = [];
    for (const c of this.world.characters) {
      if (!canJoin(c) || !hasTimeForChat(c, 2, 'rest')) continue;
      const t = c.task;
      if (!t || t.phase !== 'perform') continue;
      if (REST_VENUES.has(t.activity) || t.onBreak) resters.push(c);
    }
    for (let i = 0; i < resters.length; i++) {
      const a = resters[i];
      for (let j = i + 1; j < resters.length; j++) {
        const b = resters[j];
        if (Math.hypot(a.x - b.x, a.y - b.y) > TALK_RULES.nearPixels) continue;
        if ((this.pairCooldown.get(pairKey(a.id, b.id)) ?? -1) > now) continue;
        const place = a.task?.onBreak || b.task?.onBreak ? 'İş Arası' : (PLACE_NAMES[a.task?.activity] ?? 'Kasaba');
        const prio = (a.id === selId || b.id === selId ? 100 : 0) + 20;
        candidates.push({ a, b, third: null, kind: 'rest', place, prio });
        break;
      }
    }

    // 3) Yolda karşılaşma (en çok 2 söz; yürürken; kapı eşiğine varmadan karşılık yetişsin)
    if (candidates.length < limit) {
      const minWaypoints = speed >= 4 ? 9 : speed >= 2 ? 5 : 3;
      const walkers = [];
      for (const c of this.world.characters) {
        if (!canJoin(c)) continue;
        if (c.task?.phase !== 'travel') continue;
        if (c.task?.activity === 'sleep') continue;
        if ((c.waypoints?.length ?? 0) >= minWaypoints) walkers.push(c);
      }
      for (let i = 0; i < walkers.length; i++) {
        const a = walkers[i];
        for (let j = i + 1; j < walkers.length; j++) {
          const b = walkers[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          if (dx * dx + dy * dy > TALK_RULES.passPixels * TALK_RULES.passPixels) continue;
          if ((this.passCooldown.get(pairKey(a.id, b.id)) ?? -1) > now) continue;
          const prio = (a.id === selId || b.id === selId ? 100 : 0) + 5;
          candidates.push({ a, b, third: null, kind: 'pass', place: 'Yol Üstü', prio });
          break;
        }
      }
    }

    candidates.sort((x, y) => y.prio - x.prio || x.a.id - y.a.id);

    const picked = new Set();
    for (const cand of candidates) {
      const isSelected = selId !== null && (cand.a.id === selId || cand.b.id === selId || cand.third?.id === selId);
      if (this.active.length >= limit && !isSelected) break;
      if (picked.has(cand.a.id) || picked.has(cand.b.id) || (cand.third && picked.has(cand.third.id))) continue;
      const started = this.startConversation(cand.a, cand.b, { kind: cand.kind, third: cand.third, place: cand.place });
      if (started) {
        picked.add(cand.a.id);
        picked.add(cand.b.id);
        if (cand.third) picked.add(cand.third.id);
      }
    }
  }

  placeNameOf(c, group) {
    if (group?.buildingId) {
      const b = this.world.getBuilding(group.buildingId);
      if (b?.name) return b.name;
    }
    if (c.task?.activity === 'meetup') return 'Dost Buluşması';
    return PLACE_NAMES[group?.activity ?? c.task?.activity] ?? 'Kasaba';
  }

  /** Sohbeti başlatır (testler de doğrudan çağırabilir). */
  startConversation(a, b, { kind = 'social', third = null, place = null, onlyTopicId = null, ignoreHistory = false } = {}) {
    if (!a || !b || a === b) return null;
    if (isTownTalkSilenced(this.state) || isCharacterSilenced(this.state, a) || isCharacterSilenced(this.state, b)) return null;
    const speed = this.state.time?.speed ?? 1;
    const plan = buildConversation(this.state, this.world, a, b, {
      kind,
      speed,
      third,
      salt: this.salt++,
      onlyTopicId,
      ignoreHistory,
    });
    if (!plan || !plan.turns?.length) return null;

    const members = [plan.speakerId, plan.listenerId, ...(plan.thirdId ? [plan.thirdId] : [])];
    const memberObjs = members.map((id) => this.world.getCharacter(id)).filter(Boolean);
    if (memberObjs.length < 2) return null;

    // Planlanan tüm sözleri ayırt: paralel sohbetler aynı cümleyi seçemesin
    for (const t of plan.turns) {
      reserveLine(this.state, t.text);
      t.reserved = true;
    }

    // Günlük konu/aile/haber doygunluğu (yolda selamlaşma hariç)
    if (kind !== 'pass') {
      recordTalkStart(this.state, {
        topicId: plan.topicId,
        family: plan.family,
        speakerId: plan.speakerId,
        listenerId: plan.listenerId,
        newsId: plan.news?.id ?? null,
      });
    }

    const score = this.relationships ? Math.round(this.relationships.get(memberObjs[0], memberObjs[1])) : 0;
    const conv = {
      id: this.nextConvId++,
      kind,
      place: place ?? this.placeNameOf(memberObjs[0], null),
      weather: weatherBucket(this.state),
      members,
      memberMeta: memberObjs.map((c) => ({
        id: c.id,
        name: c.name,
        traits: [...(c.traits ?? [])],
        quirk: c.quirk ?? null,
        feel: c.mood?.feel ?? 'Dengeli',
        stage: c.lifeStage ?? (c.isChild ? 'child' : 'adult'),
        rel: score,
      })),
      topicId: plan.topicId,
      family: plan.family,
      tone: plan.tone,
      memorable: plan.memorable,
      news: plan.news,
      learnedBy: plan.learnedBy,
      turns: plan.turns,
      index: 0,
      stage: 'gap',
      timer: 0, // ilk söz hemen başlasın
      currentWho: null,
      gesturedId: null,
      gesturedKey: null,
      spoken: [],
      lingered: {},
      startedAt: this.state.totalMinutes,
      startedDay: this.state.time.day,
      startedHour: this.state.time.hour,
      startedMinute: this.state.time.minute,
    };

    for (const c of memberObjs) c._inTalk = true;
    this.active.push(conv);
    this.stats.started++;
    if (kind === 'pass') this.stats.passStarted++;
    if (plan.thirdId) this.stats.threeWay++;
    this.events.emit('talk:started', { conv });
    return conv;
  }

  // ---------------------------------------------------------------------------
  // Arayüz & çizim yardımcıları (Bölüm 4)
  // ---------------------------------------------------------------------------

  syncCardView(conv, active) {
    const lines = conv.spoken.slice(-TALK_RULES.cardMaxLines);
    if (!lines.length) return;
    for (const id of conv.members) {
      const others = conv.members.filter((x) => x !== id).map((x) => this.world.getCharacter(x)).filter(Boolean);
      this.recentByChar.set(id, {
        convId: conv.id,
        partnerId: others[0]?.id ?? null,
        partnerName: others[0]?.name ?? '',
        thirdName: others[1]?.name ?? null,
        topicId: conv.topicId,
        active,
        holdLeft: active ? TALK_RULES.cardHoldSeconds : TALK_RULES.cardHoldSeconds,
        lines: lines.map((l) => ({ ...l })),
        version: conv.spoken.length * 2 + (active ? 1 : 0),
      });
    }
  }

  /** Sakin Kartı Özet bölümü için canlı ya da az önce bitmiş sohbet görünümü (yoksa null). */
  cardView(characterId) {
    return this.recentByChar.get(characterId) ?? null;
  }

  /** Bu sakinin şu an aktif sohbeti var mı? */
  activeFor(characterId) {
    return this.active.find((conv) => conv.members.includes(characterId)) ?? null;
  }

  /** Seçili sakinin şu an konuştuğu kişilerin kimlikleri (BubbleLayout önceliği için). */
  partnersOf(characterId) {
    const conv = this.activeFor(characterId);
    return conv ? conv.members.filter((id) => id !== characterId) : [];
  }

  metrics() {
    return {
      ...this.stats,
      active: this.active.length,
      logged: this.log.length,
      newsCount: this.state.talk?.news?.length ?? 0,
    };
  }
}
