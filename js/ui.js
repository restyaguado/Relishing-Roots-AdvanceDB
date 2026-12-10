import { isFavorite, toggleFavorite, friendlyError, getUser, isReady } from './store.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function setChildren(node, ...children) {
  node.replaceChildren(...children.flat().filter(child => child != null && child !== false));
}

export function el(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter(child => child != null && child !== false));
  return node;
}

export function icon(name, className = 'icon') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `icons.svg#i-${name}`);
  svg.append(use);
  return svg;
}

export function setIcon(svg, name) {
  svg.querySelector('use').setAttribute('href', `icons.svg#i-${name}`);
}

let toastHost;
export function toast(message, { error = false, iconName } = {}) {
  if (!toastHost) {
    toastHost = el('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
    document.body.append(toastHost);
  }
  const node = el('div', { class: error ? 'toast toast--error' : 'toast' }, icon(iconName || (error ? 'alert' : 'check')), el('span', null, message));
  toastHost.append(node);
  setTimeout(() => {
    node.classList.add('is-leaving');
    node.addEventListener('animationend', () => node.remove(), { once: true });
    setTimeout(() => node.remove(), 400);
  }, error ? 5000 : 2800);
}

export const toastError = error => toast(friendlyError(error), { error: true });

export function confirmDialog({ title, body, confirmLabel, danger = false }) {
  return new Promise(resolve => {
    const ok = el('button', { class: `btn ${danger ? 'btn--danger-solid' : 'btn--primary'}`, type: 'button', value: 'ok' }, confirmLabel);
    const cancel = el('button', { class: 'btn btn--outline', type: 'button', value: 'cancel' }, 'Cancel');
    const dialog = el('dialog', { class: 'confirm', 'aria-labelledby': 'confirm-title' },
      el('h2', { id: 'confirm-title' }, title), body && el('p', null, body), el('div', { class: 'form-actions' }, cancel, ok));
    const finish = value => { dialog.close(); dialog.remove(); resolve(value); };
    ok.addEventListener('click', () => finish(true));
    cancel.addEventListener('click', () => finish(false));
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(false); });
    document.body.append(dialog);
    dialog.showModal();
    cancel.focus();
  });
}

export function formDialog({ title, body, fields = [], confirmLabel, danger = false }) {
  return new Promise(resolve => {
    const controls = fields.map(f => {
      const common = { class: 'control', name: f.name, required: f.required, maxlength: f.max, placeholder: f.placeholder };
      const input = f.type === 'select'
        ? el('select', { class: 'control', name: f.name }, f.options.map(option => el('option', { value: option, selected: option === f.value }, option)))
        : f.type === 'textarea' ? el('textarea', { ...common, rows: f.rows || 3 }, f.value || '')
        : el('input', { ...common, type: 'text', value: f.value || '' });
      return el('label', { class: 'field' }, el('span', { class: 'field__label' }, f.label), input, f.hint && el('span', { class: 'field__hint' }, f.hint));
    });
    const ok = el('button', { class: `btn ${danger ? 'btn--danger-solid' : 'btn--primary'}`, type: 'submit' }, confirmLabel);
    const cancel = el('button', { class: 'btn btn--outline', type: 'button' }, 'Cancel');
    const form = el('form', { class: 'form', method: 'dialog' }, controls, el('div', { class: 'form-actions' }, cancel, ok));
    const dialog = el('dialog', { class: 'confirm confirm--form', 'aria-labelledby': 'form-dialog-title' },
      el('h2', { id: 'form-dialog-title' }, title), body && el('p', null, body), form);
    const finish = value => { dialog.close(); dialog.remove(); resolve(value); };
    form.addEventListener('submit', event => { event.preventDefault(); finish(Object.fromEntries(new FormData(form))); });
    cancel.addEventListener('click', () => finish(null));
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(null); });
    document.body.append(dialog);
    dialog.showModal();
    (dialog.querySelector('.control') || cancel).focus();
  });
}

export function setBusy(button, busy) {
  button.classList.toggle('is-busy', busy);
  button.setAttribute('aria-busy', String(busy));
}

export function recipeUrl(id) {
  return `recipe.html?id=${encodeURIComponent(id)}`;
}

export function authorLabel(recipe) {
  return recipe.ownerId === 'system' ? 'From the Relishing Roots kitchen' : `by ${recipe.authorName || 'a home cook'}`;
}

