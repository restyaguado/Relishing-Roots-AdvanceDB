import { getUser, getProfileName, getProfileAvatar, logout, onChange, isReady, isAdmin } from './store.js';
import { el, icon, toastError } from './ui.js';
import { readHint, writeHint } from './hint.js';

const page = document.body.dataset.page;
const header = document.getElementById('site-header');

const menuToggle = el('button', { class: 'menu-toggle', type: 'button', 'aria-label': 'Menu', 'aria-expanded': 'false', 'aria-controls': 'mobile-menu' }, icon('menu'));
const mobileMenu = el('div', { class: 'mobile-menu', id: 'mobile-menu', hidden: '' });
const fab = el('a', { class: 'fab', href: 'add-recipe.html', 'aria-label': 'Add a recipe', hidden: '' }, icon('plus'));
document.body.append(mobileMenu, fab);
const NO_FAB = new Set(['add-recipe', 'login', 'signup', 'admin']);

function closeMenu() {
  mobileMenu.hidden = true;
  menuToggle.setAttribute('aria-expanded', 'false');
}
menuToggle.addEventListener('click', () => {
  const open = mobileMenu.hidden;
  mobileMenu.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
});
document.addEventListener('click', e => {
  if (!mobileMenu.hidden && !mobileMenu.contains(e.target) && !menuToggle.contains(e.target)) closeMenu();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
addEventListener('resize', () => { if (innerWidth > 900) closeMenu(); });

const LINKS = [
  { href: 'index.html', label: 'Home', page: 'home' },
  { href: 'index.html#recipes', label: 'Recipes', page: 'recipes' },
  { href: 'favorites.html', label: 'Favorites', page: 'favorites' },
  { href: 'pantry.html', label: 'My Pantry', page: 'pantry' },
  { href: 'add-recipe.html', label: 'Add recipe', page: 'add-recipe' },
];
const ADMIN_LINKS = [
  { href: 'admin.html', label: 'Dashboard', page: 'admin' },
  { href: 'add-recipe.html', label: 'Add recipe', page: 'add-recipe' },
];
const activeKey = () => (page === 'home' && location.hash === '#recipes' ? 'recipes' : page);
const current = target => (target === activeKey() ? 'page' : null);

async function doLogout(button) {
  const wasAdmin = isAdmin();
  button.disabled = true;
  try { await logout(); location.replace(wasAdmin ? 'login.html' : 'index.html'); }
  catch (error) { toastError(error); button.disabled = false; }
}

let signature = '';
function render() {
  const ready = isReady();
  const user = getUser();
  if (ready) writeHint({ name: user ? getProfileName() : '', admin: Boolean(user) && isAdmin() });
  const hint = ready ? { name: '', admin: false } : readHint();
  const known = Boolean(user) || Boolean(hint.name);
  const name = user ? getProfileName() : hint.name;
  const admin = ready ? Boolean(user) && isAdmin() : hint.admin;
  const links = admin ? ADMIN_LINKS : LINKS;
  const avatarUrl = getProfileAvatar();
  const next = `${user?.uid || ''}|${name}|${avatarUrl}|${ready}|${known}|${activeKey()}|${admin}`;
  if (next === signature) return;
  signature = next;
  let auth;
  let menuExtra = [];
  if (known) {
    const out = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Log out', title: 'Log out', disabled: !user }, icon('logout'));
    out.addEventListener('click', () => doLogout(out));
    auth = [
      el('a', { class: 'avatar-link', href: 'profile.html', 'aria-current': current('profile'), 'aria-label': `Profile: ${name}` },
        el('span', { class: 'avatar', 'aria-hidden': 'true' }, avatarUrl ? el('img', { src: avatarUrl, alt: '' }) : name.charAt(0).toUpperCase()), el('span', { class: 'nav-text' }, name)),
      out,
    ];
    const menuOut = el('button', { class: 'mobile-menu__link mobile-menu__link--action', type: 'button' }, icon('logout'), 'Log out');
    menuOut.addEventListener('click', () => { closeMenu(); doLogout(menuOut); });
    menuExtra = [el('a', { class: 'mobile-menu__link', href: 'profile.html', 'aria-current': current('profile') }, icon('user'), name), menuOut];
  } else {
    auth = page === 'login' || page === 'signup' ? [] : [
      el('a', { class: 'btn btn--ghost btn--sm btn--login', href: 'login.html', 'aria-current': current('login'), 'aria-label': 'Log in' },
        icon('login'), el('span', { class: 'auth-label' }, 'Log in')),
      el('a', { class: 'btn btn--primary btn--sm', href: 'signup.html', 'aria-current': current('signup') }, 'Sign up'),
    ];
  }

  fab.hidden = !known || admin || NO_FAB.has(page);
  document.body.classList.toggle('has-fab', !fab.hidden);
  header.classList.toggle('site-header--admin', admin);
  header.replaceChildren(el('nav', { class: 'navbar', 'aria-label': 'Main' },
    menuToggle,
    el('a', { class: 'brand', href: admin ? 'admin.html' : 'index.html' }, el('img', { src: 'images/logo.svg', alt: '', width: '40', height: '40' }), el('span', null, 'Relishing Roots')),
    el('div', { class: 'nav-links' }, links.map(l => el('a', { href: l.href, 'aria-current': current(l.page) }, l.label))),
    el('div', { class: 'nav-auth' }, auth)));

  mobileMenu.replaceChildren(
    ...links.map(l => el('a', { class: 'mobile-menu__link', href: l.href, 'aria-current': current(l.page) }, l.label)),
    ...menuExtra,
  );
}

const onScroll = () => header.classList.toggle('is-scrolled', scrollY > 4);
addEventListener('scroll', onScroll, { passive: true });
onScroll();
render();
onChange(render);
addEventListener('hashchange', render);
