// (40.2) Yıllık Piyasa Dalgalanması sistemi (durum değiştirir).
// Yalnızca yeni oyun yılının başında (2. yıl ve sonrası, sabah) 'market:cycleChanged' olayını ve
// kısa bir bildirim (toast) yayınlar; duyurulan yılı state.marketCycle.announcedYear'da saklar.
// Fiyat hesaplarının tamamı src/systems/MarketCycle.js içindedir.
import { MARKET_CYCLE } from '../data/marketCycle.js';
import { yearOf, cycleOfYear, cycleAnnouncement } from './MarketCycle.js';

export class MarketCycleSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {{ attract?: boolean }} [options]
   */
  constructor(game, { attract = false } = {}) {
    this.state = game.state;
    this.events = game.events;
    this.attract = attract;
    this.unsubscribers = [
      game.events.on('time:hour', (hour) => this.onHour(hour)),
    ];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  update() {
    // Yıl başı kontrolü 'time:hour' olayından yürütülür.
  }

  onHour(hour) {
    if (this.attract) return;
    const h = Number.isFinite(hour) ? hour : this.state.time.hour;
    if (h < MARKET_CYCLE.announceHour) return;
    const year = yearOf(this.state);
    if (year < MARKET_CYCLE.startYear) return;
    const mc = (this.state.marketCycle ??= { announcedYear: 1 });
    if ((mc.announcedYear ?? 0) >= year) return;
    mc.announcedYear = year;
    const cycle = cycleOfYear(year);
    if (!cycle) return;
    const text = cycleAnnouncement(cycle);
    this.events.emit('market:cycleChanged', { year, cycle, text });
    this.events.emit('toast', { text, tone: 'info', icon: cycle.icon });
  }
}
