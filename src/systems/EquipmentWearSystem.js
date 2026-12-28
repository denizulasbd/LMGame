// (40.1) Ekipman Eskimesi sistemi (durum değiştirir).
// Her oyun saatinde Köy (tier 2) ve üstü kasabalarda kuşanılmış ekipmanların aşınma sayacını
// ilerletir. Ömrü dolan ekipman yuvadan kaldırılır (kasaba deposuna dönmez), 'equipment:broken'
// olayı yayınlanır (Kasaba Günlüğü yazar). (49.1) Ekrana tek tek değil, gün biterken tek özet bildirim çıkar;
// günün listesi kaydedilmez (gün içinde yüklenirse sıfırdan başlar). Yeni ekipman kuşanıldığında sayaç sıfırlanır.
// Saf hesaplar src/systems/EquipmentWear.js'te, sayılar ve metinler src/data/equipment.js'tedir.
import { EQUIPMENT, SLOT_KEYS, EQUIPMENT_WEAR } from '../data/equipment.js';
import { ITEMS } from '../data/citizens.js';
import { getSeason } from '../data/seasons.js';
import { inventoryCapacity } from './Citizens.js';
import { advance, isBroken, isWearActive } from './EquipmentWear.js';
import { wearDigestText, workshopState } from './WearDigest.js'; // (49.1)

/** Sırt Çantası kırıldığında çanta kapasitesi düşer; taşan yadigâr-dışı yuvaları sondan temizle. */
function trimInventoryToCapacity(c) {
  if (!Array.isArray(c.inventory)) return;
  const cap = inventoryCapacity(c);
  for (let i = c.inventory.length - 1; i >= 0 && c.inventory.length > cap; i--) {
    if (!ITEMS[c.inventory[i]?.kind]?.heirloom) c.inventory.splice(i, 1);
  }
  while (c.inventory.length > cap) c.inventory.pop();
}

export class EquipmentWearSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   * @param {{ attract?: boolean }} [options]
   */
  constructor(game, world, { attract = false } = {}) {
    this.state = game.state;
    this.events = game.events;
    this.world = world;
    this.attract = attract;
    this.brokenToday = []; // (49.1) [{ id, item }], kayda girmez
    this.unsubscribers = [
      game.events.on('time:hour', (hour) => {
        this.onHour();
        if (hour === EQUIPMENT_WEAR.digestHour) this.announceDigest();
      }),
      game.events.on('equipment:equipped', ({ character, item } = {}) => this.onEquipped(character, item)),
    ];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  update() {
    // Saatlik tik 'time:hour' olayından yürütülür.
  }

  /** Yeni kuşanılan ekipmanın aşınma sayacı sıfırdan başlar. */
  onEquipped(character, item) {
    if (!character || !item || !EQUIPMENT[item]) return;
    const slot = EQUIPMENT[item].slot;
    character.equipmentWear ??= {};
    delete character.equipmentWear[slot];
  }

  /** Her oyun saatinde kuşanılmış ekipmanları 1/24 gün eskitir; süresi dolanı kaldırır. */
  onHour() {
    if (this.attract) return;
    const tier = this.state.town?.tier ?? 1;
    if (!isWearActive(tier)) return;
    const seasonKey = getSeason(this.state.time.day).key;
    const dtDays = 1 / EQUIPMENT_WEAR.hoursPerDay;
    for (const c of this.world.characters) {
      if (c.isChild || c.away || c.emigrating || !c.equipment) continue;
      c.equipmentWear ??= {};
      for (const slot of SLOT_KEYS) {
        const item = c.equipment[slot];
        if (!item || !EQUIPMENT[item]) {
          delete c.equipmentWear[slot];
          continue;
        }
        const prev = c.equipmentWear[slot] ?? 0;
        const next = advance(prev, dtDays, { item, tier, seasonKey });
        if (next === prev) continue;
        if (isBroken(next, item)) {
          c.equipment[slot] = null;
          delete c.equipmentWear[slot];
          if (slot === 'clothing') c.coatVisible = false;
          if (slot === 'bag') trimInventoryToCapacity(c);
          this.events.emit('equipment:broken', { character: c, item });
          this.brokenToday.push({ id: c.id, item });
        } else {
          c.equipmentWear[slot] = next;
        }
      }
    }
  }

  /** (49.1) Günün yıpranan eşyaları tek bildirimde. */
  announceDigest() {
    const broken = this.brokenToday;
    if (!broken.length) return;
    this.brokenToday = [];
    this.events.emit('toast', {
      text: wearDigestText(broken, workshopState(this.world.buildings)),
      tone: 'info',
      icon: EQUIPMENT[broken[0].item].icon,
    });
  }
}
