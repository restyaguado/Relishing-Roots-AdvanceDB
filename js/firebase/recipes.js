import { ref, get, set, update, remove, push, onValue, query, orderByChild, equalTo, limitToLast, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import { db, auth } from './app.js';
import { AppError } from './errors.js';
import { compressRecipeImage, isRecipeImage } from './images.js';

export const CATEGORIES = ['Breakfast', 'Dinner', 'Dessert', 'Seasonal', 'Comfort', 'Holiday'];
export { MAX_IMAGE_BYTES } from './images.js';

function need(condition, message) {
  if (!condition) throw new AppError(message);
}

const toLines = (value) =>
  (Array.isArray(value) ? value : String(value ?? '').split('\n'))
    .map((line) => String(line).trim())
    .filter(Boolean);

export function cleanRecipeInput(input) {
  const title = String(input.title ?? '').trim();
  const description = String(input.description ?? '').trim();
  const story = String(input.story ?? '').trim();
  const ingredients = toLines(input.ingredients);
  const steps = toLines(input.steps);
  const category = input.category;
  const visibility = input.visibility === 'private' ? 'private' : 'public';

  need(title.length >= 1 && title.length <= 120, 'Title must be 1–120 characters.');
  need(description.length <= 500, 'Description must be 500 characters or fewer.');
  need(story.length <= 1000, 'Story must be 1000 characters or fewer.');
  need(CATEGORIES.includes(category), 'Please choose a category.');
  need(ingredients.length <= 30 && steps.length <= 30, 'Up to 30 ingredients and 30 steps.');
  need([...ingredients, ...steps].every((line) => line.length <= 300), 'Each line must be 300 characters or fewer.');

  return { title, description, story, category, ingredients, steps, visibility };
}

async function recipeImage(file) {
  if (typeof file === 'string') {
    need(isRecipeImage(file, false), 'Invalid photo.');
    return { imagePath: '', imageUrl: file };
  }
  return { imagePath: '', imageUrl: file ? await compressRecipeImage(file) : '' };
}

function assertCurrentUser(user) {
  need(user && auth.currentUser === user, 'Your account changed. Please sign in and try again.');
}

async function authorNameFor(uid) {
  const snap = await get(ref(db, `profiles/${uid}`));
  need(snap.exists(), 'Your profile is missing. Please log out and back in.');
  return snap.val().displayName;
}
const localImage = url => url.startsWith('data:') ? url : url.replace(/^\/?(?:ImagesForRecipe|images\/recipes)\//i, 'images/recipes/').replace(/\.(?:jpe?g|png)$/i, '.webp');
export function fromSnap(snap) {
  const d = snap.val();
  const lines = v => Object.entries(v || {}).sort((a,b) => Number(a[0])-Number(b[0])).map(x=>x[1]).filter(x=>typeof x==='string');
  return { ...d, id: snap.key, image: isRecipeImage(d.imageUrl) ? localImage(d.imageUrl) : 'images/default-recipe.svg', ingredients: lines(d.ingredients), steps: lines(d.steps), createdAtMs: Number(d.createdAt) || 0 };
}
function recipeRef(id) { need(typeof id==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(id), 'Invalid recipe ID.'); return ref(db, `recipes/${id}`); }
export async function addRecipe(user, input, file) {
  assertCurrentUser(user);
  const data = cleanRecipeInput(input), authorName = await authorNameFor(user.uid), image = await recipeImage(file);
  assertCurrentUser(user);
  const target = push(ref(db,'recipes'));
  await set(target, { ownerId: user.uid, authorName, ...data, ...image, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return target.key;
}
export async function updateRecipe(recipeId, user, input, newFile) {
  assertCurrentUser(user);
  const target = recipeRef(recipeId), existing = await get(target);
  need(existing.exists() && existing.val().ownerId === user.uid, 'You can only edit your own recipes.');
  const old = existing.val(), data = cleanRecipeInput(input), authorName = await authorNameFor(user.uid);
  const image = newFile ? await recipeImage(newFile) : { imagePath:'', imageUrl: isRecipeImage(old.imageUrl,false) ? old.imageUrl : '' };
  assertCurrentUser(user);
  await set(target, { ownerId: user.uid, authorName, ...data, ...image, createdAt: old.createdAt, updatedAt: serverTimestamp() });
}
export async function deleteRecipe(recipeId) {
  const user = auth.currentUser; assertCurrentUser(user);
  const target = recipeRef(recipeId), existing = await get(target);
  need(existing.exists() && existing.val().ownerId === user.uid, 'You can only delete your own recipes.');
  assertCurrentUser(user); await remove(target);
}
function watchRows(q, predicate, onData, onError) {
  return onValue(q, s => { const rows=[]; s.forEach(child=>{const row=fromSnap(child); if(predicate(row)) rows.push(row);}); onData(rows); }, onError);
}
export function watchPublicRecipes(_arg,onData,onError) { return watchRows(query(ref(db,'recipes'),orderByChild('visibility'),equalTo('public'),limitToLast(200)), r=>r.visibility==='public',onData,onError); }
export function watchMyRecipes(uid,onData,onError) { return watchRows(query(ref(db,'recipes'),orderByChild('ownerId'),equalTo(uid),limitToLast(200)), r=>r.ownerId===uid && auth.currentUser?.uid===uid,onData,onError); }
export function watchRecipe(id,onData,onError,asAdmin=false) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) { onData(null); return ()=>{}; }
  return onValue(recipeRef(id), s=>{ const d=s.val(); onData(d && (asAdmin||d.visibility==='public'||d.ownerId===auth.currentUser?.uid) ? fromSnap(s):null); }, e=>{ if(String(e.code).toLowerCase()==='permission_denied'||String(e.code).toLowerCase()==='permission-denied')onData(null);else onError?.(e); });
}
