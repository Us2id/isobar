import { AlertsLayer } from './alerts-layer.js';
import { canDrawBasemap, startBasemap } from './basemap.js';
import { FIELDS, FLOW_LEVELS } from './catalog/fields.js';
import { IMAGERY } from './catalog/imagery.js';
import {
  CURRENTS, FIELD_GROUPS, LEGENDS, LIGHTNING, MODELS, openingView, PANE_ORDER, RADAR, radarProductConfig, SATELLITE, WIND, wmsImageConfig,
} from './config.js';
import { el } from './dom.js';
import { FieldLayer } from './field-layer.js';
import { FlatMap } from './flat-map.js';
import { FlowLayer, windThin } from './flow-layer.js';
import { wrapLongitude } from './geo.js';
import { GlobeMap } from './globe.js';
import { fitGlobeZoom } from './globe-helpers.js';
import {
  GlobeAirportLayer, GlobeAlertsLayer, GlobeArcgisLayer, GlobeCycloneLayer, GlobeEventLayer, GlobeFieldLayer, GlobeFlowLayer,
  GlobeGibsLayer, GlobeIsobarLayer, GlobeRainViewerLayer, GlobeWmsLayer,
} from './globe-layers.js';
import { GridService } from './grid-service.js';
import { ArcgisLayer, GibsLayer, prepareWorldRadar, RainViewerLayer } from './image-layers.js';
import { IsobarLayer } from './isobars.js';
import { loadLeaflet, loadMapLibre } from './libraries.js';
import { Panel } from './panel.js';
import { AirportLayer, CycloneLayer, EventLayer } from './points-layers.js';
import { PlaceSearch } from './search.js';
import { ENDS_SOONER } from './sources.js';
import { load, save } from './store.js';
import { ForecastStrip } from './strip.js';
import { Timeline } from './timeline.js';
import { defaultSystem, describeWind, formatValue, fullSpeed, SYSTEMS } from './units.js';
import { stayUpToDate } from './version.js';
import { WmsLayer } from './wms-layer.js';

const STATUS_TICK_MS = 30_000;
const RETRY_MAP_MS = 1500;
const SLOW_MAP_MS = 8_000;
const DEFAULT_FILL_OPACITY = 0.72;
const byId = (id) => document.getElementById(id);

const opening = openingView(Intl.DateTimeFormat().resolvedOptions().timeZone, -new Date().getTimezoneOffset());

// Keeps the time bar and legend clear of the map credits, which grow with the layers that are on.
// The credits of a map that has just been closed measure zero.
const showSize = (name) => (entries) => {
  for (const { target } of entries) {
    if (target.offsetHeight > 0) document.documentElement.style.setProperty(name, `${target.offsetHeight}px`);
  }
};
const creditWatcher = new ResizeObserver(showSize('--credit-height'));
// On a phone the panel is a bar across the top, and the map button sits under it.
new ResizeObserver(showSize('--rail-height')).observe(byId('rail'));

const notice = byId('notice');
const say = (text) => {
  notice.textContent = text;
  notice.hidden = false;
};
// A map that takes long gets a message, because an empty Earth looks broken.
let slowMapTimer = null;
const expectMap = () => {
  clearTimeout(slowMapTimer);
  slowMapTimer = setTimeout(() => say('The map is slow to load. It will appear when it can.'), SLOW_MAP_MS);
};
const stopExpecting = () => clearTimeout(slowMapTimer);
const baseMapMessages = {
  onUnsupported: () => {
    stopExpecting();
    say("This browser can't draw the map itself, because its 3D graphics (WebGL) aren't available. Weather layers still work.");
  },
  onUnavailable: () => {
    stopExpecting();
    say("The map's finer detail isn't loading. Weather layers still work.");
  },
  onLoaded: () => {
    stopExpecting();
    notice.hidden = true;
  },
};

// ---- Preferences ----
const savedUnits = load('units');
let system = SYSTEMS[savedUnits] ? savedUnits : defaultSystem(navigator.language);
const savedModel = load('model');
let model = MODELS.some((item) => item.id === savedModel) ? savedModel : 'gfs';
const prefersStillness = matchMedia('(prefers-reduced-motion: reduce)').matches;
const savedLayers = load('layers');
const enabled = new Set(Array.isArray(savedLayers) ? savedLayers : prefersStillness ? [opening.radar] : ['wind', opening.radar]);
// Only what the sliders change is remembered, so that everyone gets later changes to the rest.
const WIND_SETTINGS = ['velocityScale', 'density', 'trail'];
const windSettings = (style) => Object.fromEntries(WIND_SETTINGS.filter((key) => Number.isFinite(style?.[key])).map((key) => [key, style[key]]));
const windStyle = { ...WIND.style, ...windSettings(load('windStyle')) };
let windLevel = load('windLevel') ?? 'flow10';
if (!FLOW_LEVELS.some((level) => level.id === windLevel)) windLevel = 'flow10';
let fillOpacity = load('fillOpacity') ?? DEFAULT_FILL_OPACITY;

