import { getUser, isReady, isAdmin, adminApi, onChange, getStarterOverrides } from './store.js';
import { starterRecipes } from './data.js';
import { readHint } from './hint.js';
import { el, icon, toast, toastError, confirmDialog, formDialog, emptyState, setBusy, setChildren } from './ui.js';

const app = document.getElementById('admin-app');
const tabsNav = document.getElementById('admin-tabs');
const panel = document.getElementById('admin-panel');
const CATEGORIES = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Dessert', 'Seasonal', 'Comfort', 'Holiday'];
const TABS = [
  { id: 'overview', label: 'Overview', icon: 'chart' },
  { id: 'recipes', label: 'Recipes', icon: 'book' },
  { id: 'reports', label: 'Reports', icon: 'flag' },
  { id: 'users', label: 'Users', icon: 'users' },
  { id: 'activity', label: 'Activity', icon: 'activity' },
];
const ACTIONS = {
  recipe_removed: ['ban', 'removed the recipe'], recipe_archived: ['archive', 'archived the recipe'], recipe_restored: ['undo', 'restored the recipe'], recipe_edited: ['edit', 'edited the recipe'],
  recipe_deleted: ['trash', 'deleted the recipe'], reports_dismissed: ['check', 'dismissed reports on'], user_suspended: ['ban', 'suspended'],
  user_reinstated: ['undo', 'reinstated'], user_signed_out: ['logout', 'signed out'], user_removed: ['trash', 'removed the user'],
  ingredient_removed: ['leaf', 'removed the ingredient'],
};

