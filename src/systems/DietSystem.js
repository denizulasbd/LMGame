// (35.1) Kasaba Sofrası: sakinlerin sofra hafızası (c.diet) ve kasabanın günlük sofra kaydı (state.diet). Rastgelelik yok.
//   'meal:eaten' { character, groups } : yenen grupları sakinin hafızasına ekler (DIET.memory'ye kırpar), bugünkü sayaca yazar
//   'time:newDay'                      : bugün dün olur (dietVariety dünü sayar: seviye ölçütü "Sofra çeşidi")
// Saf hesaplar systems/Diet.js'te; Zengin Sofra keyfi MoodletSystem.onTaskFinished'te.
import { emptyDiet, sanitizeDiet } from './Diet.js';

export class DietSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   */
  constructor(game, world) {
    this.state = game.state;
    this.world = world;
    this.state.diet ??= emptyDiet(this.state.time?.day ?? 0);
    this.unsubscribers = [
      game.events.on('meal:eaten', ({ character, groups } = {}) => this.onMeal(character, groups)),
      game.events.on('time:newDay', (day) => this.newDay(day)),
    ];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  onMeal(c, groups) {
    if (!c || !Array.isArray(groups) || !groups.length) return;
    c.diet = sanitizeDiet([...(c.diet ?? []), ...groups]); // en çok DIET.memory eleman
    const today = (this.state.diet ??= emptyDiet(this.state.time?.day ?? 0)).today;
    for (const g of groups) today[g] = (today[g] ?? 0) + 1;
  }

  newDay(day) {
    const diet = (this.state.diet ??= emptyDiet());
    diet.yesterday = diet.today;
    diet.today = {};
    diet.day = Number.isFinite(day) ? day : this.state.time?.day ?? diet.day;
  }
}
