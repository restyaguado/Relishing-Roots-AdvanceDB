import { start, onChange, getConnectionError, isReady } from './store.js';
import './navbar.js';
const status = document.getElementById('connection-status');
function renderStatus() {
  const error = getConnectionError();
  status.textContent = error || (isReady() ? '' : 'Connecting to Firebase…');
  status.hidden = !status.textContent;
}
onChange(renderStatus); renderStatus();
const page = document.body.dataset.page;
const modules = {home:()=>import('./home.js'),favorites:()=>import('./favorites.js'),recipe:()=>import('./recipe.js'),profile:()=>import('./profile.js'),login:()=>import('./login.js'),signup:()=>import('./signup.js'),'add-recipe':()=>import('./add-recipe.js')};
await modules[page]?.();
void start();
