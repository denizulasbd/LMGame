// (35.3) İşleme yapılarında tarif seçimi (Mandıra gibi): saf hesaplar (durum değiştirmez).
// Yapı tanımı data/buildings.js -> processing: { perHour, recipes: { key: { input, output, name, shortName, icon, description } }, defaultRecipe, ... }
import { BUILDINGS } from '../data/buildings.js';

/** Yapı türü birden fazla tarif seçebiliyor mu (Mandıra). */
export function canChooseRecipe(type) {
  const recipes = BUILDINGS[type]?.processing?.recipes;
  return Boolean(recipes && Object.keys(recipes).length > 0);
}

/** Yapının tanımlı tarif anahtarları (tarifsiz yapıda boş dizi). */
export function recipeKeys(type) {
  const recipes = BUILDINGS[type]?.processing?.recipes;
  return recipes ? Object.keys(recipes) : [];
}

/** Varsayılan tarif (tanımlı değilse 'auto'; tarifsizde null). */
export function defaultRecipeOf(type) {
  if (!canChooseRecipe(type)) return null;
  return BUILDINGS[type].processing.defaultRecipe ?? 'auto';
}

/** Geçerli bir tarif anahtarı ('auto' ya da tanımlı tarif; geçersiz / eksik -> defaultRecipe; tarifsizde null). */
export function normalizeRecipe(type, recipe) {
  if (!canChooseRecipe(type)) return null;
  const keys = recipeKeys(type);
  if (recipe === 'auto' || keys.includes(recipe)) return recipe;
  return defaultRecipeOf(type);
}

function canAffordInput(input, resources) {
  return Object.entries(input).every(([r, v]) => (resources?.[r] ?? 0) >= v);
}

function inputStock(input, resources) {
  return Object.keys(input).reduce((sum, r) => sum + (resources?.[r] ?? 0), 0);
}

/**
 * Şu an işlenecek etkin tarif anahtarı (tarifsiz yapıda null).
 * Seçim 'auto' ise: girdisinin tamamı karşılanabilen tariflerden, girdi malının stoğu en çok olan;
 * hiçbiri karşılanmıyorsa ilk tarif.
 */
export function activeRecipe(building, resources) {
  if (!canChooseRecipe(building.type)) return null;
  const choice = normalizeRecipe(building.type, building.recipe);
  const recipes = BUILDINGS[building.type].processing.recipes;
  const keys = Object.keys(recipes);
  if (choice !== 'auto') return choice;
  let bestKey = null;
  let bestStock = -1;
  for (const key of keys) {
    const input = recipes[key].input;
    if (!canAffordInput(input, resources)) continue;
    const stock = inputStock(input, resources);
    if (stock > bestStock) {
      bestStock = stock;
      bestKey = key;
    }
  }
  return bestKey ?? keys[0];
}

/**
 * Yapının şu anki işleme tanımı: { perHour, input, output, ...metinler, recipeKey? }.
 * Tarifsiz yapıda (değirmen, dokuma, şerbethane) bugünkü def.processing nesnesi aynen döner.
 */
export function processingOf(building, resources) {
  const proc = BUILDINGS[building.type]?.processing;
  if (!proc) return null;
  if (!canChooseRecipe(building.type)) return proc;
  const key = activeRecipe(building, resources);
  const spec = proc.recipes[key];
  return {
    ...proc,
    input: spec.input,
    output: spec.output,
    perHour: spec.perHour ?? proc.perHour,
    recipeKey: key,
  };
}

/** Türetme için (Goods.js, Money.js): yapının bütün tariflerinin çıktı anahtarları (benzersiz). */
export function allOutputs(def) {
  const proc = def?.processing;
  if (!proc) return [];
  if (!proc.recipes) return Object.keys(proc.output ?? {});
  const out = new Set();
  for (const r of Object.values(proc.recipes)) {
    for (const k of Object.keys(r.output ?? {})) out.add(k);
  }
  return [...out];
}

/** Türetme için (Goods.js): yapının bütün tariflerinin girdi anahtarları (benzersiz). */
export function allInputs(def) {
  const proc = def?.processing;
  if (!proc) return [];
  if (!proc.recipes) return Object.keys(proc.input ?? {});
  const out = new Set();
  for (const r of Object.values(proc.recipes)) {
    for (const k of Object.keys(r.input ?? {})) out.add(k);
  }
  return [...out];
}

/** Türetme için (Goods.js): yapının bütün { input, output } çiftleri (tarifsizde tek elemanlı dizi). */
export function processingEntries(def) {
  const proc = def?.processing;
  if (!proc) return [];
  if (!proc.recipes) return [{ input: proc.input, output: proc.output }];
  return Object.entries(proc.recipes).map(([key, r]) => ({ key, input: r.input, output: r.output }));
}