const data = { users: null, admins: null, suspended: null, recipes: null, reports: null, audit: null };
const filters = { recipes: 'all', users: 'all' };
const queries = { recipes: '', users: '' };
const views = {};
const shown = new Map();
let tab = TABS.some(t => t.id === location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
let subscribed = false, stops = [], entering = false, lastShell = '';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const api = () => adminApi();
const loaded = () => Object.values(data).every(value => value !== null);
const fmtDate = ms => (ms ? new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
function ago(ms) {
  if (!ms) return '—';
  const diff = Date.now() - ms, minute = 60000, hour = 60 * minute, day = 24 * hour;
  if (diff < minute) return 'just now';
  if (diff < hour) return `${Math.floor(diff / minute)} min ago`;
  if (diff < day) return `${Math.floor(diff / hour)} h ago`;
  if (diff < 30 * day) return `${Math.floor(diff / day)} d ago`;
  return fmtDate(ms);
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const builtIns = () => starterRecipes.flatMap(r => {
  const o = getStarterOverrides()[r.id] || {};
  if (o.status === 'deleted') return [];
  const { title, category, description, story } = o;
  return [{ ...r, ...(title && { title }), ...(category && { category }), ...(description != null && { description }), ...(story != null && { story }),
    ownerId: 'system', authorName: 'Relishing Roots', visibility: o.status === 'archived' ? 'archived' : 'public', builtin: true, updatedAt: o.updatedAt || 0, createdAtMs: 0 }];
});
const matches = (text, query) => !query || String(text).toLowerCase().includes(query.trim().toLowerCase());
const badge = (tone, text, iconName) => el('span', { class: `badge badge--${tone}` }, iconName && icon(iconName), text);

function derive() {
  const usersByUid = new Map(data.users.map(u => [u.uid, u]));
  const stored = new Set(data.recipes.map(r => r.id));
  const recipes = [...builtIns().filter(r => !stored.has(r.id)), ...data.recipes];
  const recipesById = new Map(recipes.map(r => [r.id, r]));
  const reportsByRecipe = new Map();
  for (const report of data.reports) {
    if (!reportsByRecipe.has(report.recipeId)) reportsByRecipe.set(report.recipeId, []);
    reportsByRecipe.get(report.recipeId).push(report);
  }
  const recipeCount = new Map();
  for (const r of data.recipes) recipeCount.set(r.ownerId, (recipeCount.get(r.ownerId) || 0) + 1);
  const name = uid => usersByUid.get(uid)?.displayName || 'Unknown user';
  return { usersByUid, recipes, recipesById, reportsByRecipe, recipeCount, name };
}

async function act(button, task, message, iconName) {
  button.disabled = true; setBusy(button, true);
  try { await task(); toast(message, { iconName }); }
  catch (error) { toastError(error); }
  finally { button.disabled = false; setBusy(button, false); }
}
const actionButton = (label, iconName, className, onclick) =>
  el('button', { class: `btn btn--sm ${className}`, type: 'button', 'aria-label': label, 'data-tip': label, onclick: event => onclick(event.currentTarget) }, icon(iconName), el('span', null, label));
const linkButton = (label, iconName, href) =>
  el('a', { class: 'btn btn--sm btn--outline', href, 'aria-label': label, 'data-tip': label }, icon(iconName), el('span', null, label));
const gap = () => el('span', { class: 'row-actions__gap', 'aria-hidden': 'true' });
const rowActions = (slots, ...buttons) => el('div', { class: `row-actions row-actions--${slots}` }, Array.from({ length: slots }, (_, i) => buttons[i] || gap()));

function table(caption, columns, rows) {
  const head = columns.map(c => c.label);
  const body = el('tbody', null, rows.map((cells, index) => {
    const row = el('tr', null, cells.map((cell, i) => el('td', { 'data-label': head[i], class: columns[i].align ? `cell--${columns[i].align}` : null, ...(i === 0 ? { 'data-primary': '' } : {}) }, cell)));
    row.style.setProperty('--i', Math.min(index, 14));
    return row;
  }));
  const colgroup = el('colgroup', null, columns.map(c => { const col = el('col'); if (c.width) col.style.width = c.width; return col; }));
  return el('div', { class: 'dtable-wrap' }, el('table', { class: 'dtable' },
    el('caption', { class: 'visually-hidden' }, caption), colgroup,
    el('thead', null, el('tr', null, columns.map(c => el('th', { scope: 'col', class: c.align ? `cell--${c.align}` : null }, c.label)))),
    body));
}
const searchField = (key, placeholder, onInput) => {
  const input = el('input', { class: 'control', type: 'search', placeholder, 'aria-label': placeholder, value: queries[key], autocomplete: 'off' });
  input.addEventListener('input', () => { queries[key] = input.value; onInput(); });
  return el('label', { class: 'search-field' }, icon('search'), input);
};
function pills(key, options, onChange) {
  const buttons = options.map(([value, label]) => {
    const button = el('button', { class: 'filter', type: 'button', 'aria-pressed': String(filters[key] === value) }, label);
    button.addEventListener('click', () => { filters[key] = value; buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === value))); onChange(); });
    return button;
  });
  return el('div', { class: 'toolbar__pills', role: 'group' }, buttons);
}
const thumb = recipe => el('img', { class: 'thumb', src: recipe.image || 'images/default-recipe.svg', alt: '', width: '48', height: '48', loading: 'lazy' });
const initial = u => (u.displayName || u.email || '?').trim().charAt(0).toUpperCase();
const avatar = u => (typeof u.avatarUrl === 'string' && u.avatarUrl.startsWith('data:image/')
  ? el('span', { class: 'avatar avatar--sm' }, el('img', { src: u.avatarUrl, alt: '' }))
  : el('span', { class: 'avatar avatar--sm' }, initial(u)));
const statusBadge = recipe => (recipe.builtin && recipe.visibility === 'public' ? badge('info', 'Built-in', 'book')
  : recipe.visibility === 'removed' ? badge('danger', 'Removed', 'ban')
  : recipe.visibility === 'archived' ? badge('muted', 'Archived', 'archive')
  : recipe.visibility === 'private' ? badge('muted', 'Private', 'lock')
  : badge('ok', 'Public', 'globe'));
const reportFlag = count => count > 0 && el('span', { class: 'cell-flag' }, icon('flag'), plural(count, 'report'));

