// (35.6) Şaraphane mahzen sistemi: üretilen şarabın seçilen payını fıçılara alır, gün dönümünde yıllananları
// Yıllanmış Şarap olarak kilere çıkarır. Saf hesaplar ./Cellar.js'te, metinler data/wine.js'te. Rastgelelik yok.
//   'processing:made' { building }        : şaraphanede şarap çıkınca pay kuralına göre kilerden alıp fıçıya koyar
//   'time:newDay' (day)                   : ageDays dolan fıçıları kilere çıkarır (kiler doluysa fıçı bekler)
//   'ui:setCellarShare' { buildingId, share }: mahzen payını değiştirir (none / half / all)
import { CELLAR_SHARES, WINE_TEXT } from '../data/wine.js';
import { shouldCellar, ripeCasks } from './Cellar.js';

export class CellarSystem {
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
    this.unsubscribers = [
      game.events.on('processing:made', ({ building } = {}) => this.onMade(building)),
      game.events.on('time:newDay', (day) => this.onNewDay(day)),
      game.events.on('ui:setCellarShare', ({ buildingId, share } = {}) => this.setShare(this.world.getBuilding(buildingId), share)),
    ];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  /** Şaraphanede yeni şarap üretildiğinde pay kuralına göre bir fıçı doldurur. */
  onMade(building) {
    if (!building?.functional || !building.cellar || !building.definition?.cellar) return;
    const spec = building.definition.cellar;
    const take = shouldCellar(building.cellar, spec.capacity);
    building.cellar.counter = (building.cellar.counter ?? 0) + 1;
    if (!take) return;
    if (!this.economy.spend({ wine: 1 })) return;
    building.cellar.casks.push(this.state.time.day);
    this.events.emit('cellar:casked', { building, day: this.state.time.day });
  }

  /** Gün dönümünde yıllanma süresini dolduran fıçıları Yıllanmış Şarap olarak kilere çıkarır. */
  onNewDay(day = this.state.time.day) {
    for (const b of this.world.buildings) {
      if (!b.cellar || !b.definition?.cellar) continue;
      b.agedToday = 0;
      if (!b.functional || b.damaged || b.isBurning) continue;
      const spec = b.definition.cellar;
      const ripe = ripeCasks(b.cellar, day, spec.ageDays);
      if (ripe <= 0) continue;
      const output = spec.output ?? 'agedWine';
      const room = this.economy.room(output);
      const want = Math.min(ripe, room);
      if (want <= 0) continue;
      const first = !(this.state.stats?.goods?.[output] > 0);
      const added = this.economy.produce(output, want, b);
      if (added <= 0) continue;
      // En eski olgun fıçılardan başlayarak `added` tanesini mahzenden çıkar
      let remove = added;
      const indices = b.cellar.casks
        .map((filledDay, idx) => ({ filledDay, idx }))
        .filter(({ filledDay }) => day - filledDay >= spec.ageDays)
        .sort((a, b2) => a.filledDay - b2.filledDay || a.idx - b2.idx)
        .slice(0, remove);
      const drop = new Set(indices.map((x) => x.idx));
      b.cellar.casks = b.cellar.casks.filter((_, idx) => !drop.has(idx));
      b.agedToday += added;
      this.events.emit('cellar:aged', { building: b, count: added, first });
      if (first) {
        this.events.emit('toast', { text: WINE_TEXT.firstAged, tone: 'good', icon: output });
      }
    }
  }

  /** Şaraphanenin mahzen payını değiştirir (none / half / all). */
  setShare(building, share) {
    if (!building?.cellar || !Object.hasOwn(CELLAR_SHARES, share)) return false;
    if (building.cellar.share === share) return false;
    building.cellar.share = share;
    this.events.emit('cellar:shareChanged', { building, share });
    this.events.emit('toast', { text: WINE_TEXT.toastShare[share], tone: 'info', icon: 'wine' });
    return true;
  }
}
