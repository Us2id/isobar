// How the base map looks: a dark night chart, so that weather colors stand out. It began as OpenFreeMap's blue
// "fiord" style, and is kept here so that drawing the map waits for nobody else. Labels are drawn with the
// device's own fonts, for the same reason: a font that doesn't arrive would hold back the coastlines too.
import { LAST_ZOOM, WORLD_ZOOM } from './base-tiles.js';

const LAND = '#1f2e45';
const WATER = '#101d31';
const LABEL_FONT = ['Helvetica Neue', 'Arial', 'Noto Sans'];
const LINE_WIDTH = 10.8; // in letter heights

// Names sit on top of any color a weather layer can be, so they get strong contrast.
const LABEL_PAINT = { 'text-color': '#f4f8fb', 'text-halo-color': 'rgba(10, 20, 36, 0.9)', 'text-halo-width': 1.4, 'text-halo-blur': 0.3 };

export const BASE_SCHEME = 'isobar-base';
export const NAMES_SCHEME = 'isobar-names';

const by = (property, ...values) => ['match', ['get', property], values, true, false];
const growing = (base, ...stops) => ['interpolate', ['exponential', base], ['zoom'], ...stops];

// ---- Shapes ----
// The site's own world map and OpenFreeMap sort their shapes one way (the OpenMapTiles schema), and VersaTiles
// another (Shortbread). Any one tile holds only one of the two, and a layer whose shapes are missing draws
// nothing, so each look is simply listed for both.
const both = ({ id, ...look }, openMapTiles, shortbread) => [
  { id, source: 'base', ...look, ...openMapTiles },
  { id: `${id}-detail`, source: 'base', ...look, ...shortbread },
];

const ROUND = { 'line-cap': 'round', 'line-join': 'round' };
const STATE_BORDER = {
  type: 'line',
  layout: ROUND,
  paint: { 'line-blur': 0.4, 'line-color': 'hsla(195, 47%, 62%, 0.26)', 'line-dasharray': [2, 2], 'line-width': growing(1.3, 3, 1, 22, 15) },
};
const COUNTRY_BORDER = {
  type: 'line',
  layout: ROUND,
  paint: { 'line-blur': 0.4, 'line-color': 'hsl(214, 63%, 76%)', 'line-opacity': 0.56, 'line-width': growing(1.1, 3, 1, 22, 20) },
};
// VersaTiles has no state borders before this zoom, so the site's own carry on until then.
const DETAILED_STATES_FROM = 7;

const GROUND = [
  { id: 'background', type: 'background', paint: { 'background-color': LAND } },
  ...both(
    { id: 'water', type: 'fill', paint: { 'fill-antialias': false, 'fill-color': WATER } },
    { 'source-layer': 'water' },
    { 'source-layer': 'water_polygons', filter: ['!', by('kind', 'glacier', 'swimming_pool')] },
  ),
  { id: 'ocean-detail', source: 'base', 'source-layer': 'ocean', type: 'fill', paint: { 'fill-antialias': false, 'fill-color': WATER } },
  { id: 'ice', source: 'base', 'source-layer': 'ice', type: 'fill', maxzoom: 8, paint: { 'fill-color': 'hsl(232, 33%, 34%)', 'fill-opacity': 0.4 } },
  ...both(
    { id: 'river', type: 'line', paint: { 'line-color': WATER, 'line-opacity': 0.6 } },
    { 'source-layer': 'waterway' },
    { 'source-layer': 'water_lines' },
  ),
  ...both(
    { id: 'road', type: 'line', layout: ROUND, paint: { 'line-color': '#3d4355', 'line-opacity': 0.6, 'line-width': 2 } },
    { 'source-layer': 'transportation', filter: by('class', 'primary', 'secondary', 'tertiary', 'trunk') },
    { 'source-layer': 'streets', filter: by('kind', 'primary', 'secondary', 'tertiary', 'trunk') },
  ),
  ...both(
    { id: 'motorway-far', type: 'line', maxzoom: 6, layout: ROUND, paint: { 'line-color': 'hsla(239, 45%, 69%, 0.2)', 'line-width': growing(1.4, 4, 2, 6, 1.3) } },
    { 'source-layer': 'transportation', filter: by('class', 'motorway') },
    { 'source-layer': 'streets', filter: by('kind', 'motorway') },
  ),
  ...both(
    { id: 'motorway-edge', type: 'line', minzoom: 6, paint: { 'line-color': 'hsl(224, 22%, 45%)', 'line-width': growing(1.4, 5.8, 0, 6, 3, 20, 40) } },
    { 'source-layer': 'transportation', filter: by('class', 'motorway') },
    { 'source-layer': 'streets', filter: by('kind', 'motorway') },
  ),
  ...both(
    { id: 'motorway', type: 'line', minzoom: 6, layout: ROUND, paint: { 'line-color': 'hsl(224, 20%, 29%)', 'line-width': growing(1.4, 4, 2, 6, 1.3, 20, 30) } },
    { 'source-layer': 'transportation', filter: by('class', 'motorway') },
    { 'source-layer': 'streets', filter: by('kind', 'motorway') },
  ),
];

