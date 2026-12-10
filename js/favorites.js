import { getRecipes, getFavorites, getUser, isReady, knownLoggedIn, onChange } from './store.js';
import { el, renderCards, skeletonCards, emptyState } from './ui.js';

const list = document.getElementById('favorites-list');
let shown = new Set();
let lastKey = '';

function render() {
  const user = getUser();
  const favorites = getFavorites();
  const recipes = getRecipes().filter(r => favorites.includes(r.id));
  const key = `${user?.uid}|${isReady()}|${recipes.map(r => r.id + r.updatedAt).join()}`;
  if (key === lastKey) return;
  lastKey = key;
  if (!user) {
    shown = new Set();
    if (isReady() || !knownLoggedIn()) list.replaceChildren(emptyState({ iconName: 'heart', title: 'Log in to see your favorites', body: 'Favorites are saved to your account so they follow you to every device.', action: el('a', { class: 'btn btn--primary', href: 'login.html?next=favorites.html' }, 'Log in') }));
    else list.replaceChildren(...skeletonCards(3));
    return;
  }
  if (!recipes.length) {
    shown = new Set();
    list.replaceChildren(emptyState({ iconName: 'heart', title: 'No favorites yet', body: 'Tap the heart on any recipe to keep it here.', action: el('a', { class: 'btn btn--primary', href: 'index.html' }, 'Browse recipes') }));
    return;
  }
  shown = renderCards(list, recipes, shown);
}

onChange(render);
render();
