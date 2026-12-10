import { setIcon } from './ui.js';

const NEXT = /^(?:index|favorites|pantry|admin|profile|add-recipe|recipe)\.html(?:\?id=[A-Za-z0-9_-]{1,128})?$/;

export function safeNext(fallback) {
  const next = new URLSearchParams(location.search).get('next') || '';
  return NEXT.test(next) ? next : fallback;
}

export function wirePasswordToggles(root) {
  root.querySelectorAll('[data-reveal]').forEach(button => {
    const input = button.parentElement.querySelector('input');
    button.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(show));
      button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      setIcon(button.querySelector('svg'), show ? 'eye-off' : 'eye');
    });
  });
}
