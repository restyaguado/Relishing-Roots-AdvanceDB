import { getRecipes, getPantry, getUser, isReady, knownLoggedIn, onChange, addPantryItem, removePantryItem } from './store.js';
import { el, icon, renderCards, skeletonCards, emptyState, toastError, setChildren } from './ui.js';
import { pantryMatch } from './search.js';

const form = document.getElementById('stash-form');
const input = document.getElementById('stash-input');
const list = document.getElementById('stash-list');
const matchesGrid = document.getElementById('stash-matches');
const matchesSection = document.getElementById('stash-matches-section');

let lastKey = '';
let shown = new Set();

function render() {
  const user = getUser();
  const pantry = getPantry();
  const key = `${user?.uid || ''}|${isReady()}|${getRecipes().length}|${pantry.map(p => p.id).join()}`;

  if (!isReady() && knownLoggedIn()) {
    if (lastKey !== 'loading') { lastKey = 'loading'; form.hidden = false; list.replaceChildren(); matchesGrid.replaceChildren(...skeletonCards(3)); }
    return;
  }

  if (key === lastKey) return;
  lastKey = key;

  form.hidden = !user;
  if (!user) {
    shown = new Set();
    setChildren(list);
    matchesSection.hidden = false;
    matchesGrid.replaceChildren(emptyState({ iconName: 'leaf', title: 'Log in to use your pantry', body: 'Your pantry is saved to your account, so it follows you to every device.', action: el('a', { class: 'btn btn--primary', href: 'login.html?next=pantry.html' }, 'Log in') }));
    return;
  }

  setChildren(list, pantry.length
    ? pantry.map(item => {
        const remove = el('button', { type: 'button', 'aria-label': `Remove ${item.name}` }, icon('close'));
        remove.addEventListener('click', async () => {
          try { await removePantryItem(item.name); }
          catch (error) { toastError(error); }
        });
        return el('span', { class: 'stash__chip' }, item.name, remove);
      })
    : el('p', { class: 'card__meta' }, 'Nothing added yet. Add what you have on hand below.'));

  matchesSection.hidden = !user;
  if (!user) return;

  if (!pantry.length) {
    shown = new Set();
    matchesGrid.replaceChildren(emptyState({
      iconName: 'leaf',
      title: 'Add a few ingredients to get started',
      body: 'Once you add what you have, we\'ll show every recipe you can already make.',
    }));
    return;
  }

  const recipes = getRecipes();
  const names = pantry.map(p => p.name);
  const rows = recipes
    .map(recipe => ({ recipe, ...pantryMatch(recipe, names) }))
    .filter(row => row.percent > 0)
    .sort((a, b) => b.percent - a.percent)
    .map(row => ({ recipe: row.recipe, matched: row.matched, badge: `${row.percent}% match` }));

  if (!rows.length) {
    shown = new Set();
    matchesGrid.replaceChildren(emptyState({
      iconName: 'search',
      title: 'No recipes match yet',
      body: 'Add a few more staples and we\'ll find something you can cook.',
    }));
    return;
  }
  shown = renderCards(matchesGrid, rows, shown);
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const name = input.value.trim();
  if (!name) return;
  try { await addPantryItem(name); input.value = ''; input.focus(); }
  catch (error) { toastError(error); }
});

onChange(render);
render();
