// (47.0) Suçun Yankısı: olay dinler, zar çekmez. Adalet Sarayı olsun olmasın çalışır. Sayılar ve metinler data/crimeEcho.js'te,
// saf hesaplar ./CrimeEcho.js'te. Yeni kayıt alanı: davada isteğe bağlı `suspectId` (kurbanın kuşkulandığı kişi) ve haberde `caseId`.
//   'crime:recorded'  : haber doğar; faili meçhulse güven azalır, kurbanın canı sıkılır ve arası kötü birinden kuşkulanır
//   'gossip:shared'   : duyan tedirgin olur (faili meçhul) ya da suçluya mesafe koyar (yakalandı)
//   'gossip:spread'   : faili meçhul haber kasabaya yayılınca güven biraz daha erir
//   'court:revealed'  : aslı ortaya çıktı: kuşku düzelir, tedirginlik dağılır, güven toparlar
//   'crime:unease'    : (yayınlar) yetişkinlerin townShare'i tedirgin: günlük satırı ve hikâye kartı
import { CRIME_ECHO as E, CRIME_ECHO_TEXT as T } from '../data/crimeEcho.js';
import { engineOn } from './Engines.js';
import { caseText, fill } from './Justice.js';
import { crimeWeight, fearLevel, uneasyHours, suspectOf, uneasyPeople, crimeStory, echoHint } from './CrimeEcho.js';
import { addMemory } from './MemorySystem.js';
import { removeMoodlet } from './Moodlets.js';
import { ablative } from '../utils/turkish.js';

export class CrimeEchoSystem {
  constructor(game, world, { social, moodlets, trust, relationships }) {
    this.game = game;
    this.events = game.events;
    this.world = world;
    this.social = social;
    this.moodlets = moodlets;
    this.trust = trust;
    this.relationships = relationships;
    this.townDay = 0; // tedirginlik haberinin son günü (kaydedilmez)
    const sub = (name, fn) => game.events.on(name, (p) => engineOn('justice') && fn(p ?? {}));
    this.unsubscribers = [
      sub('crime:recorded', ({ kase }) => this.onCrime(kase)),
      sub('gossip:shared', ({ listener, news }) => news.kind === 'crime' && this.onHeard(listener, news)),
      sub('gossip:spread', ({ news }) => this.onSpread(news)),
      sub('court:revealed', ({ kase }) => this.onSolved(kase)),
    ];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  get state() {
    return this.game.state;
  }

  caseOf(id) {
    const j = this.state.justice;
    return j?.cases.find((k) => k.id === id) ?? j?.log.find((k) => k.id === id) ?? null;
  }

  onCrime(k) {
    const s = this.state;
    const victim = Number.isInteger(k.victimId) ? this.world.getCharacter(k.victimId) : null;
    const knowers = this.knowers(k, victim);
    const text = caseText(k, k.unsolved ? 'journalUnsolved' : 'journalCaught').split(';')[0];
    const news = this.social.createNews('crime', text, crimeStory(k), k.unsolved ? 'whisper' : 'shield', knowers, victim && k.unsolved ? { [victim.id]: T.victimStory } : {});
    news.caseId = k.id;
    if (!k.unsolved) return;
    this.trust.adjust(E.trust.unsolved * crimeWeight(k), 'crimeUnsolved');
    if (victim) {
      this.moodlets.apply(victim, 'robbed', { reason: 'robbed', hours: E.robbedHours });
      const who = suspectOf(s, victim);
      if (who) {
        k.suspectId = who.id;
        this.relationships.add(victim, who, E.suspect.relation);
        addMemory(s, victim, fill(T.suspect, { who: who.name }), 'whisper', { kind: 'life', fond: false, whoId: who.id });
      }
    }
    for (const c of knowers) if (c !== victim) this.worry(c);
    this.checkTown();
  }

  /** Haberi ilk bilenler: kurban, tanık, suçun işlendiği yapının çalışanları; hiçbiri yoksa kasabanın en yaşlısı. */
  knowers(k, victim) {
    const s = this.state;
    const out = new Set([victim, Number.isInteger(k.witnessId) ? this.world.getCharacter(k.witnessId) : null]);
    const b = Number.isInteger(k.buildingId) ? this.world.getBuilding(k.buildingId) : null;
    for (const id of b?.workerIds ?? []) out.add(this.world.getCharacter(id));
    out.delete(null);
    out.delete(undefined);
    if (k.unsolved) for (const c of [...out]) if (c.id === k.offenderId) out.delete(c);
    if (!out.size) {
      const adults = s.characters.filter((c) => !c.role && !c.isChild && !c.away && c.id !== k.offenderId);
      adults.sort((a, b2) => (b2.ageInDays ?? 0) - (a.ageInDays ?? 0) || a.id - b2.id);
      if (adults[0]) out.add(adults[0]);
    }
    return [...out];
  }

  onHeard(c, news) {
    const k = this.caseOf(news.caseId);
    if (!k || c.id === k.offenderId) return;
    if (k.unsolved && !k.revealed) {
      this.worry(c);
      this.checkTown();
      return;
    }
    const offender = this.world.getCharacter(k.offenderId);
    if (offender && !c.isChild && c.id !== k.victimId && c.id !== offender.partnerId) this.relationships.add(c, offender, E.shunRelation);
  }

  worry(c) {
    const hours = uneasyHours(this.state, c);
    if (hours) this.moodlets.apply(c, 'uneasy', { reason: 'uneasy', hours, tier: fearLevel(this.state) >= E.waveAt ? 'major' : 'minor' });
  }

  onSpread(news) {
    const k = news.kind === 'crime' ? this.caseOf(news.caseId) : null;
    if (k?.unsolved && !k.revealed) this.trust.adjust(E.trust.spread * crimeWeight(k), 'crimeSpread');
  }

  /** Dosya aydınlandı: yanlış kuşku düzelir, kaygılananlar ferahlar. */
  onSolved(k) {
    if (!k) return;
    const s = this.state;
    this.trust.adjust(E.trust.solved * crimeWeight(k), 'crimeSolved');
    const victim = this.world.getCharacter(k.victimId);
    const suspect = this.world.getCharacter(k.suspectId);
    if (victim) {
      removeMoodlet(victim, 'robbed');
      if (suspect && suspect.id !== k.offenderId) {
        this.relationships.add(victim, suspect, E.suspect.apology);
        addMemory(s, victim, fill(T.apology, { ablWho: ablative(suspect.name) }), 'handshake', { kind: 'life', fond: true, whoId: suspect.id });
      } else addMemory(s, victim, T.relief, 'scales', { kind: 'life', fond: true });
    }
    if (fearLevel(s) >= E.uneasyAt) return;
    for (const c of s.characters) removeMoodlet(c, 'uneasy');
  }

  /** Yetişkinlerin townShare'i tedirginse kasaba haberi (windowDays günde en çok bir kez). */
  checkTown() {
    const s = this.state;
    if (this.townDay && s.time.day - this.townDay < E.windowDays) return;
    const adults = s.characters.filter((c) => !c.role && !c.isChild).length;
    const n = uneasyPeople(s).length;
    if (!adults || n < Math.max(2, Math.ceil(adults * E.townShare))) return;
    this.townDay = s.time.day;
    this.events.emit('journal:added', s.addJournal(fill(T.town, { n }), 'whisper'));
    this.events.emit('crime:unease', { count: n, text: fill(T.card, { n, hint: echoHint(s) }) });
  }
}
