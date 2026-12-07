import { getUser, getProfileName, logout, onChange, friendlyError } from './store.js';
import { el } from './ui.js';
export function renderNavbar() {
  const page = document.body.dataset.page;
  const user = getUser();
  const showLogo = page !== 'login' && page !== 'signup';

  const links = [
    { href: 'index.html', label: 'Home', page: 'home' },
    { href: 'add-recipe.html', label: 'Add Recipe', page: 'add-recipe' },
    { href: 'favorites.html', label: 'Favorites', page: 'favorites' },
    { href: 'profile.html', label: 'Profile', page: 'profile' },
  ];

  const auth = user
    ? [
        el('a', { class: 'navbar__link', href: 'profile.html' }, `Hi, ${getProfileName()}`),
        el(
          'button',
          {
            class: 'btn btn--primary navbar__button',
            type: 'button',
            onclick: async () => { try { await logout(); location.href='index.html'; } catch(error) { alert(friendlyError(error)); } },
          },
          'Log out'
        ),
      ]
    : [
        el('a', { class: 'navbar__link', href: 'signup.html' }, 'Sign up'),
        el('a', { class: 'btn btn--primary navbar__button', href: 'login.html' }, 'Log in'),
      ];

  const nav = el(
    'nav',
    { class: 'navbar', 'aria-label': 'Main' },
    el(
      'a',
      { class: 'navbar__brand', href: 'index.html' },
      showLogo && el('img', { class: 'navbar__logo', src: 'images/logo.svg', alt: 'Relishing Roots logo' }),
      el('span', { class: 'navbar__name' }, 'Relishing Roots')
    ),
    el(
      'div',
      { class: 'navbar__links' },
      links.map((link) =>
        el('a', { href: link.href, 'aria-current': link.page === page ? 'page' : null }, link.label)
      )
    ),
    el('div', { class: 'navbar__auth' }, auth)
  );

  document.getElementById('site-header').replaceChildren(nav);
}

renderNavbar();
onChange(renderNavbar);
