// Packs the site's own scripts and styles into dist/, which is what the page loads. Over a slow connection each
// file costs a wait, so a visitor waits for one script rather than 45. The code itself stays as written, without
// its comments and indents. Run it after changing anything in js/ or css/:
//   npm run build
// It also marks the addresses in index.html with a version, so that a browser never mixes old files with new.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const NOTE = 'Made by tools/build.js. Change the files in js/ and css/ instead, then run: npm run build';

const read = (path) => readFileSync(new URL(path, ROOT), 'utf8');

const IMPORT = /^import \{([^}]*)\} from '(\.[^']+)';\n/gm;
const EXPORT = /^export (const|function\*?|async function|class) (\w+)/gm;
const LEFT_OVER = /^(import|export)\b.*/m;

// Splits a module into its code, the names it exports and what it imports. Only the forms this project uses
// are understood, and anything else stops the build.
export function parseModule(source, path) {
  const imports = [...source.matchAll(IMPORT)].map(([, names, from]) => ({
    names: names.split(',').map((name) => name.trim()).filter(Boolean),
    from: new URL(from, new URL(path, 'file:///')).pathname.slice(1),
  }));
  const exports = [...source.matchAll(EXPORT)].map(([, , name]) => name);
  const code = source.replace(IMPORT, '').replace(EXPORT, '$1 $2');
  const leftOver = code.match(LEFT_OVER);
  if (leftOver) throw new Error(`${path}: can't pack "${leftOver[0]}"`);
  return { code, imports, exports };
}

// Leaves out comments that have a line of their own, blank lines and indents. Text that runs over several
// lines stays as it is.
export function trim(code) {
  let inText = false;
  return code.split('\n').flatMap((line) => {
    const wasInText = inText;
    if ((line.replaceAll('\\`', '').split('`').length - 1) % 2 === 1) inText = !inText;
    if (wasInText) return [line];
    const kept = line.trimStart();
    return kept === '' || kept.startsWith('//') ? [] : [kept];
  }).join('\n');
}

const nameOf = (path) => `$${path.replace(/^js\//, '').replace(/\.js$/, '').replace(/\W/g, '_')}`;

// One script holding a module and everything it imports. Each module keeps to itself inside a function, so
// the same name in two of them can't clash.
export function packScript(entry, load = read) {
  const done = new Set();
  const parts = [];
  const visit = (path, trail) => {
    if (trail.includes(path)) throw new Error(`These import each other in a circle: ${[...trail, path].join(' > ')}`);
    if (done.has(path)) return;
    const { code, imports, exports } = parseModule(load(path), path);
    for (const { from } of imports) visit(from, [...trail, path]);
    done.add(path);
    const used = imports.map(({ names, from }) => `const { ${names.map((name) => name.replace(' as ', ': ')).join(', ')} } = ${nameOf(from)};`);
    const given = exports.length > 0 ? [`return { ${exports.join(', ')} };`] : [];
    parts.push([`const ${nameOf(path)} = (() => {`, ...used, trim(code), ...given, '})();'].join('\n'));
  };
  visit(entry, []);
  return `// ${NOTE}\n${parts.join('\n')}\n`;
}

const packStyles = (paths) => `/* ${NOTE} */\n${paths.map((path) => read(path).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*/g, '\n').trim()).join('\n')}\n`;

// The addresses in index.html that carry the version (see js/version.js).
const VERSIONED = /="((?:dist|data)\/[^"?]+)(?:\?v=\w*)?"/g;
export const stamp = (page, version) => page.replace(VERSIONED, version ? `="$1?v=${version}"` : '="$1"');

// What the page is made of, except for the libraries, as a short mark that changes whenever any of it does.
function versionOf(files) {
  const hash = createHash('sha256').update(stamp(read('index.html')));
  for (const text of Object.values(files)) hash.update(text);
  for (const name of readdirSync(new URL('data/', ROOT)).filter((file) => /\.(gz|json)$/.test(file)).sort()) hash.update(name).update(readFileSync(new URL(`data/${name}`, ROOT)));
  return hash.digest('hex').slice(0, 10);
}

// Everything this makes. The files in dist/ refer to others the way those in js/ and css/ do, so it has to stay
// beside them.
export function makeAll() {
  const files = {
    'dist/app.js': packScript('js/main.js'),
    'dist/grid-worker.js': packScript('js/grid-worker.js'),
    'dist/app.css': packStyles(['vendor/maplibre-gl/maplibre-gl.css', 'css/style.css']),
  };
  const version = versionOf(files);
  return { ...files, 'dist/version.txt': `${version}\n`, 'index.html': stamp(read('index.html'), version) };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mkdirSync(new URL('dist/', ROOT), { recursive: true });
  for (const [path, text] of Object.entries(makeAll())) {
    writeFileSync(new URL(path, ROOT), text);
    console.log(`${path.padEnd(20)} ${Math.ceil(text.length / 1024)} KB`);
  }
}
