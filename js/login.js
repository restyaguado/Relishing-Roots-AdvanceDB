import { login, friendlyError, isReady, isAdmin, onChange, takeSignOutReason } from './store.js';
import { setBusy } from './ui.js';
import { setRemember } from './hint.js';
import { safeNext, wirePasswordToggles } from './auth-form.js';

const form = document.getElementById('login-form');
const error = document.getElementById('auth-error');
const button = form.querySelector('[type=submit]');
let busy = false;
const reason = takeSignOutReason();
if (reason) { error.textContent = /\s/.test(reason) ? reason : `You were signed out (${reason}). Please log in again.`; error.hidden = false; }
const update = () => { button.disabled = busy || !isReady(); setBusy(button, busy); };
onChange(update); update();
wirePasswordToggles(form);
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  if (!form.reportValidity()) return;
  busy = true; update(); error.hidden = true;
  try { const values = Object.fromEntries(new FormData(form)); setRemember(Boolean(values.remember)); await login(values); location.href = isAdmin() ? 'admin.html' : safeNext('index.html'); }
  catch (e) { error.textContent = friendlyError(e); error.hidden = false; }
  finally { busy = false; update(); }
});
