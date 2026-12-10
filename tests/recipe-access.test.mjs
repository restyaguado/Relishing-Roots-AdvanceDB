import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../js/add-recipe.js', import.meta.url), 'utf8').replace(/^import \{[^\n]+\} from '\.\/store\.js';\n/, '');
const html = readFileSync(new URL('../add-recipe.html', import.meta.url), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));
function setup(search = '') {
  let account = null, ready = false, saved = [], listener, resolveImage;
  const calls = [];
  const nodes = new Map();
  const node = () => ({ hidden: false, disabled: false, value: '', textContent: '', files: [], events: {}, addEventListener(type, fn) { this.events[type] = fn; }, removeAttribute(key) { delete this[key]; } });
  for (const id of ['recipe-form','recipe-access','recipe-access-message','recipe-login-link','photo','photo-name','photo-preview','form-error']) nodes.set(id, node());
  const form = nodes.get('recipe-form'), button = node(), photo = nodes.get('photo');
  const fields = Object.fromEntries(['title','category','description','story','visibility','ingredients','steps'].map(key => [key, node()]));
  form.elements = fields;
  form.querySelector = () => button;
  form.querySelectorAll = () => [...Object.values(fields), photo, button];
  form.reset = () => { for (const field of Object.values(fields)) field.value = ''; photo.files = []; };
  const location = { search, href: '' };
  const title = node();
  runInNewContext(source, {
    document: { getElementById: id => nodes.get(id), querySelector: () => title }, location, URLSearchParams,
    FormData: class { constructor() { return Object.entries(fields).filter(([,v]) => !v.disabled).map(([k,v]) => [k,v.value]); } },
    getAccountScope: () => account, isReady: () => ready, knownLoggedIn: () => false, getSavedRecipes: () => saved,
    onChange: fn => { listener = fn; }, friendlyError: error => error.message,
    compressRecipeImage: () => new Promise(resolve => { resolveImage = resolve; }),
    addRecipe: async (data,image) => { calls.push({data,image,account}); return 'new'; },
    editRecipe: async (id,data,image) => { calls.push({id,data,image,account}); },
    guardPage: () => {},
  });
  return { form, button, photo, fields, location, calls, nodes,
    change: (scope, isReady = true, rows = []) => { account = scope; ready = isReady; saved = rows; listener(); },
    upload: () => { photo.files = [{name:'photo.jpg'}]; photo.events.change(); }, finishImage: () => resolveImage('photo-data'),
    submit: () => form.events.submit({ preventDefault() {} }),
  };
}
test('recipe form starts hidden and authentication controls do not submit with GET', () => {
  assert.match(html, /id="recipe-form" hidden/);
  assert.match(html, /type="submit" disabled/);
  for (const page of ['login','signup']) {
    const body = readFileSync(new URL(`../${page}.html`, import.meta.url), 'utf8');
    assert.match(body, /method="post"/);
    assert.match(body, /type="submit" disabled/);
  }
});
test('guest cannot submit even after manually enabling the form', async () => {
  const ui = setup();
  ui.change(null);
  assert.equal(ui.form.hidden, true);
  assert.equal(ui.button.disabled, true);
  assert.equal(ui.nodes.get('recipe-login-link').hidden, false);
  ui.form.hidden = false; ui.button.disabled = false;
  await ui.submit();
  assert.equal(ui.calls.length, 0);
});
test('authenticated user can submit and navigate to the created recipe', async () => {
  const ui = setup(); ui.change(1);
  assert.equal(ui.form.hidden, false);
  ui.fields.title.value = 'Adobo';
  await ui.submit();
  assert.equal(ui.calls.length, 1);
  assert.equal(ui.calls[0].data.title, 'Adobo');
  assert.equal(ui.location.href, 'recipe.html?id=new');
});
test('logout cancels an unfinished image submission and clears the draft', async () => {
  const ui = setup(); ui.change(1); ui.fields.title.value = 'Private draft'; ui.upload();
  const pending = ui.submit();
  ui.change(null); ui.change(2);
  ui.finishImage(); await pending; await flush();
  assert.equal(ui.calls.length, 0);
  assert.equal(ui.fields.title.value, '');
  assert.equal(ui.nodes.get('photo-preview').hidden, true);
  assert.equal(ui.location.href, '');
});
test('editing requires a recipe in the current owner list and clears on removal', async () => {
  const ui = setup('?id=private'); ui.change(1);
  assert.equal(ui.form.hidden, true);
  ui.change(1,true,[{id:'private',title:'Private',image:'photo.jpg'}]);
  assert.equal(ui.form.hidden,false);
  assert.equal(ui.fields.title.value,'Private');
  ui.change(1,true,[]);
  assert.equal(ui.form.hidden,true);
  assert.equal(ui.fields.title.value,'');
  await ui.submit(); assert.equal(ui.calls.length,0);
});
