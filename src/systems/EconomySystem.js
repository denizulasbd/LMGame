// Kasabanın ortak kaynak bankası: Odun, Taş, Yiyecek ve (10. aşama) işlenmiş mallar Yün, Demir, Ekmek.
//   - Depo kapasitesi = temel kapasite + tamamlanmış Kiler'lerin katkısı (her kaynak için ayrı ayrı)
//   - (24. aşama) Ürün Silosu yalnızca tarımsal kaynakların (yiyecek, ekmek, keten, şerbetçiotu) sınırına ekler:
//     state.granaryCapacity; bir kaynağın sınırı Granary.storageLimit(state, kaynak)
//   - Harcama / ekleme tek yerden yapılır ve 'resources:changed' olayı yayınlanır
//     (HUD +5 / -10 vurgularını bu olaydan çizer)
//   - Depo dolunca ya da kasabanın yiyeceği (ekmek dahil) bitince bir kez bildirim gösterilir
//   - Yiyecek değeri: ekmek 2,5 yiyecek sayılır. Öğünler consumeFood ile ödenir: önce kesilmiş ekmekten
//     artan pay (state.pantry.credit), sonra (35.1) sakinin en az yediği besin grubundan, grup içinde önce ekmek,
//     sonra ham yiyecek (Diet.planMeal); handaki aşçı ise önce ham yiyecek kullanır.
//     Bir ekmek dilimlenince artan yiyecek değeri pay olarak saklanır, hiçbir şey kaybolmaz.
//   - Üretim yapıları produce() ile ekler: işlenmiş malların toplam üretimi state.stats.goods'a yazılır,
//     kasabanın ilk yünü / demiri / ekmeği için 'goods:firstProduced' { resource, building } yayınlanır
import { RESOURCES, BASE_STORAGE_CAPACITY, sourceHint, formatRefundOverflow } from '../data/resources.js';
import { BUILDINGS } from '../data/buildings.js';
import { foodSupply } from './TownStatus.js';
import { planMeal, mealOrder, foodGroupOf, deferredFoods } from './Diet.js';
import { DEFAULT_FOOD_GROUP } from '../data/diet.js';
import { civicStorageBonus } from './CivicSystem.js';
import { storageLimit, isAgricultural } from './Granary.js';
import { woodStoreCapacity } from './TownDecor.js';

const FULL_RESET_RATIO = 0.9; // doluluk bu oranın altına inince "depo doldu" uyarısı yeniden verilebilir
const EPSILON = 1e-9;
const HUNGER_WARNING_SUPPLY = 1; // kasabanın toplam yiyecek değeri bunun altına inince uyarı
const HUNGER_RESET_SUPPLY = 6; // ve bunun üstüne çıkınca uyarı yeniden verilebilir

