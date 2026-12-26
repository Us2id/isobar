// Makes the small world map in data/, which the site opens with, from OpenFreeMap's tiles. Their tiles for
// the whole world carry every place name in 60 languages, at up to 740 KB each. This keeps only what the map
// draws. Coastlines and borders hardly change, so running it once a year is plenty:
//   npm run build-world
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { BORDERS_PACK, DETAIL, LAST_ZOOM, packName, WORLD_ZOOM } from '../js/base-tiles.js';
import { readTile, writeTile } from './mvt.js';
import { hasOwnBorders, withOwnBorders } from './own-borders.js';
import { area, simplify, simplifyRing } from './shapes.js';

const SERVICE = 'https://tiles.openfreemap.org/planet';
const AT_ONCE = 8;
const LINE = 2;
const POLYGON = 3;

const CONTINENTS_ZOOM = 2;
const STATES_FROM = 3;
const RIVERS_FROM = 4;

// How far a point may move, and how small an area may be before it's dropped, in the tile's own units. A tile
// is 4096 units wide and shows at 2048 screen pixels at most, so none of this can be seen.
const TOLERANCE = 2;
const SMALLEST = 12;

function slimPolygon(parts) {
  const out = [];
  let outerKept = false;
  for (const ring of parts) {
    const size = area(ring);
    const isOuter = size > 0;
    const slim = simplifyRing(ring, TOLERANCE);
    const isKept = Math.abs(size) >= SMALLEST && slim.length >= 3 && Math.sign(area(slim)) === Math.sign(size);
    if (isOuter) outerKept = isKept;
    if (isKept && outerKept) out.push(slim);
  }
  return out;
}

// The country and state borders of a tile, leaving out lines at sea, which only add clutter under the weather.
// The map services name the layer that holds them differently.
function borderFeatures(layer, place, tolerance) {
  let lines = (layer?.features ?? [])
    .filter(({ type, props }) => type === LINE && !props.maritime && (props.admin_level === 2 || (props.admin_level === 4 && place.z >= STATES_FROM)))
    .flatMap(({ props, parts }) => parts.map((points) => ({ level: props.admin_level, points: simplify(points, tolerance) })));
  if (hasOwnBorders(place)) lines = withOwnBorders(lines, place, tolerance).filter(({ level }) => level === 2 || place.z >= STATES_FROM);
  return [2, 4].map((level) => ({ type: LINE, props: { admin_level: level }, parts: lines.filter((line) => line.level === level).map(({ points }) => points).filter((points) => points.length > 1) }))
    .filter(({ parts }) => parts.length > 0);
}

export function slimTile(tile, place) {
  const { z } = place;
  const pick = (layer, type, wanted, props = () => ({})) => (tile[layer]?.features ?? [])
    .filter((feature) => feature.type === type && wanted(feature.props))
    .map((feature) => ({
      type,
      props: props(feature.props),
      parts: type === POLYGON ? slimPolygon(feature.parts) : feature.parts.map((part) => simplify(part, TOLERANCE)).filter((part) => part.length > 1),
    }))
    .filter(({ parts }) => parts.length > 0);
  const layers = {
    water: pick('water', POLYGON, () => true),
    ice: pick('landcover', POLYGON, ({ subclass }) => subclass === 'ice_shelf'),
    waterway: z >= RIVERS_FROM ? pick('waterway', LINE, () => true) : [],
    boundary: borderFeatures(tile.boundary, place, TOLERANCE),
  };
  return Object.fromEntries(Object.entries(layers).map(([name, features]) => [name, { extent: 4096, features }]));
}

// Every name once, although the tiles repeat each one in all the tiles around it. They list the more important
// places first, and that order decides which of two names shows where both don't fit.
const NAMED = ['continent', 'country', 'state', 'city'];
// The first three share the map with the continents they're made of, the others with the states they're part of here.
const LEFT_OUT = ['Americas', 'Eurasia', 'Afro-Eurasia', 'Azad Kashmir', 'Gilgit-Baltistan'];
// The tiles give all of these the same rank, so they come in order of how many people live there. Otherwise a
// small globe has room for Belgium, but not for Germany. The last one's long name would take up its neighbors' room.
const MOST_PEOPLE = [
  'India', 'China', 'United States', 'Indonesia', 'Pakistan', 'Nigeria', 'Brazil', 'Russia', 'Ethiopia', 'Mexico', 'Japan', 'Egypt', 'Philippines',
  'Vietnam', 'Iran', 'Turkey', 'Germany', 'United Kingdom', 'France', 'South Africa', 'Italy', 'Kenya', 'Colombia', 'South Korea', 'Spain',
  'Argentina', 'Canada', 'Saudi Arabia', 'Peru', 'Australia', 'Chile', 'Belgium', 'Papua New Guinea', 'Portugal', 'New Zealand',
  'Democratic Republic of the Congo',
];
// At most this zoom, the map shows a tile at 512 pixels, so 8 units are one.
const CLOSE_TOLERANCE = 5;