async function archiveRecipe(recipe, button) {
  if (await confirmDialog({ title: `Archive “${recipe.title}”?`, body: 'It is hidden from the site but kept, so you can restore it any time. Its author can no longer edit it.', confirmLabel: 'Archive recipe' }))
    await act(button, () => (recipe.builtin ? api().setStarterStatus(recipe, 'archived') : api().setRecipeStatus(recipe, 'archived')), 'Recipe archived', 'archive');
}
async function restoreRecipe(recipe, button) {
  if (await confirmDialog({ title: `Restore “${recipe.title}”?`, body: 'It becomes public again.', confirmLabel: 'Restore recipe' }))
    await act(button, () => (recipe.builtin ? api().setStarterStatus(recipe, null) : api().setRecipeStatus(recipe, 'public')), 'Recipe restored', 'undo');
}
async function editRecipe(recipe, button) {
  const values = await formDialog({
    title: 'Edit recipe', body: 'Fix wording without removing the whole recipe.', confirmLabel: 'Save changes',
    fields: [
      { name: 'title', label: 'Title', required: true, max: 120, value: recipe.title },
      { name: 'category', label: 'Category', type: 'select', options: CATEGORIES, value: recipe.category },
      { name: 'description', label: 'Description', type: 'textarea', max: 500, value: recipe.description },
      { name: 'story', label: 'Story', type: 'textarea', rows: 4, max: 1000, value: recipe.story },
    ],
  });
  if (values) await act(button, () => (recipe.builtin ? api().editStarter(recipe, values) : api().adminEditRecipe(recipe, values)), 'Recipe updated', 'edit');
}
async function deleteRecipe(recipe, button) {
  if (await confirmDialog({ title: `Delete “${recipe.title}” forever?`, body: 'This removes it for everyone, including people who saved it. It cannot be undone.', confirmLabel: 'Delete recipe', danger: true }))
    await act(button, () => (recipe.builtin ? api().setStarterStatus(recipe, 'deleted') : api().adminDeleteRecipe(recipe)), 'Recipe deleted', 'trash');
}
async function dismissReports(recipe, button) {
  if (await confirmDialog({ title: 'Dismiss these reports?', body: 'The recipe stays as it is. Use this when the reports are mistaken.', confirmLabel: 'Dismiss reports' }))
    await act(button, () => api().dismissReports(recipe), 'Reports dismissed', 'check');
}

async function suspend(account, button) {
  const values = await formDialog({
    title: `Suspend ${account.displayName}?`, body: 'They are signed out everywhere and cannot log in or post until reinstated. Their recipes stay as they are.', confirmLabel: 'Suspend user', danger: true,
    fields: [{ name: 'reason', label: 'Reason', type: 'textarea', required: true, max: 200, placeholder: 'For example: repeated inappropriate recipes' }],
  });
  if (values) await act(button, () => api().suspendUser(account, values.reason), 'User suspended', 'ban');
}
async function reinstate(account, button) {
  if (await confirmDialog({ title: `Reinstate ${account.displayName}?`, body: 'They can log in and post again.', confirmLabel: 'Reinstate' }))
    await act(button, () => api().unsuspendUser(account), 'User reinstated', 'undo');
}
async function signOutEverywhere(account, button) {
  if (await confirmDialog({ title: `Sign ${account.displayName} out everywhere?`, body: 'Every device they are logged in on is signed out. They can log in again.', confirmLabel: 'Sign out' }))
    await act(button, () => api().signOutEverywhere(account), 'User signed out', 'logout');
}
async function removeUser(account, recipes, button) {
  if (await confirmDialog({
    title: `Remove ${account.displayName}?`, confirmLabel: 'Remove user', danger: true,
    body: `This deletes their profile, pantry, favorites and ${plural(recipes.length, 'recipe')} and blocks the account. Their sign-in stays in Firebase Authentication until you delete it there.`,
  })) await act(button, () => api().removeUser(account, recipes), 'User removed', 'trash');
}
function kpi({ label, value, sub, tone = '', goto, filter, iconName }) {
  const number = el('strong', { class: 'kpi__value' }, '0');
  const content = [el('span', { class: 'kpi__label' }, icon(iconName), label), number, sub && el('span', { class: 'kpi__sub' }, sub)];
  const node = goto ? el('button', { class: `kpi kpi--link ${tone}`, type: 'button', onclick: () => selectTab(goto, filter) }, content) : el('div', { class: `kpi ${tone}` }, content);
  countUp(number, label, value);
  return node;
}
function countUp(node, key, value) {
  const from = shown.get(key) ?? 0;
  shown.set(key, value);
  if (reduceMotion || from === value) { node.textContent = String(value); return; }
  const start = performance.now(), span = 650;
  const step = now => {
    const t = Math.min(1, (now - start) / span);
    node.textContent = String(Math.round(from + (value - from) * (1 - (1 - t) ** 3)));
    if (t < 1 && node.isConnected) requestAnimationFrame(step); else node.textContent = String(value);
  };
  requestAnimationFrame(step);
}
function activityItem(entry, d) {
  const [iconName, verb] = ACTIONS[entry.action] || ['activity', entry.action.replace(/_/g, ' ')];
  return el('li', { class: 'timeline__item' },
    el('span', { class: 'timeline__icon' }, icon(iconName)),
    el('div', { class: 'timeline__text' },
      el('p', null, el('strong', null, d.name(entry.by) === 'Unknown user' ? 'An administrator' : d.name(entry.by)), ` ${verb} `, el('strong', null, entry.target)),
      entry.detail && el('p', { class: 'timeline__detail' }, entry.detail)),
    el('time', { class: 'timeline__time', datetime: new Date(entry.at).toISOString() }, ago(entry.at)));
}

