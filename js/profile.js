import { getUser, getProfileName, getProfileAvatar, setProfileAvatar, removeProfileAvatar, changeAccountPassword, getSavedRecipes, getFavorites, setProfileName, onChange, getSessions, currentSessionId, revokeDevice, hasLegacyData, exportLegacyData, isReady, isAdmin, guardPage } from './store.js';
import { el, icon, recipeUrl, toast, toastError, emptyState, setBusy, confirmDialog, setChildren } from './ui.js';

const card = document.getElementById('profile-card');
const stats = document.getElementById('stats');
const sessionPanel = document.getElementById('sessions-panel');
const minePanel = document.getElementById('my-recipes-panel');
const securityPanel = document.getElementById('security-panel');
let editing = false, avatarBusy = false, passwordOpen = false;
let headKey = '', extrasKey = '', securityKey = '';

if (new URLSearchParams(location.search).get('welcome')) {
  history.replaceState(null, '', location.pathname);
  onChange(function greet() { if (getUser()) { toast('Account created. Welcome to Relishing Roots!'); removeEventListener('rr-change', greet); } });
}

function nameEditor(name) {
  const input = el('input', { class: 'control', type: 'text', 'aria-label': 'Display name', maxlength: '30', value: name, required: true, autocomplete: 'name' });
  const save = el('button', { class: 'btn btn--primary', type: 'submit' }, 'Save name');
  const form = el('form', { class: 'name-editor' }, input, save, el('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { editing = false; headKey = ''; render(); } }, 'Cancel'));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value) { input.focus(); return; }
    save.disabled = true; setBusy(save, true);
    try { await setProfileName(value); editing = false; headKey = ''; render(); toast('Name updated'); }
    catch (error) { toastError(error); save.disabled = false; setBusy(save, false); }
  });
  queueMicrotask(() => { input.focus(); input.select(); });
  return form;
}

async function handleAvatarFile(input) {
  const file = input.files?.[0];
  input.value = '';
  if (!file || avatarBusy) return;
  avatarBusy = true; headKey = ''; render();
  try { await setProfileAvatar(file); toast('Photo updated'); }
  catch (error) { toastError(error); }
  finally { avatarBusy = false; headKey = ''; render(); }
}
async function handleAvatarRemove() {
  if (avatarBusy) return;
  avatarBusy = true; headKey = ''; render();
  try { await removeProfileAvatar(); toast('Photo removed'); }
  catch (error) { toastError(error); }
  finally { avatarBusy = false; headKey = ''; render(); }
}
function renderHead() {
  const user = getUser();
  const name = getProfileName();
  const avatarUrl = getProfileAvatar();
  const key = `${user?.uid}|${name}|${avatarUrl}|${editing}|${avatarBusy}|${isReady()}`;
  if (key === headKey) return;
  headKey = key;
  document.title = user ? `${name} · Relishing Roots` : 'Profile · Relishing Roots';
  if (!user) {
    setChildren(card, isReady()
      ? emptyState({ iconName: 'user', title: 'Log in to see your profile', body: 'Your recipes and favorites live here.', action: el('a', { class: 'btn btn--primary', href: 'login.html?next=profile.html' }, 'Log in') })
      : emptyState({ iconName: 'leaf', title: 'Loading your profile…' }));
    return;
  }
  const fileInput = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', 'aria-label': 'Change photo', disabled: avatarBusy, onchange: e => handleAvatarFile(e.target) });
  const avatarImg = avatarUrl ? el('img', { src: avatarUrl, alt: '' }) : name.charAt(0).toUpperCase();
  setChildren(card,
    el('div', { class: 'avatar-wrap' },
      el('span', { class: 'avatar', 'aria-hidden': 'true' }, avatarImg),
      el('span', { class: 'avatar-upload', title: avatarBusy ? 'Uploading…' : 'Change photo' }, icon('camera'), fileInput)),
    el('div', { class: 'profile-head__text' },
      editing ? nameEditor(name) : el('h1', null, name),
      el('p', null, user.email)),
    !editing && el('div', { class: 'profile-head__actions' },
      el('button', { class: 'btn btn--outline', type: 'button', onclick: () => { editing = true; render(); } }, icon('edit'), 'Edit name'),
      avatarUrl && el('button', { class: 'btn btn--outline', type: 'button', disabled: avatarBusy, onclick: handleAvatarRemove }, 'Remove photo')));
}

function renderStats() {
  const user = getUser();
  stats.hidden = !user;
  if (!user) return;
  const mine = getSavedRecipes();
  const values = [
    [mine.length, mine.length === 1 ? 'recipe shared' : 'recipes shared'],
    [mine.filter(r => r.visibility === 'private').length, 'kept private'],
    [getFavorites().length, getFavorites().length === 1 ? 'favorite' : 'favorites'],
  ];
  stats.replaceChildren(...values.map(([n, label]) => el('p', { class: 'stat' }, el('strong', null, String(n)), label)));
}