// ---- Time ----
const service = new GridService();
let fill = null;
let fillId = null;
const timeline = new Timeline(byId('timeline'), {
  onChange: () => updateTimedLayers(),
  prepare: (time, signal) => prepareTimedLayers(time, signal),
});
const getTime = () => timeline.time();
const getModel = () => model;

// ---- The map showing now ----
// The globe or the flat map. There's none until its library has arrived, and the rest of the page doesn't
// wait for it: layers switched on by then start with the map, and other things meant for it are kept here.
let view = null;
let controllers = null; // its layers
const waitingForMap = [];
const onceMapped = (task) => {
  if (view) task();
  else waitingForMap.push(task);
};

// ---- Overlays ----
let panel = null;
const statusFor = (id) => (status) => panel?.setStatus(id, status);
const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;

const stormBox = el('div', { class: 'storm-list' });
const showStorms = (storms) => {
  stormBox.replaceChildren(...storms.map((storm) => el('button', {
    type: 'button',
    class: 'text-button',
    text: storm.name,
    onClick: () => {
      view?.goTo(storm.lat, storm.lng, 5);
      panel.closeOnPhone();
    },
  })));
};

const windExtras = () => {
  const level = el('select', {
    'aria-label': 'Height of the wind lines',
    onChange: (event) => {
      windLevel = event.target.value;
      save('windLevel', windLevel);
      controllers?.wind.update({ fieldId: windLevel });
    },
  }, ...FLOW_LEVELS.map(({ id, name }) => el('option', { value: id, text: name })));
  level.value = windLevel;
  const slider = (label, key, min, max, fromStyle, toStyle) => {
    const input = el('input', {
      type: 'range',
      min,
      max,
      step: 1,
      value: String(fromStyle(windStyle[key])),
      'aria-label': label,
      onChange: (event) => {
        windStyle[key] = toStyle(Number(event.target.value));
        save('windStyle', windSettings(windStyle));
        controllers?.wind.setStyle({ [key]: windStyle[key] });
      },
    });
    return el('label', { class: 'mini-control' }, el('span', { text: label }), input);
  };
  return el('details', {},
    el('summary', { text: 'Wind settings' }),
    el('label', { class: 'mini-control' }, el('span', { text: 'Height' }), level),
    slider('Line speed', 'velocityScale', 2, 20, (x) => x * 1000, (x) => x / 1000),
    slider('Line count', 'density', 2, 12, (x) => Math.round(x * 1000), (x) => x / 1000),
    slider('Trail length', 'trail', 88, 98, (x) => x * 100, (x) => x / 100),
  );
};

const radarLoopButton = el('button', {
  type: 'button',
  class: 'text-button',
  text: 'Play the last 2 hours',
  onClick: () => onceMapped(() => (controllers.worldradar.isPlaying ? controllers.worldradar.stopLoopPlayback() : controllers.worldradar.playLoop())),
});

// The same layers draw on the flat map or the globe. These are the classes for each.
const FLAT_LAYERS = {
  AirportLayer, AlertsLayer, ArcgisLayer, CycloneLayer, EventLayer, FieldLayer, FlowLayer, GibsLayer, IsobarLayer, RainViewerLayer, WmsLayer,
};
const GLOBE_LAYERS = {
  AirportLayer: GlobeAirportLayer,
  AlertsLayer: GlobeAlertsLayer,
  ArcgisLayer: GlobeArcgisLayer,
  CycloneLayer: GlobeCycloneLayer,
  EventLayer: GlobeEventLayer,
  FieldLayer: GlobeFieldLayer,
  FlowLayer: GlobeFlowLayer,
  GibsLayer: GlobeGibsLayer,
  IsobarLayer: GlobeIsobarLayer,
  RainViewerLayer: GlobeRainViewerLayer,
  WmsLayer: GlobeWmsLayer,
};

