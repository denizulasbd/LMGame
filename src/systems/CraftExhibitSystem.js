// (47.3) Zanaat Sergisi: rafların görünümünü günceller (Building.look, kaydedilmez) ve sergiyi gezenleri izler. Zar çekmez, kayda alan
// eklemez. Eserin önünde duran sakinin anısı olur, ustasıyla arası ısınır; usta da beğenildiğini duyup sevinir (günde bir).
import { CRAFT_EXHIBIT as X, CRAFT_EXHIBIT_TEXT as T } from '../data/craftExhibit.js';
import { MASTERPIECES } from '../data/masterpieces.js';
import { exhibitLayout, favouriteWork } from './CraftExhibit.js';
import { addMemory } from './MemorySystem.js';

export class CraftExhibitSystem {
  constructor(game, world, { relationships, moodlets }) {
    this.game = game;
    this.world = world;
    this.relationships = relationships;
    this.moodlets = moodlets;
    this.lastMinute = -1;
    this.seen = new Map(); // sakin -> sergiyi gezdiği son gün
    this.praised = new Map(); // usta -> beğenildiği son gün
  }

  destroy() {}

  update() {
    const s = this.game.state;
    const minute = Math.floor(s.totalMinutes);
    if (minute === this.lastMinute) return;
    this.lastMinute = minute;
    const layout = exhibitLayout(s);
    if (!layout.size) return;
    for (const [id, works] of layout) {
      const b = this.world.getBuilding(id);
      if (b) b.look = { works: works.map((w) => w.type) };
    }
    for (const c of s.characters) {
      if (c.task?.phase !== 'perform' || this.seen.get(c.id) === s.time.day) continue;
      const id = c.task.activity === X.type ? c.task.buildingId : c.task.meetup?.kind === X.meetupKind ? c.task.meetup.placeId : null; // (47.4) sergide buluşan dostlar da bakar
      if (!layout.has(id)) continue;
      this.seen.set(c.id, s.time.day);
      this.visit(c, favouriteWork(s, c, layout.get(id)));
    }
  }

  visit(c, work) {
    if (!work) return;
    const s = this.game.state;
    const piece = MASTERPIECES[work.type];
    if (work.makerId === c.id) {
      addMemory(s, c, T.ownMemory(piece.name), piece.icon, { kind: 'leisure' });
      c.showBubble?.('masterpiece', 3);
      return;
    }
    addMemory(s, c, T.visitMemory(work.maker, piece.name), piece.icon, { kind: 'leisure' });
    const maker = s.characters.find((x) => x.id === work.makerId);
    this.game.events.emit('exhibit:admired', { character: c, maker: maker ?? null, item: work });
    if (!maker) return;
    this.relationships.add(c, maker, X.bond);
    if (this.praised.get(maker.id) === s.time.day || maker.isSleeping) return;
    this.praised.set(maker.id, s.time.day);
    this.moodlets?.apply(maker, 'warm_chat', { reason: 'craft_exhibit', whoId: c.id, whoName: c.name });
  }
}
