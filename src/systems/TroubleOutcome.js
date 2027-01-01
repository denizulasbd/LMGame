// (57.1) Seçim o kişinin hayatını değiştirir; her değişiklik oyunun kendi sistemlerinden geçer (taşınma, iş, çıraklık, sevgililik, dostluk,
// evcil hayvan, kese). Ardından karar 57'nin listesine yazılır: aynı gün anı, birkaç günlük iz, sohbet ve 4-8 gün sonraki dönüş.
import { TROUBLE as R } from '../data/troubles.js';
import { homeFor, moversOf, pathOf, helperFor, jobFor, petKindOf, petNameFor } from './Troubles.js';
import { dueDay } from './Echoes.js';
import { addCoins, payCoins } from './Citizens.js';

export class TroubleOutcome {
  /** @param {{ relationships, family, behavior, apprenticeship, animals, echoes: () => object }} services */
  constructor(game, world, services) {
    this.state = game.state;
    this.world = world;
    Object.assign(this, services);
    this.log = []; // yapılan değişiklikler (ölçüm; kaydedilmez)
  }

  note(text) {
    this.log.push({ day: this.state.time.day, text });
  }

  bond(a, b, amount) {
    if (a && b && amount) this.relationships.add(a, b, amount);
  }

  relocate(people, home) {
    if (!home) return;
    for (const c of people) {
      this.family.relocate(c, home);
      this.note(`${c.name} yeni eve taşındı`);
    }
  }

  hire(c, other = null) {
    const job = jobFor(this.state, c);
    if (job && this.behavior.pinWorker(job.id, c.id) !== false) this.note(`${c.name} yeni işe girdi`);
    if (other) this.bond(c, other, 12);
  }

  enroll(c, building) {
    if (c && building && this.apprenticeship.enroll(c, building, { byPlayer: true })) this.note(`${c.name} çırak oldu`);
  }

  adopt(c, pet) {
    const name = pet ?? petNameFor(this.state, c.id);
    if (this.animals.adopt(petKindOf(c.id), name, c)) this.note(`${name} kasabaya katıldı`);
    return name;
  }

  /** Seçimin gerçek sonucu. Döner: anın yeri (yoksa null). */
  apply(cur, option, { who, who2 }) {
    const { state } = this;
    const bad = Boolean(option.bad);
    let w2 = who2;
    let pet = cur.pet ?? null;
    switch (`${cur.k}.${option.id}`) {
      case 'shy.tell':
        if (bad) this.bond(who, who2, 4);
        else if (this.relationships.pair(who, who2)) this.note(`${who.name} ile ${who2.name} sevgili oldu`);
        break;
      case 'shy.table': this.bond(who, who2, bad ? 2 : 12); break;
      case 'shy.time': this.bond(who, who2, 3); break;
      case 'night.quiet': this.bond(who, who2, bad ? -4 : 4); break;
      case 'night.move': this.relocate([who], homeFor(state, state.buildings.find((b) => b.id === who.homeId), 1, [who2?.homeId])); break;
      case 'night.walk': this.bond(who, who2, 3); break;
      case 'tired.help': {
        const help = helperFor(state, who);
        if (help) { w2 = help.youth; this.enroll(help.youth, help.building); }
        break;
      }
      case 'lonely.host': this.bond(who, who2, bad ? 10 : 18); break;
      case 'lonely.work': this.hire(who, who2); break;
      case 'lonely.bench': this.bond(who, who2, 8); break;
      case 'path.own': this.enroll(who, pathOf(state, who)?.own); this.bond(who, who2, bad ? -4 : 3); break;
      case 'path.family': this.enroll(who, pathOf(state, who)?.family); this.bond(who, who2, 5); break;
      case 'crowded.move': {
        const movers = moversOf(state, who);
        this.relocate(movers, homeFor(state, state.buildings.find((b) => b.id === who.homeId), movers.length));
        break;
      }
      case 'pup.keep':
      case 'pup.town': pet = this.adopt(who, pet); break;
      case 'purse.tell': {
        const amount = Math.max(0, Math.min(R.loan, (who2?.coins ?? 0) - R.poor));
        if (amount && payCoins(who2, amount) !== false) { addCoins(who, amount); this.note(`${who2.name}, ${who.name} için ${amount} akçe verdi`); }
        this.bond(who, who2, bad ? 3 : 8);
        break;
      }
      case 'purse.job':
        addCoins(who, R.wage);
        if (!who.workplaceId && !who.retired) this.hire(who); // emekliye akşam işi kalıcı iş olmaz
        this.note(`${who.name} kesesini doldurdu`);
        break;
      case 'purse.loan': addCoins(who, R.loan); this.note(`${who.name} kasadan borç aldı`); break;
      case 'soup.a':
      case 'soup.b': this.bond(who, who2, bad ? -4 : 3); break;
      case 'soup.both': this.bond(who, who2, bad ? 3 : 10); break;
      default: break;
    }
    const day = state.time.day;
    const echo = { k: cur.k, o: option.id, d: day, u: dueDay(cur.k, option.id, day), w: who.id, n: [who.name, w2?.name ?? null, pet] };
    if (w2) echo.w2 = w2.id;
    if (bad) echo.z = 1;
    const scene = this.echoes().keep(echo);
    return scene ? { x: scene.x, y: scene.y } : null;
  }

  /** Sakin kendi çözdü: küçük, kendiliğinden bir adım (ceza yok). */
  selfApply(cur, { who, who2 }) {
    if (!who) return;
    if (cur.k === 'shy') this.bond(who, who2, 4);
    else if (cur.k === 'pup') this.adopt(who, cur.pet);
    else if (cur.k === 'purse') addCoins(who, R.wage);
    else if (cur.k === 'soup') this.bond(who, who2, 5);
    else if (cur.k === 'lonely') this.bond(who, who2, 5);
  }
}
