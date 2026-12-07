import { getRecipes, getFavorites, onChange } from './store.js';
import { el, renderCards } from './ui.js';
(() => {
  const list = document.getElementById('recipe-list');
  const form = document.getElementById('search-form');
  const input = document.getElementById('search-input');
  const filterButtons = [...document.querySelectorAll('[data-filter]')];

  let activeFilter = 'All';
  let shownIds = new Set();

  function render() {
    const query = input.value.trim().toLowerCase();
    const matches = getRecipes().filter((recipe) => {
      const inCategory = activeFilter === 'All' || recipe.category === activeFilter;
      const inSearch =
        recipe.title.toLowerCase().includes(query) ||
        recipe.category.toLowerCase().includes(query);
      return inCategory && inSearch;
    });

    if (matches.length === 0) {
      list.replaceChildren(el('p', { class: 'notice', role: 'status' }, 'No recipes found.'));
      shownIds = new Set();
      return;
    }

    shownIds = renderCards(list, matches, shownIds);
  }

  filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      activeFilter = button.dataset.filter;
      filterButtons.forEach((other) => {
        const active = other === button;
        other.classList.toggle('is-active', active);
        other.setAttribute('aria-pressed', active);
      });
      render();
    });
  });

  input.addEventListener('input', render);
  form.addEventListener('submit', (event) => event.preventDefault());

  onChange(render);
  render();
})();
