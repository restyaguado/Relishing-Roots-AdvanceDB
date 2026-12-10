import { ref, set, remove, onValue, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import { db } from './app.js';
export function watchFavorites(uid, onData, onError) {
  return onValue(ref(db, `favorites/${uid}`), s => onData(Object.keys(s.val() || {})), onError);
}
export function setFavorite(uid, recipeId, isFavorite) {
  const target = ref(db, `favorites/${uid}/${recipeId}`);
  return isFavorite ? set(target, { recipeId, createdAt: serverTimestamp() }) : remove(target);
}
