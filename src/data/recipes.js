// (35.3) İşleme yapılarında tarif seçimi metinleri. Saf hesaplar systems/Recipes.js, olaylar systems/RecipeSystem.js,
// panel kartı ui/components/recipeCards.js.
export const RECIPE_TEXT = {
  title: 'Tarif',
  autoName: 'Otomatik',
  autoTip: 'Kilerde hangi ham malzeme daha çoksa onu işler',
  now: (name, flow) => `Şimdi: ${name} (${flow})`,
  toast: (buildingName, recipeName) => `${buildingName}: artık ${recipeName} yapılacak`,
  toastAuto: (buildingName) => `${buildingName}: artık otomatik tarif seçilecek`,
  rateTip: (perHour, flow) => `Saatte ${perHour} kez: ${flow}`,
};
