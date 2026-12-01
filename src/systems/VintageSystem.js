// (35.6) Bağbozumu sistemi: Bağ sonbaharda olgunlaşınca (field:stage -> ripe, ekin vines) hasat süresince
// bağa geçici ek el açar (building.vintage = true, kayda girmez). Hasatta en az 1 saat çalışan sakinler hasat
// bitince Bağbozumu Neşesi keyfi ve anı kazanır; kasabaya kutlama bildirimi ve günlük satırı düşer.
// Rastgelelik yok. Kurallar ve metinler data/wine.js'te.
import { VINTAGE, WINE_TEXT } from '../data/wine.js';
import { getSeason } from '../data/seasons.js';
import { clamp } from '../utils/math.js';
import { addMemory } from './MemorySystem.js';

export class VintageSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   * @param {{ moodlets: import('./MoodletSystem.js').MoodletSystem }} services
   */
  constructor(game, world, { moodlets }) {
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    this.moodlets = moodlets;
    this.syncRestored();
    this.unsubscribers = [
      game.events.on('field:stage', ({ building, stage, crop } = {}) => {
        if (stage === 'ripe' && crop === 'vines') this.start(building, true);
      }),
      game.events.on('field:harvested', ({ building, crop } = {}) => {
        if (crop === 'vines') this.finish(building);
      }),
      game.events.on('time:newDay', (day) => this.onNewDay(day)),
    ];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  /** Yükleme sonrası hâlâ olgun / hasatta olan bağlarda Bağbozumu durumunu sessizce yeniden kurar. */
  syncRestored() {
    if (getSeason(this.state.time.day).key === 'winter') return;
    for (const b of this.world.buildings) {
      if (!b.functional || b.damaged || b.isBurning || !b.field) continue;
      if (b.field.crop === 'vines' && (b.field.stage === 'ripe' || b.field.stage === 'harvesting')) {
        this.start(b, false);
      }
    }
  }

  /** Bağda Bağbozumu başlatır; announce true ise bildirim ve günlük olayı yayar. */
  start(building, announce = true) {
    if (!building?.field || !building.functional || building.damaged || building.isBurning) return false;
    if (getSeason(this.state.time.day).key === 'winter') return false;
    const already = Boolean(building.vintage);
    building.vintage = true;
    building.vintageHelpers ??= new Set();
    building.vintageWork ??= new Map();
    if (!already) {
      building.vintageHarvested = 0;
      building.vintageLastLeft = Math.max(0, Math.floor(building.field.yieldLeft ?? 0));
    }
    if (announce && !already) {
      this.events.emit('toast', { text: WINE_TEXT.vintageStart, tone: 'good', icon: 'grapes' });
      this.events.emit('vintage:started', { building });
    }
    return true;
  }

  /** Her adımda bağda çalışanların süresini sayar (>= 1 saat -> vintageHelpers) ve toplanan üzümü izler. */
  update(tick) {
    const minutes = tick?.gameMinutes ?? 0;
    const winter = getSeason(this.state.time.day).key === 'winter';
    for (const b of this.world.buildings) {
      if (!b.vintage) continue;
      if (winter || !b.functional || b.damaged || b.isBurning || !b.field || b.field.crop !== 'vines' || (b.field.stage !== 'ripe' && b.field.stage !== 'harvesting')) {
        this.cancel(b, winter);
        continue;
      }
      const left = Math.max(0, Math.floor(b.field.yieldLeft ?? 0));
      if (Number.isFinite(b.vintageLastLeft) && left < b.vintageLastLeft) {
        b.vintageHarvested = (b.vintageHarvested ?? 0) + (b.vintageLastLeft - left);
      }
      b.vintageLastLeft = left;
      if (minutes <= 0) continue;
      b.vintageHelpers ??= new Set();
      b.vintageWork ??= new Map();
      for (const id of b.workerIds) {
        const c = this.world.getCharacter(id);
        if (!c || c.task?.phase !== 'perform' || c.task.workBuildingId !== b.id) continue;
        const prev = b.vintageWork.get(id) ?? 0;
        const next = prev + minutes;
        b.vintageWork.set(id, next);
        if (prev < VINTAGE.minWorkMinutes && next >= VINTAGE.minWorkMinutes) {
          b.vintageHelpers.add(id);
          if (c.visible && !c.bubble) c.showBubble('note', 2.2);
        }
      }
    }
  }

  /** Gün dönümünde kış geldiyse süren Bağbozumu'nu kapatır (kış kaybı 35.5 FieldSystem kuralındadır). */
  onNewDay(day = this.state.time.day) {
    if (getSeason(day).key !== 'winter') return;
    for (const b of this.world.buildings) {
      if (b.vintage) this.cancel(b, true);
    }
  }

  /** Hasat bittiğinde Bağbozumu'nu kutlamayla kapatır; >= 1 saat çalışanlara keyif ve anı verir. */
  finish(building) {
    if (!building?.vintage) return;
    const qty = Math.max(0, (building.vintageHarvested ?? 0) + (building.vintageLastLeft ?? 0));
    const helpers = [...(building.vintageHelpers ?? [])];
    building.vintage = false;
    building.vintageHelpers = null;
    building.vintageWork = null;
    building.vintageHarvested = 0;
    building.vintageLastLeft = 0;

    for (const id of helpers) {
      const c = this.world.getCharacter(id);
      if (!c || c.away || c.emigrating) continue;
      c.needs.fun = clamp(c.needs.fun + VINTAGE.joyFun, 0, 100);
      this.moodlets?.apply(c, 'vintage_joy', { reason: 'vintage_joy' });
      addMemory(this.state, c, VINTAGE.memory, 'grapes', { kind: 'festival' });
    }

    this.events.emit('toast', { text: WINE_TEXT.vintageEnd(qty), tone: 'good', icon: 'grapes' });
    this.events.emit('vintage:ended', { building, qty, helpers: helpers.length, winter: false });
  }

  /** Kış ya da hasar nedeniyle Bağbozumu'nu kutlamasız sonlandırır. */
  cancel(building, winter = false) {
    if (!building?.vintage) return;
    building.vintage = false;
    building.vintageHelpers = null;
    building.vintageWork = null;
    building.vintageHarvested = 0;
    building.vintageLastLeft = 0;
    this.events.emit('vintage:ended', { building, qty: 0, helpers: 0, winter });
  }
}
