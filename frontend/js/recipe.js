import { findRecipe, isFavorite, toggleFavorite, onChange, getUser, removeRecipe, friendlyError, isReady } from './store.js';
import { el } from './ui.js';
(() => {
  const view = document.getElementById('recipe-view');
  const id = new URLSearchParams(location.search).get('id');
  let recipe;

  function renderNotFound() {
    document.title = 'Recipe not found · Relishing Roots';
    view.className = 'page page--center page--centered-text';
    view.replaceChildren(
      el(
        'div',
        { class: 'panel not-found' },
        el('h1', { class: 'script-title' }, 'Recipe not found'),
        el('p', { class: 'not-found__text' }, "That recipe doesn't exist."),
        el('a', { class: 'btn btn--primary btn--md not-found__link', href: 'index.html' }, 'Back to all recipes')
      )
    );
  }

  function section(title, listTag, items) {
    return el(
      'section',
      { class: 'detail__section' },
      el('h2', null, title),
      el(listTag, { class: `detail__list detail__list--${listTag}` }, items.map((item) => el('li', null, item)))
    );
  }

  function renderRecipe() {
    document.title = `${recipe.title} · Relishing Roots`;

    const favoriteButton = el('button', { class: 'detail__favorite', type: 'button' });
    function paintFavorite() {
      const active = isFavorite(recipe.id);
      favoriteButton.textContent = active ? 'Remove from favorites' : 'Save to favorites';
      favoriteButton.classList.toggle('is-active', active);
    }
    paintFavorite();
    favoriteButton.addEventListener('click', async () => {
      favoriteButton.disabled=true; try { await toggleFavorite(recipe.id); paintFavorite(); } catch(error) { alert(friendlyError(error)); } finally { favoriteButton.disabled=false; }
    });

    const hasIngredients = recipe.ingredients && recipe.ingredients.length > 0;
    const hasSteps = recipe.steps && recipe.steps.length > 0;

    view.replaceChildren(
      el(
        'div',
        { class: 'detail' },
        el('a', { class: 'detail__back', href: 'index.html' }, '\u2190 Back to all recipes'),
        el(
          'article',
          { class: 'detail__card' },
          el(
            'div',
            { class: 'detail__media' },
            el('img', { class: 'detail__image', src: recipe.image, alt: recipe.title }),
            el('span', { class: 'detail__tag' }, recipe.category)
          ),
          el(
            'div',
            { class: 'detail__header' },
            el(
              'div',
              null,
              el('h1', { class: 'script-title' }, recipe.title),
              el('p', { class: 'detail__description' }, recipe.description)
            ),
            favoriteButton
          ),
          getUser()?.uid === recipe.ownerId && el('div', {class:'recipe-actions'}, el('a',{class:'btn btn--light btn--sm',href:'add-recipe.html?id='+encodeURIComponent(recipe.id)},'Edit recipe'),el('button',{class:'btn btn--light btn--sm',type:'button',onclick:async()=>{if(!confirm('Delete this recipe?'))return;try{await removeRecipe(recipe.id);location.href='index.html';}catch(error){alert(friendlyError(error));}}},'Delete recipe')),
          recipe.visibility === 'private' && el('p',{class:'notice'},'Private recipe — only you can see it.'),
          recipe.story && el('p', { class: 'detail__story' }, `"${recipe.story}"`),
          hasIngredients && section('Ingredients', 'ul', recipe.ingredients),
          hasSteps && section('Steps', 'ol', recipe.steps),
          !hasIngredients && !hasSteps &&
            el('p', { class: 'detail__empty' }, 'No ingredients or steps were added for this recipe.')
        )
      )
    );
  }

  function render(){ recipe=findRecipe(id); if(recipe) renderRecipe(); else if(isReady()) renderNotFound(); else view.replaceChildren(el('p',{class:'notice'},'Connecting to Firebase…')); }
  onChange(render); render();
})();