const AT_SEA = ['match', ['to-string', ['get', 'maritime']], ['1', 'true'], true, false];
// OpenFreeMap also holds lines that only one country draws, over borders everyone else has elsewhere.
const ONE_SIDED = ['all', ['has', 'claimed_by'], ['!=', ['get', 'claimed_by'], 'IN']];
const level = (number) => ['all', ['==', ['get', 'admin_level'], number], ['!', AT_SEA], ['!', ONE_SIDED]];

const BORDERS = [
  { id: 'state-border', source: 'outline', 'source-layer': 'boundary', maxzoom: DETAILED_STATES_FROM, filter: level(4), ...STATE_BORDER },
  ...both(
    { id: 'state-border-close', minzoom: DETAILED_STATES_FROM, filter: level(4), ...STATE_BORDER },
    { 'source-layer': 'boundary' },
    { 'source-layer': 'boundaries' },
  ),
  ...both(
    { id: 'country-border', filter: level(2), ...COUNTRY_BORDER },
    { 'source-layer': 'boundary' },
    { 'source-layer': 'boundaries' },
  ),
];

// ---- Names ----
const BESIDE = { 'text-anchor': ['step', ['zoom'], 'left', 8, 'center'], 'text-justify': 'left', 'text-offset': [0.5, 0.2] };
const COUNTRY_SIZE = growing(1.4, 0, 10, 3, 12, 4, 14);

// Which place names show at which zoom. Without this, names cover a fifth of the screen when a continent is
// in view. Each row is one kind of place, the ranks it covers (lower ranks are bigger places) and the zooms it
// shows at. Later rows win when names collide, so countries beat states, which beat cities. Zooms are the
// style's, where 0 shows the whole world and each step doubles the scale.
// The big places come from the site's own list, data/names.json. The rest come with the closer tiles.
export const PLACE_LADDER = [
  { id: 'other', from: 12, to: 14, padding: 6, size: 10, tiles: { classes: ['hamlet', 'isolated_dwelling', 'neighbourhood'] } },
  { id: 'suburb', from: 11, to: 15, padding: 6, size: 10, tiles: { classes: ['suburb'] } },
  { id: 'village', from: 9.5, to: 14, padding: 8, size: 10, look: BESIDE, tiles: { classes: ['village'] } },
  { id: 'town', from: 7.5, to: 15, padding: 8, size: 10, look: BESIDE, tiles: { classes: ['town'] } },
  { id: 'city-small', from: 7, to: 14, padding: 8, size: 10, look: BESIDE, tiles: { classes: ['city'], kinds: ['city', 'state_capital', 'capital'], ranks: [6, 99] } },
  { id: 'city-5', classes: ['city'], ranks: [5, 5], from: 6, to: 14, padding: 8, size: 10, look: BESIDE },
  { id: 'city-4', classes: ['city'], ranks: [4, 4], from: 5.5, to: 14, padding: 8, size: 10, look: BESIDE },
  { id: 'city-3', classes: ['city'], ranks: [3, 3], from: 4.5, to: 14, padding: 8, size: 10, look: BESIDE },
  { id: 'city-capital', classes: ['city'], capital: 2, from: 3.5, to: 14, padding: 8, size: 10, look: BESIDE },
  { id: 'city-2', classes: ['city'], ranks: [2, 2], from: 3.5, to: 12, padding: 8, size: 14, look: BESIDE },
  { id: 'city-1', classes: ['city'], ranks: [1, 1], from: 3, to: 12, padding: 8, size: 14, look: BESIDE },
  { id: 'state-tiny', classes: ['state'], ranks: [5, 99], from: 6, to: 10, padding: 12, size: 10 },
  { id: 'state-small', classes: ['state'], ranks: [4, 4], from: 5, to: 10, padding: 12, size: 10 },
  { id: 'state-minor', classes: ['state'], ranks: [3, 3], from: 4.5, to: 10, padding: 12, size: 10 },
  { id: 'state-major', classes: ['state'], ranks: [1, 2], from: 4, to: 10, padding: 12, size: 10 },
  { id: 'country-small', classes: ['country'], ranks: [3, 99], from: 4, to: 9, padding: 14, size: ['interpolate', ['linear'], ['zoom'], 0, 10, 6, 12] },
  { id: 'country-minor', classes: ['country'], ranks: [2, 2], from: 2.5, to: 8, padding: 14, size: ['interpolate', ['linear'], ['zoom'], 0, 10, 6, 12] },
  { id: 'country-major', classes: ['country'], ranks: [0, 1], from: 0, to: 7, padding: 14, size: COUNTRY_SIZE },
  { id: 'continent', classes: ['continent'], from: 0, to: 2, padding: 14, size: COUNTRY_SIZE, paint: { 'text-opacity': 0.6 } },
];

