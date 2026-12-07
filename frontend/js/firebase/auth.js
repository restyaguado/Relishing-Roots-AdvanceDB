import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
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
export async function signUp({ name, email, password }) {
  const displayName = cleanName(name);
  if (String(password ?? '').length < PASSWORD_MIN) throw new AppError(`Password must be at least ${PASSWORD_MIN} characters.`);
  const cred = await createUserWithEmailAndPassword(auth, String(email).trim(), password);
  await updateProfile(cred.user, { displayName });
  return cred.user;
}
export async function logIn({ email, password }) { return (await signInWithEmailAndPassword(auth, String(email).trim(), password)).user; }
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