const card = (title, iconName, link, body) => el('section', { class: 'admin-card' },
  el('header', { class: 'admin-card__head' }, el('h2', null, icon(iconName), title),
    link && el('button', { class: 'link-btn', type: 'button', onclick: link.go }, link.label, icon('arrow-right'))),
  body);
const emptyNote = (iconName, title, body) => el('div', { class: 'admin-clear' }, icon(iconName), el('strong', null, title), el('span', null, body));
const topAuthors = d => {
  const counts = new Map();
  for (const r of d.recipes) if (!r.builtin) counts.set(r.authorName, (counts.get(r.authorName) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
};
function mix(d, count, authors) {
  const parts = [['public', 'Public', count('public')], ['private', 'Private', count('private')], ['archived', 'Archived', count('archived')]];
  const total = parts.reduce((sum, [, , n]) => sum + n, 0) || 1;
  const bar = el('div', { class: 'mix__bar', role: 'img', 'aria-label': parts.map(([, label, n]) => `${n} ${label.toLowerCase()}`).join(', ') },
    parts.filter(([, , n]) => n).map(([key, , n]) => { const seg = el('span', { class: `mix__seg mix__seg--${key}` }); seg.style.setProperty('--w', n); return seg; }));
  return el('div', { class: 'mix' }, bar,
    el('ul', { class: 'mix__legend' }, parts.map(([key, label, n]) => el('li', null, el('i', { class: `mix__dot mix__seg--${key}` }), label, el('b', null, n), el('span', null, `${Math.round(n / total * 100)}%`)))),
    authors.length ? el('div', { class: 'mix__authors' }, el('h3', null, 'Top contributors'),
      el('ul', null, authors.map(([name, n]) => el('li', null, el('span', null, name), el('b', null, plural(n, 'recipe')))))) : null);
}

const builders = {
  overview() {
    const root = el('div', { class: 'admin-overview' });
    return { nodes: [root], update(d) {
      const count = status => d.recipes.filter(r => r.visibility === status).length;
      const reported = [...d.reportsByRecipe.keys()];
      const suspendedCount = Object.keys(data.suspended).filter(uid => d.usersByUid.has(uid)).length;
      const attention = reported.map(id => ({ recipe: d.recipesById.get(id), reports: d.reportsByRecipe.get(id) })).filter(row => row.recipe)
        .sort((a, b) => b.reports.length - a.reports.length).slice(0, 5);
      const newest = [...data.users].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5);
      setChildren(root,
        el('div', { class: 'kpis' },
          kpi({ label: 'Users', value: data.users.length, sub: plural(suspendedCount, 'suspended user'), goto: 'users', iconName: 'users' }),
          kpi({ label: 'Recipes', value: d.recipes.length, sub: `${count('public')} public · ${count('private')} private`, goto: 'recipes', filter: 'all', iconName: 'book' }),
          kpi({ label: 'Archived', value: count('archived'), sub: count('archived') ? 'Hidden from the site' : 'Nothing archived', goto: 'recipes', filter: 'archived', iconName: 'archive' }),
          kpi({ label: 'Open reports', value: reported.length, sub: reported.length ? 'Needs a look' : 'All clear', tone: reported.length ? 'kpi--warn' : '', goto: 'reports', iconName: 'flag' })),
        el('div', { class: 'admin-columns' },
          card('Needs attention', 'flag', reported.length ? { label: 'All reports', go: () => selectTab('reports') } : null,
            attention.length
              ? el('ul', { class: 'mini-list' }, attention.map(({ recipe, reports }) => el('li', null,
                thumb(recipe),
                el('div', { class: 'mini-list__main' }, el('a', { href: `recipe.html?id=${encodeURIComponent(recipe.id)}` }, recipe.title), el('span', null, `by ${recipe.authorName}`)),
                badge('warn', plural(reports.length, 'report'), 'flag'))))
              : emptyNote('check', 'No open reports', 'Flagged recipes show up here.')),
          card('Recent activity', 'activity', data.audit.length ? { label: 'Full log', go: () => selectTab('activity') } : null,
            data.audit.length ? el('ol', { class: 'timeline' }, data.audit.slice(0, 4).map(entry => activityItem(entry, d))) : emptyNote('activity', 'Nothing yet', 'Moderation actions are logged here.')),
          card('Newest users', 'users', { label: 'All users', go: () => selectTab('users') },
            newest.length ? el('ul', { class: 'mini-list' }, newest.slice(0, 4).map(u => el('li', null, avatar(u),
              el('div', { class: 'mini-list__main' }, el('strong', null, u.displayName), el('span', null, u.email)),
              el('span', { class: 'mini-list__meta' }, ago(u.createdAt))))) : emptyNote('users', 'No users yet', 'New sign-ups appear here.')),
          card('Recipe mix', 'book', { label: 'All recipes', go: () => selectTab('recipes', 'all') }, mix(d, count, topAuthors(d)))));
    } };
  },

  recipes() {
    const results = el('div', { class: 'admin-results' });
    const count = el('p', { class: 'result-count', role: 'status' });
    const update = d => {
      const q = queries.recipes, f = filters.recipes;
      const rows = d.recipes.filter(r => matches(`${r.title} ${r.authorName} ${r.category}`, q)
        && (f === 'all' || (f === 'reported' ? d.reportsByRecipe.has(r.id) : r.visibility === f)))
        .sort((a, b) => (b.updatedAt || b.createdAtMs || 0) - (a.updatedAt || a.createdAtMs || 0));
      count.textContent = plural(rows.length, 'recipe');
      const columns = [{ label: 'Recipe' }, { label: 'Author', width: '8.5rem' }, { label: 'Status', width: '7.5rem' }, { label: 'Updated', width: '5.5rem' }, { label: 'Actions', width: '11.25rem', align: 'end' }];
      setChildren(results, rows.length ? table('Recipes', columns, rows.map(r => {
        const reports = d.reportsByRecipe.get(r.id)?.length || 0;
        const hidden = r.visibility === 'removed' || r.visibility === 'archived';
        const view = linkButton('View', 'eye', `recipe.html?id=${encodeURIComponent(r.id)}`);
        return [
          el('div', { class: 'cell-main' }, thumb(r), el('div', null, el('a', { class: 'cell-title', href: `recipe.html?id=${encodeURIComponent(r.id)}` }, r.title), el('span', { class: 'cell-sub' }, r.category, reportFlag(reports)))),
          r.authorName,
          statusBadge(r),
          r.updatedAt || r.createdAtMs ? ago(r.updatedAt || r.createdAtMs) : '—',
          rowActions(4, view,
            actionButton('Edit', 'edit', 'btn--outline', b => editRecipe(r, b)),
            hidden ? actionButton('Restore', 'undo', 'btn--outline', b => restoreRecipe(r, b)) : actionButton('Archive', 'archive', 'btn--outline', b => archiveRecipe(r, b)),
            actionButton('Delete', 'trash', 'btn--danger', b => deleteRecipe(r, b))),
        ];
      })) : emptyState({ iconName: 'search', title: 'No recipes match', body: 'Try a different search or filter.' }));
    };
    const toolbar = el('div', { class: 'toolbar' }, searchField('recipes', 'Search recipes', () => update(derive())),
      pills('recipes', [['all', 'All'], ['public', 'Public'], ['private', 'Private'], ['archived', 'Archived'], ['reported', 'Reported']], () => update(derive())));
    const meta = el('div', { class: 'toolbar__meta' }, count, el('a', { class: 'btn btn--primary btn--sm', href: 'add-recipe.html' }, icon('plus'), el('span', null, 'New recipe')));
    return { nodes: [toolbar, meta, results], update };
  },

  reports() {
    const results = el('div', { class: 'admin-results report-list' });
    return { nodes: [results], update(d) {
      const groups = [...d.reportsByRecipe.entries()].map(([id, reports]) => ({ id, recipe: d.recipesById.get(id), reports: reports.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)) }))
        .sort((a, b) => b.reports.length - a.reports.length || (b.reports[0].createdAt || 0) - (a.reports[0].createdAt || 0));
      setChildren(results, groups.length ? groups.map(({ id, recipe, reports }, index) => {
        const hidden = recipe && (recipe.visibility === 'removed' || recipe.visibility === 'archived');
        const card = el('article', { class: 'report-card' },
          el('header', { class: 'report-card__head' },
            recipe ? thumb(recipe) : el('span', { class: 'thumb thumb--empty' }, icon('book')),
            el('div', { class: 'report-card__title' },
              recipe ? el('a', { href: `recipe.html?id=${encodeURIComponent(id)}` }, recipe.title) : el('strong', null, 'Recipe no longer exists'),
              el('span', null, recipe ? `by ${recipe.authorName}` : 'Reports can be dismissed')),
            el('div', { class: 'badges' }, recipe && statusBadge(recipe), badge('warn', plural(reports.length, 'report'), 'flag'))),
          el('ul', { class: 'report-card__reasons' }, reports.map(r => el('li', null, el('q', null, r.reason), el('span', null, `${d.name(r.uid)} · ${ago(r.createdAt)}`)))),
          el('div', { class: 'row-actions' },
            recipe && (hidden ? actionButton('Restore', 'undo', 'btn--outline', b => restoreRecipe(recipe, b)) : actionButton('Archive', 'archive', 'btn--outline', b => archiveRecipe(recipe, b))),
            recipe && actionButton('Edit', 'edit', 'btn--outline', b => editRecipe(recipe, b)),
            recipe && actionButton('Delete', 'trash', 'btn--danger', b => deleteRecipe(recipe, b)),
            actionButton('Dismiss', 'check', 'btn--outline', b => dismissReports(recipe || { id, title: 'Deleted recipe' }, b))));
        card.style.setProperty('--i', Math.min(index, 10));
        return card;
      }) : emptyState({ iconName: 'check', title: 'No open reports', body: 'When people flag a recipe, it shows up here for review.' }));
    } };
  },

  users() {
    const results = el('div', { class: 'admin-results' });
    const count = el('p', { class: 'result-count', role: 'status' });
    const update = d => {
      const q = queries.users, f = filters.users;
      const rows = data.users.filter(u => matches(`${u.displayName} ${u.email}`, q)
        && (f === 'all' || (f === 'suspended' ? Boolean(data.suspended[u.uid]) : f === 'admins' ? data.admins.has(u.uid) : !data.suspended[u.uid] && !data.admins.has(u.uid))))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      count.textContent = plural(rows.length, 'user');
      const columns = [{ label: 'User' }, { label: 'Joined', width: '7rem' }, { label: 'Last seen', width: '6rem' }, { label: 'Recipes', width: '5rem', align: 'center' }, { label: 'Status', width: '7.5rem' }, { label: 'Actions', width: '9.5rem', align: 'end' }];
      setChildren(results, rows.length ? table('Users', columns, rows.map(u => {
        const isStaff = data.admins.has(u.uid), ban = data.suspended[u.uid];
        const mine = data.recipes.filter(r => r.ownerId === u.uid);
        const status = isStaff ? badge('info', 'Admin', 'shield') : ban ? badge('danger', 'Suspended', 'ban') : badge('ok', 'Active', 'check');
        if (ban?.reason) status.title = ban.reason;
        return [
          el('div', { class: 'cell-main' }, avatar(u), el('div', null, el('strong', { class: 'cell-title' }, u.displayName), el('span', { class: 'cell-sub' }, u.email))),
          fmtDate(u.createdAt), ago(u.lastLoginAt), String(d.recipeCount.get(u.uid) || 0), status,
          isStaff ? el('span', { class: 'cell-sub cell-protected' }, icon('lock'), 'Protected') : rowActions(3,
            ban ? actionButton('Reinstate', 'undo', 'btn--outline', b => reinstate(u, b)) : actionButton('Suspend', 'ban', 'btn--outline', b => suspend(u, b)),
            actionButton('Sign out', 'logout', 'btn--outline', b => signOutEverywhere(u, b)),
            actionButton('Remove', 'trash', 'btn--danger', b => removeUser(u, mine, b))),
        ];
      })) : emptyState({ iconName: 'users', title: 'No users match', body: 'Try a different search or filter.' }));
    };
    const toolbar = el('div', { class: 'toolbar' }, searchField('users', 'Search users', () => update(derive())),
      pills('users', [['all', 'All'], ['active', 'Active'], ['suspended', 'Suspended'], ['admins', 'Admins']], () => update(derive())));
    return { nodes: [toolbar, el('div', { class: 'toolbar__meta' }, count), results], update };
  },

  activity() {
    const results = el('div', { class: 'admin-results admin-card' });
    return { nodes: [results], update(d) {
      setChildren(results, data.audit.length ? el('ol', { class: 'timeline' }, data.audit.map(entry => activityItem(entry, d)))
        : emptyState({ iconName: 'activity', title: 'No activity yet', body: 'Every moderation action is recorded here with who did it and when.' }));
    } };
  },
};