// Currents keep every grid point on the globe, for the eddies. leaflet-velocity, which draws the flat
// map, holds each point as its own list, so there they are thinned like the wind.
function makeControllers(target, kinds) {
  return {
    wind: new kinds.FlowLayer(target, service, { fieldId: windLevel, getModel, getTime, onStatus: statusFor('wind'), pane: 'wind', attribution: WIND.attribution, style: windStyle }),
    radar: new kinds.WmsLayer(target, RADAR, statusFor('radar')),
    worldradar: new kinds.RainViewerLayer(target, {
      onStatus: statusFor('worldradar'),
      onLoopChange: (playing) => { radarLoopButton.textContent = playing ? 'Stop the loop' : 'Play the last 2 hours'; },
      pane: 'worldradar',
      opacity: 0.85,
      attribution: link('https://www.rainviewer.com/', 'Weather data by RainViewer'),
    }),
    lightning: new kinds.WmsLayer(target, LIGHTNING, statusFor('lightning')),
    satellite: new kinds.WmsLayer(target, SATELLITE, statusFor('satellite')),
    alerts: new kinds.AlertsLayer(target, statusFor('alerts')),
    cyclones: new kinds.CycloneLayer(target, { onStatus: statusFor('cyclones'), onStorms: showStorms, pane: 'clickable', attribution: `Cyclones: ${link('https://www.gdacs.org/', 'GDACS')}` }),
    isobars: new kinds.IsobarLayer(target, service, { getModel, getTime, onStatus: statusFor('isobars'), pane: 'isobars', attribution: WIND.attribution }),
    currents: new kinds.FlowLayer(target, service, { fieldId: 'currents', getModel, getTime, onStatus: statusFor('currents'), pane: 'currents', attribution: CURRENTS.attribution, style: { ...CURRENTS.style }, thin: kinds === GLOBE_LAYERS ? 1 : 2 }),
    airports: new kinds.AirportLayer(target, {
      onStatus: statusFor('airports'),
      pane: 'clickable',
      attribution: `Airports: ${link('https://mesonet.agron.iastate.edu/', 'Iowa Environmental Mesonet')}`,
      getSystem: () => system,
      onForecast: (point) => {
        view.closePopup();
        openForecast(point);
      },
    }),
    events: new kinds.EventLayer(target, { onStatus: statusFor('events'), pane: 'clickable', attribution: `Events: ${link('https://eonet.gsfc.nasa.gov/', 'NASA EONET')}` }),
  };
}

const overlayDefinitions = [
  { id: 'wind', name: 'Wind flow', timed: true, legend: (units) => ({ stops: WIND.style.colorScale, low: 'Calm', high: `${fullSpeed(WIND.style.maxVelocity, units)}+` }), extras: windExtras },
  { id: 'radar', name: 'Radar (US)', legend: LEGENDS.radar },
  { id: 'worldradar', name: 'Radar (world)', legend: LEGENDS.worldradar, extras: () => radarLoopButton },
  { id: 'lightning', name: 'Lightning', legend: LEGENDS.lightning },
  { id: 'satellite', name: 'Satellite', legend: LEGENDS.satellite },
  { id: 'alerts', name: 'Alerts', hint: LEGENDS.alerts.note },
  { id: 'cyclones', name: 'Tropical cyclones', hint: LEGENDS.cyclones.note, extras: () => stormBox },
  { id: 'isobars', name: 'Pressure lines', timed: true, hint: LEGENDS.isobars.note },
  { id: 'currents', name: 'Ocean currents', timed: true, legend: LEGENDS.currents },
  { id: 'airports', name: 'Airports', legend: LEGENDS.airports },
  { id: 'events', name: 'Natural events', hint: LEGENDS.events.note },
];

// ---- Color the map: one at a time ----
const fieldCredit = `Forecasts: ${link('https://www.nco.ncep.noaa.gov/', 'NOAA')}, ${link('https://www.ecmwf.int/en/forecasts/datasets/open-data', 'ECMWF')}`;
const fills = [...FIELDS, ...IMAGERY];
const fillById = new Map(fills.map((entry) => [entry.id, entry]));
const hasValues = (entry) => Boolean(entry?.ramp);
// Forecast fields follow the time bar. The rest are finished images, each of a kind.
const isForecast = (entry) => Boolean(entry) && !entry.kind;
let layerKinds = null;

function wmsFill(config, entry) {
  const layer = new layerKinds.WmsLayer(view.target, { ...config, pane: 'fill', opacity: fillOpacity }, statusFor(entry.id));
  layer.setOpacity = (opacity) => {
    layer.options.opacity = opacity;
    for (const part of layer.parts) part.frame?.setOpacity(opacity);
  };
  layer.at = () => NaN;
  layer.update = () => {};
  return layer;
}

