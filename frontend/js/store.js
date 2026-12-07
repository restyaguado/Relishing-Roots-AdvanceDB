import { starterRecipes } from './data.js';
import { AppError, friendlyError } from './firebase/errors.js';
import { compressRecipeImage } from './firebase/images.js';

let api, user = null, profile = null, publicRecipes = [], mine = [], favorites = [], sessions = [];
let detail = null, detailKnown = false, initialized = false, pending = false, active = false, cloudReady = false;
let generation = 0, accountStops = [], connectionError = '';
let connected = false, authSeen = false;
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
const detailId = document.body.dataset.page === 'recipe' ? new URLSearchParams(location.search).get('id') : null;
const notify = () => window.dispatchEvent(new Event('rr-change'));
export const onChange = fn => window.addEventListener('rr-change', fn);
export const getUser = () => user;
export const getProfileName = () => profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Home Cook';
export const getSavedRecipes = () => mine;
export const getFavorites = () => favorites;
export const isFavorite = id => favorites.includes(id);
export const getSessions = () => sessions;
export const currentSessionId = () => api?.getCurrentSessionId();
export const isReady = () => initialized && !pending && cloudReady && connected;
export const getAccountScope = () => isReady() && active && user ? generation : null;
export const getConnectionError = () => connectionError;
export { friendlyError, compressRecipeImage };

export function getRecipes() {
  const merged = new Map(starterRecipes.map(r => [r.id, { ...r, ownerId: 'system', visibility: 'public' }]));
  for (const r of [...publicRecipes, ...mine]) merged.set(r.id, r);
  return [...merged.values()].sort((a,b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}
export function findRecipe(id) {
  if (id === detailId && detailKnown) return detail || starterRecipes.find(r => r.id === id);
  return getRecipes().find(r => r.id === id);
}
function report(error) { connectionError = friendlyError(error); notify(); }
function resetAccount() {
  generation++; accountStops.forEach(stop => stop()); accountStops = [];
  user = null; profile = null; mine = []; favorites = []; sessions = []; detail = null; detailKnown = false; active = false;
}
function attachDetail(run) {
  if (!detailId || detailId.includes('/') || detailId.length > 128) return;
  accountStops.push(api.watchRecipe(detailId, value => { if (run === generation) {detail = value; detailKnown = true; notify();} }, error => { if (run === generation) { detail = null; detailKnown = true; report(error); } }));
}
async function activate(firebaseUser) {
  resetAccount(); const run = generation;
  if (!connected) { initialized = false; notify(); return; }
  initialized = false; notify();
  if (!firebaseUser) { initialized = true; attachDetail(run); notify(); return; }
  try {
    const sid = await api.ensureSession(firebaseUser);
    if (run !== generation) return;
    if (!sid) throw new AppError('This login session is unavailable. Sign in again.');
    await api.ensureProfile(firebaseUser);
    if (run !== generation) return;
    await api.recordLogin(firebaseUser.uid);
    if (run !== generation) return;
    user = firebaseUser; active = true;
    const guard = setter => data => {if (run === generation) {setter(data); notify();}};
    const invalid = async () => {
      if (run !== generation) return;
      api.clearLocalSession(); resetAccount(); initialized = true; notify();
      await api.signOut(api.auth).catch(report);
    };
    const fail = error => {if (run === generation) { if (/permission.denied/i.test(error?.code || '')) void invalid(); else { profile = null; mine = []; favorites = []; sessions = []; detail = null; detailKnown = true; report(error); } }};
    accountStops.push(api.watchSession(user.uid,sid,invalid,fail));
    accountStops.push(api.watchProfile(user.uid,guard(v=>profile=v),fail));
    accountStops.push(api.watchMyRecipes(user.uid,guard(v=>mine=v),fail));
    accountStops.push(api.watchFavorites(user.uid,guard(v=>favorites=v),fail));
    accountStops.push(api.watchSessions(user.uid,guard(v=>sessions=v),fail));
    attachDetail(run); initialized = true; notify();
  } catch(error) { if(run===generation){api.clearLocalSession();resetAccount();initialized=true;report(error);await api.signOut(api.auth).catch(report);} }
}
export async function start() {
  try {
    api = await import('./firebase/index.js');
    cloudReady = true;
    api.watchPublicRecipes(null, rows=>{publicRecipes=rows;notify();},error=>{publicRecipes=[];report(error);});
    api.watchConnection(value => {
      if (value === connected) return;
      connected = value;
      if (!value) { resetAccount(); initialized = false; publicRecipes = []; connectionError = 'Connection lost. Reconnecting to the database…'; notify(); }
      else { connectionError = ''; if (authSeen && !pending) void activate(api.auth.currentUser); notify(); }
    });
    api.onAuthStateChanged(api.auth, firebaseUser => {authSeen=true;if(connected&&!pending) void activate(firebaseUser);}, report);
  } catch(error) { initialized = true; connectionError = 'Firebase could not load. Check your internet connection and reload.'; console.error(error); notify(); }
}
function requireAccount() {
  if (!isReady()) throw new AppError('Firebase is still connecting. Please try again.');
  if (!active || !user) throw new AppError('Please log in first.');
  return user;
}
async function authenticate(method, data) {
  if (!isReady()) throw new AppError('Firebase is not ready. Check your connection.');
  pending = true; connectionError = ''; notify();
  try { const signedIn = await api[method](data); await activate(signedIn); if(!active) throw new AppError('Account setup could not finish. Please log in again.'); }
  catch(error) { api.clearLocalSession(); if(api.auth.currentUser) await api.signOut(api.auth).catch(()=>{}); await activate(null); throw error; }
  finally { pending = false; notify(); }
}
export const login = data => authenticate('logIn',data);
export const signup = data => authenticate('signUp',data);
export async function logout() {
  if(!api) return;
  pending=true; resetAccount(); notify();
  try { await api.logOut(); } catch(error) { report(error); } finally {pending=false; await activate(api.auth.currentUser);}
}
export async function addRecipe(input, image) { const owner=requireAccount(); return api.addRecipe(owner,input,image); }
export async function editRecipe(id,input,image) { const owner=requireAccount(); return api.updateRecipe(id,owner,input,image); }
export async function removeRecipe(id) { requireAccount(); return api.deleteRecipe(id); }
export async function toggleFavorite(id) {
  if(isReady() && !user) { location.href='login.html'; return false; }
  const owner = requireAccount(); const next = !isFavorite(id);
  await api.setFavorite(owner.uid,id,next); return next;
}
export async function setProfileName(name) { const owner=requireAccount(); await api.updateDisplayName(owner.uid,name); }
export async function revokeDevice(id) { const owner=requireAccount(); await api.revokeSession(owner.uid,id); }
export function exportLegacyData() {
  const data={}; for(const key of ['recipes','favorites','name']) {try{const raw=localStorage.getItem('relishing-roots:'+key);if(raw!==null)data[key]=JSON.parse(raw);}catch{}}
  if(!Object.keys(data).length) return false;
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='relishing-roots-local-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;
}
export function hasLegacyData(){try{return ['recipes','favorites'].some(k=>localStorage.getItem('relishing-roots:'+k)!==null);}catch{return false;}}
