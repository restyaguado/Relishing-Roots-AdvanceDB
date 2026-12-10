import { ref, get, update, push, onValue, query, limitToLast, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import { db, auth } from './app.js';
import { AppError } from './errors.js';
import { fromSnap } from './recipes.js';

const UID = /^[A-Za-z0-9]{1,128}$/;
const RID = /^[A-Za-z0-9_-]{1,128}$/;
const STATUSES = ['public', 'private', 'removed', 'archived'];
const CATEGORIES = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Dessert', 'Seasonal', 'Comfort', 'Holiday'];

const need = (condition, message) => { if (!condition) throw new AppError(message); };
const adminUid = () => { const user = auth.currentUser; need(user, 'Please log in first.'); return user.uid; };
const uidOf = value => { need(UID.test(value), 'Invalid user.'); return value; };
const ridOf = value => { need(RID.test(value), 'Invalid recipe.'); return value; };
const clip = (value, max) => String(value ?? '').trim().slice(0, max);

const entries = (snapshot, map) => { const out = []; snapshot.forEach(child => { out.push(map(child)); }); return out; };

export async function isAdmin(uid) { return (await get(ref(db, `admins/${uid}`))).val() === true; }
export async function isSuspended(uid) { return (await get(ref(db, `suspended/${uid}`))).exists(); }
export const watchSuspension = (uid, onData, onError) => onValue(ref(db, `suspended/${uid}`), s => onData(s.exists()), onError);

export const watchAdminUsers = (onData, onError) => onValue(ref(db, 'users'), s => onData(entries(s, c => ({ uid: c.key, ...c.val() }))), onError);
export const watchAdmins = (onData, onError) => onValue(ref(db, 'admins'), s => onData(new Set(entries(s, c => c.key))), onError);
export const watchSuspensions = (onData, onError) => onValue(ref(db, 'suspended'), s => onData(Object.fromEntries(entries(s, c => [c.key, c.val()]))), onError);
export const watchAdminRecipes = (onData, onError) => onValue(query(ref(db, 'recipes'), limitToLast(200)), s => onData(entries(s, fromSnap)), onError);
export const watchReports = (onData, onError) => onValue(ref(db, 'reports'), s => {
  const rows = [];
  s.forEach(recipe => { recipe.forEach(report => { rows.push({ recipeId: recipe.key, uid: report.key, ...report.val() }); }); });
  onData(rows);
}, onError);
export const watchPantryTotals = (onData, onError) => onValue(ref(db, 'pantries'), s => {
  const totals = new Map();
  s.forEach(owner => { owner.forEach(item => {
    const row = totals.get(item.key) || { id: item.key, name: item.val().name, users: [] };
    row.users.push(owner.key); totals.set(item.key, row);
  }); });
  onData([...totals.values()].map(row => ({ ...row, count: row.users.length })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)));
}, onError);
export const watchAudit = (onData, onError) => onValue(query(ref(db, 'auditLog'), limitToLast(60)), s => onData(entries(s, c => ({ id: c.key, ...c.val() })).reverse()), onError);

function audit(action, target, detail) {
  const key = push(ref(db, 'auditLog')).key;
  const entry = { by: adminUid(), action, target: clip(target, 160) || action, at: serverTimestamp() };
  if (detail) entry.detail = clip(detail, 200);
  return { [`auditLog/${key}`]: entry };
}
const commit = paths => update(ref(db), paths);