function makeFillController(entry) {
  const shared = { onStatus: statusFor(entry.id), pane: 'fill', opacity: fillOpacity };
  if (entry.kind === 'gibs') return new layerKinds.GibsLayer(view.target, entry, { ...shared, attribution: link('https://earthdata.nasa.gov/gibs', 'NASA GIBS') });
  if (entry.kind === 'arcgis') return new layerKinds.ArcgisLayer(view.target, entry, { ...shared, attribution: link('https://www.weather.gov/', 'NOAA/NWS') });
  if (entry.kind === 'wms') return wmsFill(wmsImageConfig(entry), entry);
  if (entry.kind === 'radarProduct') return wmsFill(radarProductConfig(entry), entry);
  return new layerKinds.FieldLayer(view.target, service, entry, { ...shared, getModel, getTime, attribution: fieldCredit });
}

function startFill() {
  const entry = fillId ? fillById.get(fillId) : null;
  if (!entry) return;
  if (!view) {
    panel.setStatus(entry.id, { state: 'loading' });
    return;
  }
  fill = makeFillController(entry);
  fill.start();
}

function setFill(id) {
  if (fill) {
    fill.stop();
    fill = null;
  }
  const entry = id ? fillById.get(id) : null;
  fillId = entry ? id : null;
  save('fill', fillId);
  panel.setActiveFill(entry ?? null, { opacity: fillOpacity });
  if (entry) {
    startFill();
    panel.closeOnPhone();
  }
  refreshTimelineVisibility();
  refreshReadout();
}

// ---- Layer switching ----
function setOverlay(id, on) {
  panel.setOverlayOn(id, on);
  if (on) {
    enabled.add(id);
    if (controllers) controllers[id].start();
    else panel.setStatus(id, { state: 'loading' });
  } else {
    enabled.delete(id);
    controllers?.[id].stop();
    panel.setStatus(id, undefined);
  }
  save('layers', [...enabled]);
  refreshTimelineVisibility();
  if (!on) refreshReadout();
}

function refreshTimelineVisibility() {
  const timedOverlay = overlayDefinitions.some((item) => item.timed && enabled.has(item.id));
  timeline.setVisible(timedOverlay || isForecast(fillById.get(fillId)));
}

// The layers on the map that follow the forecast time.
const timedLayers = () => (controllers ? [
  ...overlayDefinitions.filter(({ timed, id }) => timed && enabled.has(id)).map(({ id }) => controllers[id]),
  ...(fill instanceof FieldLayer ? [fill] : []),
] : []);

function updateTimedLayers() {
  for (const layer of timedLayers()) layer.update();
}

// Only fails when the forecast has ended for every layer, so neither one with a shorter forecast nor a
// failed download holds back the rest.
async function prepareTimedLayers(time, signal) {
  const results = await Promise.allSettled(timedLayers().map((layer) => layer.prefetch(time, signal)));
  if (results.length > 0 && results.every(({ reason }) => reason?.message === ENDS_SOONER)) throw results[0].reason;
}

panel = new Panel({
  overlays: overlayDefinitions,
  groups: FIELD_GROUPS,
  fills,
  models: MODELS,
  pinned: Array.isArray(load('pinned')) ? load('pinned') : [],
  getSystem: () => system,
  onOverlay: setOverlay,
  onFill: (id) => setFill(id === fillId ? null : id),
  onClearFill: () => setFill(null),
  onOpacity: (opacity) => {
    fillOpacity = opacity;
    save('fillOpacity', opacity);
    fill?.setOpacity(opacity);
  },
  onModel: (id) => {
    model = id;
    save('model', model);
    updateTimedLayers();
  },
  onPinned: (ids) => save('pinned', ids),
});
panel.setModel(model);

// Keep the "2 min old" labels moving between data updates.
setInterval(() => {
  if (document.hidden) return;
  timeline.tick();
  panel.refreshStatuses();
  strip.refreshAges();
}, STATUS_TICK_MS);

// ---- Forecast strip ----
let spot = null;
let followSpot = false;
const hint = byId('hint');

const keepSpotInView = () => {
  if (!view || !spot || !followSpot) return;
  const stripHeight = byId('strip').offsetHeight;
  const railHeight = matchMedia('(max-width: 640px)').matches ? byId('rail').offsetHeight : 0;
  view.keepSpotInView(spot.lat, spot.lng, { top: railHeight, bottom: stripHeight });
};

