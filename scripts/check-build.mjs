import {readProjectConfig,verifyTarget,configSource} from './project-config.mjs';
import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { resolve, dirname, relative, sep } from 'node:path';
const expected = readProjectConfig();
verifyTarget(expected);
const root = resolve('dist');
const pages = ['index.html','login.html','signup.html','profile.html','recipe.html','add-recipe.html','favorites.html','pantry.html','admin.html'];
const dirs = ['css','js','images','fonts'];
const files = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    assert(!entry.name.startsWith('.'), `Hidden file: ${entry.name}`);
    const path = resolve(dir, entry.name);
    assert(!entry.isSymbolicLink(), `Unexpected symlink: ${path}`);
    if (entry.isDirectory()) await walk(path);
    else { assert(entry.isFile()); files.push(path); }
  }
}
async function checkRef(from, ref) {
  if (/^(?:https?:|data:|blob:|#|mailto:)/i.test(ref)) return;
  const clean = ref.split(/[?#]/)[0];
  if (!clean) return;
  const path = clean.startsWith('/') ? resolve(root, '.' + clean) : resolve(dirname(from), clean);
  assert(path.startsWith(root + sep), `Reference outside dist: ${ref}`);
  assert((await stat(path)).isFile(), `Missing asset: ${ref}`);
}
assert.deepEqual((await readdir(root)).sort(), [...pages,...dirs,'icons.svg'].sort());
await walk(root);
for (const path of files) {
  const name = relative(root,path);
  assert(!/(?:^|[\\/])(?:node_modules|tests|scripts|docs)(?:[\\/]|$)|\.(?:log|json|pem|key|env)$/i.test(name), `Non-public file: ${name}`);
  const body = await readFile(path);
  if (name === 'js/firebase/config.js') assert.equal(body.toString(),configSource(expected),'Stale generated configuration');
  else assert(body.equals(await readFile(name)), `Stale build: ${name}`);
  if (name.endsWith('.html')) {
    const html = body.toString();
    assert(html.includes('js/main.js') && html.includes('connection-status'), `Missing application entry: ${name}`);
    for (const match of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)) await checkRef(path,match[1]);
  }
  if (name.endsWith('.css')) for (const match of body.toString().matchAll(/url\(["']?([^)'"\s]+)["']?\)/g)) await checkRef(path,match[1]);
  if (name.endsWith('.js')) for (const match of body.toString().matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.[^"']+)["']/g)) await checkRef(path,match[1]);
}
const cfg = await import('../dist/js/firebase/config.js');
assert.deepEqual(cfg.firebaseConfig,expected.firebaseConfig);
assert.equal(cfg.useEmulators, false);
console.log(`Release check passed: ${pages.length} pages, ${files.length} public files, source parity, references and project configuration.`);
if (!cfg.appCheckSiteKey) console.log('App Check site key not configured; complete the console setup before public launch.');
