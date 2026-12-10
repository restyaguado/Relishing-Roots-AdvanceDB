import { getRecipes, getPantry, getUser, onChange, recipesLoaded } from './store.js';
import { el, icon, renderCards, skeletonCards, emptyState } from './ui.js';
import { searchRecipes } from './search.js';

const list = document.getElementById('recipe-list');
const form = document.getElementById('search-form');
const input = document.getElementById('search-input');
const count = document.getElementById('result-count');
const heading = document.getElementById('recipes-heading');
const filters = [...document.querySelectorAll('[data-filter]')];
const hint = document.querySelector('.pantry__hint');

const params = new URLSearchParams(location.search);
let category = filters.some(b => b.dataset.filter === params.get('category')) ? params.get('category') : 'All';
input.value = (params.get('q') || '').slice(0, 200);
let shown = new Set();
let lastKey = '';

let pantryChip = null;
let pantryLabel = null;
let pantrySignature = '';
function renderPantryChip() {
  const pantry = getPantry();
  const signature = `${getUser()?.uid || ''}|${pantry.length}`;
  if (signature === pantrySignature) return;
  pantrySignature = signature;
  if (getUser() && pantry.length) {
    if (!pantryChip) {
      pantryLabel = el('span', null, '');
      pantryChip = el('button', { class: 'chip chip--match', type: 'button' }, icon('leaf'), pantryLabel);
      pantryChip.addEventListener('click', () => {
        input.value = getPantry().map(p => p.name).join(', ');
        syncUrl(); render(); input.focus();
      });
      hint.append(pantryChip);
    }
    pantryLabel.textContent = ` Use my pantry (${pantry.length})`;
  } else if (pantryChip) {
    pantryChip.remove();
    pantryChip = null;
  }
}

function syncUrl() {
  const next = new URLSearchParams();
  if (input.value.trim()) next.set('q', input.value.trim());
  if (category !== 'All') next.set('category', category);
  const qs = next.toString();
  history.replaceState(null, '', (qs ? `?${qs}` : location.pathname) + location.hash);
}

function render() {
  renderPantryChip();
  if (!recipesLoaded()) {
    if (lastKey !== 'loading') { lastKey = 'loading'; list.replaceChildren(...skeletonCards(6)); }
    count.textContent = 'Loading recipes…';
    return;
  }
  const recipes = getRecipes();
  const { terms, rows } = searchRecipes(recipes, input.value, category);
  const key = `${input.value}|${category}|${rows.map(r => r.recipe.id + r.recipe.updatedAt + r.recipe.title).join()}|${recipes.length}`;
  filters.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === category)));
  heading.textContent = terms.length ? 'Recipes you can make' : category === 'All' ? 'All recipes' : category;
  count.textContent = `${rows.length} ${rows.length === 1 ? 'recipe' : 'recipes'}`;
  if (key === lastKey) { list.querySelectorAll('.heart').forEach(h => h.paint?.()); return; }
  const wasLoading = lastKey === 'loading';
  lastKey = key;
  if (wasLoading) list.replaceChildren();
  if (!rows.length) {
    shown = new Set();
    list.replaceChildren(emptyState({
      iconName: 'search',
      title: terms.length ? `Nothing uses ${terms.join(' and ')} yet` : 'No recipes in this category yet',
      body: terms.length ? 'Try fewer ingredients, check the spelling, or add the recipe your family makes with them.' : 'Be the first to add one.',
      action: el('a', { class: 'btn btn--primary', href: 'add-recipe.html' }, 'Add a recipe'),
    }));
    return;
  }
  shown = renderCards(list, rows, shown);
}

filters.forEach(button => button.addEventListener('click', () => { category = button.dataset.filter; syncUrl(); render(); }));
let timer;
input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { syncUrl(); render(); }, 120); });
form.addEventListener('submit', event => {
  event.preventDefault();
  syncUrl(); render();
  heading.closest('section').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
});
document.querySelectorAll('[data-try]').forEach(chip => chip.addEventListener('click', () => {
  input.value = chip.dataset.try; syncUrl(); render(); input.focus();
}));

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let userScrolled = false;
const jump = () => { if (location.hash === '#recipes' && !userScrolled) document.getElementById('recipes').scrollIntoView({ block: 'start' }); };
['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(type => addEventListener(type, () => { userScrolled = true; }, { passive: true, once: true }));
addEventListener('hashchange', () => { userScrolled = false; if (location.hash === '#recipes') document.getElementById('recipes').scrollIntoView({ behavior: 'instant', block: 'start' }); });
addEventListener('load', jump);
onChange(() => { render(); jump(); });
render();
jump();
