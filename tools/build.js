// Packs the site's own scripts and styles into dist/, which is what the page loads. Over a slow connection each
// file costs a wait, so a visitor waits for one script rather than 45. The code itself stays as written, without
// its comments and indents. Run it after changing anything in js/ or css/:
//   npm run build
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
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

// What goes into dist/. Its files refer to others the way those in js/ and css/ do, so it has to stay beside them.
export const makeAll = () => ({
  'app.js': packScript('js/main.js'),
  'grid-worker.js': packScript('js/grid-worker.js'),
  'app.css': packStyles(['vendor/maplibre-gl/maplibre-gl.css', 'css/style.css']),
});

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mkdirSync(new URL('dist/', ROOT), { recursive: true });
  for (const [name, text] of Object.entries(makeAll())) {
    writeFileSync(new URL(`dist/${name}`, ROOT), text);
    console.log(`dist/${name.padEnd(16)} ${Math.round(text.length / 1024)} KB`);
  }
}