export function namesIn(tile, { z, x, y }, wanted = NAMED) {
  const { extent, features } = tile.place ?? { features: [] };
  return features.filter(({ props, parts: [[[px, py]]] }) => wanted.includes(props.class) && px >= 0 && py >= 0 && px < extent && py < extent)
    .map(({ props, parts: [[[px, py]]] }) => {
      const across = (x + px / extent) / 2 ** z;
      const down = (y + py / extent) / 2 ** z;
      const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * down))) * 180) / Math.PI;
      const name = props.name_en ?? props['name:latin'] ?? props.name;
      return [props.class, name, Number((across * 360 - 180).toFixed(2)), Number(lat.toFixed(2)), props.rank ?? 0, ...(props.capital === 2 ? [2] : [])];
    });
}

// A pack is a list of where each tile starts and ends, then the tiles, all compressed together.
export function packTiles(tiles) {
  const places = {};
  let at = 0;
  for (const [id, bytes] of tiles) {
    places[id] = [at, at + bytes.length];
    at += bytes.length;
  }
  const list = new TextEncoder().encode(JSON.stringify(places));
  const pack = new Uint8Array(4 + list.length + at);
  new DataView(pack.buffer).setUint32(0, list.length, true);
  pack.set(list, 4);
  let next = 4 + list.length;
  for (const [, bytes] of tiles) {
    pack.set(bytes, next);
    next += bytes.length;
  }
  return pack;
}

async function getTile(template, { z, x, y }) {
  const url = template.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`${url} returned ${response.status}`);
      return readTile(new Uint8Array(await response.arrayBuffer())); // nothing in it means an empty tile
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
}

// Closer in, the page takes its tiles from the map services, but not their borders where it has its own. This
// makes a tile of nothing but borders for each of those places.
export const closeTile = (tile, place) => ({ boundary: { extent: 4096, features: borderFeatures(tile.boundaries, place, CLOSE_TOLERANCE) } });

function closePlaces() {
  const found = [];
  let around = [{ z: 0, x: 0, y: 0 }];
  for (let z = 1; z <= LAST_ZOOM; z++) {
    around = around.flatMap(({ x, y }) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([right, down]) => ({ z, x: x * 2 + right, y: y * 2 + down }))).filter(hasOwnBorders);
    if (z > WORLD_ZOOM) found.push(...around);
  }
  return found;
}

async function main() {
  const { tiles: [template] } = await (await fetch(SERVICE)).json();
  console.log(`Reading ${template}`);
  const places = Array.from({ length: WORLD_ZOOM + 1 }, (_, z) => z)
    .flatMap((z) => Array.from({ length: 4 ** z }, (_, i) => ({ z, x: i % 2 ** z, y: Math.floor(i / 2 ** z) })));
  const waiting = [...places];
  const slim = new Map();
  const found = new Map();
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (waiting.length > 0) {
      const place = waiting.shift();
      const tile = await getTile(template, place);
      slim.set(`${place.z}/${place.x}/${place.y}`, writeTile(slimTile(tile, place)));
      if (place.z === CONTINENTS_ZOOM) found.set(place, namesIn(tile, place, ['continent']));
      if (place.z === WORLD_ZOOM) found.set(place, namesIn(tile, place, NAMED.slice(1)));
    }
  }));
  const folder = new URL('../data/', import.meta.url);
  mkdirSync(folder, { recursive: true });
  const save = (name, bytes, sent = bytes.length) => {
    writeFileSync(new URL(name, folder), bytes);
    console.log(`${name.padEnd(16)} ${Math.round(sent / 1024)} KB to download`);
  };
  const packs = new Map();
  for (const { z, x, y } of places) {
    const name = packName(z, x, y);
    if (!packs.has(name)) packs.set(name, []);
    packs.get(name).push([`${z}/${x}/${y}`, slim.get(`${z}/${x}/${y}`)]);
  }
  for (const [name, tiles] of packs) save(`${name}.gz`, gzipSync(packTiles(tiles), { level: 9 }));
  const close = closePlaces();
  const closeTiles = new Map();
  const waitingClose = [...close];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (waitingClose.length > 0) {
      const place = waitingClose.shift();
      closeTiles.set(place, writeTile(closeTile(await getTile(DETAIL, place), place)));
    }
  }));
  save(`${BORDERS_PACK}.gz`, gzipSync(packTiles(close.map((place) => [`${place.z}/${place.x}/${place.y}`, closeTiles.get(place)])), { level: 9 }));
  const people = ([kind, name]) => (kind === 'country' && MOST_PEOPLE.includes(name) ? MOST_PEOPLE.indexOf(name) : MOST_PEOPLE.length);
  const weight = ([kind, , , , rank]) => NAMED.indexOf(kind) * 100 + rank;
  const names = places.flatMap((place) => found.get(place) ?? []).filter(([, name]) => !LEFT_OUT.includes(name))
    .sort((a, b) => weight(a) - weight(b) || people(a) - people(b));
  const text = `[\n${names.map((name) => JSON.stringify(name)).join(',\n')}\n]\n`;
  save('names.json', text, gzipSync(text).length);
  console.log(`${names.length} names`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