function renderExtras() {
  const user = getUser();
  const mine = getSavedRecipes();
  const sessions = getSessions();
  const current = currentSessionId();
  const key = `${user?.uid}|${mine.map(r => r.id + r.updatedAt + r.visibility).join()}|${sessions.map(s => s.id).join()}|${current}|${hasLegacyData()}`;
  if (key === extrasKey) return;
  extrasKey = key;
  minePanel.hidden = !user;
  sessionPanel.hidden = !(user && isAdmin()) && !(hasLegacyData() && user);

  if (user) setChildren(minePanel, el('h2', null, 'My recipes'), mine.length
    ? el('ul', { class: 'rows rows--tight' }, mine.map(r => el('li', null,
      el('img', { src: r.image, alt: '', loading: 'lazy', width: '56', height: '56' }),
      el('div', { class: 'row-main' }, el('a', { href: recipeUrl(r.id) }, r.title),
        el('p', { class: 'row-sub' }, icon(r.visibility === 'private' ? 'lock' : 'globe'), r.visibility === 'private' ? 'Only you' : 'Everyone')),
      el('a', { class: 'icon-btn', href: `add-recipe.html?id=${encodeURIComponent(r.id)}`, 'aria-label': `Edit ${r.title}` }, icon('edit')))))
    : emptyState({ iconName: 'book', title: 'You haven’t shared a recipe yet', body: 'Start with the one everyone asks you to bring.', action: el('a', { class: 'btn btn--primary', href: 'add-recipe.html' }, 'Add a recipe') }));

  const legacy = hasLegacyData() && el('div', { class: 'notice' }, el('span', null, 'Recipes from the older offline version are still saved in this browser.'),
    el('button', { class: 'btn btn--outline btn--sm', type: 'button', onclick: exportLegacyData }, 'Download backup'));
  if (!isAdmin()) { setChildren(sessionPanel, legacy); return; }
  setChildren(sessionPanel,
    el('h2', null, 'Signed-in devices'),
    user && (sessions.length
      ? el('ul', { class: 'rows' }, sessions.map(s => {
        const isThis = s.id === current;
        const button = isThis ? null : el('button', { class: 'btn btn--outline btn--sm', type: 'button' }, 'Sign out');
        button?.addEventListener('click', async () => {
          if (!await confirmDialog({ title: `Sign out ${s.device}?`, body: 'That device will need to log in again.', confirmLabel: 'Sign out device' })) return;
          button.disabled = true; setBusy(button, true);
          try { await revokeDevice(s.id); toast('Device signed out', { iconName: 'device' }); }
          catch (error) { toastError(error); button.disabled = false; setBusy(button, false); }
        });
        return el('li', null, el('span', { class: 'icon-badge' }, icon('device')),
          el('div', { class: 'row-main' }, el('p', null, s.device),
            el('p', { class: 'row-sub' }, isThis ? el('span', { class: 'this-device' }, 'This device') : `Last active ${new Date(s.lastSeenAtMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`)),
          button);
      }))
      : el('p', null, 'No other devices.')),
    legacy);
}

function passwordForm() {
  const current = el('input', { class: 'control', type: 'password', 'aria-label': 'Current password', placeholder: 'Current password', required: true, autocomplete: 'current-password' });
  const next = el('input', { class: 'control', type: 'password', 'aria-label': 'New password', placeholder: 'New password (min 8 characters)', required: true, minlength: '8', autocomplete: 'new-password' });
  const save = el('button', { class: 'btn btn--primary', type: 'submit' }, 'Update password');
  const cancel = el('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { passwordOpen = false; securityKey = ''; render(); } }, 'Cancel');
  const form = el('form', { class: 'password-form' }, current, next, el('div', { class: 'actions' }, save, cancel));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    save.disabled = true; setBusy(save, true);
    try {
      await changeAccountPassword(current.value, next.value);
      passwordOpen = false; securityKey = ''; render();
      toast('Password updated');
    } catch (error) { toastError(error); save.disabled = false; setBusy(save, false); }
  });
  return form;
}
function renderSecurity() {
  const user = getUser();
  const key = `${user?.uid}|${passwordOpen}`;
  if (key === securityKey) return;
  securityKey = key;
  securityPanel.hidden = !user;
  if (!user) return;
  setChildren(securityPanel, el('h2', null, 'Password'),
    passwordOpen ? passwordForm() : el('button', { class: 'btn btn--outline', type: 'button', onclick: () => { passwordOpen = true; render(); } }, icon('lock'), 'Change password'));
}

function render() { renderHead(); renderStats(); renderExtras(); renderSecurity(); }
onChange(() => { if (!getUser()) { editing = false; passwordOpen = false; } render(); });
render();
guardPage();
