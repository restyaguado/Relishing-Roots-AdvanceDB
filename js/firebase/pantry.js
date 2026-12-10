import { ref, set, remove, onValue, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import { db } from './app.js';

export function slugifyIngredient(name) {
  return String(name ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function watchPantry(uid, onData, onError) {
  return onValue(ref(db, `pantries/${uid}`), s => {
    const value = s.val() || {};
    const rows = Object.entries(value)
      .map(([id, v]) => ({ id, name: v?.name || id }))
      .sort((a, b) => a.name.localeCompare(b.name));
    onData(rows);
  }, onError);
}

export function setPantryItem(uid, name, present) {
  const id = slugifyIngredient(name);
  if (!id) return Promise.resolve();
  const target = ref(db, `pantries/${uid}/${id}`);
  return present ? set(target, { name: String(name).trim().slice(0, 80), addedAt: serverTimestamp() }) : remove(target);
}
