import { starterRecipes } from './data.js';
import { AppError, friendlyError } from './firebase/errors.js';
import { compressRecipeImage } from './firebase/images.js';
import { readHint, clearHint } from './hint.js';

let api, user = null, profile = null, publicRecipes = [], mine = [], favorites = [], sessions = [], pantry = [];
let detail = null, detailKnown = false, initialized = false, pending = false, active = false, cloudReady = false, publicLoaded = false;
let starterOverrides = {}, generation = 0, admin = false, leaving = false, accountStops = [], connectionError = '', dropTimer, retryTimer;
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
const detailId = document.body.dataset.page === 'recipe' ? new URLSearchParams(location.search).get('id') : null;
const notify = () => window.dispatchEvent(new Event('rr-change'));
export const onChange = fn => window.addEventListener('rr-change', fn);
export const getUser = () => user;
export const getProfileName = () => profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Home Cook';
export const getProfileAvatar = () => profile?.avatarUrl || '';
export const getSavedRecipes = () => mine;
export const getFavorites = () => favorites;
export const isFavorite = id => favorites.includes(id);
export const getPantry = () => pantry;
export const getSessions = () => sessions;
export const currentSessionId = () => api?.getCurrentSessionId();
export const knownLoggedIn = () => Boolean(readHint().name);
export const isReady = () => initialized && !pending && cloudReady;
export const recipesLoaded = () => publicLoaded;
export const isAdmin = () => admin;
export function adminApi() {
  requireAccount();
  if (!admin) throw new AppError('Administrator access required.');
  return api;
}
export const getAccountScope = () => isReady() && active && user ? generation : null;
export const getConnectionError = () => connectionError;
export { friendlyError, compressRecipeImage };

