import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile, EmailAuthProvider, reauthenticateWithCredential, updatePassword, setPersistence, browserLocalPersistence, browserSessionPersistence } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { ref, get, onValue, update, runTransaction, serverTimestamp, query, orderByChild, equalTo, limitToLast } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import { auth, db } from './app.js';
import { AppError } from './errors.js';
import { endCurrentSession } from './sessions.js';
export const NAME_MAX = 30;
export const PASSWORD_MIN = 8;
function cleanName(name) {
  const value = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (!value || value.length > NAME_MAX) throw new AppError(`Name must be 1–${NAME_MAX} characters.`);
  return value;
}
export async function ensureProfile(user, name) {
  const userRef = ref(db, `users/${user.uid}`), profileRef = ref(db, `profiles/${user.uid}`);
  const fallback = String(name || user.displayName || user.email?.split('@')[0] || 'Home Cook').trim().slice(0, NAME_MAX) || 'Home Cook';
  const existing = await get(userRef);
  const publicProfile = await get(profileRef);
  const displayName = existing.val()?.displayName || publicProfile.val()?.displayName || fallback;
  if (!existing.exists()) await runTransaction(userRef, old => old || { user_ID: user.uid, email: user.email, displayName, role: 'member', createdAt: serverTimestamp(), updatedAt: serverTimestamp(), lastLoginAt: serverTimestamp() }, { applyLocally: false });
  if (!publicProfile.exists()) await runTransaction(profileRef, old => old || { displayName, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }, { applyLocally: false });
}
const persist = remember => setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
export async function signUp({ name, email, password, remember }) {
  const displayName = cleanName(name);
  if (String(password ?? '').length < PASSWORD_MIN) throw new AppError(`Password must be at least ${PASSWORD_MIN} characters.`);
  await persist(remember);
  const cred = await createUserWithEmailAndPassword(auth, String(email).trim(), password);
  await updateProfile(cred.user, { displayName });
  return cred.user;
}
const loginName = value => { const text = String(value).trim(); return text.includes('@') ? text : `${text.toLowerCase()}@relishing-roots.app`; };
export async function logIn({ email, password, remember }) { await persist(remember); return (await signInWithEmailAndPassword(auth, loginName(email), password)).user; }
export async function logOut() { try { await endCurrentSession(); } finally { await signOut(auth); } }
export async function recordLogin(uid) { await update(ref(db, `users/${uid}`), { lastLoginAt: serverTimestamp() }); }
export function watchProfile(uid, onData, onError) { return onValue(ref(db, `users/${uid}`), s => onData(s.exists() ? { uid, ...s.val() } : null), onError); }
export async function updateDisplayName(uid, name) {
  const displayName = cleanName(name);
  await update(ref(db), { [`users/${uid}/displayName`]: displayName, [`users/${uid}/updatedAt`]: serverTimestamp(), [`profiles/${uid}/displayName`]: displayName, [`profiles/${uid}/updatedAt`]: serverTimestamp() });
  if (auth.currentUser?.uid === uid) await updateProfile(auth.currentUser, { displayName }).catch(() => {});
  const mine = await get(query(ref(db, 'recipes'), orderByChild('ownerId'), equalTo(uid), limitToLast(200)));
  const changes = {};
  mine.forEach(s => { changes[`recipes/${s.key}/authorName`] = displayName; changes[`recipes/${s.key}/updatedAt`] = serverTimestamp(); });
  if (Object.keys(changes).length) await update(ref(db), changes);
}
export async function updateAvatar(uid, dataUrl) {
  await update(ref(db), { [`users/${uid}/avatarUrl`]: dataUrl, [`users/${uid}/updatedAt`]: serverTimestamp() });
}
export async function removeAvatar(uid) {
  await update(ref(db), { [`users/${uid}/avatarUrl`]: null, [`users/${uid}/updatedAt`]: serverTimestamp() });
}
export async function changePassword(currentPassword, newPassword) {
  const user = auth.currentUser;
  if (!user?.email) throw new AppError('Please log in again.');
  if (String(newPassword ?? '').length < PASSWORD_MIN) throw new AppError(`Password must be at least ${PASSWORD_MIN} characters.`);
  try { await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, String(currentPassword ?? ''))); }
  catch { throw new AppError('Current password is incorrect.'); }
  await updatePassword(user, newPassword);
}
