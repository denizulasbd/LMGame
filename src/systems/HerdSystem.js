// (35.2) Yem: yem isteyen üretim yapısı (Tavuk Kümesi; data/buildings.js -> production.feed) ürün birimi başına kilerden yem yer.
// Yem yoksa o birim üretilmez (tavuk o saat yumurtlamadı). Kasabanın besin değeri nüfus × FEED.guardPerCapita'nın altındaysa
// (kiler kıt) yiyecek değeri olan yem verilmez. Kesirli yem building.feedCredit'te birikir, durum building.feedShort'a yazılır
// ('none' kilerde yem yok, 'guard' kiler kıt, null tok); ikisi de kayda girmez. Saf hesap ./Herds.js. Rastgelelik yok.
// BehaviorSystem üretim adımında çağırır: whole = herds.feed(building, whole).
import { feedPlan, feedGuardOk, effectiveFeedPer } from './Herds.js';
import { foodSupply } from './TownStatus.js';
import { getSeason } from '../data/seasons.js';
import { HERD_TEXT } from '../data/herds.js';

export class HerdSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   * @param {{ economy: import('./EconomySystem.js').EconomySystem }} services
   */
  constructor(game, world, { economy }) {
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    this.economy = economy;
    this.meatNoticedYear = null; // (35.7) sonbaharın ilk et bildirimi (yılda bir; kayda girmez)
  }

  /** Kiler güvencesi şu an sağlanıyor mu. */
  guardOk() {
    return feedGuardOk(foodSupply(this.state), this.state.characters.length);
  }

  /**
   * units ürün birimini besler; beslenen birim sayısını döndürür (yem istemeyen yapıda units).
   * @param {import('../entities/Building.js').Building} building
   */
  feed(building, units) {
    const feed = building.definition.production?.feed;
    if (!feed || units <= 0) return units;
    const guard = this.guardOk();
    const per = effectiveFeedPer(feed, getSeason(this.state.time.day).key);
    const effective = per === feed.per ? feed : { ...feed, per };
    const plan = feedPlan(this.state.resources, effective, units, guard, building.feedCredit ?? 0);
    if (Object.keys(plan.spend).length && !this.economy.spend(plan.spend)) return 0;
    building.feedCredit = plan.credit;
    building.feedShort = plan.fed >= units ? null : plan.blocked ? 'guard' : 'none';
    return plan.fed;
  }

  /** (35.7) Sonbaharın ilk etinde yılda bir kez bildirim + günlük olayı (sayaç kayda girmez). */
  noteMeat(added, building = null) {
    if (added <= 0) return false;
    const year = getSeason(this.state.time.day).year;
    if (this.meatNoticedYear === year) return false;
    this.meatNoticedYear = year;
    this.events.emit('herd:autumnMeat', { year, amount: added, building });
    this.events.emit('toast', { text: HERD_TEXT.autumnMeatFirst, tone: 'info', icon: 'meat' });
    return true;
  }

  destroy() {}
}
