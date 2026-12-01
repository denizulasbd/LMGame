// (35.3) İşleme yapılarının (Mandıra) Yapı Bilgi Paneli'ndeki tarif seçimi kutusu: Otomatik ve tanımlı tarifler.
// Paneli yalnızca okur; seçimleri olay olarak yayınlar: ui:setRecipe { buildingId, recipe }.
import { el } from '../dom.js';
import { RESOURCES } from '../../data/resources.js';
import { RECIPE_TEXT } from '../../data/recipes.js';
import { canChooseRecipe, normalizeRecipe, recipeKeys, activeRecipe } from '../../systems/Recipes.js';

const lower = (s) => (s ?? '').toLocaleLowerCase('tr');
const amountsText = (map) => Object.entries(map).map(([k, v]) => `${v} ${lower(RESOURCES[k]?.name ?? k)}`).join(' + ');
const flowText = (input, output) => `${amountsText(input)} → ${amountsText(output)}`;

/** Panel yenileme anahtarı: seçim ya da otomatikte aktif tarif değişince kutu yenilenir. */
export function recipeKey(building, state) {
  if (!canChooseRecipe(building.type) || building.underConstruction || building.ruined) return '';
  return `${building.recipe ?? ''}:${activeRecipe(building, state.resources) ?? ''}`;
}

/** Tarif kutusu düğümleri (tarifsiz / şantiye / harabe yapıda boş dizi). */
export function recipeSection(building, state, { emit }) {
  if (!canChooseRecipe(building.type) || building.underConstruction || building.ruined) return [];
  const current = normalizeRecipe(building.type, building.recipe);
  const active = activeRecipe(building, state.resources);
  const proc = building.definition.processing;
  const keys = recipeKeys(building.type);

  const makeBtn = (label, title, key) => {
    const b = el('button', { className: 'hud-btn craft-mode crop-mode recipe-mode', type: 'button', text: label, title, tabIndex: -1 });
    b.dataset.recipe = key;
    b.classList.toggle('is-active', current === key);
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => emit('ui:setRecipe', { buildingId: building.id, recipe: key }));
    return b;
  };

  const buttons = [makeBtn(RECIPE_TEXT.autoName, RECIPE_TEXT.autoTip, 'auto')];
  for (const key of keys) {
    const spec = proc.recipes[key];
    const flow = flowText(spec.input, spec.output);
    const tip = `${spec.name}${spec.description ? `: ${spec.description}` : ''}\n${RECIPE_TEXT.rateTip(spec.perHour ?? proc.perHour, flow)}`;
    buttons.push(makeBtn(spec.shortName ?? spec.name, tip, key));
  }

  const activeSpec = proc.recipes[active];
  const activeFlow = flowText(activeSpec.input, activeSpec.output);
  return [
    el('div', { className: 'building-section-title', text: RECIPE_TEXT.title }),
    el('div', { className: 'craft-modes crop-modes recipe-modes' }, buttons),
    el('div', { className: 'upgrade-text is-active', text: RECIPE_TEXT.now(activeSpec.name, activeFlow) }),
  ];
}
