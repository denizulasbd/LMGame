// (24. aşama) Tarımsal çeşitlilik: bahçenin ekim tercihi ve Ürün Silosu. Kurallar data/crops.js'te, saf hesaplar ./Granary.js'te.
//
//   Ekim tercihi : oyuncu Sebze Bahçesi'nin panelinden mahsul seçer ('ui:setCrop' { buildingId, crop }). Bahçenin ana ürünü
//                  ve saatlik verimi hemen değişir (BehaviorSystem üretimi Granary.productionOf'tan okur); tarlanın görseli
//                  seçilen mahsule göre çizilir. Biriken üretim küsuratı yeni mahsule geçmez (sıfırlanır). 'crop:changed'.
//   Silo         : işleyen her Ürün Silosu tarımsal kaynakların depo sınırına +150 ekler (EconomySystem.recalculateCapacity).
//   Bozulma      : kasabada işleyen bir silo yokken yağmurlu ya da kış saatlerinde ham mahsulün (yiyecek, keten, şerbetçiotu)
//                  güvenli stoğun (80) üstündeki kısmından saatte %0,4'ü bozulur. Küsurat state.granary.buffers'ta birikir,
//                  bozulan miktar state.granary.spoiled'a yazılır; günde bir kez bildirim gösterilir. Silo kurulunca hiçbir
//                  mahsul bozulmaz. Rastgelelik yoktur (oyunun hiçbir üretecine dokunmaz).
// Durum: state.granary (kayda girer).
import { CROPS, SPOIL_NOTICES, SPOIL_NOTICE_GAP_DAYS } from '../data/crops.js';
import { RESOURCES } from '../data/resources.js';
import { isRainActive } from '../data/weather.js';
import { getSeason } from '../data/seasons.js';
import { canChooseCrop, normalizeCrop, spoilRules, spoilageAt, emptyGranary } from './Granary.js';

function noticeKindOf(rule) {
  if (rule.notice && SPOIL_NOTICES[rule.notice]) return rule.notice;
  if (rule.granary) return 'crop';
  if (RESOURCES[rule.key]?.foodGroup === 'dairy') return 'dairy';
  return 'other';
}

export class GranarySystem {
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
    this.state.granary ??= emptyGranary();
    this.noticeDays = {};
    this.unsubscribers = [
      game.events.on('ui:setCrop', ({ buildingId, crop }) => this.setCrop(this.world.getBuilding(buildingId), crop)),
      game.events.on('time:hour', () => this.spoil()),
    ];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  /** Bahçenin ekim tercihini değiştirir. Dönüş: değişti mi. */
  setCrop(building, crop) {
    if (!building || !canChooseCrop(building.type) || !CROPS[crop] || normalizeCrop(building.type, crop) !== crop) return false;
    if (building.crop === crop) return false;
    const from = building.crop;
    building.crop = crop;
    building.productionBuffer = 0; // yarım kalan hasat eski mahsuldendir
    this.state.granary.switches += 1;
    this.events.emit('crop:changed', { building, crop, from });
    this.events.emit('toast', { text: `${building.name}: artık ${CROPS[crop].name} ekilecek`, tone: 'info', icon: CROPS[crop].icon });
    return true;
  }

  /** Yağmur ya da kış mı (silosuz kasabada mahsul bozulur). */
  spoilWeather() {
    return isRainActive(this.state.weather) || getSeason(this.state.time.day).key === 'winter';
  }

  /** Saatlik bozulma (her kural kendi when koşuluna göre işler). Dönüş: { kaynak: bozulan } */
  spoil(hours = 1) {
    const out = {};
    const byKind = {};
    const damp = this.spoilWeather();
    const g = this.state.granary;
    for (const rule of spoilRules()) {
      if (rule.when === 'damp' && !damp) continue;
      const amount = spoilageAt(this.state, rule.key, hours);
      if (amount <= 0) continue;
      g.buffers[rule.key] = (g.buffers[rule.key] ?? 0) + amount;
      const whole = Math.floor(g.buffers[rule.key]);
      if (whole <= 0) continue;
      g.buffers[rule.key] -= whole;
      const lost = Math.min(whole, this.state.resources[rule.key] ?? 0);
      if (lost <= 0) continue;
      this.economy.spend({ [rule.key]: lost });
      g.spoiled[rule.key] = (g.spoiled[rule.key] ?? 0) + lost;
      out[rule.key] = lost;
      const kind = noticeKindOf(rule);
      (byKind[kind] ??= {})[rule.key] = lost;
    }
    if (Object.keys(out).length) {
      this.events.emit('granary:spoiled', { lost: out });
      for (const [kind, lostMap] of Object.entries(byKind)) {
        if (this.noticeDays[kind] !== undefined && this.state.time.day - this.noticeDays[kind] < SPOIL_NOTICE_GAP_DAYS) continue; // (42.1) günde bir -> 3 günde bir: aynı uyarı her gün tekrarlanmaz
        this.noticeDays[kind] = this.state.time.day;
        const list = Object.entries(lostMap).map(([k, v]) => `${v} ${RESOURCES[k].name.toLocaleLowerCase('tr')}`).join(', ');
        const notice = SPOIL_NOTICES[kind] ?? SPOIL_NOTICES.other;
        const firstKey = Object.keys(lostMap)[0];
        const icon = kind === 'crop' ? notice.icon : RESOURCES[firstKey]?.icon ?? notice.icon;
        this.events.emit('toast', { text: notice.text(list), tone: 'warn', icon });
      }
    }
    return out;
  }
}
