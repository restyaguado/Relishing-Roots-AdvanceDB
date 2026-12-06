const STORAGE_KEYS = {
  recipes: 'relishing-roots:recipes',
  favorites: 'relishing-roots:favorites',
  user: 'relishing-roots:user',
  name: 'relishing-roots:name',
};

const DEFAULT_NAME = 'Home Cook';

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function remove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    return;
  }
}

function getSavedRecipes() {
  return load(STORAGE_KEYS.recipes, []);
}

function getRecipes() {
  return [...getSavedRecipes(), ...starterRecipes];
}

function findRecipe(id) {
  return getRecipes().find((recipe) => recipe.id === id);
}

function addRecipe(recipe) {
  const saved = getSavedRecipes();
  saved.unshift({ ...recipe, id: `user-${Date.now()}` });
  return save(STORAGE_KEYS.recipes, saved);
}

function getFavorites() {
  return load(STORAGE_KEYS.favorites, []);
}

function isFavorite(id) {
  return getFavorites().includes(id);
}

function toggleFavorite(id) {
  const favorites = getFavorites();
  const next = favorites.includes(id)
    ? favorites.filter((favorite) => favorite !== id)
    : [...favorites, id];
  save(STORAGE_KEYS.favorites, next);
  return next.includes(id);
}

function getUser() {
  return load(STORAGE_KEYS.user, null);
}

function getProfileName() {
  return load(STORAGE_KEYS.name, DEFAULT_NAME);
}

function setProfileName(name) {
  save(STORAGE_KEYS.name, name);
}

function login({ name, email }) {
  save(STORAGE_KEYS.user, { email });
  save(STORAGE_KEYS.name, name);
}

function logout() {
  remove(STORAGE_KEYS.user);
  remove(STORAGE_KEYS.name);
}
