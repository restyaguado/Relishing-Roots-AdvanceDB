import { isFavorite, toggleFavorite, friendlyError } from './store.js';
const HEART_FILLED = '\u2665\uFE0E';
const HEART_EMPTY = '\u2661';

export function el(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) {
      node.addEventListener(key.slice(2), value);
    } else if (key === 'class') {
      node.className = value;
    } else {
      node.setAttribute(key, value === true ? '' : value);
    }
  }
  node.append(...children.flat().filter((child) => child != null && child !== false));
  return node;
}

const revealObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    }
  },
  { threshold: 0.15 }
);

export function reveal(node) {
  revealObserver.observe(node);
}

document.querySelectorAll('.reveal').forEach(reveal);

export function recipeUrl(id) {
  return `recipe.html?id=${encodeURIComponent(id)}`;
}

export function createCard(recipe, onFavoriteChange) {
  const url = recipeUrl(recipe.id);
  const heart = el('button', { class: 'heart', type: 'button' });

  function paintHeart(active) {
    heart.textContent = active ? HEART_FILLED : HEART_EMPTY;
    heart.setAttribute('aria-label', active ? 'Remove from favorites' : 'Add to favorites');
  }

  paintHeart(isFavorite(recipe.id));
  heart.addEventListener('click', async () => {
    heart.disabled = true;
    try { const active = await toggleFavorite(recipe.id); paintHeart(active); if (onFavoriteChange) onFavoriteChange(recipe, active); }
    catch(error) { alert(friendlyError(error)); } finally { heart.disabled = false; }
  });

  return el(
    'article',
    { class: 'recipe-card' },
    el(
      'a',
      { class: 'recipe-card__media', href: url },
      el('img', {
        class: 'recipe-card__image',
        src: recipe.image,
        alt: recipe.title,
        loading: 'lazy',
        decoding: 'async',
      }),
      el('span', { class: 'recipe-card__tag' }, recipe.category)
    ),
    el('h3', { class: 'recipe-card__title' }, el('a', { href: url }, recipe.title)),
    el('p', { class: 'recipe-card__description' }, recipe.description),
    el('hr'),
    el(
      'div',
      { class: 'recipe-card__footer' },
      el('p', { class: 'recipe-card__story' }, `"${recipe.story}"`),
      heart
    )
  );
}

export function renderCards(container, recipes, previousIds, onFavoriteChange) {
  const wrappers = recipes.map((recipe) => {
    const alreadyShown = previousIds.has(recipe.id);
    return el(
      'div',
      { class: alreadyShown ? 'reveal is-visible' : 'reveal' },
      createCard(recipe, onFavoriteChange)
    );
  });
  container.replaceChildren(...wrappers);
  wrappers.filter((wrapper) => !wrapper.classList.contains('is-visible')).forEach(reveal);
  return new Set(recipes.map((recipe) => recipe.id));
}

export function nameFromEmail(email) {
  const prefix = email.trim().split('@')[0];
  return prefix.charAt(0).toUpperCase() + prefix.slice(1);
}