export class EconomySystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   */
  constructor(game, world) {
    this.events = game.events;
    this.state = game.state;
    this.world = world;
    this.fullWarned = new Set();
    this.hungerWarned = false;
    this.creditGroup = DEFAULT_FOOD_GROUP; // (35.8) son dilimlenen gıdanın besin grubu (kayda girmez)
    this.ledger = {}; // (30.6) altın gelir kalemleri { gün: { kaynak: miktar } }; yalnızca son günler, KAYDEDİLMEZ (üst çubuk ipucu)
    this.recalculateCapacity();
  }

  update() {
    this.recalculateCapacity();
  }

  recalculateCapacity() {
    // (11. aşama) Belediyenin Altyapı ve Depo Genişletmesi fermanı her kademede kalıcı +150 ekler
    let capacity = BASE_STORAGE_CAPACITY + civicStorageBonus(this.state);
    let granary = 0;
    for (const b of this.world.buildings) {
      if (!b.functional) continue;
      const def = BUILDINGS[b.type];
      capacity += def.storageBonus ?? 0;
      granary += def.granary?.capacity ?? 0; // (24. aşama) Ürün Silosu
    }
    this.state.storageCapacity = capacity;
    this.state.granaryCapacity = granary;
    this.state.woodStoreCapacity = woodStoreCapacity(this.state); // (31. aşama) Odun Yığını: yalnızca oduna
  }

  /** (24. aşama) Bu kaynağın depo sınırı (tarımsal kaynaklarda silo katkısı dahil; hazine sınırsız). */
  limit(resource) {
    return storageLimit(this.state, resource);
  }

  get capacity() {
    return this.state.storageCapacity;
  }

  amount(resource) {
    return this.state.resources[resource] ?? 0;
  }

  /** Bu kaynak için depoda kalan boş yer. */
  room(resource) {
    if (RESOURCES[resource].treasury) return Infinity;
    return Math.max(0, this.limit(resource) - this.amount(resource));
  }

  canAfford(cost = {}) {
    return Object.entries(cost).every(([r, v]) => this.amount(r) >= v);
  }

  /** Eksik kalan kaynakların adları (bildirim metni için). */
  missing(cost = {}) {
    return Object.entries(cost)
      .filter(([r, v]) => this.amount(r) < v)
      .map(([r]) => RESOURCES[r].name);
  }

  /** (30.1) "Yetersiz kaynak: Taş · Topla aracıyla kayalardan." biçiminde eksik kaynak bildirimi. */
  shortfall(cost = {}) {
    const keys = Object.entries(cost).filter(([r, v]) => this.amount(r) < v).map(([r]) => r);
    return `Yetersiz kaynak: ${keys.map((r) => RESOURCES[r].name).join(', ')}${sourceHint(keys)}`;
  }

  /** Maliyeti öder; yetmiyorsa hiçbir şey harcamaz ve false döner. */
  spend(cost = {}) {
    if (!this.canAfford(cost)) return false;
    for (const [resource, value] of Object.entries(cost)) {
      if (value <= 0) continue;
      this.state.resources[resource] -= value;
      this.emitChange(resource, -value);
      // İşlenmiş mallar (yün, demir, ekmek) zanaatkâr ve fırın kullandıkça sık sık sıfırlanır: günlüğe
      // yazılmaz. Ham yiyecek de fırın una çevirdikçe biter; kilerde ekmek varsa kasaba aç değildir.
      const depleted = this.amount(resource) === 0 && !RESOURCES[resource].processed;
      if (depleted && (resource !== 'food' || this.foodSupply() < HUNGER_WARNING_SUPPLY)) {
        this.events.emit('resource:depleted', { resource });
      }
    }
    if (Object.keys(cost).some((k) => RESOURCES[k]?.foodValue)) this.checkHunger(); // (35.1) her gıda
    return true;
  }

  /** (30.6) Altın gelir kalemi kaydı (yalnızca son 8 gün tutulur; (44) 7 günlük ortalama için). */
  record(source, amount) {
    const day = this.state.time.day;
    const today = (this.ledger[day] ??= {});
    today[source] = (today[source] ?? 0) + amount;
    for (const d of Object.keys(this.ledger)) if (Number(d) < day - 7) delete this.ledger[d];
  }

  /** Kaynak ekler (depo kapasitesine kadar). Gerçekten eklenen miktarı döndürür. */
  add(resource, amount, source = null) {
    const current = this.amount(resource);
    const limit = this.limit(resource); // hazinenin (altın) sınırı yok; tarımsal kaynaklara silo eklenir
    const added = Math.max(0, Math.min(Math.floor(amount), limit - current));
    if (added > 0) {
      this.state.resources[resource] = current + added;
      if (resource === 'gold' && source) this.record(source, added);
      this.emitChange(resource, added);
    }
    const now = this.amount(resource);
    if (now >= limit && !this.fullWarned.has(resource)) {
      this.fullWarned.add(resource);
      this.events.emit('toast', {
        text: `${RESOURCES[resource].name} deposu doldu! ${isAgricultural(resource) ? 'Kiler ya da Ürün Silosu' : 'Kiler'} kurarak kapasiteyi artırabilirsin.`,
        tone: 'warn',
        icon: RESOURCES[resource].icon,
      });
    } else if (now < limit * FULL_RESET_RATIO) {
      this.fullWarned.delete(resource);
    }
    if (added > 0 && RESOURCES[resource].foodValue) this.checkHunger();
    return added;
  }

  /**
   * Bir üretim yapısının ürünü stoğa girer (add gibi). İşlenmiş malların toplam üretimi sayılır; kasabanın
   * ilk yünü, demiri ya da ekmeği çıkınca 'goods:firstProduced' yayınlanır (günlük ve bildirim).
   */
  produce(resource, amount, building = null) {
    const added = this.add(resource, amount);
    if (added > 0 && RESOURCES[resource].processed) {
      const goods = this.state.stats.goods;
      const first = !goods[resource];
      goods[resource] = (goods[resource] ?? 0) + added;
      if (first) this.events.emit('goods:firstProduced', { resource, building });
    }
    return added;
  }

  /** İnşaat iptali / yıkım iadesi. (36.3, NPC-09) Depo sınırı yüzünden kesilen miktar varsa bir kez kısa bildirim verir. */
  refund(cost = {}, ratio = 1) {
    const lost = {};
    for (const [resource, value] of Object.entries(cost ?? {})) {
      const want = Math.floor(value * ratio);
      if (want <= 0) continue;
      const added = this.add(resource, want);
      if (added < want) lost[resource] = want - added;
    }
    const keys = Object.keys(lost);
    if (keys.length > 0) {
      this.events.emit('toast', {
        text: formatRefundOverflow(lost),
        tone: 'warn',
        icon: RESOURCES[keys[0]]?.icon ?? 'storage',
      });
    }
    return lost;
  }

  // ---------------------------------------------------------------------------
  // Yiyecek değeri (10. aşama): ekmek 2,5 yiyecek sayılır
  // ---------------------------------------------------------------------------

  /** Kasabanın toplam yiyecek değeri: yiyecek + ekmek × 2,5 + dilimlenmiş ekmekten artan pay. */
  foodSupply() {
    return foodSupply(this.state);
  }

  /** Bu kadar yiyecek değeri karşılanabilir mi (ekmek dahil)? */
  canFeed(units) {
    return this.foodSupply() + EPSILON >= units;
  }

  /**
   * units yiyecek değerini öder. (35.1) Öğünler en az yenen besin grubundan yer (history: sakinin son öğün grupları,
   * Diet.planMeal); grup içinde önce yüksek değerli gıda (ekmek, sonra yiyecek). (35.8) Handaki aşçı (preferRaw: true)
   * history ile besin gruplarından sırayla pişirir ama Tahıl grubunda önce ham yiyecek kullanır. Yetmiyorsa hiçbir şey harcamaz.
   * Dönüş: { ok, bread, groups, items } — bread: ödemenin bir kısmı ekmekten mi; groups: yenen besin grupları; items: harcanan mallar
   */
  consumeFood(units, { preferRaw = false, history = [] } = {}) {
    if (!this.canFeed(units)) return { ok: false, bread: false, groups: [], items: {} };
    const defer = deferredFoods(this.state); // (43.1) Kasap varken taze et en son yenir
    const first = preferRaw && Number.isInteger(units) ? mealOrder(this.state.resources, history, { preferRaw: true, defer })[0] : null;
    if (first === 'food' && this.amount('food') >= units) {
      this.spend({ food: units });
      this.eaten = (Number.isFinite(this.eaten) ? this.eaten : 0) + (Number.isFinite(units) ? units : 0); // (36.0, ECO-02) handaki aşçı porsiyonu da yenen besindir
      this.checkHunger();
      return { ok: true, bread: false, groups: [foodGroupOf('food')], items: { food: units } };
    }
    const pantry = this.state.pantry;
    const plan = planMeal(this.state.resources, pantry.credit, units, history, { preferRaw: Boolean(first && first !== 'food'), defer });
    if (!plan.ok) return { ok: false, bread: false, groups: [], items: {} };
    this.spend(plan.spend);
    pantry.credit = plan.credit;
    if (plan.groups.length && plan.credit > EPSILON) this.creditGroup = plan.groups[plan.groups.length - 1];
    const groups = plan.groups.length ? plan.groups : [this.creditGroup ?? DEFAULT_FOOD_GROUP];
    this.eaten = (Number.isFinite(this.eaten) ? this.eaten : 0) + (Number.isFinite(units) ? units : 0); // (30.3) yenen yiyecek değeri (Halkın Nabzı: "≈ N gün yeter"; yalnızca sayaç, kaydedilmez)
    this.checkHunger();
    return { ok: true, bread: plan.bread, groups, items: plan.spend };
  }

  /** Kasabanın yiyeceği (ekmek dahil) bitince bir kez uyarır. */
  checkHunger() {
    const supply = this.foodSupply();
    if (supply < HUNGER_WARNING_SUPPLY && !this.hungerWarned) {
      this.hungerWarned = true;
      this.events.emit('toast', { text: 'Kilerde yiyecek ve ekmek kalmadı! Sakinler çalılara yöneliyor.', tone: 'warn', icon: 'food' });
    } else if (supply >= HUNGER_RESET_SUPPLY) {
      this.hungerWarned = false;
    }
  }

  emitChange(resource, delta) {
    this.events.emit('resources:changed', { resource, delta, amount: this.amount(resource) });
  }
}
