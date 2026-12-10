import { start, onChange, getConnectionError, isReady } from './store.js';
import './navbar.js';
import { icon, toast } from './ui.js';

const status = document.getElementById('connection-status');
let last = null;
let slow = false;
setTimeout(() => { slow = true; renderStatus(); }, 4000);
function renderStatus() {
  const error = getConnectionError();
  const text = error || (isReady() || !slow ? '' : 'Connecting to the recipe box…');
  if (text === last) return;
  last = text;
  status.replaceChildren(...(text ? [icon(error ? 'offline' : 'leaf'), text] : []));
  status.hidden = !text;
}
onChange(renderStatus);
renderStatus();

const page = document.body.dataset.page;
const modules = {
  home: () => import('./home.js'),
  favorites: () => import('./favorites.js'),
  recipe: () => import('./recipe.js'),
  profile: () => import('./profile.js'),
  login: () => import('./login.js'),
  signup: () => import('./signup.js'),
  'add-recipe': () => import('./add-recipe.js'),
  pantry: () => import('./pantry.js'),
  admin: () => import('./admin.js'),
};
await modules[page]?.();
try {
  const flash = sessionStorage.getItem('rr.flash');
  if (flash) { sessionStorage.removeItem('rr.flash'); toast(flash); }
} catch {}
void start();