function skeleton() {
  return el('div', { class: 'admin-skeleton', 'aria-hidden': 'true' },
    el('div', { class: 'kpis' }, [0, 1, 2, 3].map(() => el('div', { class: 'kpi kpi--skeleton' }, el('span', { class: 'skeleton-line' }), el('span', { class: 'skeleton-line' })))),
    el('div', { class: 'admin-card' }, [0, 1, 2, 3].map(() => el('span', { class: 'skeleton-line' }))));
}
function counts(d) {
  return {
    recipes: d.recipes.length, users: data.users.length, reports: d.reportsByRecipe.size,
  };
}
function renderTabs(d) {
  const c = d ? counts(d) : {};
  const key = `${tab}|${JSON.stringify(c)}`;
  if (key === lastShell) return;
  lastShell = key;
  setChildren(tabsNav, TABS.map(t => {
    const button = el('button', { class: 'filter admin-tab', type: 'button', role: 'tab', 'aria-selected': String(t.id === tab), 'aria-pressed': String(t.id === tab), onclick: () => selectTab(t.id) },
      icon(t.icon), el('span', null, t.label), c[t.id] ? el('span', { class: `filter__count${t.id === 'reports' ? ' filter__count--warn' : ''}` }, String(c[t.id])) : null);
    return button;
  }));
}
function selectTab(id, filter) {
  if (filter && id === 'recipes') { filters.recipes = filter; delete views.recipes; }
  else if (id === tab) return;
  tab = id; entering = true; lastShell = '';
  history.replaceState(null, '', `#${id}`);
  render();
  scrollTo({ top: Math.min(scrollY, tabsNav.getBoundingClientRect().top + scrollY - 90), behavior: reduceMotion ? 'auto' : 'smooth' });
}
function subscribe() {
  subscribed = true;
  const failed = new Set();
  const fail = name => error => { console.error(`Admin data (${name}) failed`, error); if (!failed.has(name)) { failed.add(name); toastError(error); } };
  const set = (name, watch) => stops.push(api()[watch](value => { data[name] = value; render(); }, fail(name)));
  set('users', 'watchAdminUsers'); set('admins', 'watchAdmins'); set('suspended', 'watchSuspensions'); set('recipes', 'watchAdminRecipes');
  set('reports', 'watchReports'); set('audit', 'watchAudit');
  setTimeout(() => { for (const key of Object.keys(data)) if (data[key] === null && failed.has(key)) data[key] = key === 'admins' ? new Set() : key === 'suspended' ? {} : []; render(); }, 8000);
}
const hinted = () => readHint().admin;
function showLoading() {
  app.hidden = !hinted();
  if (lastShell !== 'loading') { lastShell = 'loading'; setChildren(tabsNav); setChildren(panel, skeleton()); }
}
function render() {
  if (!isReady()) { showLoading(); return; }
  if (!getUser() || !isAdmin()) { app.hidden = true; return; }
  app.hidden = false;
  if (!subscribed) subscribe();
  if (!loaded()) { showLoading(); app.hidden = false; return; }
  const d = derive();
  const first = lastShell === 'loading' || lastShell === '';
  renderTabs(d);
  views[tab] ||= builders[tab]();
  const view = views[tab];
  if (panel.dataset.tab !== tab || first) {
    panel.dataset.tab = tab;
    panel.setAttribute('aria-label', TABS.find(t => t.id === tab).label);
    setChildren(panel, view.nodes);
    panel.classList.remove('is-entering'); void panel.offsetWidth;
    if (entering || first) panel.classList.add('is-entering');
    if (entering || first) setTimeout(() => panel.classList.remove('is-entering'), 1000);
    entering = false;
  }
  view.update(d);
}

onChange(render);
addEventListener('hashchange', () => { const id = location.hash.slice(1); if (TABS.some(t => t.id === id)) selectTab(id); });
render();
