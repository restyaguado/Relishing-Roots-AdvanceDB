import { findRecipe, onChange, getUser, removeRecipe, reportRecipe, isReady } from './store.js';
import { el, icon, favoriteButton, confirmDialog, formDialog, toast, toastError, authorLabel, emptyState, setBusy, setChildren } from './ui.js';

const view = document.getElementById('recipe-view');
const id = new URLSearchParams(location.search).get('id');
const checked = new Set();
let lastKey = '';
let favorite;

function renderNotFound() {
  document.title = 'Recipe not found · Relishing Roots';
  setChildren(view, el('div', { class: 'page-head' }), emptyState({
    iconName: 'book', title: 'This recipe isn’t here',
    body: 'It may have been deleted, made private, or the link is incomplete.',
    action: el('a', { class: 'btn btn--primary', href: 'index.html' }, 'Browse all recipes'),
  }));
}

function ownerActions(recipe) {
  const del = el('button', { class: 'btn btn--danger', type: 'button' }, icon('trash'), 'Delete');
  del.addEventListener('click', async () => {
    const ok = await confirmDialog({ title: `Delete “${recipe.title}”?`, body: 'This removes it for everyone, including anyone who saved it. You can’t undo this.', confirmLabel: 'Delete recipe', danger: true });
    if (!ok) return;
    del.disabled = true; setBusy(del, true);
    try { await removeRecipe(recipe.id); toast('Recipe deleted', { iconName: 'trash' }); setTimeout(() => { location.href = 'index.html'; }, 500); }
    catch (error) { toastError(error); del.disabled = false; setBusy(del, false); }
  });
  return [el('a', { class: 'btn btn--outline', href: `add-recipe.html?id=${encodeURIComponent(recipe.id)}` }, icon('edit'), 'Edit'), del];
}

function reportAction(recipe) {
  const button = el('button', { class: 'btn btn--ghost', type: 'button' }, icon('flag'), 'Report');
  button.addEventListener('click', async () => {
    const values = await formDialog({ title: 'Report this recipe', body: 'Tell us what is wrong. An administrator will review it.',
      fields: [{ name: 'reason', label: 'What is the problem?', type: 'textarea', required: true, max: 200, placeholder: 'For example: inappropriate photo or text' }], confirmLabel: 'Send report' });
    if (!values) return;
    button.disabled = true;
    try { await reportRecipe(recipe.id, values.reason); toast('Thanks, an administrator will take a look', { iconName: 'flag' }); }
    catch (error) { toastError(error); }
    finally { button.disabled = false; }
  });
  return button;
}

const ownerOf = recipe => recipe.ownerId && recipe.ownerId !== 'system';

function renderRecipe(recipe) {
  document.title = `${recipe.title} · Relishing Roots`;
  const mine = getUser()?.uid === recipe.ownerId;
  favorite = favoriteButton(recipe, { compact: false });
  const ingredients = recipe.ingredients || [];
  const steps = recipe.steps || [];

  setChildren(view,
    el('a', { class: 'back-link', href: 'index.html' }, icon('back'), 'All recipes'),
    el('article', null,
      el('div', { class: 'detail-top' },
        el('img', { class: 'detail-photo', src: recipe.image, alt: recipe.title, width: '960', height: '768' }),
        el('div', { class: 'detail-info' },
          el('p', { class: 'detail-kicker' },
            el('a', { class: 'chip', href: `index.html?category=${encodeURIComponent(recipe.category)}` }, recipe.category),
            el('span', null, authorLabel(recipe)),
            recipe.visibility === 'private' && el('span', { class: 'chip' }, icon('lock'), 'Only you can see this'),
            recipe.visibility === 'removed' && el('span', { class: 'chip chip--alert' }, icon('ban'), `Removed by an administrator${recipe.moderationNote ? `: ${recipe.moderationNote}` : ''}`),
            recipe.visibility === 'archived' && el('span', { class: 'chip chip--alert' }, icon('lock'), 'Archived by an administrator')),
          el('h1', null, recipe.title),
          recipe.description && el('p', { class: 'detail-desc' }, recipe.description),
          el('div', { class: 'detail-actions' }, favorite, mine && recipe.visibility !== 'removed' && recipe.visibility !== 'archived' && ownerActions(recipe), !mine && getUser() && recipe.visibility === 'public' && ownerOf(recipe) && reportAction(recipe)),
          recipe.story && el('blockquote', { class: 'story-note' }, recipe.story, el('small', null, 'The story behind it')))),
      ingredients.length || steps.length
        ? el('div', { class: 'detail-body' },
          el('section', { class: 'ingredients', 'aria-labelledby': 'ing-h' },
            el('h2', { id: 'ing-h' }, 'Ingredients', el('span', null, String(ingredients.length))),
            ingredients.length
              ? el('ul', { class: 'checklist' }, ingredients.map((item, i) => {
                const box = el('input', { type: 'checkbox', checked: checked.has(i) });
                box.addEventListener('change', () => { box.checked ? checked.add(i) : checked.delete(i); });
                return el('li', null, el('label', null, box, el('span', null, item)));
              }))
              : el('p', null, 'No ingredients listed.')),
          el('section', { 'aria-labelledby': 'steps-h' },
            el('h2', { id: 'steps-h' }, 'Steps', el('span', null, String(steps.length))),
            steps.length ? el('ol', { class: 'steps' }, steps.map(step => el('li', null, el('p', null, step)))) : el('p', null, 'No steps listed.')))
        : el('p', { class: 'notice' }, icon('book'), 'No ingredients or steps were added for this recipe.')));
}

function render() {
  const recipe = findRecipe(id);
  const key = recipe ? `${recipe.id}|${recipe.updatedAt}|${recipe.title}|${getUser()?.uid}` : `none|${isReady()}`;
  if (key === lastKey) { favorite?.paint(); return; }
  lastKey = key;
  if (recipe) renderRecipe(recipe);
  else if (isReady()) renderNotFound();
  else setChildren(view, el('div', { class: 'page-head' }), emptyState({ iconName: 'leaf', title: 'Loading recipe…' }));
}

onChange(render);
render();