export const getStarterOverrides = () => starterOverrides;
export function liveStarters() {
  return starterRecipes.filter(r => !starterOverrides[r.id]?.status).map(r => {
    const { title, category, description, story } = starterOverrides[r.id] || {};
    return { ...r, ...(title && { title }), ...(category && { category }), ...(description != null && { description }), ...(story != null && { story }) };
  });
}
export function getRecipes() {
  const merged = new Map(liveStarters().map(r => [r.id, { ...r, ownerId: 'system', visibility: 'public' }]));
  for (const r of [...publicRecipes, ...mine]) merged.set(r.id, r);
  return [...merged.values()].sort((a,b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}
export function findRecipe(id) {
  if (id === detailId && detailKnown) return detail || liveStarters().find(r => r.id === id);
  return getRecipes().find(r => r.id === id);
}
function rememberSignOut(reason) { try { sessionStorage.setItem('rr.signout', String(reason || 'unknown').slice(0, 160)); } catch {} }
const hasSignOutReason = () => { try { return Boolean(sessionStorage.getItem('rr.signout')); } catch { return false; } };
export function takeSignOutReason() { try { const v = sessionStorage.getItem('rr.signout'); sessionStorage.removeItem('rr.signout'); return v; } catch { return null; } }
function report(error) {
  if (/permission.denied/i.test(error?.code || '')) { console.error('Database permission denied. Publish database.rules.json to Firebase.', error); return; }
  connectionError = friendlyError(error); notify();
}
function resetAccount() {
  generation++; accountStops.forEach(stop => stop()); accountStops = [];
  user = null; profile = null; mine = []; favorites = []; sessions = []; pantry = []; detail = null; detailKnown = false; active = false; admin = false;
}
function attachDetail(run) {
  if (!detailId || detailId.includes('/') || detailId.length > 128) return;
  accountStops.push(api.watchRecipe(detailId, value => { if (run === generation) {detail = value; detailKnown = true; notify();} }, error => { if (run === generation) { detail = null; detailKnown = true; report(error); } }, admin));
}
async function activate(firebaseUser) {
  clearTimeout(retryTimer); resetAccount(); const run = generation;
  initialized = false; notify();
  if (!firebaseUser) { initialized = true; attachDetail(run); notify(); return; }
  try {
    if (await api.isSuspended(firebaseUser.uid)) throw new AppError('This account has been suspended. Contact an administrator.');
    if (run !== generation) return;
    const sid = await api.ensureSession(firebaseUser);
    if (run !== generation) return;
    if (!sid) throw new AppError('This login session is unavailable. Sign in again.');
    if (pending) {
      await api.ensureProfile(firebaseUser);
      if (run !== generation) return;
      await api.recordLogin(firebaseUser.uid);
      if (run !== generation) return;
    } else {
      void api.ensureProfile(firebaseUser).then(() => api.recordLogin(firebaseUser.uid)).catch(error => console.warn('Profile sync failed', error));
    }
    admin = await api.isAdmin(firebaseUser.uid).catch(() => false);
    if (run !== generation) return;
    user = firebaseUser; active = true;
    const guard = setter => data => {if (run === generation) {setter(data); notify();}};
    const invalid = async () => {
      if (run !== generation) return;
      if (!hasSignOutReason()) rememberSignOut('session-revoked-or-missing');
      api.clearLocalSession(); resetAccount(); initialized = true; notify();
      await api.signOut(api.auth).catch(report);
    };
    const fail = error => { if (run === generation) { console.error('Account data listener failed', error?.code, error); report(error); } };
    accountStops.push(api.watchSession(user.uid,sid,invalid,fail));
    accountStops.push(api.watchSuspension(user.uid,suspended=>{ if (suspended && run === generation) { rememberSignOut('This account has been suspended.'); void invalid(); } },fail));
    accountStops.push(api.watchProfile(user.uid,guard(v=>profile=v),fail));
    accountStops.push(api.watchMyRecipes(user.uid,guard(v=>mine=v),fail));
    accountStops.push(api.watchFavorites(user.uid,guard(v=>favorites=v),fail));
    accountStops.push(api.watchSessions(user.uid,guard(v=>sessions=v),fail));
    accountStops.push(api.watchPantry(user.uid,guard(v=>pantry=v),fail));
    attachDetail(run); initialized = true; connectionError = ''; notify();
  } catch(error) {
    if (run !== generation) return;
    if (error instanceof AppError || /permission.denied/i.test(error?.code || '')) { rememberSignOut(error?.code || error?.message); api.clearLocalSession(); resetAccount(); initialized = true; report(error); await api.signOut(api.auth).catch(report); return; }
    report(error); retryTimer = setTimeout(() => { if (run === generation) void activate(api.auth.currentUser); }, 3000);
  }
}
export async function start() {
  try {
    api = await import('./firebase/index.js');
    cloudReady = true;
    setTimeout(() => { if (!publicLoaded) { publicLoaded = true; notify(); } }, 6000);
    api.watchPublicRecipes(null, rows => { publicRecipes = rows; publicLoaded = true; notify(); }, error => { publicRecipes = []; publicLoaded = true; report(error); });
    api.watchStarterOverrides(value => { starterOverrides = value; notify(); }, error => console.warn('Built-in recipe overrides unavailable. Publish database.rules.json.', error?.code));
    api.watchConnection(value => {
      clearTimeout(dropTimer);
      if (value) { if (connectionError.startsWith('Connection lost')) connectionError = ''; notify(); }
      else dropTimer = setTimeout(() => { connectionError = 'Connection lost. Reconnecting to the database…'; notify(); }, 4000);
    });
    api.onAuthStateChanged(api.auth, firebaseUser => { if (!pending) void activate(firebaseUser); }, report);
  } catch(error) { initialized = true; publicLoaded = true; connectionError = 'Firebase could not load. Check your internet connection and reload.'; console.error(error); notify(); }
}
function requireAccount() {
  if (!isReady()) throw new AppError('Firebase is still connecting. Please try again.');
  if (!active || !user) throw new AppError('Please log in first.');
  return user;
}
async function authenticate(method, data) {
  if (!isReady()) throw new AppError('Still connecting. Please try again in a moment.');
  pending = true; connectionError = ''; notify();
  try { const signedIn = await api[method](data); await activate(signedIn); if(!active) throw new AppError('Account setup could not finish. Please log in again.'); }
  catch(error) { api.clearLocalSession(); if(api.auth.currentUser) await api.signOut(api.auth).catch(()=>{}); await activate(null); throw error; }
  finally { pending = false; notify(); }
}
export const login = data => authenticate('logIn',data);
export const signup = data => authenticate('signUp',data);
export async function logout() {
  if(!api) return;
  leaving = true; clearHint();
  pending=true; resetAccount(); notify();
  try { await api.logOut(); } catch(error) { report(error); } finally {pending=false; takeSignOutReason(); await activate(api.auth.currentUser);}
}
export async function addRecipe(input, image) { const owner=requireAccount(); return api.addRecipe(owner,input,image); }
export async function editRecipe(id,input,image) { const owner=requireAccount(); return api.updateRecipe(id,owner,input,image); }
export async function removeRecipe(id) { requireAccount(); return api.deleteRecipe(id); }
export async function reportRecipe(id, reason) { requireAccount(); return api.reportRecipe(id, reason); }
export async function toggleFavorite(id) {
  if(isReady() && !user) { location.href='login.html'; return false; }
  const owner = requireAccount(); const next = !isFavorite(id);
  await api.setFavorite(owner.uid,id,next); return next;
}
export async function addPantryItem(name) {
  const trimmed = String(name ?? '').trim();
  if (!trimmed) return;
  const owner = requireAccount();
  if (pantry.some(p => p.name.toLowerCase() === trimmed.toLowerCase())) return;
  await api.setPantryItem(owner.uid, trimmed, true);
}
export async function removePantryItem(name) {
  const owner = requireAccount();
  await api.setPantryItem(owner.uid, name, false);
}
export async function setProfileName(name) { const owner=requireAccount(); await api.updateDisplayName(owner.uid,name); }
export async function setProfileAvatar(file) { const owner=requireAccount(); const dataUrl=await compressRecipeImage(file); await api.updateAvatar(owner.uid,dataUrl); }
export async function removeProfileAvatar() { const owner=requireAccount(); await api.removeAvatar(owner.uid); }
export async function changeAccountPassword(currentPassword,newPassword) { requireAccount(); await api.changePassword(currentPassword,newPassword); }
export async function revokeDevice(id) { const owner=requireAccount(); await api.revokeSession(owner.uid,id); }
const ADMIN_PAGES = new Set(['admin', 'profile', 'add-recipe', 'recipe']);
function enforceRoute() {
  if (!isReady() || leaving || (!user && api?.auth.currentUser)) return;
  const page = document.body.dataset.page;
  const go = href => { leaving = true; location.replace(href); };
  if (page === 'admin') { if (!user) go('login.html'); else if (!admin) go('index.html'); }
  else if (user && admin && !ADMIN_PAGES.has(page)) go('admin.html');
}
onChange(enforceRoute);
export function guardPage() {
  const check = () => {
    if (!isReady() || leaving || user || api?.auth.currentUser) return;
    const here = location.pathname.split('/').pop() + location.search;
    location.replace(`login.html?next=${encodeURIComponent(here)}`);
  };
  onChange(check);
  check();
}
export function exportLegacyData() {
  const data={}; for(const key of ['recipes','favorites','name']) {try{const raw=localStorage.getItem('relishing-roots:'+key);if(raw!==null)data[key]=JSON.parse(raw);}catch{}}
  if(!Object.keys(data).length) return false;
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='relishing-roots-local-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;
}
export function hasLegacyData(){try{return ['recipes','favorites'].some(k=>localStorage.getItem('relishing-roots:'+k)!==null);}catch{return false;}}
