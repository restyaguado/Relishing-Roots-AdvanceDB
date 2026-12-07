import { getRecipes, getFavorites, onChange } from './store.js';
import { el, renderCards } from './ui.js';
(() => {
  const list = document.getElementById('favorites-list');
  let shownIds = new Set();

  function render() {
    const favorites = getFavorites();
    const recipes = getRecipes().filter((recipe) => favorites.includes(recipe.id));

    if (recipes.length === 0) {
      list.replaceChildren(
        el(
          'p',
          { class: 'notice notice--centered', role: 'status' },
          'No favorites yet, you can tap the heart button on a recipe to save it here.'
        )
      );
      shownIds = new Set();
      return;
    }

    shownIds = renderCards(list, recipes, shownIds, (recipe, active) => {
      if (!active) render();
    });
  }

  onChange(render);
  render();
})();
