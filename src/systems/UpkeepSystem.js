// (40.3) Kamu yapıları günlük bakım sistemi (durum değiştirir).
// Kasaba (kademe 3) ve üstünde her sabah (UPKEEP.hour) sabit sırayla bakım bedellerini tahsil eder.
// Yeterli stok yoksa o yapı "ödenmedi" olarak işaretlenir (yıkılmaz, çalışmaya devam eder) ve sıradaki
// yapıya geçilir. İlk ödenmeme gününde ve yeniden ödendiğinde tek satırlık bildirim + olay yayınlanır.
import { BUILDINGS } from '../data/buildings.js';
import { UPKEEP } from '../data/upkeep.js';
import { isUpkeepActive, upkeepBuildings, formatUpkeepNotice } from './Upkeep.js';

export class UpkeepSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('./EconomySystem.js').EconomySystem} economy
   * @param {{ attract?: boolean }} [options]
   */
  constructor(game, economy, { attract = false } = {}) {
    this.state = game.state;
    this.events = game.events;
    this.economy = economy;
    this.attract = attract;
    this.unsubscribers = [
      game.events.on('time:hour', (hour) => this.onHour(hour)),
    ];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  update() {
    // Günlük bakım 'time:hour' olayından yürütülür.
  }

  onHour(hour) {
    if (this.attract) return;
    const h = Number.isFinite(hour) ? hour : this.state.time.hour;
    if (h !== UPKEEP.hour) return;
    this.collect();
  }

  /** Günlük bakımı sabit sırayla tahsil eder (aynı gün içinde en çok bir kez). */
  collect() {
    const s = this.state;
    const day = s.time.day;
    if (!isUpkeepActive(s)) {
      if (s.upkeep?.unpaid?.length) s.upkeep.unpaid = [];
      return;
    }
    if (s.upkeep?.day === day) return;
    const items = upkeepBuildings(s);
    if (items.length === 0) {
      if (s.upkeep?.unpaid?.length) s.upkeep = { day, unpaid: [] };
      return;
    }
    const prevUnpaid = new Set(s.upkeep?.unpaid ?? []);
    const prevStreak = s.upkeep?.missedStreak ?? {};
    const paidTypes = new Set();
    const unpaidTypes = new Set();
    const total = {};

    for (const { type, cost } of items) {
      if (this.economy.spend(cost)) {
        paidTypes.add(type);
        for (const [r, v] of Object.entries(cost)) total[r] = (total[r] ?? 0) + v;
      } else {
        unpaidTypes.add(type);
      }
    }

    const unpaid = [...unpaidTypes];
    const missedStreak = {};
    for (const type of unpaid) {
      const streak = (prevStreak[type] ?? 0) + 1;
      missedStreak[type] = streak;
      if (streak === 1) {
        const text = formatUpkeepNotice(type, 'missed');
        this.events.emit('upkeep:missed', { type, day, text });
        this.events.emit('toast', { text, tone: 'warn', icon: BUILDINGS[type]?.icon ?? 'coin' });
      }
    }
    for (const type of prevUnpaid) {
      if (!unpaidTypes.has(type) && paidTypes.has(type)) {
        const text = formatUpkeepNotice(type, 'restored');
        this.events.emit('upkeep:restored', { type, day, text });
        this.events.emit('toast', { text, tone: 'info', icon: BUILDINGS[type]?.icon ?? 'coin' });
      }
    }

    s.upkeep = {
      day,
      unpaid,
      ...(Object.keys(missedStreak).length ? { missedStreak } : {}),
    };
    if (paidTypes.size > 0) {
      this.events.emit('upkeep:paid', { day, paid: [...paidTypes], unpaid, total });
    }
  }
}