// Names in Latin letters only. Local scripts too would clutter a weather map, and some can't be drawn right.
const LATIN_NAME = ['coalesce', ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']];
const LAST_LATIN_LETTER = '\u024f';
const isLatin = ['<=', ['slice', ['to-string', LATIN_NAME], 0, 1], LAST_LATIN_LETTER];

const rankedAs = ({ ranks, capital }) => [
  ...(ranks ? [['>=', ['get', 'rank'], ranks[0]], ['<=', ['get', 'rank'], ranks[1]]] : []),
  ...(capital ? [['==', ['get', 'capital'], capital]] : []),
];

function nameLayers({ id, classes, ranks, capital, from, to, padding, size, look, paint, tiles }) {
  const shared = {
    type: 'symbol',
    minzoom: from,
    maxzoom: to,
    layout: { 'text-field': LATIN_NAME, 'text-font': LABEL_FONT, 'text-size': size, 'text-transform': 'uppercase', 'text-max-width': LINE_WIDTH, 'text-padding': padding, ...look },
    paint: { ...LABEL_PAINT, ...paint },
  };
  if (!tiles) {
    return [{
      id: `place-${id}`,
      ...shared,
      layout: { ...shared.layout, 'symbol-sort-key': ['get', 'order'] },
      source: 'names',
      filter: ['all', by('class', ...classes), ...rankedAs({ ranks, capital })],
    }];
  }
  return both(
    { id: `place-${id}`, ...shared },
    { 'source-layer': 'place', filter: ['all', by('class', ...tiles.classes), ...rankedAs(tiles), isLatin] },
    { 'source-layer': 'place_labels', filter: ['all', by('kind', ...(tiles.kinds ?? tiles.classes)), isLatin] },
  );
}

// ---- The whole style ----
export function baseStyle() {
  const tiles = [`${BASE_SCHEME}://{z}/{x}/{y}`];
  return structuredClone({
    version: 8,
    sources: {
      base: { type: 'vector', tiles, maxzoom: LAST_ZOOM },
      // The site's own world map alone, drawn larger when closer. For what the closer tiles leave out.
      outline: { type: 'vector', tiles, maxzoom: WORLD_ZOOM },
      names: { type: 'geojson', data: `${NAMES_SCHEME}://all` },
    },
    layers: [...GROUND, ...BORDERS, ...PLACE_LADDER.flatMap(nameLayers)],
  });
}

// Names and borders go above the weather colors, so a full-map layer doesn't hide them. The ground stays
// underneath, showing through wherever a layer is clear.
export const onTop = (layer) => layer.type === 'symbol' || /^boundar/.test(layer['source-layer'] ?? '');

// The flat map draws the two parts as separate maps, with the weather in between.
export function splitStyle(style) {
  const copy = structuredClone(style);
  return {
    ground: { ...style, layers: style.layers.filter((layer) => !onTop(layer)) },
    labels: { ...copy, layers: copy.layers.filter(onTop) },
  };
}
