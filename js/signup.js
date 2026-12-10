import { signup, friendlyError, isReady, onChange } from './store.js';
import { setBusy } from './ui.js';
import { setRemember } from './hint.js';
import { wirePasswordToggles } from './auth-form.js';

const form = document.getElementById('signup-form');
const error = document.getElementById('auth-error');
const button = form.querySelector('[type=submit]');
let busy = false;
const update = () => { button.disabled = busy || !isReady(); setBusy(button, busy); };
onChange(update); update();
wirePasswordToggles(form);
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  if (!form.reportValidity()) return;
  busy = true; update(); error.hidden = true;
  try { const values = Object.fromEntries(new FormData(form)); setRemember(Boolean(values.remember)); await signup(values); location.href = 'profile.html?welcome=1'; }
  catch (e) { error.textContent = friendlyError(e); error.hidden = false; }
  finally { busy = false; update(); }
});