// The active color layer's value at a spot, for the forecast strip and the readout.
function mapValueAt(lat, lng) {
  if (!fill || !hasValues(fill.entry)) return null;
  const value = fill.at(lat, lng);
  if (value !== value) return null;
  const { name, unit, categories } = fill.entry;
  return `${name}: ${formatValue(value, unit, system, categories)}`;
}

let search = null;
const strip = new ForecastStrip(byId('strip'), {
  getSystem: () => system,
  getMapValue: mapValueAt,
  onOpened: keepSpotInView,
  onClosed: () => {
    view?.clearSpot();
    spot = null;
    view?.focus();
  },
  isSaved: (place) => search.isSaved(place),
  onToggleSaved: (place) => search.toggleSaved(place),
});

function openForecast(where, name) {
  const point = { lat: where.lat, lng: wrapLongitude(where.lng), name };
  spot = { lat: where.lat, lng: where.lng };
  view?.setSpot(spot.lat, spot.lng);
  followSpot = true;
  hint.hidden = true;
  save('hintDismissed', true);
  strip.open(point);
}

const onMapClick = (where) => {
  openForecast(where);
  panel.closeOnPhone();
};

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && strip.isOpen && !byId('about').open) strip.close();
});
hint.hidden = load('hintDismissed', false);

// ---- Finding a place ----
search = new PlaceSearch({
  input: byId('place-input'),
  list: byId('place-results'),
  onPick: (place) => {
    onceMapped(() => view.goTo(place.lat, place.lng, 7));
    panel.closeOnPhone();
    openForecast({ lat: place.lat, lng: place.lng }, place.name);
  },
});

const showNotice = (text) => {
  say(text);
  setTimeout(() => { notice.hidden = true; }, 6000);
};

byId('locate').addEventListener('click', () => {
  panel.closeOnPhone();
  if (!navigator.geolocation) {
    showNotice("This browser can't share your location.");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      onceMapped(() => view.goTo(coords.latitude, coords.longitude, 8));
      openForecast({ lat: coords.latitude, lng: coords.longitude });
    },
    () => showNotice("Couldn't get your location. Search for a place instead."),
    { timeout: 10_000 },
  );
});

// ---- Readout under the pointer ----
const readout = byId('readout');
let pointer = null;
let readoutQueued = false;

function refreshReadout() {
  if (!pointer) {
    readout.hidden = true;
    return;
  }
  const lines = [];
  const value = mapValueAt(pointer.lat, pointer.lng);
  if (value) lines.push(value);
  const wind = controllers?.wind.at(pointer.lat, pointer.lng);
  if (wind) lines.push(describeWind(wind.speed, wind.fromDegrees, system));
  const current = controllers?.currents.at(pointer.lat, pointer.lng);
  if (current && current.speed > 0) lines.push(`Current ${current.speed.toFixed(2)} m/s`);
  readout.hidden = lines.length === 0;
  readout.replaceChildren(...lines.map((line) => el('span', { text: line })));
}

const canHover = matchMedia('(hover: hover)').matches;
const onPointerMoved = (where) => {
  // A tap also sends a mouse event, which would leave a stale reading on phones.
  if (!canHover) return;
  pointer = where;
  if (!where) {
    readout.hidden = true;
    return;
  }
  if (readoutQueued) return;
  readoutQueued = true;
  requestAnimationFrame(() => {
    readoutQueued = false;
    refreshReadout();
  });
};
// ---- Units ----
const unitButtons = [...document.querySelectorAll('[data-units]')];
const applyUnits = () => {
  for (const button of unitButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.units === system));
    button.textContent = `°${SYSTEMS[button.dataset.units].tempUnit}`;
  }
  panel.refreshLegends();
  strip.refresh();
  refreshReadout();
};
for (const button of unitButtons) {
  button.addEventListener('click', () => {
    system = button.dataset.units;
    save('units', system);
    applyUnits();
  });
}
applyUnits();

// ---- About ----
byId('about-open').addEventListener('click', () => byId('about').showModal());
byId('about-close').addEventListener('click', () => byId('about').close());
byId('layer-count').textContent = String(fills.length + overlayDefinitions.length);

// ---- Flat map or globe ----
const viewToggle = byId('view-toggle');
const mapCallbacks = {
  onClick: onMapClick,
  onPointer: onPointerMoved,
  onDragStart: () => { followSpot = false; },
  ...baseMapMessages,
};

