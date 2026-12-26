import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { makeAll, packScript, parseModule, trim } from '../tools/build.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('dist/ matches js/ and css/', () => {
  const made = makeAll();
  assert.deepEqual(readdirSync(new URL('../dist/', import.meta.url)).filter((name) => !name.startsWith('.')).sort(), Object.keys(made).sort());
  for (const [name, text] of Object.entries(made)) assert.ok(read(`dist/${name}`) === text, `dist/${name} is out of date. Run: npm run build`);
});

test('the page asks early for files that exist', () => {
  const page = read('index.html');
  const own = [...page.matchAll(/(?:href|src)="([^"#:]+)"/g)].map(([, path]) => path);
  assert.ok(own.includes('dist/app.js') && own.includes('data/world.gz') && own.includes('vendor/maplibre-gl/maplibre-gl.js'));
  for (const path of own) assert.ok(readFileSync(new URL(`../${path}`, import.meta.url)).length > 0, path);
});

const files = {
  'js/a.js': "// Says hello.\nimport { name, size as length } from './deep/b.js';\n\nexport const hello = () => `hi ${name}, ${length}`;\nglobalThis.packed = hello();\n",
  'js/deep/b.js': "import { size } from '../c.js';\nexport const name = 'you';\nexport { size };\n",
  'js/c.js': 'export const size = 3;\n',
};

test('packs modules so that they still work, each keeping its names to itself', () => {
  const load = (path) => ({ ...files, 'js/deep/b.js': "import { size as three } from '../c.js';\nconst hello = 'mine';\nexport const name = 'you';\nexport const size = three + hello.length;\n" })[path];
  const packed = packScript('js/a.js', load);
  new Function(packed)();
  assert.equal(globalThis.packed, 'hi you, 7');
  delete globalThis.packed;
  assert.ok(!packed.includes('Says hello'));
});

test('stops at anything it cannot pack, rather than breaking the page', () => {
  assert.throws(() => packScript('js/a.js', (path) => files[path]), /can't pack "export \{ size \};"/);
  assert.throws(() => parseModule('export default 3;\n', 'js/a.js'), /export default 3/);
  const circle = { 'js/a.js': "import { b } from './b.js';\nexport const a = 1;\n", 'js/b.js': "import { a } from './a.js';\nexport const b = 2;\n" };
  assert.throws(() => packScript('js/a.js', (path) => circle[path]), /js\/a.js > js\/b.js > js\/a.js/);
});

test('leaves text that runs over several lines as it is', () => {
  assert.equal(trim('  // gone\n  const a = `\n    // kept\n  `;\n\n  b(); // kept too\n'), 'const a = `\n    // kept\n  `;\nb(); // kept too');
});
