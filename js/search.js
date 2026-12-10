export function parseTerms(query) {
  return [...new Set(String(query ?? '').toLowerCase().split(',').map(t => t.trim().replace(/\s+/g, ' ')).filter(Boolean))].slice(0, 10);
}

export function matchRecipe(recipe, terms) {
  if (!terms.length) return { ok: true, matched: [] };
  const ingredients = (recipe.ingredients || []).map(i => String(i).toLowerCase());
  const text = `${recipe.title} ${recipe.category} ${recipe.description || ''}`.toLowerCase();
  const matched = [];
  for (const term of terms) {
    const inIngredients = ingredients.some(i => i.includes(term));
    if (inIngredients) matched.push(term);
    else if (!text.includes(term)) return { ok: false, matched: [] };
  }
  return { ok: true, matched };
}

export function pantryMatch(recipe, pantryNames) {
  const ingredients = (recipe.ingredients || []).map(i => String(i).toLowerCase());
  if (!ingredients.length || !pantryNames.length) return { percent: 0, matched: [] };
  const terms = pantryNames.map(n => String(n).toLowerCase());
  const matched = new Set();
  let hitLines = 0;
  for (const line of ingredients) {
    const hit = terms.find(term => line.includes(term));
    if (hit) { hitLines++; matched.add(pantryNames[terms.indexOf(hit)]); }
  }
  return { percent: Math.round((hitLines / ingredients.length) * 100), matched: [...matched] };
}

export function searchRecipes(recipes, query, category = 'All') {
  const terms = parseTerms(query);
  const rows = [];
  recipes.forEach((recipe, index) => {
    if (category !== 'All' && recipe.category !== category) return;
    const { ok, matched } = matchRecipe(recipe, terms);
    if (ok) rows.push({ recipe, matched, index });
  });
  if (terms.length) rows.sort((a, b) => b.matched.length - a.matched.length || a.index - b.index);
  return { terms, rows };
}
