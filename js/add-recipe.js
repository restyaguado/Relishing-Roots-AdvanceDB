import { addRecipe, editRecipe, getAccountScope, getSavedRecipes, isReady, knownLoggedIn, onChange, friendlyError, compressRecipeImage } from './store.js';
const form = document.getElementById('recipe-form');
const access = document.getElementById('recipe-access');
const message = document.getElementById('recipe-access-message');
const loginLink = document.getElementById('recipe-login-link');
const photo = document.getElementById('photo');
const photoName = document.getElementById('photo-name');
const preview = document.getElementById('photo-preview');
const error = document.getElementById('form-error');
const button = form.querySelector('[type=submit]');
const id = new URLSearchParams(location.search).get('id');
let pendingImage = Promise.resolve(null), imageError = false, busy = false, loaded = false, imageRun = 0, scope = null, submitRun = 0;
function showError(text) { error.textContent = text; error.hidden = !text; }
function clearDraft() {
  ++imageRun;
  ++submitRun;
  form.reset();
  photoName.textContent = '';
  preview.removeAttribute('src');
  preview.hidden = true;
  pendingImage = Promise.resolve(null);
  imageError = busy = loaded = false;
  showError('');
}
function update() {
  const nextScope = getAccountScope();
  if (nextScope !== scope) { clearDraft(); scope = nextScope; }
  const r = scope !== null && id ? getSavedRecipes().find(row => row.id === id) : null;
  if (id && !r && loaded) clearDraft();
  if (id && r && !loaded) {
    for (const field of ['title','category','description','story','visibility','ingredients','steps']) {
      form.elements[field].value = Array.isArray(r[field]) ? r[field].join('\n') : r[field] || '';
    }
    preview.src = r.image;
    preview.hidden = false;
    loaded = true;
  }
  const allowed = scope !== null && (!id || loaded);
  form.hidden = !allowed;
  access.hidden = allowed;
  const waiting = !isReady() && knownLoggedIn();
  loginLink.hidden = scope !== null || waiting;
  loginLink.href = `login.html?next=${encodeURIComponent('add-recipe.html' + location.search)}`;
  message.textContent = waiting ? 'Loading…' : scope === null ? 'Please log in to add or edit a recipe.' : 'This recipe is unavailable or you do not have permission to edit it.';
  document.querySelector('.form-title').textContent = id ? 'Edit recipe' : 'Add a recipe';
  document.title = (id ? 'Edit recipe' : 'Add a recipe') + ' · Relishing Roots';
  button.textContent = id ? 'Save changes' : 'Add recipe';
  button.classList?.toggle('is-busy', busy);
  for (const control of form.querySelectorAll('input, select, textarea, button')) control.disabled = !allowed || busy;
}
onChange(update);
update();
photo.addEventListener('change', () => {
  if (scope === null || getAccountScope() !== scope || busy || form.hidden) return;
  const run = ++imageRun;
  const file = photo.files[0];
  showError('');
  imageError = false;
  photoName.textContent = file?.name || '';
  if (!file) { pendingImage = Promise.resolve(null); preview.hidden = true; return; }
  pendingImage = compressRecipeImage(file).then(data => {
    if (run === imageRun) { preview.src = data; preview.hidden = false; }
    return data;
  }).catch(e => {
    if (run === imageRun) { imageError = true; preview.hidden = true; showError(friendlyError(e)); }
    return null;
  });
});
form.addEventListener('submit', async e => {
  e.preventDefault();
  const account = getAccountScope();
  if (account === null || account !== scope || busy || form.hidden || button.disabled) return;
  const data = Object.fromEntries(new FormData(form));
  const run = ++submitRun;
  busy = true;
  update();
  showError('');
  try {
    const image = await pendingImage;
    if (run !== submitRun || account !== getAccountScope()) return;
    if (imageError) throw new Error('Choose a valid photo before saving.');
    const recipeId = id ? (await editRecipe(id, data, image), id) : await addRecipe(data, image);
    if (run === submitRun && account === getAccountScope()) { try { globalThis.sessionStorage?.setItem('rr.flash', id ? 'Changes saved' : 'Recipe added'); } catch {} location.href = 'recipe.html?id=' + encodeURIComponent(recipeId); }
  } catch (e) {
    if (run === submitRun) showError(imageError ? 'Choose a valid photo before saving.' : friendlyError(e));
  } finally {
    if (run === submitRun) { busy = false; update(); }
  }
});
