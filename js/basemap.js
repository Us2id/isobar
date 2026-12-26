// The map under the weather, for the globe and the flat map alike.
import { BASE_SCHEME, baseStyle, NAMES_SCHEME, splitStyle } from './base-style.js';
import { BaseTiles, DETAIL_HOST, download, keepTrying } from './base-tiles.js';
import { BASEMAP_ATTRIBUTION } from './config.js';
import { el } from './dom.js';
import { VERSION } from './version.js';

const NAMES_FILE = new URL(`../data/names.json${VERSION}`, import.meta.url);
const fetchFile = (...request) => fetch(...request);

// The names as map shapes, from the site's short list of [class, name, longitude, latitude, rank, capital].
// Where two names don't both fit, the one listed first shows.
export const nameFeatures = (rows) => ({
  type: 'FeatureCollection',
  features: rows.map(([kind, name, lng, lat, rank, capital], order) => ({
    type: 'Feature',
    properties: { class: kind, name, rank, order, ...(capital ? { capital } : {}) },
    geometry: { type: 'Point', coordinates: [lng, lat] },
  })),
});

const tiles = new BaseTiles();
let names = null;

// The map asks for these only once, so this goes on until they come.
function getNames() {
  names ??= keepTrying(async () => nameFeatures(JSON.parse(new TextDecoder().decode(await download(fetchFile, NAMES_FILE)))));
  return names;
}

// Starts on what the opening map needs, without waiting for the map library.
export function startBasemap() {
  tiles.pack('world').catch(() => {});
  getNames();
}

// Finding a server for the first time can take a second or more by itself. This gets that out of the way when
// someone starts to zoom, and nobody else ever contacts it.
let isPrepared = false;
export function prepareCloserTiles() {
  if (isPrepared) return;
  isPrepared = true;
  document.head.append(el('link', { rel: 'preconnect', href: DETAIL_HOST, crossorigin: '' }));
}

let isAdded = false;
export function addBaseProtocols() {
  if (isAdded) return;
  isAdded = true;
  maplibregl.addProtocol(BASE_SCHEME, async ({ url }, { signal }) => {
    const [z, x, y] = url.split('://')[1].split('/').map(Number);
    return { data: await tiles.tile(z, x, y, signal) };
  });
  maplibregl.addProtocol(NAMES_SCHEME, async () => ({ data: await getNames() }));
}

export const canDrawBasemap = () => {
  const canvas = document.createElement('canvas');
  return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
};

// Tells the page when the base map is first complete, fails, or recovers. `parts` lists each map with the
// sources it needs. Only those count, because a slow or broken weather layer says so itself.
export function watchBasemap(parts, { onUnavailable, onLoaded }) {
  const waiting = new Set(parts.flatMap(([, sources], index) => sources.map((id) => `${index} ${id}`)));
  const failing = new Set();
  let isFine = false;
  const check = () => {
    if (isFine || waiting.size > 0 || failing.size > 0) return;
    isFine = true;
    onLoaded();
  };
  parts.forEach(([map, sources], index) => {
    let failedSinceIdle = false;
    map.on('sourcedata', ({ sourceId, isSourceLoaded }) => {
      if (isSourceLoaded && waiting.delete(`${index} ${sourceId}`)) check();
    });
    map.on('error', ({ sourceId }) => {
      if (!sources.includes(sourceId)) return;
      failedSinceIdle = true;
      failing.add(map);
      isFine = false;
      onUnavailable();
    });
    map.on('idle', () => {
      if (!failedSinceIdle) failing.delete(map);
      failedSinceIdle = false;
      check();
    });
  });
}

// The flat map's version: two maps, one under the weather and one above it.
export function addBasemap(map, { labelsPane, onUnsupported, ...messages }) {
  // The map library needs WebGL, and adding it without WebGL leaves errors on every map move.
  if (!canDrawBasemap()) {
    onUnsupported();
    return null;
  }
  addBaseProtocols();
  const { ground, labels } = splitStyle(baseStyle());
  const added = [];
  const remove = () => added.forEach((layer) => map.removeLayer(layer));
  const add = (options) => {
    const layer = L.maplibreGL(options);
    added.push(layer);
    layer.addTo(map);
  };
  try {
    // The credit goes up with the map, rather than when its first tiles finish.
    add({ style: ground, attributionControl: { customAttribution: BASEMAP_ATTRIBUTION } });
    add({ style: labels, pane: labelsPane, attributionControl: false });
  } catch {
    // It can still fail to start, when the device has no room for one more 3D view. The bridge between the two
    // libraries can only take away a layer that got its map, so the one that didn't is given a stand-in.
    added.at(-1)._glMap ??= { remove() {} };
    remove();
    onUnsupported();
    return null;
  }
  map.once('zoomstart', prepareCloserTiles);
  const [groundMap, labelsMap] = added.map((layer) => layer.getMaplibreMap());
  watchBasemap([[groundMap, ['base']], [labelsMap, ['base', 'names']]], messages);
  return { remove };
}