export function favoriteButton(recipe, { compact = true, onChange } = {}) {
  const button = el('button', { class: compact ? 'heart' : 'btn btn--outline', type: 'button' });
  const svg = icon('heart');
  const label = compact ? null : el('span');
  button.append(svg, ...(label ? [label] : []));
  const paint = () => {
    const active = isFavorite(recipe.id);
    setIcon(svg, active ? 'heart-fill' : 'heart');
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', `${active ? 'Remove' : 'Save'} ${recipe.title} ${active ? 'from' : 'to'} favorites`);
    if (label) label.textContent = active ? 'Saved' : 'Save';
  };
  paint();
  button.addEventListener('click', async () => {
    if (!getUser()) {
      if (isReady()) location.href = `login.html?next=${encodeURIComponent(location.pathname.split('/').pop() + location.search)}`;
      else toast('Still connecting. Try again in a moment.', { error: true, iconName: 'offline' });
      return;
    }
    button.disabled = true;
    try {
      const active = await toggleFavorite(recipe.id);
      if (typeof active !== 'boolean') return;
      paint();
      button.classList.remove('pop'); void button.offsetWidth; button.classList.add('pop');
      toast(active ? 'Saved to favorites' : 'Removed from favorites', { iconName: active ? 'heart-fill' : 'heart' });
      onChange?.(recipe, active);
    } catch (error) { toastError(error); }
    finally { button.disabled = false; }
  });
  button.paint = paint;
  return button;
}

export function createCard(recipe, { matched = [], onFavoriteChange, badge } = {}) {
  const url = recipeUrl(recipe.id);
  return el('article', { class: 'card' },
    el('div', { class: 'card__media' },
      el('img', { src: recipe.image, alt: '', loading: 'lazy', decoding: 'async', width: '400', height: '300' }),
      el('span', { class: 'card__tag' }, recipe.category),
      badge && el('span', { class: 'card__badge' }, badge),
      recipe.visibility === 'private' && el('span', { class: 'card__private' }, icon('lock'), 'Only you'),
      recipe.visibility === 'removed' && el('span', { class: 'card__private card__private--removed' }, icon('ban'), 'Removed'),
      recipe.visibility === 'archived' && el('span', { class: 'card__private' }, icon('lock'), 'Archived')),
    favoriteButton(recipe, { onChange: onFavoriteChange }),
    el('h3', { class: 'card__title' }, el('a', { href: url }, recipe.title)),
    recipe.story && el('p', { class: 'card__story' }, recipe.story),
    el('p', { class: 'card__meta' }, authorLabel(recipe)),
    matched.length > 0 && el('div', { class: 'card__matches', 'aria-label': 'Matching ingredients' }, matched.map(m => el('span', { class: 'chip chip--match' }, icon('check'), m))));
}

const mounted = new WeakMap();

export function renderCards(container, rows, previousIds, options = {}) {
  const old = mounted.get(container) || new Map();
  const next = new Map();
  let fresh = 0;
  const nodes = rows.map(row => {
    const { recipe, matched, badge } = row.recipe ? row : { recipe: row, matched: [], badge: undefined };
    const key = [recipe.id, recipe.updatedAt, recipe.title, recipe.image, badge, matched.join()].join('|');
    let card = old.get(key);
    if (!card) {
      card = createCard(recipe, { matched, badge, onFavoriteChange: options.onFavoriteChange });
      if (!previousIds.has(recipe.id)) { card.classList.add('is-new'); card.style.setProperty('--i', Math.min(fresh++, 12)); }
    }
    next.set(key, card);
    return card;
  });
  const keep = new Set(nodes);
  for (const child of [...container.children]) if (!keep.has(child)) child.remove();
  nodes.forEach((card, i) => { if (container.children[i] !== card) container.insertBefore(card, container.children[i] || null); });
  mounted.set(container, next);
  container.querySelectorAll('.heart').forEach(h => h.paint?.());
  return new Set(rows.map(row => (row.recipe || row).id));
}

export function skeletonCards(count) {
  return Array.from({ length: count }, () => el('article', { class: 'card card--skeleton', 'aria-hidden': 'true' },
    el('div', { class: 'card__media' }),
    el('div', { class: 'skeleton-line skeleton-line--title' }),
    el('div', { class: 'skeleton-line' }),
    el('div', { class: 'skeleton-line skeleton-line--short' })));
}

export function emptyState({ iconName, title, body, action }) {
  return el('div', { class: 'empty', role: 'status' }, icon(iconName), el('h3', null, title), body && el('p', null, body), action);
}