export function setRecipeStatus(recipe, status, note = '') {
  const id = ridOf(recipe.id);
  need(STATUSES.includes(status), 'Invalid status.');
  const reason = clip(note, 200);
  need(status !== 'removed' || reason, 'Add a short reason so the author knows why it was removed.');
  const paths = {
    [`recipes/${id}/visibility`]: status,
    [`recipes/${id}/moderationNote`]: status === 'removed' ? reason : null,
    [`recipes/${id}/updatedAt`]: serverTimestamp(),
    ...audit(status === 'removed' ? 'recipe_removed' : status === 'archived' ? 'recipe_archived' : 'recipe_restored', recipe.title, reason),
  };
  if (status === 'removed') paths[`reports/${id}`] = null;
  return commit(paths);
}
export function editRecipe(recipe, fields) {
  const id = ridOf(recipe.id);
  const title = clip(fields.title, 120), description = clip(fields.description, 500), story = clip(fields.story, 1000);
  need(title, 'Title is required.');
  need(CATEGORIES.includes(fields.category), 'Choose a category.');
  return commit({
    [`recipes/${id}/title`]: title, [`recipes/${id}/description`]: description, [`recipes/${id}/story`]: story,
    [`recipes/${id}/category`]: fields.category, [`recipes/${id}/updatedAt`]: serverTimestamp(),
    ...audit('recipe_edited', title, 'Edited by an administrator'),
  });
}
export function deleteRecipe(recipe) {
  const id = ridOf(recipe.id);
  return commit({ [`recipes/${id}`]: null, [`reports/${id}`]: null, ...audit('recipe_deleted', recipe.title) });
}
export function dismissReports(recipe) {
  const id = ridOf(recipe.id);
  return commit({ [`reports/${id}`]: null, ...audit('reports_dismissed', recipe.title) });
}
export function suspendUser(account, reason) {
  const uid = uidOf(account.uid);
  const text = clip(reason, 200);
  need(text, 'Add a short reason for the suspension.');
  return commit({ [`suspended/${uid}`]: { at: serverTimestamp(), reason: text, by: adminUid() }, [`sessions/${uid}`]: null, ...audit('user_suspended', account.displayName || account.email, text) });
}
export function unsuspendUser(account) {
  return commit({ [`suspended/${uidOf(account.uid)}`]: null, ...audit('user_reinstated', account.displayName || account.email) });
}
export function signOutEverywhere(account) {
  return commit({ [`sessions/${uidOf(account.uid)}`]: null, ...audit('user_signed_out', account.displayName || account.email) });
}
export function removeUser(account, recipes) {
  const uid = uidOf(account.uid);
  const paths = {
    [`users/${uid}`]: null, [`profiles/${uid}`]: null, [`pantries/${uid}`]: null, [`favorites/${uid}`]: null, [`sessions/${uid}`]: null,
    [`suspended/${uid}`]: { at: serverTimestamp(), reason: 'Account removed by an administrator.', by: adminUid() },
    ...audit('user_removed', account.displayName || account.email, `${recipes.length} recipe(s) deleted`),
  };
  for (const recipe of recipes) { const id = ridOf(recipe.id); paths[`recipes/${id}`] = null; paths[`reports/${id}`] = null; }
  return commit(paths);
}
export function removeIngredient(item) {
  const key = clip(item.id, 60);
  need(/^[a-z0-9-]{1,60}$/.test(key), 'Invalid ingredient.');
  const paths = { ...audit('ingredient_removed', item.name, `Removed from ${item.users.length} pantr${item.users.length === 1 ? 'y' : 'ies'}`) };
  for (const uid of item.users) paths[`pantries/${uidOf(uid)}/${key}`] = null;
  return commit(paths);
}
export function reportRecipe(recipeId, reason) {
  const id = ridOf(recipeId);
  const text = clip(reason, 200);
  need(text, 'Tell us briefly what is wrong with this recipe.');
  return update(ref(db, `reports/${id}`), { [adminUid()]: { reason: text, createdAt: serverTimestamp(), recipeId: id } });
}

const SID = /^recipe-[0-9]{1,3}$/;
const sidOf = value => { need(SID.test(value), 'Invalid recipe.'); return value; };
export const watchStarterOverrides = (onData, onError) => onValue(ref(db, 'starterOverrides'), s => onData(Object.fromEntries(entries(s, c => [c.key, c.val()]))), onError);
export function editStarter(recipe, fields) {
  const id = sidOf(recipe.id);
  const title = clip(fields.title, 120);
  need(title, 'Title is required.');
  need(CATEGORIES.includes(fields.category), 'Choose a category.');
  return commit({
    [`starterOverrides/${id}/title`]: title, [`starterOverrides/${id}/category`]: fields.category,
    [`starterOverrides/${id}/description`]: clip(fields.description, 500), [`starterOverrides/${id}/story`]: clip(fields.story, 1000),
    [`starterOverrides/${id}/updatedAt`]: serverTimestamp(), ...audit('recipe_edited', title, 'Edited by an administrator'),
  });
}
export function setStarterStatus(recipe, status) {
  const id = sidOf(recipe.id);
  need(status === null || status === 'archived' || status === 'deleted', 'Invalid status.');
  const paths = { [`starterOverrides/${id}/status`]: status, [`starterOverrides/${id}/updatedAt`]: serverTimestamp(),
    ...audit(status === 'archived' ? 'recipe_archived' : status === 'deleted' ? 'recipe_deleted' : 'recipe_restored', recipe.title) };
  if (status === 'deleted') paths[`reports/${id}`] = null;
  return commit(paths);
}