// On a phone the panel sits across the top and folds away, so the Earth stays centered.
const globePosition = ({ lat, lng }) => {
  const left = matchMedia('(max-width: 640px)').matches ? 0 : byId('rail').getBoundingClientRect().right;
  return { lat, lng, zoom: fitGlobeZoom(innerWidth - left, innerHeight, lat), clearOf: { left } };
};

const VIEWS = {
  globe: {
    layers: GLOBE_LAYERS,
    loadLibrary: loadMapLibre,
    open: (from) => new GlobeMap(byId('globe'), globePosition(from), mapCallbacks),
  },
  flat: {
    layers: FLAT_LAYERS,
    loadLibrary: loadLeaflet,
    open: (from) => new FlatMap(byId('map'), from, mapCallbacks),
  },
};
let viewMode = load('view') !== 'flat' && canDrawBasemap() ? 'globe' : 'flat';

const showToggle = () => {
  viewToggle.textContent = viewMode === 'globe' ? 'Flat map' : '3D globe';
  viewToggle.setAttribute('aria-pressed', String(viewMode === 'globe'));
};

// Each kind of map holds a lot of memory, which matters most on phones, so only one is kept at a time.
function closeMap() {
  for (const id of enabled) {
    controllers[id].stop();
    panel.setStatus(id, undefined);
  }
  fill?.stop();
  fill = null;
  view.closePopup();
  creditWatcher.unobserve(view.creditBox);
  view.remove();
  pointer = null;
  readout.hidden = true;
}

const showOnly = (mode) => {
  byId('globe').hidden = mode !== 'globe';
  byId('map').hidden = mode !== 'flat';
};

// Opens a kind of map in place of the one showing, which stays if the new one can't be opened.
async function showMap(mode) {
  const { layers, loadLibrary, open } = VIEWS[mode];
  expectMap();
  let next;
  try {
    await loadLibrary();
    const { lat, lng, zoom } = view?.position() ?? {};
    next = open(view ? { lat, lng, zoom: Math.max(zoom, 3) } : opening);
  } catch (error) {
    stopExpecting();
    // A map that failed to start can leave its box behind, on top of the one still working.
    if (view) showOnly(viewMode);
    throw error;
  }
  if (view) closeMap();
  view = next;
  viewMode = mode;
  showOnly(mode);
  layerKinds = layers;
  creditWatcher.observe(view.creditBox);
  controllers = makeControllers(view.target, layerKinds);
  for (const id of enabled) controllers[id].start();
  startFill();
  if (spot) view.setSpot(spot.lat, spot.lng);
  for (const task of waitingForMap.splice(0)) task();
  keepSpotInView();
  showToggle();
}

viewToggle.addEventListener('click', async () => {
  const mode = viewMode === 'globe' ? 'flat' : 'globe';
  viewToggle.disabled = true;
  try {
    await showMap(mode);
    save('view', mode);
  } catch {
    showNotice(mode === 'globe' ? "Can't load the globe right now. The flat map still works." : "Can't load the flat map right now. The globe still works.");
  }
  viewToggle.disabled = false;
});

// Tries once more if the library doesn't arrive, and then the other kind of map.
async function openFirstMap() {
  const other = viewMode === 'globe' ? 'flat' : 'globe';
  viewToggle.disabled = true;
  for (const mode of [viewMode, viewMode, other]) {
    try {
      await showMap(mode);
      viewToggle.disabled = false;
      return;
    } catch {
      await new Promise((resolve) => { setTimeout(resolve, RETRY_MAP_MS); });
    }
  }
  say("The map didn't load. Check your connection and reload the page.");
}

// ---- Start whatever was on last time ----
// The globe is where visitors land, unless they last chose the flat map. What it needs is asked for before
// anything else, and none of it waits for another part.
startBasemap();
stayUpToDate(() => Boolean(spot) || byId('place-input').value !== '');
if (viewMode === 'flat') byId('globe').hidden = true;
const remembered = new Set(enabled);
enabled.clear();
for (const { id } of overlayDefinitions) {
  if (remembered.has(id)) setOverlay(id, true);
}
const savedFill = load('fill');
if (savedFill && fillById.has(savedFill)) setFill(savedFill);
else panel.setActiveFill(null, {});
refreshTimelineVisibility();
if (enabled.has('wind')) service.load(windLevel, model, timeline.time(), windThin(windLevel, model, 0)).catch(() => {});
if (enabled.has('worldradar')) prepareWorldRadar();
if (canDrawBasemap()) viewToggle.hidden = false;
showToggle();
openFirstMap();
