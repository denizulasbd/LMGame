// (35.3) İşleme yapılarında tarif seçimi olayları: oyuncu panelden tarif seçer ('ui:setRecipe' { buildingId, recipe }).
// Geçerliyse building.recipe güncellenir, yarım kalan üretim küsuratı sıfırlanır, 'recipe:changed' ve bildirim yayınlanır.
// Saf hesaplar ./Recipes.js, metinler data/recipes.js. Rastgelelik yok.
import { BUILDINGS } from '../data/buildings.js';
import { RECIPE_TEXT } from '../data/recipes.js';
import { canChooseRecipe, recipeKeys } from './Recipes.js';

export class RecipeSystem {
  /**
   * @param {import('../core/Game.js').Game} game
   * @param {import('../world/World.js').World} world
   */
  constructor(game, world) {
    this.events = game.events;
    this.world = world;
    this.unsubscribers = [
      game.events.on('ui:setRecipe', ({ buildingId, recipe }) => this.setRecipe(this.world.getBuilding(buildingId), recipe)),
    ];
  }

  destroy() {
    this.unsubscribers.forEach((off) => off());
  }

  /** Yapının seçili tarifini değiştirir. Dönüş: değişti mi. */
  setRecipe(building, recipe) {
    if (!building || !canChooseRecipe(building.type)) return false;
    const keys = recipeKeys(building.type);
    if (recipe !== 'auto' && !keys.includes(recipe)) return false;
    if (building.recipe === recipe) return false;
    const from = building.recipe;
    building.recipe = recipe;
    building.productionBuffer = 0; // yarım kalan işleme eski tariftendir
    this.events.emit('recipe:changed', { building, recipe, from });
    const spec = recipe === 'auto' ? null : BUILDINGS[building.type].processing.recipes[recipe];
    const text = spec ? RECIPE_TEXT.toast(building.name, spec.name) : RECIPE_TEXT.toastAuto(building.name);
    const icon = spec?.icon ?? BUILDINGS[building.type].processing.recipes[keys[0]]?.icon;
    this.events.emit('toast', { text, tone: 'info', icon });
    return true;
  }
}
