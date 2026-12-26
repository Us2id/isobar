// Made by tools/build.js. Change the files in js/ and css/ instead, then run: npm run build
const $config = (() => {
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const OPENGEO = 'https://opengeo.ncep.noaa.gov/geoserver';
const NOWCOAST = 'https://nowcoast.noaa.gov/geoserver';
const BASEMAP_ATTRIBUTION =
'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a>, <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>, <a href="https://versatiles.org/" target="_blank" rel="noopener">VersaTiles</a>';
const NWS_API = 'https://api.weather.gov';
const OPEN_METEO_API = 'https://api.open-meteo.com/v1/forecast';
const NWS_COVERAGE = [
{ west: -180, east: -60, south: 15, north: 72 }, // Lower 48, Alaska, Hawaii, Puerto Rico
{ west: 170, east: 180, south: 50, north: 56 }, // Western Aleutians
{ west: 140, east: 150, south: 10, north: 21 }, // Guam and the Northern Marianas
{ west: -172, east: -168, south: -16, north: -13 }, // American Samoa
];
const US_BOUNDS = [[24, -125], [50, -66]];
const US_CENTER = { lat: 38, lng: -95.5 };
const REGION_LATITUDE = { Africa: 5, America: 25, Antarctica: -70, Arctic: 75, Asia: 25, Atlantic: 35, Australia: -28, Europe: 48, Indian: -5, Pacific: -10 };
const SOUTH_AMERICA = /^America\/(Sao_Paulo|Argentina|Santiago|Montevideo|Asuncion|Lima|La_Paz|Bogota|Caracas|Guayaquil|Manaus)/;
function openingView(timeZone, utcOffsetMinutes) {
const zone = timeZone ?? '';
const inUs = /^America\/(New_York|Detroit|Chicago|Denver|Phoenix|Los_Angeles|Boise|Indiana|Kentucky|Menominee|North_Dakota)/.test(zone) || zone.startsWith('US/');
if (inUs) return { ...US_CENTER, bounds: US_BOUNDS, radar: 'radar' };
const lat = SOUTH_AMERICA.test(zone) ? -18 : REGION_LATITUDE[zone.split('/')[0]] ?? 20;
const lng = Math.max(-170, Math.min(170, (utcOffsetMinutes / 60) * 15));
return { lat, lng, zoom: 4, radar: 'worldradar' };
}
const PANE_ORDER = ['satelliteWorld', 'satelliteGoes', 'fill', 'alerts', 'worldradar', 'radar', 'lightning', 'labels', 'isobars', 'storms', 'currents', 'wind', 'clickable'];
const MODELS = [
{ id: 'gfs', name: 'GFS (NOAA), hourly' },
{ id: 'ecmwf', name: 'IFS (ECMWF), 3-hourly' },
{ id: 'aifs', name: 'AIFS (ECMWF AI), 6-hourly' },
];
const FIELD_GROUPS = [
{ id: 'temperature', name: 'Temperature' },
{ id: 'rain', name: 'Rain and snow' },
{ id: 'wind', name: 'Wind' },
{ id: 'clouds', name: 'Clouds and visibility' },
{ id: 'humidity', name: 'Humidity' },
{ id: 'pressure', name: 'Pressure' },
{ id: 'storms', name: 'Storm ingredients' },
{ id: 'farming', name: 'Soil and farming' },
{ id: 'sun', name: 'Sun and energy' },
{ id: 'air', name: 'Air quality' },
{ id: 'ocean', name: 'Ocean' },
{ id: 'views', name: 'Satellite views' },
{ id: 'us', name: 'US forecasts and outlooks' },
{ id: 'land', name: 'Land and people' },
];
const capabilities = (service) => `${service}/ows?service=WMS&version=1.3.0&request=GetCapabilities`;
const radarRegion = (workspace, layer, box) => ({
id: workspace,
url: `${OPENGEO}/${workspace}/${layer}/ows`,
capabilitiesUrl: capabilities(`${OPENGEO}/${workspace}/${layer}`),
layer,
box,
});
const RADAR_REGIONS = [
['conus', { west: -130, east: -60, south: 20, north: 55 }],
['alaska', { west: -176, east: -126, south: 50, north: 72 }],
['hawaii', { west: -164, east: -151, south: 15, north: 26 }],
['carib', { west: -90, east: -60, south: 10, north: 25 }],
['guam', { west: 140, east: 150, south: 9, north: 18 }],
];
const radarParts = (suffix) => RADAR_REGIONS.map(([workspace, box]) => radarRegion(workspace, `${workspace}_${suffix}`, box));
const RADAR = {
pane: 'radar',
opacity: 0.85,
refreshMs: 2 * MINUTE,
retryMs: MINUTE,
staleAfterMs: 20 * MINUTE,
merge: 'oldest',
attribution: 'Radar: <a href="https://www.weather.gov/">NOAA/NWS</a>',
outsideMessage: 'US only. Move the map to see it.',
parts: radarParts('bref_qcd'),
};
const radarProductConfig = (entry) => ({
...RADAR,
attribution: `${entry.name}: <a href="https://www.weather.gov/" target="_blank" rel="noopener">NOAA/NWS</a>`,
parts: radarParts(entry.suffix),
});
const WORLD_BOX = { west: -180, east: 180, south: -85, north: 85 };
const wmsImageConfig = (entry) => ({
refreshMs: 5 * MINUTE,
retryMs: 2 * MINUTE,
staleAfterMs: (entry.stale ?? 60) * MINUTE,
merge: 'oldest',
attribution: `<a href="https://nowcoast.noaa.gov/" target="_blank" rel="noopener">NOAA nowCOAST</a>`,
outsideMessage: 'No coverage here. Move the map to see it.',
parts: [{
id: entry.id,
url: `${NOWCOAST}/${entry.service}/ows`,
capabilitiesUrl: capabilities(`${NOWCOAST}/${entry.service}/${entry.layer}`),
layer: entry.layer,
box: WORLD_BOX,
}],
});
const satelliteService = `${NOWCOAST}/observations/satellite`;
const satellitePart = (id, pane, layer, box, staleAfterMs) => ({
id,
pane,
url: `${satelliteService}/ows`,
capabilitiesUrl: capabilities(`${satelliteService}/${layer}`),
layer,
box,
staleAfterMs,
});
const SATELLITE = {
opacity: 0.9,
refreshMs: 5 * MINUTE,
retryMs: 2 * MINUTE,
merge: 'first',
attribution: 'Satellite: <a href="https://nowcoast.noaa.gov/">NOAA nowCOAST</a>',
outsideMessage: 'No imagery this close to the poles.',
parts: [
satellitePart('global', 'satelliteWorld', 'global_longwave_imagery_mosaic', { west: -180, east: 180, south: -72.7, north: 72.7 }, 6 * HOUR),
satellitePart('goes', 'satelliteGoes', 'goes_longwave_imagery', { west: -179.5, east: -50.75, south: 10.9, north: 50.55 }, 40 * MINUTE),
],
statusOrder: ['goes', 'global'],
};
const lightningService = `${NOWCOAST}/observations/lightning_detection`;
const LIGHTNING = {
pane: 'lightning',
opacity: 1,
refreshMs: 5 * MINUTE,
retryMs: 2 * MINUTE,
staleAfterMs: 60 * MINUTE,
merge: 'oldest',
attribution: 'Lightning: <a href="https://nowcoast.noaa.gov/">NOAA nowCOAST</a>',
outsideMessage: 'Covers the Americas and the Pacific. Move the map to see it.',
parts: [{
id: 'lightning',
url: `${lightningService}/ows`,
capabilitiesUrl: capabilities(`${lightningService}/ldn_lightning_strike_density`),
layer: 'ldn_lightning_strike_density',
box: [
{ west: -180, east: 0, south: -25, north: 80 },
{ west: 110, east: 180, south: -25, north: 80 },
],
}],
};
const ALERT_MAP = {
pane: 'alerts',
opacity: 0.65,
refreshMs: 5 * MINUTE,
retryMs: 2 * MINUTE,
merge: 'oldest',
attribution: 'Alerts: <a href="https://www.weather.gov/">NOAA/NWS</a>',
outsideMessage: 'US only. Move the map to see it.',
parts: [{
id: 'alerts',
url: `${NOWCOAST}/hazards/alerts/ows`,
layer: 'watches_warnings_advisories',
box: [
{ west: -180, east: -60, south: 10, north: 72 },
{ west: 130, east: 180, south: -20, north: 25 },
],
}],
};
const STORM_WARNINGS = {
refreshMs: MINUTE,
retryMs: MINUTE,
colors: {
'Tornado Warning': '#ff0000',
'Extreme Wind Warning': '#ff8c00',
'Severe Thunderstorm Warning': '#ffa500',
'Flash Flood Warning': '#ff2f55',
'Snow Squall Warning': '#c71585',
'Dust Storm Warning': '#ffe4c4',
'Special Marine Warning': '#ffa500',
},
};
const WIND = {
attribution: 'Forecasts: <a href="https://www.nco.ncep.noaa.gov/" target="_blank" rel="noopener">NOAA</a>, <a href="https://www.ecmwf.int/en/forecasts/datasets/open-data" target="_blank" rel="noopener">ECMWF</a>',
style: {
maxParticles: 6000,
density: 1 / 200,
maxVelocity: 20,
velocityScale: 0.006,
lineWidth: 1,
frameRate: 25,
trail: 0.95,
colorScale: ['#a9cfe6', '#c9dfee', '#e6f0f7', '#fdebc8', '#fdd49e', '#fdbb84', '#fc8d59', '#ef6548', '#e0301e', '#c00018'],
},
};
const CURRENT_COLORS = ['rgba(0,0,0,0)'];
for (let i = 0; i < 39; i++) {
const stops = ['#7ff0e0', '#b7f5c0', '#f7f08a', '#fba35a', '#e0342b'];
CURRENT_COLORS.push(stops[Math.min(Math.floor(i / 8), stops.length - 1)]);
}
const CURRENTS = {
attribution: 'Currents: <a href="https://www.ecmwf.int/en/forecasts/datasets/open-data" target="_blank" rel="noopener">ECMWF</a>',
style: {
maxParticles: 6000,
density: 1 / 150,
maxVelocity: 1,
velocityScale: 0.2,
lineWidth: 1.2,
frameRate: 25,
trail: 0.96,
colorScale: CURRENT_COLORS,
},
};
const LEGENDS = {
worldradar: {
stops: ['#88ddee', '#00a3e0', '#0077aa', '#005588', '#ffee00', '#ffaa00', '#ff4400', '#c10000', '#ffaaff', '#ff77ff'],
low: 'Light',
high: 'Extreme',
},
currents: {
stops: ['#7ff0e0', '#b7f5c0', '#f7f08a', '#fba35a', '#e0342b'],
low: 'Slow',
high: '1 m/s+',
},
airports: {
stops: ['#3fd06a', '#3fd06a', '#4f9dff', '#4f9dff', '#ff5c5c', '#ff5c5c', '#ff5cf0', '#ff5cf0'],
low: 'Good flying weather',
high: 'Poor',
},
cyclones: { note: 'Dashed line is the forecast track. Shading shows wind of 60, 90 and 120 km/h.' },
isobars: { note: 'Lines every 4 hPa. Close lines mean strong wind.' },
events: { note: 'Large fires, storms, volcanoes and ice that NASA has tracked in the last 2 weeks. Many fires are not listed.' },
radar: {
stops: ['#6d7dab', '#4e7eb2', '#5cb5c6', '#52d6a2', '#15d622', '#0b840e', '#b5ba03', '#ffdd00', '#ff9000', '#ff2a00', '#b00020', '#ff00ff'],
low: 'Light',
high: 'Extreme',
},
lightning: {
stops: ['#ffffcc', '#ffec78', '#ffd600', '#ffa400', '#ff7800', '#ff4500', '#ff0000', '#bc0025', '#cc0066', '#ff00ff'],
low: 'Few strikes',
high: 'Many',
},
satellite: {
stops: ['#2a3a4d', '#7f8b97', '#ffffff'],
low: 'Clear or low cloud',
high: 'Tall',
},
alerts: { note: 'Colors match weather.gov. Click an area for details.' },
};
return { BASEMAP_ATTRIBUTION, NWS_API, OPEN_METEO_API, NWS_COVERAGE, openingView, PANE_ORDER, MODELS, FIELD_GROUPS, RADAR, radarProductConfig, wmsImageConfig, SATELLITE, LIGHTNING, ALERT_MAP, STORM_WARNINGS, WIND, CURRENTS, LEGENDS };
})();
const $schedule = (() => {
const browserPage = () => ({
isHidden: () => document.hidden,
onChange: (listener) => {
document.addEventListener('visibilitychange', listener);
return () => document.removeEventListener('visibilitychange', listener);
},
});
function repeatWhileVisible(task, { intervalMs, retryMs = intervalMs, jitter = 0.1, page = browserPage(), random = Math.random }) {
let stopped = false;
let timer = null;
let running = false;
let dueWhileHidden = false;
const schedule = (delay) => {
const spread = delay * jitter * (random() * 2 - 1);
timer = setTimeout(tick, delay + spread);
};
const tick = async () => {
timer = null;
if (stopped || running) return;
if (page.isHidden()) {
dueWhileHidden = true;
return;
}
running = true;
let delay = intervalMs;
try {
await task();
} catch {
delay = retryMs;
}
running = false;
if (!stopped) schedule(delay);
};
const removeListener = page.onChange(() => {
if (!page.isHidden() && dueWhileHidden) {
dueWhileHidden = false;
tick();
}
});
tick();
return () => {
stopped = true;
if (timer !== null) clearTimeout(timer);
removeListener();
};
}
return { repeatWhileVisible };
})();
const $capabilities = (() => {
function latestTimeIn(xml, layerName) {
const start = xml.indexOf(`<Name>${layerName}</Name>`);
if (start < 0) throw new Error(`${layerName} is not listed by the map service`);
const dimension = xml.slice(start).match(/<Dimension\b[^>]*\bname="time"[^>]*>/);
const value = dimension && dimension[0].match(/\bdefault="([^"]+)"/);
if (!value || Number.isNaN(Date.parse(value[1]))) {
throw new Error(`${layerName} has no usable time`);
}
return value[1];
}
async function fetchLatestTime(url, layerName, { fetchImpl = fetch, timeoutMs = 20_000 } = {}) {
const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
if (!response.ok) throw new Error(`Map service returned ${response.status}`);
return latestTimeIn(await response.text(), layerName);
}
return { latestTimeIn, fetchLatestTime };
})();
const $geo = (() => {
const asList = (boxes) => (Array.isArray(boxes) ? boxes : [boxes]);
function boxTouchesView(boxes, view) {
return asList(boxes).some((box) => {
if (box.north < view.south || box.south > view.north) return false;
return [-360, 0, 360].some((shift) => box.west + shift <= view.east && box.east + shift >= view.west);
});
}
const pointInBoxes = (boxes, lat, lng) =>
asList(boxes).some((box) => lat >= box.south && lat <= box.north && lng >= box.west && lng <= box.east);
const wrapLongitude = (lng) => ((((lng + 180) % 360) + 360) % 360) - 180;
function leafletBounds(boxes) {
if (Array.isArray(boxes) || boxes.west <= -180) return undefined;
return [[boxes.south, boxes.west], [boxes.north, boxes.east]];
}
return { boxTouchesView, pointInBoxes, wrapLongitude, leafletBounds };
})();
const $format = (() => {
const MINUTE = 60_000;
function formatAge(ms) {
const minutes = Math.floor(Math.max(0, ms) / MINUTE);
if (minutes < 1) return 'Under 1 min';
if (minutes < 60) return `${minutes} min`;
const hours = Math.floor(minutes / 60);
const rest = minutes % 60;
return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
}
const formatClock = (time, { timeZone, locale } = {}) =>
new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone }).format(time);
const formatHour = (time, { timeZone, locale } = {}) =>
new Intl.DateTimeFormat(locale, { hour: 'numeric', timeZone }).format(time);
const formatWeekday = (time, { timeZone, locale, style = 'long' } = {}) =>
new Intl.DateTimeFormat(locale, { weekday: style, timeZone }).format(time);
function formatForecastTime(time, now, { timeZone, locale } = {}) {
const calendar = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const daysAway = Math.round((Date.parse(calendar.format(time)) - Date.parse(calendar.format(now))) / (24 * 60 * MINUTE));
const clock = formatClock(time, { timeZone, locale });
if (daysAway === 0) return clock;
const day = Math.abs(daysAway) < 7 ? { weekday: 'short' } : { weekday: 'short', month: 'short', day: 'numeric' };
return `${new Intl.DateTimeFormat(locale, { ...day, timeZone }).format(time)} ${clock}`;
}
function hourInZone(time, timeZone) {
const text = new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(time);
return Number(text);
}
function formatCoordinates(lat, lng) {
const part = (value, positive, negative) => `${Math.abs(value).toFixed(2)}°${value >= 0 ? positive : negative}`;
return `${part(lat, 'N', 'S')}, ${part(lng, 'E', 'W')}`;
}
return { formatAge, formatClock, formatHour, formatWeekday, formatForecastTime, hourInZone, formatCoordinates };
})();
const $sources = (() => {
const HOUR = 3_600_000;
const pad = (value, width) => String(value).padStart(width, '0');
const yyyymmdd = (time) => new Date(time).toISOString().slice(0, 10).replace(/-/g, '');
const cycleOf = (time) => pad(new Date(time).getUTCHours(), 2);
const yyyymmddhh = (time) => `${yyyymmdd(time)}${cycleOf(time)}`;
const hourlyThenThreeHourly = (hours) => (hours <= 120 ? Math.round(hours) : 120 + Math.round((hours - 120) / 3) * 3);
const threeThenSixHourly = (hours) => (hours <= 144 ? Math.round(hours / 3) * 3 : 144 + Math.round((hours - 144) / 6) * 6);
const everyHours = (step) => (hours) => Math.round(hours / step) * step;
function parseNoaaIndex(text) {
const rows = text.trim().split('\n').map((line) => line.split(':'));
return rows.map((parts, i) => ({
start: Number(parts[1]),
end: i + 1 < rows.length ? Number(rows[i + 1][1]) - 1 : null,
variable: parts[3],
level: parts[4],
time: parts[5],
extra: parts.slice(6).join(':'),
}));
}
const TIME_KINDS = {
inst: /^(\d+ hour fcst|anl)$/,
ave: /^\d+-\d+ hour ave fcst$/,
acc: /^\d+-\d+ hour acc fcst$/,
total: /^0-\d+ (hour|day) acc fcst$/,
max: /^\d+-\d+ hour max fcst$/,
min: /^\d+-\d+ hour min fcst$/,
};
function findNoaaField(entries, { v, l, t, x }) {
const pattern = t ? TIME_KINDS[t] : null;
const matches = entries.filter((entry) => entry.variable === v && entry.level === l
&& (!pattern || pattern.test(entry.time))
&& (!x || entry.extra.includes(x)));
if (matches.length === 0) return null;
return matches.find((entry) => TIME_KINDS.inst.test(entry.time)) ?? matches[0];
}
function parseEcmwfIndex(text) {
return text.trim().split('\n').map((line) => {
const row = JSON.parse(line);
return { start: row._offset, end: row._offset + row._length - 1, param: row.param, levelist: row.levelist ?? null };
});
}
function findEcmwfField(entries, { p, lev }) {
const names = [p].flat();
return entries.find((entry) => names.includes(entry.param) && (lev === undefined || entry.levelist === String(lev))) ?? null;
}
const noaa = { indexUrl: (url) => `${url}.idx`, parseIndex: parseNoaaIndex, findField: findNoaaField };
const ecmwf = {
indexUrl: (url) => url.replace(/\.grib2$/, '.index'),
parseIndex: parseEcmwfIndex,
findField: findEcmwfField,
};
const NOAA_GFS = 'https://noaa-gfs-bdp-pds.s3.amazonaws.com';
const gfsFile = (run, hour, resolution) => {
const cycle = cycleOf(run);
return `${NOAA_GFS}/gfs.${yyyymmdd(run)}/${cycle}/atmos/gfs.t${cycle}z.pgrb2.${resolution}.f${pad(hour, 3)}`;
};
const GFS_THINNED = { 2: '0p50', 4: '1p00' };
const ECMWF_HOSTS = ['https://storage.googleapis.com/ecmwf-open-data', 'https://data.ecmwf.int/forecasts'];
const [ECMWF_DATA] = ECMWF_HOSTS;
const PRODUCTS = {
gfs: {
...noaa,
label: 'NOAA GFS',
cycleHours: 6,
delayHours: 4,
maxHours: 384,
step: hourlyThenThreeHourly,
fileUrl: (run, hour) => gfsFile(run, hour, '0p25'),
},
wave: {
...noaa,
label: 'NOAA GFS Wave',
cycleHours: 6,
delayHours: 5,
maxHours: 384,
step: hourlyThenThreeHourly,
fileUrl: (run, hour) => {
const cycle = cycleOf(run);
return `${NOAA_GFS}/gfs.${yyyymmdd(run)}/${cycle}/wave/gridded/gfswave.t${cycle}z.global.0p25.f${pad(hour, 3)}.grib2`;
},
},
gefs: {
...noaa,
label: 'NOAA GEFS Aerosols',
cycleHours: 6,
delayHours: 8,
maxHours: 120,
step: everyHours(3),
fileUrl: (run, hour) => {
const cycle = cycleOf(run);
return `https://noaa-gefs-pds.s3.amazonaws.com/gefs.${yyyymmdd(run)}/${cycle}/chem/pgrb2ap25/gefs.chem.t${cycle}z.a2d_0p25.f${pad(hour, 3)}.grib2`;
},
},
cfs: {
...noaa,
label: 'NOAA CFS Ocean',
cycleHours: 6,
delayHours: 14,
maxHours: 384,
minHours: 6,
step: everyHours(6),
fileUrl: (run, hour) => {
const cycle = cycleOf(run);
const valid = yyyymmddhh(run + hour * HOUR);
return `https://noaa-cfs-pds.s3.amazonaws.com/cfs.${yyyymmdd(run)}/${cycle}/6hrly_grib_01/ocnf${valid}.01.${yyyymmddhh(run)}.grb2`;
},
},
ecmwf: {
...ecmwf,
hosts: ECMWF_HOSTS,
label: 'ECMWF IFS',
cycleHours: 6,
delayHours: 7, // the 0 and 12 UTC runs can take 40 minutes more, and an older one stands in until then
maxHours: (run) => (new Date(run).getUTCHours() % 12 === 0 ? 360 : 144),
step: threeThenSixHourly,
fileUrl: (run, hour) => `${ECMWF_DATA}/${yyyymmdd(run)}/${cycleOf(run)}z/ifs/0p25/oper/${yyyymmddhh(run)}0000-${hour}h-oper-fc.grib2`,
},
aifs: {
...ecmwf,
hosts: ECMWF_HOSTS,
label: 'ECMWF AIFS',
cycleHours: 6,
delayHours: 7,
maxHours: 360,
step: everyHours(6),
fileUrl: (run, hour) => `${ECMWF_DATA}/${yyyymmdd(run)}/${cycleOf(run)}z/aifs-single/0p25/oper/${yyyymmddhh(run)}0000-${hour}h-oper-fc.grib2`,
},
};
const SMALL_GFS = Object.fromEntries(Object.entries(GFS_THINNED).map(([thin, resolution]) => [thin, {
...PRODUCTS.gfs,
step: everyHours(3),
fileUrl: (run, hour) => gfsFile(run, hour, resolution),
}]));
const productFor = (id, thin = 1) => (id === 'gfs' && SMALL_GFS[thin]) || PRODUCTS[id];
const hasSmallFiles = (id, thin) => productFor(id, thin) !== PRODUCTS[id];
const lastHour = ({ maxHours }, run) => (typeof maxHours === 'function' ? maxHours(run) : maxHours);
function candidates(product, wantedTime, now = Date.now(), count = 4) {
const cycle = product.cycleHours * HOUR;
const minHours = product.minHours ?? 0;
const list = [];
let run = Math.floor((now - product.delayHours * HOUR) / cycle) * cycle;
for (let i = 0; i < count; i++, run -= cycle) {
const hour = product.step(Math.max(minHours, (wantedTime - run) / HOUR));
if (hour < minHours || hour > lastHour(product, run)) continue;
list.push({ run, hour, validTime: run + hour * HOUR });
}
return list;
}
function fieldHour(product, hour, field) {
if (field.nextSix !== undefined) return (Math.floor(hour / 6) + 1 + field.nextSix) * 6;
return product.step(hour + (field.lead ?? 0));
}
const ENDS_SOONER = 'No forecast run covers this time';
function hourForTotals(product, hour, fields) {
const leads = fields.flatMap(({ lead }) => lead ?? []);
const exists = (h) => h > 0 && product.step(h) === h;
const fits = (h) => exists(h) && leads.every((lead) => exists(h + lead));
const near = [0, 1, -1, 2, -2, 3, -3].map((shift) => hour + shift);
return leads.length > 0 ? near.find(fits) ?? hour : hour;
}
const runsFor = (product, fields, wantedTime, now) => candidates(product, wantedTime, now)
.map(({ run, hour }) => ({ run, hour: hourForTotals(product, hour, fields) }))
.map(({ run, hour }) => ({ run, hour, validTime: run + hour * HOUR }))
.filter(({ run, hour }) => fields.every((field) => fieldHour(product, hour, field) <= lastHour(product, run)));
function previousHour(product, hour) {
let before = hour - 1;
while (product.step(before) !== before) before -= 1;
return before;
}
const windowStart = (time, hour) => Number(/^(\d+)-\d+ hour/.exec(time)?.[1] ?? Math.floor((hour - 1) / 6) * 6);
const onHost = ({ hosts }, url, host) => (host ? url.replace(hosts[0], host) : url);
return { parseNoaaIndex, findNoaaField, parseEcmwfIndex, findEcmwfField, PRODUCTS, productFor, hasSmallFiles, candidates, fieldHour, ENDS_SOONER, runsFor, previousHour, windowStart, onHost };
})();
const $status = (() => {
const { formatAge, formatForecastTime } = $format;
const { ENDS_SOONER } = $sources;
const loadProblem = (error, message, shown) => ({
state: 'error',
message: error.message === ENDS_SOONER ? 'This forecast ends sooner. Pick an earlier time.' : message,
dataTime: shown,
});
function describeStatus(status, now = Date.now(), options = {}) {
switch (status?.state) {
case 'loading':
return { text: 'Loading', tone: 'normal' };
case 'outside':
return { text: status.message, tone: 'normal' };
case 'error': {
const shown = status.dataTime ? ` Showing ${formatForecastTime(status.dataTime, now, options)}.` : '';
return { text: `${status.message}${shown}`, tone: 'error' };
}
case 'ok':
if (status.validTime) {
const when = formatForecastTime(status.validTime, now, options);
return { text: status.note ? `Forecast for ${when}. ${status.note}.` : `Forecast for ${when}`, tone: 'normal' };
}
if (status.note && !status.checkedAt) return { text: status.note, tone: status.late ? 'warn' : 'normal' };
if (status.dataTime) {
const age = now - status.dataTime;
if (status.staleAfterMs && age > status.staleAfterMs) {
return { text: `${formatAge(age)} old. ${status.provider ?? 'NOAA'} may be delayed.`, tone: 'warn' };
}
return { text: `${formatAge(age)} old`, tone: 'normal' };
}
if (status.checkedAt) {
const note = status.note ? `${status.note}. ` : '';
return { text: `${note}Checked ${formatAge(now - status.checkedAt).toLowerCase()} ago`, tone: 'normal' };
}
return { text: 'On', tone: 'normal' };
default:
return { text: '', tone: 'normal' };
}
}
function describeAlertCheck({ state, alerts, checkedAt, recheckFailed }, now = Date.now()) {
if (state !== 'ready') return { text: '', tone: 'normal' };
const age = formatAge(now - checkedAt).toLowerCase();
const none = alerts.length === 0;
if (recheckFailed) {
return { text: none ? `Couldn't check again. No alerts were active ${age} ago.` : `Couldn't check for changes. These alerts are from ${age} ago.`, tone: 'error' };
}
return { text: `${none ? 'No active alerts here. ' : ''}Checked ${age} ago.`, tone: 'normal' };
}
function mergeStatuses(statuses, mode, outsideMessage) {
if (statuses.length === 0) return { state: 'outside', message: outsideMessage };
const failure = statuses.find((status) => status.state === 'error');
if (failure) return failure;
const working = statuses.filter((status) => status.state === 'ok');
if (working.length === 0) return { state: 'loading' };
if (mode === 'first') return working[0];
return working.reduce((oldest, status) => ((status.dataTime ?? Infinity) < (oldest.dataTime ?? Infinity) ? status : oldest));
}
return { loadProblem, describeStatus, describeAlertCheck, mergeStatuses };
})();
const $wms_layer = (() => {
const { fetchLatestTime } = $capabilities;
const { boxTouchesView, leafletBounds } = $geo;
const { repeatWhileVisible } = $schedule;
const { mergeStatuses } = $status;
const FRAME_TIMEOUT_MS = 30_000;
const CANT_REACH = "Can't reach NOAA. Retrying.";
const viewOf = (map) => {
const bounds = map.getBounds();
return { west: bounds.getWest(), east: bounds.getEast(), south: bounds.getSouth(), north: bounds.getNorth() };
};
class Part {
constructor(owner, spec, zIndex) {
this.owner = owner;
this.spec = spec;
this.zIndex = zIndex;
this.status = { state: 'loading' };
this.frame = null;
this.pending = null;
this.time = null;
this.token = 0;
this.stopLoop = null;
}
get inView() {
return boxTouchesView(this.spec.box, viewOf(this.owner.map));
}
resume() {
if (this.stopLoop) return;
const { refreshMs, retryMs } = this.owner.options;
this.stopLoop = repeatWhileVisible(() => this.refresh(), { intervalMs: refreshMs, retryMs });
}
pause() {
this.stopLoop?.();
this.stopLoop = null;
}
remove() {
this.pause();
this.token += 1;
const { map } = this.owner;
if (this.pending) map.removeLayer(this.pending);
if (this.frame) map.removeLayer(this.frame);
this.pending = null;
this.frame = null;
this.time = null;
this.status = { state: 'loading' };
}
async refresh() {
const { spec, owner } = this;
const token = ++this.token;
const lastData = this.time ? Date.parse(this.time) : undefined;
try {
const time = spec.capabilitiesUrl ? await fetchLatestTime(spec.capabilitiesUrl, spec.layer) : null;
if (token !== this.token) return;
if (!this.frame || !spec.capabilitiesUrl || time !== this.time) {
await this.showFrame(time, token);
if (token !== this.token) return;
this.time = time;
}
this.status = spec.capabilitiesUrl
? { state: 'ok', dataTime: Date.parse(time), staleAfterMs: spec.staleAfterMs ?? owner.options.staleAfterMs }
: { state: 'ok', checkedAt: Date.now() };
owner.report();
} catch (error) {
if (token !== this.token) return;
this.status = { state: 'error', message: CANT_REACH, dataTime: lastData };
owner.report();
throw error;
}
}
showFrame(time, token) {
const { map, options } = this.owner;
return new Promise((resolve, reject) => {
const next = this.owner.makeFrame(this.spec, time, this.zIndex);
let loaded = 0;
let failed = 0;
let settled = false;
next.on('tileload', () => { loaded += 1; });
next.on('tileerror', () => { failed += 1; });
const settle = () => {
if (settled) return;
settled = true;
clearTimeout(timer);
this.pending = null;
if (token !== this.token) {
map.removeLayer(next);
resolve();
return;
}
if (failed > 0 && loaded === 0) {
map.removeLayer(next);
reject(new Error('Every image request failed'));
return;
}
next.setOpacity(options.opacity);
if (this.frame) map.removeLayer(this.frame);
this.frame = next;
resolve();
};
const timer = setTimeout(settle, FRAME_TIMEOUT_MS);
next.on('load', () => setTimeout(settle));
this.pending = next;
next.addTo(map);
});
}
}
class WmsLayer {
constructor(map, options, onStatus) {
this.map = map;
this.options = options;
this.onStatus = onStatus;
this.parts = options.parts.map((spec, index) => new Part(this, spec, index + 1));
this.active = false;
this.sync = this.sync.bind(this);
}
makeFrame(spec, time, zIndex) {
const { options } = this;
return L.tileLayer.wms(spec.url, {
layers: spec.layer,
format: 'image/png',
transparent: true,
version: '1.3.0',
crs: L.CRS.EPSG3857,
tileSize: 512,
pane: spec.pane ?? options.pane,
zIndex,
opacity: 0,
bounds: leafletBounds(spec.box),
attribution: options.attribution,
updateWhenZooming: false,
keepBuffer: 1,
...(time ? { time } : {}),
});
}
start() {
this.active = true;
this.map.on('moveend', this.sync);
this.onStatus({ state: 'loading' });
this.sync();
}
stop() {
this.active = false;
this.map.off('moveend', this.sync);
this.parts.forEach((part) => part.remove());
}
sync() {
if (!this.active) return;
for (const part of this.parts) {
if (part.inView) part.resume();
else part.pause();
}
this.report();
}
report() {
if (!this.active) return;
const { statusOrder, merge, outsideMessage } = this.options;
const ordered = statusOrder
? statusOrder.map((id) => this.parts.find((part) => part.spec.id === id))
: this.parts;
const visible = ordered.filter((part) => part.inView).map((part) => part.status);
this.onStatus(mergeStatuses(visible, merge, outsideMessage));
}
}
return { WmsLayer };
})();
const $alerts_layer = (() => {
const { ALERT_MAP, NWS_API, STORM_WARNINGS } = $config;
const { repeatWhileVisible } = $schedule;
const { WmsLayer } = $wms_layer;
const stormUrl = () => {
const events = Object.keys(STORM_WARNINGS.colors).map(encodeURIComponent).join(',');
return `${NWS_API}/alerts/active?status=actual&event=${events}`;
};
const stormNote = (count) => {
if (count === 0) return 'No storm warnings';
return count === 1 ? '1 storm warning' : `${count} storm warnings`;
};
const stormColor = (feature) => STORM_WARNINGS.colors[feature.properties.event] ?? '#ffffff';
class AlertsLayer {
constructor(map, onStatus) {
this.map = map;
this.onStatus = onStatus;
this.active = false;
this.mapLayer = this.makeMapLayer((status) => {
const cameIntoCoverage = this.mapStatus.state === 'outside' && status.state !== 'outside';
this.mapStatus = status;
this.report();
if (cameIntoCoverage && this.stormCount === null) this.loadStorms().catch(() => {});
});
this.reset();
}
makeMapLayer(onStatus) {
return new WmsLayer(this.map, ALERT_MAP, onStatus);
}
reset() {
this.mapStatus = { state: 'loading' };
this.stormCount = null;
this.stormsFailed = false;
this.checkedAt = null;
this.drawn = null;
}
start() {
this.active = true;
this.mapLayer.start();
this.stopLoop = repeatWhileVisible(() => this.loadStorms(), {
intervalMs: STORM_WARNINGS.refreshMs,
retryMs: STORM_WARNINGS.retryMs,
});
}
stop() {
this.active = false;
this.stopLoop?.();
this.mapLayer.stop();
if (this.drawn) this.map.removeLayer(this.drawn);
this.reset();
}
async loadStorms() {
if (this.mapStatus.state === 'outside') return;
try {
const response = await fetch(stormUrl(), { signal: AbortSignal.timeout(20_000) });
if (!response.ok) throw new Error(`Alert feed returned ${response.status}`);
const { features } = await response.json();
if (!this.active) return;
this.draw(features);
this.stormCount = features.length;
this.stormsFailed = false;
this.checkedAt = Date.now();
} catch (error) {
if (!this.active) return;
this.stormsFailed = true;
this.report();
throw error;
}
this.report();
}
draw(features) {
const shaped = features.filter((feature) => feature.geometry);
this.renderer ??= L.svg({ pane: 'storms' });
const shared = { renderer: this.renderer, interactive: false };
const colorOf = stormColor;
const group = L.layerGroup([
L.geoJSON(shaped, { ...shared, style: () => ({ color: '#07101c', weight: 4.5, opacity: 0.85, fill: false }) }),
L.geoJSON(shaped, {
...shared,
style: (feature) => ({ color: colorOf(feature), weight: 2, opacity: 1, fillColor: colorOf(feature), fillOpacity: 0.22 }),
}),
]);
if (this.drawn) this.map.removeLayer(this.drawn);
group.addTo(this.map);
this.drawn = group;
}
report() {
if (!this.active) return;
const { mapStatus: status } = this;
if (status.state === 'outside') this.onStatus(status);
else if (status.state === 'error') this.onStatus({ state: 'error', message: "Can't load the alert map. Retrying." });
else if (this.stormsFailed) this.onStatus({ state: 'error', message: "Can't load storm warnings. Retrying." });
else if (status.state === 'loading' || this.stormCount === null) this.onStatus({ state: 'loading' });
else this.onStatus({ state: 'ok', checkedAt: Math.min(this.checkedAt, status.checkedAt), note: stormNote(this.stormCount) });
}
}
return { stormNote, stormColor, AlertsLayer };
})();
const $jobs = (() => {
class SharedJob {
constructor(start) {
this.controller = new AbortController();
this.waiting = 0;
this.settled = false;
this.promise = start(this.controller.signal).finally(() => { this.settled = true; });
this.promise.catch(() => {});
}
get isCancelled() {
return this.controller.signal.aborted;
}
join(signal) {
if (signal?.aborted) return Promise.reject(signal.reason);
this.waiting += 1;
if (!signal) return this.promise;
return new Promise((resolve, reject) => {
const leave = () => {
this.waiting -= 1;
if (this.waiting === 0 && !this.settled) this.controller.abort(signal.reason);
reject(signal.reason);
};
signal.addEventListener('abort', leave, { once: true });
const stay = (finish) => (value) => {
signal.removeEventListener('abort', leave);
finish(value);
};
this.promise.then(stay(resolve), stay(reject));
});
}
}
class Turns {
constructor(limit) {
this.free = limit;
this.queue = [];
}
take(signal) {
if (this.free > 0) {
this.free -= 1;
return Promise.resolve();
}
return new Promise((resolve, reject) => {
const place = { resolve };
this.queue.push(place);
signal?.addEventListener('abort', () => {
const at = this.queue.indexOf(place);
if (at < 0) return;
this.queue.splice(at, 1);
reject(signal.reason);
}, { once: true });
});
}
give() {
const next = this.queue.shift();
if (next) next.resolve();
else this.free += 1;
}
}
class LatestLoad {
constructor(service) {
this.service = service;
this.current = null;
}
async get(fieldId, model, time, thin, { stopgaps = [], onEarly } = {}) {
const before = this.current;
const mine = new AbortController();
this.current = mine;
const loading = this.service.load(fieldId, model, time, thin, mine.signal);
const early = new AbortController();
mine.signal.addEventListener('abort', () => early.abort(mine.signal.reason), { once: true });
let hurry;
const cantWait = new Promise((resolve) => { hurry = resolve; });
let shown = Infinity;
const attempts = stopgaps.map(async (stopgap, place) => {
let timer;
await Promise.race([new Promise((resolve) => { timer = setTimeout(resolve, stopgap.afterMs ?? 0); }), cantWait]);
clearTimeout(timer);
if (early.signal.aborted || place > shown) return;
const result = await this.service.load(fieldId, stopgap.model, time, stopgap.thin, early.signal);
if (early.signal.aborted || place > shown) return;
shown = place;
onEarly(result, stopgap);
});
const allTried = Promise.allSettled(attempts);
before?.abort();
try {
const result = await loading;
return this.current === mine ? result : null;
} catch (error) {
hurry();
await allTried;
if (this.current !== mine) return null;
throw error;
} finally {
early.abort();
hurry();
}
}
cancel() {
this.current?.abort();
this.current = null;
}
}
return { SharedJob, Turns, LatestLoad };
})();
const $version = (() => {
const VERSION = new URL(import.meta.url).search; // '?v=' and ten letters and digits, or nothing in the tests
const CHECK_AGAIN_MS = 60_000;
const DONE_KEY = 'isobar.updatedTo';
async function updateIfOld({
isBusy = () => false, version = VERSION,
fetchImpl = (...request) => fetch(...request), storage = () => sessionStorage, reload = () => location.reload(),
} = {}) {
if (!version) return false;
try {
const response = await fetchImpl(new URL('../dist/version.txt', import.meta.url), { cache: 'no-store' });
const latest = (await response.text()).trim();
if (!response.ok || !/^\w{10}$/.test(latest) || version === `?v=${latest}` || isBusy()) return false;
if (storage().getItem(DONE_KEY) === latest) return false;
storage().setItem(DONE_KEY, latest);
} catch {
return false; // no connection, or no storage: the page goes on as it is
}
reload();
return true;
}
function stayUpToDate(isBusy) {
let checkedAt = Date.now();
updateIfOld({ isBusy });
const checkAgain = () => {
if (document.hidden || Date.now() - checkedAt < CHECK_AGAIN_MS) return;
checkedAt = Date.now();
updateIfOld({ isBusy });
};
document.addEventListener('visibilitychange', checkAgain);
window.addEventListener('focus', checkAgain);
}
return { VERSION, updateIfOld, stayUpToDate };
})();
const $base_tiles = (() => {
const { Turns } = $jobs;
const { VERSION } = $version;
const FAR_ZOOM = 2;
const WORLD_ZOOM = 4;
const LAST_ZOOM = 10; // the closest the map goes
const DETAIL_HOST = 'https://tiles.versatiles.org';
const DETAIL = `${DETAIL_HOST}/tiles/osm/{z}/{x}/{y}`;
const BORDERS_PACK = 'borders';
const OWN_BORDERS = [[72.3, 32.1, 80.6, 37.3], [91.4, 27.6, 92, 28]];
const BORDER_LAYERS = ['boundary', 'boundaries']; // what the two services call them
const BACKUP = 'https://tiles.openfreemap.org/planet'; // says where this week's tiles are
const STALL_MS = 8_000;
const RETRY_WAIT_MS = 500;
const LONGEST_WAIT_MS = 15_000;
const AT_ONCE = 12;
const SETTLE_MS = 120;
const REST_MS = 60_000;
const LOST_TILES = 4;
const REST_AFTER_SILENCE_MS = 10_000;
const SECOND_ROUND_MS = 3_000;
class Stalled extends Error {}
class NoSuchFile extends Error {}
class Resting extends Error {}
const packName = (z, x, y) => (z <= FAR_ZOOM ? 'world' : `world-${z}-${x >> 2}-${y >> 2}`);
function readPack(buffer) {
const length = new DataView(buffer).getUint32(0, true);
const places = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
const from = 4 + length;
return new Map(Object.entries(places).map(([id, [start, end]]) => [id, buffer.slice(from + start, from + end)]));
}
function isNearOwnBorders(z, x, y) {
const lng = (column) => (column / 2 ** z) * 360 - 180;
const lat = (row) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / 2 ** z))) * 180) / Math.PI;
return OWN_BORDERS.some(([west, south, east, north]) => lng(x) < east && lng(x + 1) > west && lat(y + 1) < north && lat(y) > south);
}
function swapBorders(tile, borders) {
const bytes = new Uint8Array(tile);
let at = 0;
const number = () => {
let value = 0;
let scale = 1;
let byte;
do {
byte = bytes[at++];
value += (byte & 0x7f) * scale;
scale *= 128;
} while (byte & 0x80);
return value;
};
const kept = [];
while (at < bytes.length) {
const start = at;
if (number() !== 26) throw new Error("That isn't a vector tile"); // 26 marks a layer
const size = number();
const end = at + size;
let name = null;
while (at < end && name === null) {
const tag = number();
if ((tag & 7) === 0) number();
else {
const length = (tag & 7) === 2 ? number() : (tag & 7) === 1 ? 8 : 4;
if (tag === 10) name = new TextDecoder().decode(bytes.subarray(at, at + length));
at += length;
}
}
if (!BORDER_LAYERS.includes(name)) kept.push(bytes.subarray(start, end));
at = end;
}
return new Blob([...kept, borders]).arrayBuffer();
}
const wait = (ms, signal) => new Promise((resolve, reject) => {
if (signal?.aborted) {
reject(signal.reason);
return;
}
const timer = setTimeout(resolve, ms);
signal?.addEventListener('abort', () => {
clearTimeout(timer);
reject(signal.reason);
}, { once: true });
});
async function keepTrying(task, { waitMs = RETRY_WAIT_MS, signal } = {}) {
for (let next = waitMs; ; next = Math.min(next * 1.5, LONGEST_WAIT_MS)) {
try {
return await task();
} catch {
await wait(next, signal);
}
}
}
async function download(fetchImpl, url, { signal, stallMs = STALL_MS, line = {} } = {}) {
const stop = new AbortController();
const cancel = () => stop.abort(signal.reason);
signal?.addEventListener('abort', cancel, { once: true });
const started = Date.now();
let timer;
const listen = () => {
const quietMs = Date.now() - Math.max(started, line.heardAt ?? 0);
if (quietMs >= stallMs) stop.abort(new Stalled(`${url} stalled`));
else timer = setTimeout(listen, stallMs - quietMs);
};
try {
signal?.throwIfAborted();
listen();
const response = await fetchImpl(url, { signal: stop.signal });
line.heardAt = Date.now();
if (response.status === 204) return new ArrayBuffer(0); // nothing to show there
if (response.status === 404) throw new NoSuchFile(`${url} isn't there`);
if (!response.ok) throw new Error(`${url} returned ${response.status}`);
const pieces = [];
const reader = response.body.getReader();
for (;;) {
const { done, value } = await reader.read();
if (done) return await new Blob(pieces).arrayBuffer();
line.heardAt = Date.now();
pieces.push(value);
}
} catch (error) {
throw stop.signal.aborted ? stop.signal.reason : error;
} finally {
clearTimeout(timer);
signal?.removeEventListener('abort', cancel);
}
}
async function inTurn(turns, task, signal) {
signal?.throwIfAborted();
await turns.take(signal);
try {
return await task();
} finally {
turns.give();
}
}
class BaseTiles {
constructor({
fetchImpl = (...request) => fetch(...request), folder = new URL('../data/', import.meta.url),
stallMs = STALL_MS, retryWaitMs = RETRY_WAIT_MS, settleMs = SETTLE_MS, secondRoundMs = SECOND_ROUND_MS,
} = {}) {
Object.assign(this, { fetchImpl, folder, stallMs, retryWaitMs, settleMs, secondRoundMs });
this.packs = new Map();
this.detailTurns = new Turns(AT_ONCE);
this.backupTurns = new Turns(AT_ONCE);
this.ownLine = {};
this.detailLine = {};
this.lost = 0;
this.restUntil = 0;
this.backup = null;
}
async tile(z, x, y, signal) {
if (z > WORLD_ZOOM) {
await wait(this.settleMs, signal);
const [tile, borders] = await Promise.all([this.closeTile(z, x, y, signal), this.ownBorders(z, x, y, signal)]);
return borders ? swapBorders(tile, borders) : tile;
}
const drawsBorders = isNearOwnBorders(z, x, y);
return keepTrying(async () => {
try {
return (await this.pack(packName(z, x, y))).get(`${z}/${x}/${y}`).slice(0);
} catch (error) {
signal?.throwIfAborted();
if (!drawsBorders) return this.fromServers(z, x, y, signal);
if (z > FAR_ZOOM) throw error;
return swapBorders(await this.fromServers(z, x, y, signal), new Uint8Array());
}
}, { waitMs: this.retryWaitMs, signal });
}
async closeTile(z, x, y, signal) {
try {
return await this.fromServers(z, x, y, signal);
} catch {
signal?.throwIfAborted();
await wait(this.secondRoundMs, signal);
return this.fromServers(z, x, y, signal);
}
}
async ownBorders(z, x, y, signal) {
if (!isNearOwnBorders(z, x, y)) return null;
const pack = await keepTrying(() => this.pack(BORDERS_PACK), { waitMs: this.retryWaitMs, signal });
return pack.get(`${z}/${x}/${y}`) ?? null;
}
pack(name) {
let pack = this.packs.get(name);
if (!pack) {
pack = this.readFile(name);
this.packs.set(name, pack);
pack.catch(() => this.packs.delete(name));
}
return pack;
}
async readFile(name) {
const get = () => download(this.fetchImpl, new URL(`${name}.gz${VERSION}`, this.folder), { stallMs: this.stallMs, line: this.ownLine });
const bytes = await get().catch(async (error) => {
if (error instanceof Stalled) throw error; // a map server is a better bet than waiting as long again
await wait(this.retryWaitMs);
return get();
});
const [first, second] = new Uint8Array(bytes, 0, 2);
if (first !== 0x1f || second !== 0x8b) return readPack(bytes);
return readPack(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
async fromServers(z, x, y, signal) {
const fill = (template) => template.replace('{z}', z).replace('{x}', x).replace('{y}', y);
for (let attempt = 0; attempt < 2 && Date.now() >= this.restUntil; attempt++) {
if (attempt > 0) await wait(this.retryWaitMs, signal);
try {
const tile = await inTurn(this.detailTurns, async () => {
if (Date.now() < this.restUntil) throw new Resting();
try {
return await download(this.fetchImpl, fill(DETAIL), { signal, stallMs: this.stallMs, line: this.detailLine });
} catch (error) {
if (error instanceof Stalled) this.rest(REST_AFTER_SILENCE_MS);
throw error;
}
}, signal);
this.lost = 0;
return tile;
} catch (error) {
signal?.throwIfAborted();
if (error instanceof Resting || error instanceof Stalled) break;
if (attempt === 0 && !(error instanceof NoSuchFile)) continue;
this.lost += 1;
if (this.lost === LOST_TILES) this.rest(REST_MS);
break;
}
}
const template = await this.backupTemplate();
return inTurn(this.backupTurns, () => download(this.fetchImpl, fill(template), { signal, stallMs: this.stallMs }), signal);
}
rest(ms) {
this.lost = 0;
this.restUntil = Date.now() + ms;
}
backupTemplate() {
this.backup ??= download(this.fetchImpl, BACKUP, { stallMs: this.stallMs }).then((bytes) => JSON.parse(new TextDecoder().decode(bytes)).tiles[0]);
this.backup.catch(() => { this.backup = null; });
return this.backup;
}
}
return { WORLD_ZOOM, LAST_ZOOM, DETAIL_HOST, DETAIL, BORDERS_PACK, packName, readPack, swapBorders, keepTrying, download, BaseTiles };
})();
const $base_style = (() => {
const { LAST_ZOOM, WORLD_ZOOM } = $base_tiles;
const LAND = '#1f2e45';
const WATER = '#101d31';
const LABEL_FONT = ['Helvetica Neue', 'Arial', 'Noto Sans'];
const LINE_WIDTH = 10.8; // in letter heights
const LABEL_PAINT = { 'text-color': '#f4f8fb', 'text-halo-color': 'rgba(10, 20, 36, 0.9)', 'text-halo-width': 1.4, 'text-halo-blur': 0.3 };
const BASE_SCHEME = 'isobar-base';
const NAMES_SCHEME = 'isobar-names';
const by = (property, ...values) => ['match', ['get', property], values, true, false];
const growing = (base, ...stops) => ['interpolate', ['exponential', base], ['zoom'], ...stops];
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
const BESIDE = { 'text-anchor': ['step', ['zoom'], 'left', 8, 'center'], 'text-justify': 'left', 'text-offset': [0.5, 0.2] };
const COUNTRY_SIZE = growing(1.4, 0, 10, 3, 12, 4, 14);
const PLACE_LADDER = [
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
function baseStyle() {
const tiles = [`${BASE_SCHEME}://{z}/{x}/{y}`];
return structuredClone({
version: 8,
sources: {
base: { type: 'vector', tiles, maxzoom: LAST_ZOOM },
outline: { type: 'vector', tiles, maxzoom: WORLD_ZOOM },
names: { type: 'geojson', data: `${NAMES_SCHEME}://all` },
},
layers: [...GROUND, ...BORDERS, ...PLACE_LADDER.flatMap(nameLayers)],
});
}
const onTop = (layer) => layer.type === 'symbol' || /^boundar/.test(layer['source-layer'] ?? '');
function splitStyle(style) {
const copy = structuredClone(style);
return {
ground: { ...style, layers: style.layers.filter((layer) => !onTop(layer)) },
labels: { ...copy, layers: copy.layers.filter(onTop) },
};
}
return { BASE_SCHEME, NAMES_SCHEME, PLACE_LADDER, baseStyle, onTop, splitStyle };
})();
const $dom = (() => {
function apply(node, props) {
for (const [key, value] of Object.entries(props)) {
if (key === 'class') node.setAttribute('class', value);
else if (key === 'text') node.textContent = value;
else if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
else if (value !== false && value != null) node.setAttribute(key, value === true ? '' : value);
}
return node;
}
function el(tag, props = {}, ...children) {
const node = apply(document.createElement(tag), props);
node.append(...children.filter((child) => child != null));
return node;
}
function svg(tag, props = {}, ...children) {
const node = apply(document.createElementNS('http://www.w3.org/2000/svg', tag), props);
node.append(...children.filter((child) => child != null));
return node;
}
return { el, svg };
})();
const $basemap = (() => {
const { BASE_SCHEME, baseStyle, NAMES_SCHEME, splitStyle } = $base_style;
const { BaseTiles, DETAIL_HOST, download, keepTrying } = $base_tiles;
const { BASEMAP_ATTRIBUTION } = $config;
const { el } = $dom;
const { VERSION } = $version;
const NAMES_FILE = new URL(`../data/names.json${VERSION}`, import.meta.url);
const fetchFile = (...request) => fetch(...request);
const nameFeatures = (rows) => ({
type: 'FeatureCollection',
features: rows.map(([kind, name, lng, lat, rank, capital], order) => ({
type: 'Feature',
properties: { class: kind, name, rank, order, ...(capital ? { capital } : {}) },
geometry: { type: 'Point', coordinates: [lng, lat] },
})),
});
const tiles = new BaseTiles();
let names = null;
function getNames() {
names ??= keepTrying(async () => nameFeatures(JSON.parse(new TextDecoder().decode(await download(fetchFile, NAMES_FILE)))));
return names;
}
function startBasemap() {
tiles.pack('world').catch(() => {});
getNames();
}
let isPrepared = false;
function prepareCloserTiles() {
if (isPrepared) return;
isPrepared = true;
document.head.append(el('link', { rel: 'preconnect', href: DETAIL_HOST, crossorigin: '' }));
}
let isAdded = false;
function addBaseProtocols() {
if (isAdded) return;
isAdded = true;
maplibregl.addProtocol(BASE_SCHEME, async ({ url }, { signal }) => {
const [z, x, y] = url.split('://')[1].split('/').map(Number);
return { data: await tiles.tile(z, x, y, signal) };
});
maplibregl.addProtocol(NAMES_SCHEME, async () => ({ data: await getNames() }));
}
const canDrawBasemap = () => {
const canvas = document.createElement('canvas');
return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
};
function watchBasemap(parts, { onUnavailable, onLoaded }) {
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
function addBasemap(map, { labelsPane, onUnsupported, ...messages }) {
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
add({ style: ground, attributionControl: { customAttribution: BASEMAP_ATTRIBUTION } });
add({ style: labels, pane: labelsPane, attributionControl: false });
} catch {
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
return { nameFeatures, startBasemap, prepareCloserTiles, addBaseProtocols, canDrawBasemap, watchBasemap, addBasemap };
})();
const $palettes = (() => {
const clear = (value, color) => [value, color, 0];
const TEMP_STOPS = [[-50, '#2c0f63'], [-30, '#3b3bd1'], [-15, '#2f86e6'], [0, '#7fdcf0'], [10, '#8fe39a'], [20, '#f3e96b'], [30, '#f7a13b'], [40, '#e0342b'], [50, '#7a0e2a']];
const SPEED_STOPS = [[0, '#20345c'], [3, '#2f6fb8'], [6, '#2fb0a8'], [10, '#7fd35a'], [15, '#f0e04a'], [20, '#f7963b'], [30, '#e0342b'], [45, '#a01f7a'], [70, '#f5e6f0']];
const HEIGHT_STOPS = (low, mid, high) => [[low, '#5a1f8a'], [(low + mid) / 2, '#2f5fd0'], [mid, '#4fc3e0'], [(mid + high) / 2, '#f3e96b'], [high, '#e0542b']];
const RAMPS = {
temp: { stops: TEMP_STOPS },
tempUpper: { stops: [[-75, '#2c0f63'], [-55, '#3b3bd1'], [-35, '#2f86e6'], [-15, '#7fdcf0'], [0, '#8fe39a'], [10, '#f3e96b'], [20, '#f7a13b'], [30, '#e0342b']] },
soilTemp: { stops: [[-30, '#3b3bd1'], [-10, '#2f86e6'], [0, '#7fdcf0'], [8, '#8fe39a'], [15, '#d7e36b'], [25, '#f7a13b'], [35, '#e0342b'], [45, '#7a0e2a']] },
sst: { stops: [[-2, '#3b3bd1'], [5, '#2f86e6'], [12, '#3fc4d0'], [18, '#8fe39a'], [24, '#f3e96b'], [28, '#f7a13b'], [31, '#e0342b'], [35, '#7a0e2a']] },
freezing: { stops: [[0, '#2f5fd0'], [1000, '#4fc3e0'], [2500, '#8fe39a'], [4000, '#f3e96b'], [5500, '#f7963b']] },
rate: { stops: [clear(0.05, '#7fc8ff'), [0.3, '#7fc8ff', 0.8], [1, '#2f86e6'], [3, '#1f5fd0'], [6, '#3a2fb8'], [12, '#a12fb8'], [25, '#e0342b'], [50, '#ffd84a']] },
total: { stops: [clear(0.2, '#a7d8f5'), [1, '#a7d8f5', 0.8], [5, '#55aee8'], [10, '#2f7fd6'], [25, '#2f4fc8'], [50, '#7a2fc0'], [100, '#d02f8a'], [200, '#e0342b'], [400, '#ffd84a']] },
ptype: { discrete: true, stops: [clear(0, '#000000'), [1, '#3fae5a'], [2, '#6aa8ff'], [3, '#ff5f9e'], [4, '#ffb347']] },
frozen: { stops: [clear(0, '#3fae5a'), [1, '#3fae5a', 0.6], [50, '#b98cff'], [100, '#6aa8ff']] },
radar: { stops: [clear(5, '#6d7dab'), [10, '#6d7dab', 0.7], [20, '#5cb5c6'], [30, '#15d622'], [40, '#b5ba03'], [45, '#ffdd00'], [50, '#ff9000'], [55, '#ff2a00'], [60, '#b00020'], [70, '#ff00ff']] },
thunder: { stops: [clear(34, '#ffdd00'), [36, '#ffdd00'], [45, '#ff9000'], [50, '#ff2a00'], [55, '#b00020'], [65, '#ff00ff']] },
pwat: { stops: [[0, '#8a5a2b'], [10, '#d9c27a'], [25, '#8fe39a'], [40, '#3fa7c4'], [55, '#2f5fd0'], [70, '#7a2fc0']] },
snow: { stops: [clear(0.5, '#cfe6ff'), [1, '#cfe6ff', 0.7], [10, '#8fbcf7'], [30, '#5a7fe0'], [100, '#7a3fc0'], [300, '#d07ac0'], [1000, '#ffffff']] },
snowwater: { stops: [clear(0.5, '#cfe6ff'), [2, '#cfe6ff', 0.7], [20, '#8fbcf7'], [60, '#5a7fe0'], [200, '#7a3fc0'], [500, '#ffffff']] },
speed: { stops: SPEED_STOPS },
speedUpper: { stops: [[0, '#20345c'], [10, '#2f6fb8'], [20, '#2fb0a8'], [30, '#7fd35a'], [45, '#f0e04a'], [60, '#f7963b'], [80, '#e0342b'], [100, '#a01f7a'], [130, '#f5e6f0']] },
windpower: { stops: [clear(10, '#2f6fb8'), [50, '#2f6fb8', 0.8], [200, '#2fb0a8'], [500, '#7fd35a'], [1000, '#f0e04a'], [2000, '#f7963b'], [4000, '#e0342b']] },
vvel: { stops: [[-2, '#2f5fd0'], [-0.5, '#4fc3e0'], [-0.1, '#d9edf5', 0.3], clear(0, '#ffffff'), [0.1, '#f7e0c8', 0.3], [0.5, '#f7a13b'], [2, '#e0342b']], labels: [-2, 0, 2] },
vort: { stops: [[-40, '#2f5fd0'], [-10, '#9fd3f0', 0.6], clear(0, '#ffffff'), [10, '#f7d08a', 0.6], [25, '#f7963b'], [50, '#e0342b']], labels: [-40, 0, 50] },
shear: { stops: [clear(0, '#2f6fb8'), [0.002, '#2f6fb8', 0.7], [0.006, '#2fb0a8'], [0.012, '#f0e04a'], [0.02, '#f7963b'], [0.03, '#e0342b']] },
ventilation: { stops: [[0, '#7a0e2a'], [2000, '#e0342b'], [6000, '#f7a13b'], [15000, '#f3e96b'], [40000, '#8fe39a'], [100000, '#2fb0a8']] },
cloud: { stops: [clear(5, '#ffffff'), [30, '#ffffff', 0.3], [60, '#e6edf3', 0.6], [85, '#e6edf3', 0.85], [100, '#f5f8fa', 0.95]] },
visibility: { stops: [[0, '#b00020'], [1, '#f7963b'], [5, '#f3e96b'], [10, '#8fe39a'], [15, '#2f6fb8', 0.5], clear(24, '#2f6fb8')] },
ceiling: { stops: [[0, '#b00020'], [300, '#f7963b'], [1000, '#f3e96b'], [3000, '#8fe39a'], [8000, '#4fc3e0'], [15000, '#2f6fb8', 0.5]] },
cloudwater: { stops: [clear(0.01, '#ffffff'), [0.1, '#ffffff', 0.4], [0.5, '#c9dcec', 0.7], [1.5, '#8fbcf7'], [4, '#5a7fe0']] },
humidity: { stops: [[0, '#8a5a2b'], [25, '#c9a35a'], [50, '#e6e08a'], [70, '#7fd18a'], [85, '#3fa7c4'], [100, '#1f4fa8']] },
specific: { stops: [[0, '#2c2a5e'], [3, '#2f6fb8'], [7, '#2fb0a8'], [12, '#7fd35a'], [18, '#f0e04a'], [25, '#f7963b']] },
vpd: { stops: [[0, '#2f6fb8'], [0.5, '#2fb0a8'], [1, '#8fe39a'], [2, '#f3e96b'], [3.5, '#f7963b'], [6, '#e0342b']] },
pressure: { stops: [[960, '#5a1f8a'], [980, '#2f5fd0'], [1000, '#4fc3e0'], [1013, '#e8f2e0'], [1025, '#f7c35a'], [1040, '#e0542b']], labels: [960, 1013, 1040] },
surfacePressure: { stops: [[500, '#5a3f2a'], [700, '#8a6a3a'], [850, '#b8a060'], [950, '#7fc08a'], [1013, '#3fa7c4'], [1040, '#2f5fd0']] },
height850: { stops: HEIGHT_STOPS(1200, 1450, 1650) },
height700: { stops: HEIGHT_STOPS(2700, 3000, 3250) },
height500: { stops: HEIGHT_STOPS(4800, 5500, 6000) },
height300: { stops: HEIGHT_STOPS(8200, 9200, 10000) },
tropopause: { stops: [[6000, '#5a1f8a'], [9000, '#2f5fd0'], [12000, '#4fc3e0'], [15000, '#f3e96b'], [18000, '#e0542b']] },
cape: { stops: [clear(50, '#7fd35a'), [150, '#7fd35a', 0.7], [500, '#f0e04a'], [1000, '#f7963b'], [2000, '#e0342b'], [3500, '#a01f7a'], [6000, '#f5e6f0']] },
cin: { stops: [[-500, '#5a1f8a'], [-200, '#a12fb8'], [-100, '#e0342b'], [-50, '#f7963b'], [-10, '#f0e04a', 0.5], clear(0, '#f0e04a')] },
lifted: { stops: [[-12, '#a01f7a'], [-8, '#e0342b'], [-4, '#f7963b'], [-1, '#f0e04a'], [0, '#f0e04a', 0.2], clear(2, '#2f6fb8'), [10, '#2f6fb8', 0.6]], labels: [-12, 0, 10] },
helicity: { stops: [clear(25, '#7fd35a'), [75, '#7fd35a', 0.7], [150, '#f0e04a'], [300, '#f7963b'], [500, '#e0342b'], [800, '#a01f7a']] },
haines: { stops: [[2, '#2f6fb8', 0.5], [3, '#2fb0a8'], [4, '#f0e04a'], [5, '#f7963b'], [6, '#e0342b']] },
soilMoisture: { stops: [[2, '#7a4a20'], [10, '#b98a46'], [20, '#e6d48a'], [30, '#7fd18a'], [40, '#2fb0a8'], [50, '#2f5fd0']] },
plantWater: { stops: [[0, '#7a2a14'], [25, '#d0813a'], [50, '#e6d48a'], [75, '#7fd18a'], [100, '#2f7fd6']] },
evap: { stops: [clear(0, '#f3e96b'), [0.2, '#f3e96b', 0.4], [1, '#c9df6a'], [2.5, '#6ec66a'], [4, '#2fb0a8'], [6, '#2f6fb8'], [10, '#5a2fb8'], [16, '#d02f8a']] },
potentialEvap: { stops: [clear(0, '#f3e96b'), [1, '#f3e96b', 0.5], [3, '#c9df6a'], [6, '#2fb0a8'], [10, '#2f6fb8'], [16, '#5a2fb8'], [30, '#d02f8a']] },
gdd: { stops: [clear(0, '#8fe39a'), [1, '#8fe39a', 0.5], [5, '#c9df6a'], [10, '#f3e96b'], [15, '#f7a13b'], [20, '#e0342b'], [30, '#7a0e2a']] },
runoff: { stops: [clear(0.05, '#7fc8ff'), [0.5, '#7fc8ff', 0.7], [2, '#2f86e6'], [5, '#3a2fb8'], [15, '#a12fb8'], [40, '#e0342b']] },
canopy: { stops: [clear(0.01, '#8fe39a'), [0.1, '#8fe39a', 0.6], [0.3, '#2fb0a8'], [0.6, '#2f6fb8'], [1, '#5a2fb8']] },
vegetation: { stops: [clear(1, '#c9df6a'), [10, '#c9df6a', 0.6], [30, '#8fc65a'], [60, '#3fa24a'], [90, '#0f6a2e']] },
solar: { stops: [clear(1, '#3a2a14'), [50, '#7a4a20', 0.6], [200, '#c9862a'], [400, '#f0b83a'], [700, '#ffe46a'], [1000, '#fff8d0']] },
longwave: { stops: [[100, '#2c2a5e'], [200, '#2f6fb8'], [300, '#2fb0a8'], [400, '#f0e04a'], [500, '#f7963b'], [600, '#e0342b']] },
olr: { stops: [[80, '#ffffff'], [140, '#c9dcec'], [200, '#5a7fe0'], [250, '#2fb0a8'], [290, '#f0e04a'], [340, '#e0342b']] },
netFlux: { stops: [[-200, '#2f5fd0'], [-50, '#9fd3f0', 0.6], clear(0, '#ffffff'), [50, '#f7d08a', 0.6], [200, '#f7963b'], [500, '#e0342b'], [800, '#7a0e2a']], labels: [-200, 0, 800] },
sunshine: { stops: [clear(1, '#ffe46a'), [10, '#ffe46a', 0.5], [30, '#ffd23a'], [60, '#ffb020']] },
albedo: { stops: [[0, '#14283c'], [15, '#3a5a6a'], [30, '#8a9a7a'], [50, '#c9c9b0'], [80, '#ffffff']] },
ozone: { stops: [[100, '#5a1f8a'], [220, '#e0342b'], [280, '#f7963b'], [320, '#f3e96b'], [380, '#7fd18a'], [480, '#2f5fd0']] },
pbl: { stops: [[0, '#14283c'], [300, '#2f6fb8'], [800, '#2fb0a8'], [1500, '#c9df6a'], [2500, '#f7a13b'], [4000, '#e0342b']] },
aqi: { stops: [[0, '#3fae5a'], [50, '#3fae5a'], [51, '#f3e03a'], [100, '#f3e03a'], [101, '#f7963b'], [150, '#f7963b'], [151, '#e0342b'], [200, '#e0342b'], [201, '#8a3fa8'], [300, '#8a3fa8'], [301, '#7a0e2a'], [500, '#7a0e2a']], labels: [0, 51, 101, 151, 201, 301] },
pm25: { stops: [clear(1, '#3fae5a'), [5, '#3fae5a', 0.5], [12, '#c9df3a'], [35, '#f7963b'], [55, '#e0342b'], [150, '#8a3fa8'], [300, '#7a0e2a']] },
pm10: { stops: [clear(2, '#3fae5a'), [10, '#3fae5a', 0.5], [50, '#c9df3a'], [100, '#f7963b'], [250, '#e0342b'], [500, '#8a3fa8'], [1000, '#7a0e2a']] },
aod: { stops: [clear(0.05, '#f3e96b'), [0.1, '#f3e96b', 0.5], [0.3, '#f7c23a'], [0.6, '#f7963b'], [1, '#e0342b'], [2, '#7a0e2a']] },
column: { stops: [clear(0.1, '#f3e96b'), [1, '#f3e96b', 0.5], [5, '#f7c23a'], [20, '#f7963b'], [100, '#e0342b'], [500, '#7a0e2a']] },
waves: { stops: [[0, '#14283c'], [0.5, '#2f6fb8'], [1, '#2fb0a8'], [2, '#7fd35a'], [3.5, '#f0e04a'], [5, '#f7963b'], [8, '#e0342b'], [12, '#a01f7a'], [16, '#f5e6f0']] },
wavePeriod: { stops: [[0, '#14283c'], [4, '#2f6fb8'], [8, '#2fb0a8'], [12, '#7fd35a'], [16, '#f0e04a'], [20, '#f7963b'], [25, '#e0342b']] },
direction: { stops: [[0, '#e0342b'], [90, '#f0e04a'], [180, '#2fb0a8'], [270, '#2f5fd0'], [360, '#e0342b']], labels: [0, 90, 180, 270, 360] },
salinity: { stops: [[25, '#5a3fa8'], [30, '#2f6fb8'], [33, '#2fb0a8'], [35, '#8fe39a'], [36.5, '#f0e04a'], [38, '#f7963b'], [40, '#e0342b']], labels: [25, 35, 40] },
current: { stops: [clear(0, '#14283c'), [0.05, '#2f6fb8', 0.6], [0.2, '#2fb0a8'], [0.5, '#7fd35a'], [1, '#f0e04a'], [1.5, '#f7963b'], [2.5, '#e0342b']] },
seaHeight: { stops: [[-150, '#5a1f8a'], [-50, '#2f5fd0'], [0, '#7fdcf0'], [50, '#f3e96b'], [100, '#f7963b'], [150, '#e0342b']], labels: [-150, 0, 150] },
oceanHeat: { stops: [[0, '#2f5fd0'], [6, '#4fc3e0'], [12, '#8fe39a'], [20, '#f3e96b'], [26, '#f7963b'], [34, '#e0342b']] },
mixedLayer: { stops: [[0, '#d0e4f5'], [25, '#7fc0e0'], [75, '#2f86c6'], [150, '#2f5fb0'], [300, '#3a2f8a'], [600, '#1a0f4a']] },
seaIce: { stops: [[1, '#cfe6ff', 0.3], [30, '#cfe6ff', 0.6], [70, '#e6f2ff'], [100, '#ffffff']] },
iceThick: { stops: [[0.05, '#cfe6ff', 0.4], [0.5, '#8fbcf7'], [1.5, '#5a7fe0'], [3, '#7a3fc0'], [5, '#ffffff']] },
};
const channel = (hex, start) => parseInt(hex.slice(start, start + 2), 16);
function buildLookup(ramp, size = 1024) {
const stops = ramp.stops.map(([value, color, opacity = 1]) => ({
value,
r: channel(color, 1),
g: channel(color, 3),
b: channel(color, 5),
a: opacity * 255,
}));
const min = stops[0].value;
const max = stops.at(-1).value;
const rgba = new Uint8ClampedArray(size * 4);
let segment = 0;
for (let i = 0; i < size; i++) {
const value = min + ((max - min) * i) / (size - 1);
while (segment < stops.length - 2 && value > stops[segment + 1].value) segment += 1;
const from = stops[segment];
const to = stops[segment + 1];
const t = ramp.discrete ? 0 : Math.max(0, Math.min(1, (value - from.value) / (to.value - from.value || 1)));
const pick = ramp.discrete && value >= to.value ? to : from;
const [r, g, b, a] = ramp.discrete
? [pick.r, pick.g, pick.b, pick.a]
: [from.r + (to.r - from.r) * t, from.g + (to.g - from.g) * t, from.b + (to.b - from.b) * t, from.a + (to.a - from.a) * t];
rgba.set([r, g, b, a], i * 4);
}
return { min, max, size, rgba, scale: (size - 1) / (max - min) };
}
function legendGradient(ramp) {
const parts = ramp.stops.map(([, color, opacity = 1]) => {
const alpha = Math.round(opacity * 255).toString(16).padStart(2, '0');
return `${color}${alpha}`;
});
return `linear-gradient(to right, ${parts.join(', ')})`;
}
function legendLabels(ramp) {
const values = ramp.stops.map(([value]) => value);
const chosen = ramp.labels ?? [values[0], values[Math.floor((values.length - 1) / 2)], values.at(-1)];
return chosen.map((value) => {
const index = values.findIndex((stop) => stop >= value);
return { value, position: (Math.max(index, 0) / (values.length - 1)) * 100 };
});
}
return { RAMPS, buildLookup, legendGradient, legendLabels };
})();
const $catalog_fields = (() => {
const { RAMPS } = $palettes;
const toC = (k) => k - 273.15;
const toHpa = (pa) => pa / 100;
const hypot = (u, v) => Math.hypot(u, v);
const asIs = (x) => x;
const toPercent = (x) => x * 100;
const perSecondToPerHour = (rate) => rate * 3600;
const wattsToMmPerDay = (watts) => watts * 0.03527;
const saturationVaporPressure = (c) => 0.6108 * Math.exp((17.27 * c) / (c + 237.3));
function referenceEvapotranspiration(tempK, dewK, u10, v10, pressurePa, swDown, swUp, lwDown, lwUp) {
const t = toC(tempK);
const es = saturationVaporPressure(t);
const ea = saturationVaporPressure(toC(dewK));
const delta = (4098 * es) / (t + 237.3) ** 2;
const gamma = 0.000665 * (pressurePa / 1000);
const u2 = Math.hypot(u10, v10) * 0.748; // 10 m wind brought down to 2 m
const netWatts = swDown - swUp + lwDown - lwUp;
const net = netWatts * 0.0036; // MJ/m²/hour
const ground = net > 0 ? 0.1 * net : 0.5 * net;
const perHour = (0.408 * delta * (net - ground) + gamma * (37 / (t + 273)) * u2 * Math.max(es - ea, 0))
/ (delta + gamma * (1 + 0.34 * u2));
return Math.max(perHour, 0) * 24;
}
const AQI_BREAKS = [[0, 9, 0, 50], [9, 35.4, 50, 100], [35.4, 55.4, 100, 150], [55.4, 125.4, 150, 200], [125.4, 225.4, 200, 300], [225.4, 325.4, 300, 500]];
function aqiFromPm25(pm) {
if (Number.isNaN(pm)) return NaN;
const band = AQI_BREAKS.find(([, high]) => pm <= high) ?? AQI_BREAKS.at(-1);
const [lowC, highC, lowI, highI] = band;
return Math.min(lowI + ((Math.max(pm, 0) - lowC) * (highI - lowI)) / (highC - lowC), 500);
}
function wetBulb(tempK, rh) {
const t = toC(tempK);
return t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) + Math.atan(t + rh) - Math.atan(rh - 1.676331)
+ 0.00391838 * rh ** 1.5 * Math.atan(0.023101 * rh) - 4.686035;
}
const fromProduct = (product) => (fields, value = asIs) => ({ product, fields, value });
const gfsSource = fromProduct('gfs');
const ifsSource = fromProduct('ecmwf');
const aifsSource = fromProduct('aifs');
const noaaField = (v, l, t) => ({ v, l, ...(t ? { t } : {}) });
const lately = (v, l) => ({ ...noaaField(v, l, 'ave'), recent: 'average' });
const ecmwfField = (p, lev) => ({ p, ...(lev === undefined ? {} : { lev }) });
const FIELDS = [];
const add = (id, group, name, unit, ramp, about, sources, extra = {}) => {
FIELDS.push({ id, group, name, unit, ramp: RAMPS[ramp] ?? ramp, about, sources, ...extra });
};
const gfs = (v, l, t, value) => gfsSource([noaaField(v, l, t)], value);
const gfsLately = (v, l, value) => gfsSource([lately(v, l)], value);
const notNegative = (x) => Math.max(0, x);
const ifs = (p, lev, value) => ifsSource([ecmwfField(p, lev)], value);
const aifs = (p, lev, value) => aifsSource([ecmwfField(p, lev)], value);
const fromAll = (gfsField, ecmwfParam, lev, value) => ({
gfs: gfs(gfsField[0], gfsField[1], gfsField[2], value),
ecmwf: ifs(ecmwfParam, lev, value),
aifs: aifs(ecmwfParam, lev, value),
});
const T = 'temperature';
add('t2m', T, 'Air temperature', 'temp', 'temp', 'Air temperature 2 m above the ground.', fromAll(['TMP', '2 m above ground'], '2t', undefined, toC));
add('feels', T, 'Feels like', 'temp', 'temp', 'How warm or cold it feels once wind and humidity are counted.', { gfs: gfs('APTMP', '2 m above ground', null, toC) });
add('dew', T, 'Dew point', 'temp', 'temp', 'The temperature at which dew forms. Above about 20°C feels muggy.', fromAll(['DPT', '2 m above ground'], '2d', undefined, toC));
add('wetbulb', T, 'Wet-bulb temperature', 'temp', 'temp', 'How well sweat can cool a body. Sustained values above about 31°C are dangerous.', { gfs: gfsSource([noaaField('TMP', '2 m above ground'), noaaField('RH', '2 m above ground')], wetBulb) });
add('tmax', T, 'High, last few hours', 'temp', 'temp', 'Highest air temperature in the current 6-hour forecast period.', { gfs: gfs('TMAX', '2 m above ground', 'max', toC) });
add('tmin', T, 'Low, last few hours', 'temp', 'temp', 'Lowest air temperature in the current 6-hour forecast period.', { gfs: gfs('TMIN', '2 m above ground', 'min', toC) });
add('skin', T, 'Ground and sea surface', 'temp', 'temp', 'Temperature of the surface itself, which can differ a lot from the air above.', { gfs: gfs('TMP', 'surface', null, toC), ecmwf: ifs('skt', undefined, toC), aifs: aifs('skt', undefined, toC) });
for (const [mb, height] of [[925, '800 m'], [850, '1,500 m'], [700, '3,000 m'], [500, '5,500 m'], [300, '9,000 m']]) {
add(`t${mb}`, T, `Temperature at ${mb} hPa`, 'temp', 'tempUpper', `Air temperature about ${height} up.`, fromAll(['TMP', `${mb} mb`], 't', mb, toC));
}
add('freezing', T, 'Freezing level', 'height', 'freezing', 'The height where the air reaches 0°C. Snow usually melts below it.', { gfs: gfs('HGT', '0C isotherm') });
add('ttrop', T, 'Temperature at the tropopause', 'temp', 'tempUpper', 'Air temperature at the top of the weather layer, around 10 to 17 km up.', { gfs: gfs('TMP', 'tropopause', null, toC) });
const R = 'rain';
add('rate', R, 'Rain and snow now', 'rate', 'rate', 'Forecast rain and snow falling at this hour, as a rate.', { gfs: gfs('PRATE', 'surface', 'inst', perSecondToPerHour), ecmwf: ifs('tprate', undefined, perSecondToPerHour) });
add('showers', R, 'Showers and storms now', 'rate', 'rate', 'The part of the rain coming from showers and thunderstorms.', { gfs: gfs('CPRAT', 'surface', 'inst', perSecondToPerHour) });
for (const [hours, label] of [[6, 'next 6 hours'], [24, 'next 24 hours'], [72, 'next 3 days'], [168, 'next 7 days']]) {
const gfsTotal = gfsSource([{ ...noaaField('APCP', 'surface', 'total'), lead: hours }, noaaField('APCP', 'surface', 'total')], (later, now) => Math.max(later - now, 0));
const sources = { gfs: gfsTotal };
sources.ecmwf = ifsSource([{ ...ecmwfField('tp'), lead: hours }, ecmwfField('tp')], (later, now) => Math.max(later - now, 0) * 1000);
if (hours >= 24) sources.aifs = aifsSource([{ ...ecmwfField('tp'), lead: hours }, ecmwfField('tp')], (later, now) => Math.max(later - now, 0));
add(`rain${hours}`, R, `Total rain and snow, ${label}`, 'depth', 'total', `All the rain and melted snow forecast over the ${label}.`, sources);
}
add('ptype', R, 'Rain or snow', 'category', 'ptype', 'What kind of precipitation is forecast to be falling.', {
gfs: gfsSource(['CRAIN', 'CSNOW', 'CFRZR', 'CICEP'].map((v) => noaaField(v, 'surface', 'inst')), (rain, snow, freezing, ice) => {
if (freezing > 0.5) return 3;
if (ice > 0.5) return 4;
if (snow > 0.5) return 2;
if (rain > 0.5) return 1;
return 0;
}),
}, { categories: ['None', 'Rain', 'Snow', 'Freezing rain', 'Ice pellets'] });
add('frozen', R, 'Share falling as snow', 'percent', 'frozen', 'Of what is falling, the share that is frozen.', { gfs: gfs('CPOFP', 'surface', null, (x) => (x < 0 ? NaN : x)) });
add('radar', R, 'Forecast radar', 'dbz', 'radar', 'What radar would show if the forecast comes true. Works anywhere in the world.', { gfs: gfs('REFC', 'entire atmosphere') });
add('thunder', R, 'Thunderstorm cells', 'dbz', 'thunder', 'Only the strongest forecast radar echoes, which mostly mean thunderstorms.', { gfs: gfs('REFC', 'entire atmosphere') });
add('pwat', R, 'Water in the air column', 'depth', 'pwat', 'All the water vapor above a spot, if it were rained out at once.', { gfs: gfs('PWAT', 'entire atmosphere (considered as a single layer)'), ecmwf: ifs('tcwv'), aifs: aifs('tcw') });
add('snowdepth', R, 'Snow depth', 'depthCm', 'snow', 'Depth of snow on the ground.', { gfs: gfs('SNOD', 'surface', null, (m) => m * 100) });
add('snowwater', R, 'Water in the snow', 'depth', 'snowwater', 'How much water the snow on the ground holds.', { gfs: gfs('WEASD', 'surface') });
const W = 'wind';
const speedAt = (level) => gfsSource([noaaField('UGRD', level), noaaField('VGRD', level)], hypot);
const speedEcmwf = (source, u, v, lev) => source([ecmwfField(u, lev), ecmwfField(v, lev)], hypot);
add('w10', W, 'Wind speed, 10 m', 'speed', 'speed', 'Wind at the height of a weather station.', { gfs: speedAt('10 m above ground'), ecmwf: speedEcmwf(ifsSource, '10u', '10v'), aifs: speedEcmwf(aifsSource, '10u', '10v') });
add('gust', W, 'Wind gusts', 'speed', 'speed', 'The strongest short bursts of wind.', { gfs: gfs('GUST', 'surface'), ecmwf: ifs(['10fg', '10fg3']) });
for (const metres of [30, 50, 80]) add(`w${metres}`, W, `Wind speed, ${metres} m`, 'speed', 'speed', `Wind ${metres} m above the ground.`, { gfs: speedAt(`${metres} m above ground`) });
add('w100', W, 'Wind speed, 100 m', 'speed', 'speed', 'Wind at about the height of a wind turbine.', { gfs: speedAt('100 m above ground'), ecmwf: speedEcmwf(ifsSource, '100u', '100v'), aifs: speedEcmwf(aifsSource, '100u', '100v') });
for (const [mb, height] of [[925, '800 m'], [850, '1,500 m'], [700, '3,000 m'], [600, '4,200 m'], [500, '5,500 m'], [300, '9,000 m'], [250, '10,500 m'], [200, '12,000 m']]) {
const sources = { gfs: speedAt(`${mb} mb`), ecmwf: speedEcmwf(ifsSource, 'u', 'v', mb), aifs: speedEcmwf(aifsSource, 'u', 'v', mb) };
add(`w${mb}`, W, `Wind speed at ${mb} hPa`, 'speed', 'speedUpper', `Wind about ${height} up.${mb <= 300 ? ' The jet stream shows up here.' : ''}`, sources);
}
add('wpbl', W, 'Wind in the lowest layer', 'speed', 'speed', 'Average wind through the mixed layer of air next to the ground.', { gfs: speedAt('planetary boundary layer') });
add('wmax', W, 'Strongest wind aloft', 'speed', 'speedUpper', 'The fastest wind anywhere above this spot.', { gfs: speedAt('max wind') });
add('windpower', W, 'Wind power, 100 m', { u: 'W/m²', dp: 0 }, 'windpower', 'Energy in the wind a turbine could catch, before any losses.', { gfs: gfsSource([noaaField('UGRD', '100 m above ground'), noaaField('VGRD', '100 m above ground')], (u, v) => 0.5 * 1.225 * Math.hypot(u, v) ** 3) });
add('vvel', W, 'Rising and sinking air', { u: 'Pa/s', dp: 1 }, 'vvel', 'At 500 hPa. Negative numbers mean rising air, which builds clouds and rain.', { gfs: gfs('VVEL', '500 mb') });
add('vort', W, 'Spin in the air', { u: '×10⁻⁵/s', dp: 0 }, 'vort', 'Absolute vorticity at 500 hPa. Storm systems show as high values north of the equator and as strongly negative ones south of it.', { gfs: gfs('ABSV', '500 mb', null, (x) => x * 1e5) });
add('shear', W, 'Wind shear at the tropopause', { u: '/s', dp: 4 }, 'shear', 'How fast wind strengthens or weakens with height near the top of the weather layer.', { gfs: gfs('VWSH', 'tropopause', null, Math.abs) });
add('ventilation', W, 'Smoke clearing rate', { u: 'm²/s', dp: 0 }, 'ventilation', 'How well air carries smoke and pollution away. Low values trap it.', { gfs: gfs('VRATE', 'planetary boundary layer') });
const C = 'clouds';
add('tcc', C, 'Cloud cover', 'percent', 'cloud', 'Share of the sky covered by cloud at any height.', { gfs: gfs('TCDC', 'entire atmosphere', 'inst'), ecmwf: ifs('tcc', undefined, toPercent), aifs: aifs('tcc') });
add('lcc', C, 'Low cloud', 'percent', 'cloud', 'Cloud below about 2 km.', { gfs: gfs('LCDC', 'low cloud layer', 'inst'), ecmwf: ifs('lcc', undefined, toPercent), aifs: aifs('lcc') });
add('mcc', C, 'Middle cloud', 'percent', 'cloud', 'Cloud between about 2 and 6 km.', { gfs: gfs('MCDC', 'middle cloud layer', 'inst'), ecmwf: ifs('mcc', undefined, toPercent), aifs: aifs('mcc') });
add('hcc', C, 'High cloud', 'percent', 'cloud', 'Thin, icy cloud above about 6 km.', { gfs: gfs('HCDC', 'high cloud layer', 'inst'), ecmwf: ifs('hcc', undefined, toPercent), aifs: aifs('hcc') });
add('stormcloud', C, 'Storm cloud', 'percent', 'cloud', 'Cloud from showers and thunderstorms.', { gfs: gfs('TCDC', 'convective cloud layer') });
add('vis', C, 'Visibility', 'distance', 'visibility', 'How far you could see at ground level.', { gfs: gfs('VIS', 'surface', null, (m) => m / 1000) });
add('ceiling', C, 'Cloud ceiling', 'height', 'ceiling', 'Height of the lowest solid cloud deck. Blank means no ceiling.', { gfs: gfs('HGT', 'cloud ceiling', null, (m) => (m > 19000 ? NaN : m)) });
add('cloudwater', C, 'Water in clouds', 'depth', 'cloudwater', 'All the liquid and ice held in clouds above this spot.', { gfs: gfs('CWAT', 'entire atmosphere (considered as a single layer)') });
add('cloudtop', C, 'Cloud top temperature', 'temp', 'tempUpper', 'High cloud only, averaged over up to 6 hours. Colder tops mean taller clouds.', { gfs: gfs('TMP', 'high cloud top level', 'ave', toC) });
const H = 'humidity';
const rhFromDew = (t, d) => Math.min(100, (100 * saturationVaporPressure(toC(d))) / saturationVaporPressure(toC(t)));
add('rh', H, 'Relative humidity', 'percent', 'humidity', 'How close the air is to saturated, 2 m above the ground.', { gfs: gfs('RH', '2 m above ground'), ecmwf: ifsSource([ecmwfField('2t'), ecmwfField('2d')], rhFromDew), aifs: aifsSource([ecmwfField('2t'), ecmwfField('2d')], rhFromDew) });
add('sh', H, 'Specific humidity', { u: 'g/kg', dp: 1 }, 'specific', 'Actual water vapor in the air, 2 m above the ground.', { gfs: gfs('SPFH', '2 m above ground', null, (x) => x * 1000) });
add('vpd', H, 'Vapor pressure deficit', { u: 'kPa', dp: 2 }, 'vpd', 'How strongly the air pulls water from plants and soil. High values stress crops.', {
gfs: gfsSource([noaaField('TMP', '2 m above ground'), noaaField('RH', '2 m above ground')], (t, rh) => saturationVaporPressure(toC(t)) * (1 - rh / 100)),
});
for (const [mb, height] of [[850, '1,500 m'], [700, '3,000 m'], [500, '5,500 m']]) {
const clamp = (x) => Math.min(100, Math.max(0, x)); // ECMWF's values can overshoot slightly
add(`rh${mb}`, H, `Humidity at ${mb} hPa`, 'percent', 'humidity', `Relative humidity about ${height} up.`, { gfs: gfs('RH', `${mb} mb`), ecmwf: ifs('r', mb, clamp) });
}
add('rhcol', H, 'Humidity, whole atmosphere', 'percent', 'humidity', 'Relative humidity averaged through the full height of the air.', { gfs: gfs('RH', 'entire atmosphere (considered as a single layer)') });
const P = 'pressure';
add('mslp', P, 'Sea level pressure', 'pressure', 'pressure', 'Air pressure adjusted to sea level. Lows bring storms, highs bring calm.', fromAll(['PRMSL', 'mean sea level'], 'msl', undefined, toHpa));
add('ps', P, 'Surface pressure', 'pressure', 'surfacePressure', 'Actual air pressure at the ground, which falls with height.', fromAll(['PRES', 'surface'], 'sp', undefined, toHpa));
for (const [mb, ramp] of [[850, 'height850'], [700, 'height700'], [500, 'height500'], [300, 'height300']]) {
add(`z${mb}`, P, `Height of ${mb} hPa`, { u: 'm', dp: 0 }, ramp, 'Where this pressure sits above sea level. Forecasters read it to see steering patterns.', fromAll(['HGT', `${mb} mb`], 'gh', mb));
}
add('ztrop', P, 'Tropopause height', 'height', 'tropopause', 'The top of the layer where weather happens.', { gfs: gfs('HGT', 'tropopause') });
const S = 'storms';
add('cape', S, 'CAPE (storm fuel)', 'energy', 'cape', 'Energy available to rising air. More means stronger possible storms.', { gfs: gfs('CAPE', 'surface'), ecmwf: ifs('mucape') });
add('cape255', S, 'Most-unstable CAPE', 'energy', 'cape', 'The same measure, using the most unstable air in the lowest layer.', { gfs: gfs('CAPE', '255-0 mb above ground') });
add('cin', S, 'CIN (storm lid)', 'energy', 'cin', 'Energy holding storms back. Strong lids can delay storms, then release them violently.', { gfs: gfs('CIN', 'surface') });
add('li', S, 'Lifted index', { u: '°C', dp: 0 }, 'lifted', 'A quick stability check. Below zero is unstable, below -6 very unstable.', { gfs: gfs('LFTX', 'surface') });
add('li4', S, 'Best lifted index', { u: '°C', dp: 0 }, 'lifted', 'Lifted index from the most unstable of the lowest four air layers.', { gfs: gfs('4LFTX', 'surface') });
add('helicity', S, 'Storm rotation potential', { u: 'm²/s²', dp: 0 }, 'helicity', 'Storm-relative helicity, 0 to 3 km. High values favor rotating storms.', { gfs: gfs('HLCY', '3000-0 m above ground') });
add('haines', S, 'Haines index (fire weather)', { u: '', dp: 0 }, 'haines', 'From 2 to 6. Higher means dry, unstable air that lets a large fire grow more explosively. This is not the Fire Weather Index (FWI).', { gfs: gfs('HINDEX', 'surface') });
const F = 'farming';
const soilDepths = [['0-0.1 m below ground', '0–10 cm', '0-10'], ['0.1-0.4 m below ground', '10–40 cm', '10-40'], ['0.4-1 m below ground', '40–100 cm', '40-100'], ['1-2 m below ground', '100–200 cm', '100-200']];
for (const [level, label, id] of soilDepths) {
add(`soil${id}`, F, `Soil moisture, ${label}`, 'percent', 'soilMoisture', `Share of the soil volume filled with water, ${label} down.`, { default: gfs('SOILW', level, null, toPercent) });
}
for (const [level, label] of [[1, '0–7 cm'], [2, '7–28 cm'], [3, '28–100 cm'], [4, '100–289 cm']]) {
add(`soilec${level}`, F, `Soil moisture, ${label} (ECMWF)`, 'percent', 'soilMoisture', `Share of the soil volume filled with water, ${label} down.`, { default: ifs('vsw', level, (x) => (x <= 0 ? NaN : x * 100)) });
}
add('soilliquid', F, 'Unfrozen soil water, 0–10 cm', 'percent', 'soilMoisture', 'Like soil moisture, but counting only water that has not frozen.', { default: gfs('SOILL', '0-0.1 m below ground', null, toPercent) });
add('plantwater', F, 'Water available to plants', 'percent', 'plantWater', 'Topsoil water plants can use: 0% is wilting point, 100% is field capacity.', {
default: gfsSource([noaaField('SOILW', '0-0.1 m below ground'), noaaField('WILT', 'surface'), noaaField('FLDCP', 'surface')], (soil, wilt, full) => Math.min(100, Math.max(0, ((soil - wilt) / (full - wilt)) * 100))),
});
for (const [level, label, id] of soilDepths) {
add(`soilt${id}`, F, `Soil temperature, ${label}`, 'temp', 'soilTemp', `Temperature of the soil ${label} down. It matters for planting and germination.`, { default: gfs('TSOIL', level, null, toC) });
}
for (const [level, label] of [[1, '0–7 cm'], [2, '7–28 cm'], [3, '28–100 cm'], [4, '100–289 cm']]) {
add(`soiltec${level}`, F, `Soil temperature, ${label} (ECMWF)`, 'temp', 'soilTemp', `Temperature of the soil ${label} down.`, { default: ifsSource([ecmwfField('sot', level), ecmwfField('lsm')], (t, land) => (land < 0.5 ? NaN : toC(t))) });
}
add('et0', F, 'Reference evapotranspiration', 'perDay', 'evap', 'How much water short grass would lose (FAO-56 ET0), at this hour\'s rate. Used to plan irrigation.', {
default: gfsSource([
noaaField('TMP', '2 m above ground'), noaaField('DPT', '2 m above ground'),
noaaField('UGRD', '10 m above ground'), noaaField('VGRD', '10 m above ground'), noaaField('PRES', 'surface'),
lately('DSWRF', 'surface'), lately('USWRF', 'surface'), lately('DLWRF', 'surface'), lately('ULWRF', 'surface'),
], referenceEvapotranspiration),
});
add('et', F, 'Evapotranspiration', 'perDay', 'evap', 'Water the model says is leaving the land and sea, at the recent rate. Counts soil, plants and open water.', { default: gfsLately('LHTFL', 'surface', wattsToMmPerDay) });
add('pet', F, 'Potential evaporation', 'perDay', 'potentialEvap', 'Water that would evaporate if the ground stayed wet.', { default: gfs('PEVPR', 'surface', null, wattsToMmPerDay) });
add('gdd', F, 'Growing degree days', { u: '°C days', dp: 0 }, 'gdd', 'Heat for crop growth over the next 24 hours: average of high and low, minus 10°C.', {
default: gfsSource(
[...[0, 1, 2, 3].map((k) => ({ ...noaaField('TMAX', '2 m above ground', 'max'), nextSix: k })), ...[0, 1, 2, 3].map((k) => ({ ...noaaField('TMIN', '2 m above ground', 'min'), nextSix: k }))],
(a, b, c, d, e, f, g, h) => Math.max(0, (Math.max(a, b, c, d) + Math.min(e, f, g, h)) / 2 - 273.15 - 10),
),
});
add('runoff', F, 'Water runoff, 6 hours', 'depth', 'runoff', 'Water running off the land, over the 6-hour forecast period that this time falls in.', { default: gfsSource([{ ...noaaField('WATR', 'surface', 'acc'), nextSix: 0 }]) });
add('canopy', F, 'Water on plants', 'depth', 'canopy', 'Rain and dew held on leaves.', { default: gfs('CNWAT', 'surface') });
add('veg', F, 'Vegetation cover', 'percent', 'vegetation', 'Share of the ground covered by green plants.', { default: gfs('VEG', 'surface') });
const E = 'sun';
add('solar', E, 'Sunlight at the ground', 'flux', 'solar', 'Incoming sunlight over the last hour, or 3 hours beyond 5 days ahead. Drives solar power.', { gfs: gfsLately('DSWRF', 'surface', notNegative) });
add('reflected', E, 'Sunlight reflected', 'flux', 'solar', 'Sunlight bounced back up by snow, sand and other bright ground.', { default: gfsLately('USWRF', 'surface', notNegative) });
add('lwdown', E, 'Heat from the sky', 'flux', 'longwave', 'Infrared heat coming down from clouds and air.', { default: gfsLately('DLWRF', 'surface') });
add('lwup', E, 'Heat from the ground', 'flux', 'longwave', 'Infrared heat rising from the surface.', { default: gfsLately('ULWRF', 'surface') });
add('olr', E, 'Heat escaping to space', 'flux', 'olr', 'Infrared heat leaving the top of the atmosphere. Low values mark tall clouds.', { default: gfsLately('ULWRF', 'top of atmosphere') });
add('net', E, 'Net energy at the ground', 'flux', 'netFlux', 'All sunlight and infrared in, minus all going out.', {
default: gfsSource([lately('DSWRF', 'surface'), lately('USWRF', 'surface'), lately('DLWRF', 'surface'), lately('ULWRF', 'surface')], (a, b, c, d) => a - b + c - d),
});
add('latent', E, 'Heat used to evaporate water', 'flux', 'netFlux', 'Latent heat flux. The energy behind evapotranspiration.', { default: gfsLately('LHTFL', 'surface') });
add('sensible', E, 'Heat warming the air', 'flux', 'netFlux', 'Sensible heat flux from the ground into the air.', { default: gfsLately('SHTFL', 'surface') });
add('groundheat', E, 'Heat going into the ground', 'flux', 'netFlux', 'Ground heat flux.', { default: gfsLately('GFLUX', 'surface') });
add('sunshine', E, 'Sunshine, last hour', { u: 'min', dp: 0 }, 'sunshine', 'Minutes of bright sunshine in the last hour. Beyond 5 days ahead, minutes per hour over the last 3 hours.', { default: gfsSource([{ ...noaaField('SUNSD', 'surface'), recent: 'total' }], (seconds) => Math.min(60, notNegative(seconds / 60))) });
add('albedo', E, 'Ground brightness (albedo)', 'percent', 'albedo', 'Share of sunlight the ground reflects, averaged over up to 6 hours. Only shown where the sun has been up.', { default: gfs('ALBDO', 'surface', 'ave') });
add('ozone', E, 'Ozone layer', { u: 'DU', dp: 0 }, 'ozone', 'Total ozone above this spot. Below 220 is an ozone hole.', { default: gfs('TOZNE', 'entire atmosphere (considered as a single layer)') });
add('pbl', E, 'Mixed layer height', 'height', 'pbl', 'How deep the air stirred up by the ground is. Pollution mixes through it.', { default: gfs('HPBL', 'surface') });
const A = 'air';
const gefs = (v, l, x, value) => fromProduct('gefs')([{ ...noaaField(v, l), x }], value);
add('aqi', A, 'Air quality index', 'aqi', 'aqi', 'US AQI estimated from forecast PM2.5 alone, so it can miss ozone and other pollution.', { default: gefs('PMTF', 'surface', 'aerosol=Total aerosol', aqiFromPm25) });
add('pm25', A, 'PM2.5', 'micrograms', 'pm25', 'Fine particles from smoke, dust and pollution that reach deep into the lungs.', { default: gefs('PMTF', 'surface', 'aerosol=Total aerosol') });
add('pm10', A, 'PM10', 'micrograms', 'pm10', 'Coarser particles such as dust and pollen.', { default: gefs('PMTC', 'surface', 'aerosol=Total aerosol') });
add('dustpm', A, 'Dust near the ground', 'micrograms', 'pm25', 'The dust part of PM2.5.', { default: gefs('PMTF', 'surface', 'aerosol=Dust dry') });
add('saltpm', A, 'Sea salt near the ground', 'micrograms', 'pm25', 'The sea salt part of PM2.5.', { default: gefs('PMTF', 'surface', 'aerosol=Sea salt dry') });
add('aod', A, 'Haze (aerosol optical depth)', { u: '', dp: 2 }, 'aod', 'How much smoke, dust and pollution dim the sun.', { default: gefs('AOTK', 'entire atmosphere', 'aerosol=Total aerosol') });
for (const [id, kind, name] of [['dustcol', 'Dust dry', 'Dust in the air column'], ['carbon', 'Black carbon dry', 'Soot in the air column'], ['organic', 'Particulate organic matter', 'Smoke particles in the air column'], ['sulfate', 'Sulphate dry', 'Sulfate in the air column']]) {
add(id, A, name, { u: 'mg/m²', dp: 1 }, 'column', `Total ${kind.replace(' dry', '').toLowerCase()} from the ground to the top of the air.`, { default: gefs('COLMD', 'entire atmosphere', `aerosol=${kind}`, (x) => x * 1e6) });
}
const O = 'ocean';
const wave = (v, l, value) => fromProduct('wave')([noaaField(v, l)], value);
const cfs = (v, l, value) => fromProduct('cfs')([noaaField(v, l)], value);
add('waveheight', O, 'Wave height', 'heightSmall', 'waves', 'Average height of the largest third of waves, including swell.', { default: wave('HTSGW', 'surface') });
add('waveperiod', O, 'Wave period', { u: 's', dp: 0 }, 'wavePeriod', 'Seconds between wave crests. Longer periods carry more energy.', { default: wave('PERPW', 'surface') });
add('wavedir', O, 'Wave direction', 'direction', 'direction', 'The direction the main waves are coming from.', { default: wave('DIRPW', 'surface') });
add('windwave', O, 'Wind wave height', 'heightSmall', 'waves', 'Waves raised by local wind.', { default: wave('WVHGT', 'surface') });
add('windwaveperiod', O, 'Wind wave period', { u: 's', dp: 0 }, 'wavePeriod', 'Seconds between wind-raised wave crests.', { default: wave('WVPER', 'surface') });
add('swell', O, 'Swell height', 'heightSmall', 'waves', 'Long waves from distant storms.', { default: wave('SWELL', '1 in sequence') });
add('swellperiod', O, 'Swell period', { u: 's', dp: 0 }, 'wavePeriod', 'Seconds between swell crests.', { default: wave('SWPER', '1 in sequence') });
add('swelldir', O, 'Swell direction', 'direction', 'direction', 'The direction the main swell is coming from.', { default: wave('SWDIR', '1 in sequence') });
add('sst', O, 'Sea surface temperature', 'temp', 'sst', 'Water temperature at the surface. Land and sea ice are left blank.', { default: gfsSource([noaaField('TMP', 'surface'), noaaField('LAND', 'surface')], (t, land) => (land > 0.5 || toC(t) < -2 ? NaN : toC(t))) });
add('seatemp', O, 'Sea temperature, 5 m down', 'temp', 'sst', 'Water temperature just under the surface, from NOAA\'s ocean model.', { default: cfs('POT', '5 m below sea level', toC) });
add('salinity', O, 'Salinity', { u: 'psu', dp: 1 }, 'salinity', 'How salty the water is, 5 m down.', { default: cfs('SALTY', '5 m below sea level', (x) => (x < 1 ? x * 1000 : x)) });
const currents = [ecmwfField('sve'), ecmwfField('svn')];
add('currentspeed', O, 'Ocean current speed', { u: 'm/s', dp: 2 }, 'current', 'How fast the water moves at the surface, from ECMWF. Turn on Ocean currents to see the flow.', { default: ifsSource(currents, hypot) });
add('seaheight', O, 'Sea surface height', { u: 'cm', dp: 0 }, 'seaHeight', 'How far the sea sits above or below level. Most of the pattern is permanent, held up by winds and currents. Warm eddies show up as bumps on it.', { default: cfs('SSHG', 'surface', (m) => m * 100) });
add('oceanheat', O, 'Ocean heat, top 300 m', { u: '×10⁹ J/m²', dp: 0 }, 'oceanHeat', 'Heat stored in the top 300 m, above that of water at 0°C. Hurricanes feed on it.', { default: cfs('OHC', '0-300 m ocean layer', (x) => x / 1e9 - 335) });
add('mixedlayer', O, 'Mixed layer depth', 'height', 'mixedLayer', 'How deep wind and waves stir the surface water.', { default: cfs('DBSS', 'bottom of ocean mixed layer') });
add('seaice', O, 'Sea ice cover', 'percent', 'seaIce', 'Share of the sea covered by ice.', { default: gfs('ICEC', 'surface', null, (x) => (x <= 0 ? NaN : x * 100)) });
add('icethick', O, 'Sea ice thickness', 'heightSmall', 'iceThick', 'Average thickness of the ice.', { default: gfs('ICETK', 'surface', null, (x) => (x <= 0 ? NaN : x)) });
const flows = [];
const flow = (id, name, sources) => flows.push({ id, name, vector: true, sources });
flow('flow10', '10 m', { gfs: gfsSource([noaaField('UGRD', '10 m above ground'), noaaField('VGRD', '10 m above ground')]), ecmwf: ifsSource([ecmwfField('10u'), ecmwfField('10v')]), aifs: aifsSource([ecmwfField('10u'), ecmwfField('10v')]) });
flow('flow100', '100 m', { gfs: gfsSource([noaaField('UGRD', '100 m above ground'), noaaField('VGRD', '100 m above ground')]), ecmwf: ifsSource([ecmwfField('100u'), ecmwfField('100v')]), aifs: aifsSource([ecmwfField('100u'), ecmwfField('100v')]) });
for (const mb of [925, 850, 700, 600, 500, 300]) {
flow(`flow${mb}`, `${mb} hPa`, { gfs: gfsSource([noaaField('UGRD', `${mb} mb`), noaaField('VGRD', `${mb} mb`)]), ecmwf: ifsSource([ecmwfField('u', mb), ecmwfField('v', mb)]), aifs: aifsSource([ecmwfField('u', mb), ecmwfField('v', mb)]) });
}
flow('currents', 'Ocean currents', { default: ifsSource(currents) });
const FLOW_LEVELS = flows.filter((entry) => entry.id !== 'currents').map(({ id, name }) => ({ id, name }));
const byId = new Map([...FIELDS, ...flows].map((entry) => [entry.id, entry]));
const fieldById = (id) => {
const entry = byId.get(id);
if (!entry) throw new Error(`Unknown field ${id}`);
return entry;
};
const sourceFor = (entry, model) => entry.sources[model] ?? entry.sources.default ?? entry.sources.gfs;
const usesFallback = (entry, model) => !entry.sources[model] && !entry.sources.default && model !== 'gfs';
return { saturationVaporPressure, referenceEvapotranspiration, aqiFromPm25, wetBulb, FIELDS, FLOW_LEVELS, fieldById, sourceFor, usesFallback };
})();
const $catalog_imagery = (() => {
const IMAGERY = [];
const LAND_ONLY = [[-60, -180], [85, 180]];
const nasa = (id, group, name, about, level, { ext = 'png', legend = null, timeless = false, bounds } = {}) => {
const throughTheDay = /_(ABI|AHI)_|_30min$/.test(id);
IMAGERY.push({ kind: 'gibs', id: `nasa-${id}`, layer: id, group, name, about, level, ext, legend, timeless, throughTheDay, bounds, source: 'NASA GIBS' });
};
const noaa = (id, group, name, about, service, show, { image = false, minZoom = 0, clearWhite = false } = {}) => {
IMAGERY.push({ kind: 'arcgis', id, group, name, about, service, show, image, minZoom, clearWhite, source: 'NOAA/NWS' });
};
const nowcoastWms = (id, group, name, about, service, layer, stale) => {
IMAGERY.push({ kind: 'wms', id, group, name, about, service, layer, stale, source: 'NOAA nowCOAST' });
};
const radarProduct = (id, group, name, about, suffix) => {
IMAGERY.push({ kind: 'radarProduct', id, group, name, about, suffix, source: 'NOAA/NWS' });
};
const V = 'views';
nowcoastWms('sat-visible', V, 'Visible satellite (North America)', 'Sunlit cloud as a camera would see it. Black at night. Updates about every 5 minutes.', 'observations/satellite', 'goes_visible_imagery', 40);
nowcoastWms('sat-shortwave', V, 'Shortwave infrared (North America)', 'Picks out fog and low cloud at night, and hot spots from fires.', 'observations/satellite', 'goes_shortwave_imagery', 40);
nowcoastWms('sat-vapor', V, 'Water vapor satellite (North America)', 'Moisture in the upper air, including where there is no cloud.', 'observations/satellite', 'goes_water_vapor_imagery', 40);
nowcoastWms('sat-snowice', V, 'Snow and ice satellite (North America)', 'Tells snow and ice apart from cloud.', 'observations/satellite', 'goes_snow_ice_imagery', 40);
nowcoastWms('sat-vapor-world', V, 'Water vapor satellite (world)', 'Worldwide moisture picture, updated hourly.', 'observations/satellite', 'global_water_vapor_imagery_mosaic', 360);
nowcoastWms('sat-visible-world', V, 'Visible satellite (world)', 'Worldwide cloud in visible light, updated hourly. Dark where it is night.', 'observations/satellite', 'global_visible_imagery_mosaic', 360);
nasa('GOES-East_ABI_GeoColor', V, 'True color, Americas (GOES East)', 'Color image of the eastern Americas and Atlantic, updated through the day.', 7);
nasa('GOES-West_ABI_GeoColor', V, 'True color, Pacific (GOES West)', 'Color image of the western Americas and Pacific, updated through the day.', 7);
nasa('MODIS_Aqua_CorrectedReflectance_TrueColor', V, 'True color, world (Aqua)', 'A photo-like view of Earth from the last full day. Thin gaps between orbits are normal.', 9, { ext: 'jpg' });
nasa('VIIRS_NOAA20_CorrectedReflectance_TrueColor', V, 'True color, world (NOAA-20)', 'A sharper daily photo-like view.', 9, { ext: 'jpg' });
nasa('VIIRS_NOAA21_CorrectedReflectance_TrueColor', V, 'True color, world (NOAA-21)', 'The same daily view from a sister satellite of NOAA-20, taken at a slightly different time.', 9, { ext: 'jpg' });
nasa('VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance', V, 'Earth at night', 'City lights, fires and moonlit cloud from a recent night.', 8, { legend: 'VIIRS_DayNightBand_At_Sensor_Radiance_H.svg' });
nasa('GOES-East_ABI_Air_Mass', V, 'Air masses, Americas', 'False color showing warm, cold and dry air. Red marks dry air sinking from high up.', 6);
nasa('GOES-West_ABI_Air_Mass', V, 'Air masses, Pacific', 'False color showing warm, cold and dry air.', 6);
nasa('Himawari_AHI_Air_Mass', V, 'Air masses, Asia and Australia', 'False color showing warm, cold and dry air, from Himawari.', 6);
nasa('GOES-East_ABI_Dust', V, 'Dust, Americas', 'False color that makes airborne dust stand out in pink.', 7);
nasa('GOES-West_ABI_Dust', V, 'Dust, Pacific', 'False color that makes airborne dust stand out in pink.', 7);
nasa('GOES-East_ABI_FireTemp', V, 'Fire temperature, Americas', 'False color that shows active fires as bright spots.', 7);
nasa('GOES-West_ABI_FireTemp', V, 'Fire temperature, Pacific', 'False color that shows active fires as bright spots.', 7);
const T = 'temperature';
nasa('MODIS_Aqua_Land_Surface_Temp_Day', T, 'Land surface temperature, day (NASA)', 'How hot the ground measured from orbit. Cloud leaves gaps.', 7, { legend: 'MODIS_Land_Surface_Temp_H.svg' });
nasa('MODIS_Aqua_Land_Surface_Temp_Night', T, 'Land surface temperature, night (NASA)', 'How cool the ground measured from orbit at night.', 7, { legend: 'MODIS_Land_Surface_Temp_H.svg' });
nasa('AIRS_L2_Surface_Air_Temperature_Day', T, 'Surface air temperature (NASA AIRS)', 'Air temperature measured by satellite rather than a model.', 6, { legend: 'AIRS_Temperature_H.svg' });
const R = 'rain';
nasa('IMERG_Precipitation_Rate_30min', R, 'Observed rain, world (NASA IMERG)', 'Rain measured by a fleet of satellites, averaged over 30 minutes. A few hours behind.', 6, { legend: 'GPM_Precipitation_Rate_H.svg' });
nasa('IMERG_Precipitation_Rate', R, 'Observed rain, daily (NASA IMERG)', 'A longer-delay, more careful version of the same rain estimate.', 6, { legend: 'GPM_Precipitation_Rate_H.svg' });
nasa('MODIS_Aqua_NDSI_Snow_Cover', R, 'Snow on the ground (NASA)', 'Where satellites saw snow on the last full day. Cloud leaves gaps.', 8, { legend: 'MODIS_NDSI_Snow_Cover_H.svg' });
nasa('SMAP_L4_Snow_Mass', R, 'Snow mass (NASA SMAP)', 'Water held in snow, from a satellite-guided model.', 6, { legend: 'SMAP_Snow_Mass_H.svg' });
radarProduct('radar-type', R, 'Rain or snow on radar (US)', 'What radar sees falling right now: rain, snow, hail or a mix.', 'pcpn_typ');
radarProduct('radar-composite', R, 'Composite radar (US)', 'The strongest echo at any height, which can catch storms the base scan misses.', 'cref_qcd');
radarProduct('radar-tops', R, 'Storm tops on radar (US)', 'How high storm echoes reach. Taller usually means stronger.', 'neet_v18');
for (const [id, name, layer] of [['1', 'last hour', 8], ['6', 'last 6 hours', 20], ['24', 'last 24 hours', 28], ['72', 'last 3 days', 40]]) {
noaa(`qpe-${id}`, R, `Observed rain, ${name} (US)`, `Rain measured by radar and gauges over the ${name}. Gray means a region hasn't reported yet.`, 'raster/rest/services/obs/rfc_qpe/MapServer', [layer]);
}
noaa('precip-anomaly', R, 'Rain vs normal, next week (world)', 'Forecast rain compared with what is normal for the time of year.', 'raster/rest/services/climate/cpc_gfs_precip_anom/MapServer', [3], { clearWhite: true });
const C = 'clouds';
nasa('MODIS_Aqua_Cloud_Fraction_Day', C, 'Cloud fraction (NASA)', 'Cloud cover measured from orbit, by day.', 6, { legend: 'MODIS_Cloud_Fraction_H.svg' });
nasa('MODIS_Aqua_Cloud_Top_Height_Day', C, 'Cloud top height (NASA)', 'How high cloud tops reach, measured from orbit.', 6, { legend: 'MODIS_VIIRS_Cloud_Top_Height_H.svg' });
nasa('MODIS_Aqua_Cloud_Top_Temp_Day', C, 'Cloud top temperature (NASA)', 'How cold cloud tops are, measured from orbit.', 6, { legend: 'MODIS_Cloud_Top_Temp_H.svg' });
const H = 'humidity';
nasa('AIRS_L2_Surface_Relative_Humidity_Day', H, 'Surface humidity (NASA AIRS)', 'Relative humidity measured by satellite rather than a model.', 6, { legend: 'AIRS_RelativeHumidity_H.svg' });
nasa('MODIS_Aqua_Water_Vapor_5km_Day', H, 'Water vapor (NASA)', 'Water vapor in the air column, measured from orbit.', 6, { legend: 'MODIS_Water_Vapor_H.svg' });
const F = 'farming';
nasa('SMAP_L4_Analyzed_Surface_Soil_Moisture', F, 'Surface soil moisture (NASA SMAP)', 'Top 5 cm, from a satellite that senses soil water directly, a few days behind.', 6, { legend: 'SMAP_Analyzed_Soil_Moisture_H.svg' });
nasa('SMAP_L4_Analyzed_Root_Zone_Soil_Moisture', F, 'Root zone soil moisture (NASA SMAP)', 'Top 1 m, where most crop roots are.', 6, { legend: 'SMAP_Analyzed_Soil_Moisture_H.svg' });
nasa('SMAP_L3_Passive_Day_Soil_Moisture', F, 'Measured soil moisture (NASA SMAP)', 'Direct satellite measurement with no model, so orbit gaps show.', 6, { legend: 'SMAP_Soil_Moisture_H.svg' });
nasa('SMAP_L4_Soil_Temperature_Layer_1', F, 'Surface soil temperature (NASA SMAP)', 'Soil temperature from a satellite-guided model.', 6, { legend: 'SMAP_Soil_Temperature_Layer_H.svg' });
nasa('SMAP_L3_Passive_Day_Freeze_Thaw', F, 'Frozen or thawed ground (NASA SMAP)', 'Whether the ground surface is frozen.', 6, { legend: 'SMAP_Freeze_Thaw_H.svg' });
nasa('MERRA2_Evaporation_Land_Monthly', F, 'Evapotranspiration, monthly (NASA)', 'Average water lost from land last month, from NASA\'s MERRA-2 reanalysis.', 6, { legend: 'MERRA2_Evaporation_Land_Monthly_H.svg' });
nasa('MERRA2_Soil_Water_Root_Zone_Monthly', F, 'Root zone water, monthly (NASA)', 'Average root zone water last month, from NASA\'s MERRA-2 reanalysis.', 6, { legend: 'MERRA2_Soil_Water_Root_Zone_Monthly_H.svg' });
nasa('GLDAS_Underground_Soil_Moisture_Monthly', F, 'Soil moisture, monthly (NASA GLDAS)', 'Average topsoil moisture from NASA\'s global land model.', 6, { legend: 'GLDAS_Underground_Soil_Moisture_Monthly_H.svg' });
nasa('VIIRS_NOAA20_L3_NDVI_16Day', F, 'Greenness (NDVI)', 'How green and healthy plants look from orbit, over 16 days.', 8, { legend: 'MODIS_L3_NDVI_H.svg' });
nasa('MODIS_Aqua_L3_EVI_16Day', F, 'Vegetation index (EVI)', 'A second greenness measure that works better in dense forest.', 9, { legend: 'MODIS_L3_EVI_H.svg' });
nasa('VIIRS_NOAA20_L4_LAI_8Day', F, 'Leaf area index', 'Leaf area per unit of ground, over 8 days.', 8, { bounds: LAND_ONLY, legend: 'MODIS_Leaf_Area_Index_H.svg' });
nasa('VIIRS_NOAA20_L4_FPAR_8Day', F, 'Sunlight used by plants (FPAR)', 'Share of usable sunlight plants absorb, over 8 days.', 8, { bounds: LAND_ONLY, legend: 'MODIS_FPAR_H.svg' });
nasa('VIIRS_Combined_Flood_2-Day', F, 'Floods from orbit (NASA)', 'Unusual surface water seen over two days. Gray means too little clear view, and cloud shadows can cause false marks.', 9, { legend: 'MODIS_Flood_H.svg' });
noaa('nwm-soil', F, 'Soil moisture, 1 km (US)', 'National Water Model near-surface soil saturation.', 'raster/rest/services/obs/NWM_Land_Analysis/MapServer', [3, 7, 11, 15], { minZoom: 4 });
noaa('snow-depth-us', F, 'Snow depth analysis (US)', 'NOAA NOHRSC snow depth.', 'raster/rest/services/snow/NOHRSC_Snow_Analysis/MapServer', [3], { minZoom: 4 });
noaa('snow-water-us', F, 'Snow water analysis (US)', 'NOAA NOHRSC water held in snow.', 'raster/rest/services/snow/NOHRSC_Snow_Analysis/MapServer', [7], { minZoom: 4 });
const E = 'sun';
nasa('OMI_UV_Index', E, 'UV index (NASA OMI)', 'Sunburn strength at local noon, measured from orbit.', 6, { legend: 'OMI_UV_Index_H.svg' });
nasa('MODIS_Combined_L3_White_Sky_Albedo_Daily', E, 'Ground brightness (NASA)', 'How much sunlight the land reflects, measured from orbit.', 8, { legend: 'MODIS_Combined_Albedo_Daily_H.svg' });
const A = 'air';
nasa('OMI_Nitrogen_Dioxide_Tropo_Column', A, 'Nitrogen dioxide, world (NASA OMI)', 'NO2 from traffic, power plants and industry, measured from orbit, a few days behind.', 6, { legend: 'OMI_Nitrogen_Dioxide_Tropo_Column_H.svg' });
nasa('OMI_SO2_Planetary_Boundary_Layer', A, 'Sulfur dioxide (NASA OMI)', 'SO2 near the ground from volcanoes and power plants.', 6, { legend: 'OMI_SO2_Planetary_Boundary_Layer_H.svg' });
nasa('AIRS_L2_Carbon_Monoxide_500hPa_Volume_Mixing_Ratio_Day', A, 'Carbon monoxide (NASA AIRS)', 'CO in the mid-atmosphere, from fires and fuel burning.', 6, { legend: 'AIRS_Carbon_Monoxide_Volume_Mixing_Ratio_H.svg' });
nasa('MODIS_Combined_Value_Added_AOD', A, 'Haze measured from orbit (NASA)', 'Aerosol optical depth combined from two satellites.', 6, { legend: 'MODIS_Combined_Value_Added_AOD_H.svg' });
nasa('OMPS_NOAA21_NadirMapper_AerosolIndex_380', A, 'Smoke and dust index (NASA OMPS)', 'Highlights smoke and dust plumes, even over cloud.', 6, { legend: 'OMPS_Aerosol_Index_H.svg' });
nasa('MERRA2_Dust_Surface_Mass_Concentration_PM25_Monthly', A, 'Dust PM2.5, monthly (NASA)', 'Average dust near the ground last month, from NASA\'s MERRA-2 reanalysis.', 6, { legend: 'MERRA2_Dust_Surface_Mass_Concentration_PM25_Monthly_H.svg' });
for (const [id, name, service, about] of [
['us-ozone', 'Ozone forecast (US)', 'ndgd_ozone_1hr_avg_time_bc', 'NOAA air quality model, 1-hour average ground-level ozone.'],
['us-pm25', 'PM2.5 forecast (US)', 'ndgd_apm25_hr01_bc', 'NOAA air quality model, hourly fine particles.'],
['us-smoke', 'Smoke forecast (US)', 'ndgd_smoke_sfc_1hr_avg_time', 'NOAA smoke model, near the ground.'],
['us-dust', 'Dust forecast (US)', 'ndgd_dust_sfc_time', 'NOAA dust model, near the ground.'],
]) {
noaa(id, A, name, about, `raster/rest/services/air_quality/${service}/ImageServer`, null, { image: true });
}
const O = 'ocean';
nasa('GHRSST_L4_MUR_Sea_Surface_Temperature', O, 'Sea surface temperature, 1 km (NASA MUR)', 'High-resolution blend of satellites and buoys, a day behind.', 7, { legend: 'GHRSST_Sea_Surface_Temperature_H.svg' });
nasa('GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies', O, 'Sea temperature vs normal (NASA)', 'How much warmer or cooler the sea is than normal.', 7, { legend: 'GHRSST_Sea_Surface_Temperature_Anomalies_H.svg' });
nasa('SMAP_L3_Sea_Surface_Salinity_CAP_Monthly', O, 'Salinity, monthly (NASA SMAP)', 'Sea surface saltiness measured from orbit.', 6, { legend: 'SMAP_Sea_Surface_Salinity_H.svg' });
nasa('GHRSST_L4_MUR_Sea_Ice_Concentration', O, 'Sea ice, measured (NASA)', 'Ice cover measured from orbit, a day behind.', 7, { legend: 'GHRSST_Sea_Ice_Concentration_H.svg' });
nasa('MODIS_Aqua_L2_Chlorophyll_A', O, 'Chlorophyll (NASA)', 'Green ocean plants. Blooms show up here.', 7, { legend: 'MODIS_Chlorophyll_H.svg' });
const U = 'us';
const OUTLOOKS = 'vector/rest/services/outlooks';
for (const [day, layer] of [[1, 1], [2, 9], [3, 17]]) {
noaa(`spc-day${day}`, U, `Severe storm outlook, day ${day}`, 'Storm Prediction Center risk categories, from marginal to high.', `${OUTLOOKS}/SPC_wx_outlks/MapServer`, [layer]);
}
noaa('spc-tornado', U, 'Tornado risk, today', 'Storm Prediction Center chance of a tornado nearby.', `${OUTLOOKS}/SPC_wx_outlks/MapServer`, [3]);
noaa('spc-hail', U, 'Large hail risk, today', 'Storm Prediction Center chance of large hail nearby.', `${OUTLOOKS}/SPC_wx_outlks/MapServer`, [5]);
noaa('spc-wind', U, 'Damaging wind risk, today', 'Storm Prediction Center chance of damaging wind nearby.', `${OUTLOOKS}/SPC_wx_outlks/MapServer`, [7]);
noaa('fire-day1', U, 'Fire weather outlook, today', 'Storm Prediction Center critical fire weather areas.', 'vector/rest/services/fire_weather/SPC_firewx/MapServer', [1]);
noaa('fire-day2', U, 'Fire weather outlook, tomorrow', 'Storm Prediction Center critical fire weather areas.', 'vector/rest/services/fire_weather/SPC_firewx/MapServer', [4]);
noaa('qpf-day1', U, 'Official rain forecast, day 1', 'Weather Prediction Center rain totals.', 'vector/rest/services/precip/wpc_qpf/MapServer', [1]);
noaa('qpf-3day', U, 'Official rain forecast, 3 days', 'Weather Prediction Center rain totals.', 'vector/rest/services/precip/wpc_qpf/MapServer', [9]);
noaa('qpf-7day', U, 'Official rain forecast, 7 days', 'Weather Prediction Center rain totals.', 'vector/rest/services/precip/wpc_qpf/MapServer', [11]);
noaa('excessive-rain', U, 'Flash flood rain risk, today', 'Weather Prediction Center excessive rainfall outlook.', 'vector/rest/services/hazards/wpc_precip_hazards/MapServer', [0]);
noaa('excessive-rain-2', U, 'Flash flood rain risk, tomorrow', 'Weather Prediction Center excessive rainfall outlook.', 'vector/rest/services/hazards/wpc_precip_hazards/MapServer', [1]);
noaa('winter-impact', U, 'Winter storm impact, today', 'Weather Prediction Center winter storm severity index.', `${OUTLOOKS}/wpc_wssi/MapServer`, [1]);
noaa('winter-impact-3', U, 'Winter storm impact, 3 days', 'Weather Prediction Center winter storm severity index.', `${OUTLOOKS}/wpc_wssi/MapServer`, [4]);
noaa('snow-4in', U, 'Chance of 4 inches of snow, today', 'Weather Prediction Center probability.', 'vector/rest/services/precip/wpc_prob_winter_precip/MapServer', [1]);
noaa('temp-6-10', U, 'Temperature outlook, 6 to 10 days', 'Climate Prediction Center odds of warmer or cooler than normal.', `${OUTLOOKS}/cpc_6_10_day_outlk/MapServer`, [0]);
noaa('rain-6-10', U, 'Rain outlook, 6 to 10 days', 'Climate Prediction Center odds of wetter or drier than normal.', `${OUTLOOKS}/cpc_6_10_day_outlk/MapServer`, [1]);
noaa('temp-8-14', U, 'Temperature outlook, 8 to 14 days', 'Climate Prediction Center odds of warmer or cooler than normal.', `${OUTLOOKS}/cpc_8_14_day_outlk/MapServer`, [0]);
noaa('rain-8-14', U, 'Rain outlook, 8 to 14 days', 'Climate Prediction Center odds of wetter or drier than normal.', `${OUTLOOKS}/cpc_8_14_day_outlk/MapServer`, [1]);
noaa('temp-month', U, 'Temperature outlook, next month', 'Climate Prediction Center monthly outlook.', `${OUTLOOKS}/cpc_mthly_temp_outlk/MapServer`, null);
noaa('rain-month', U, 'Rain outlook, next month', 'Climate Prediction Center monthly outlook.', `${OUTLOOKS}/cpc_mthly_precip_outlk/MapServer`, null);
noaa('temp-season', U, 'Temperature outlook, next season', 'Climate Prediction Center seasonal outlook.', `${OUTLOOKS}/cpc_sea_temp_outlk/MapServer`, null);
noaa('rain-season', U, 'Rain outlook, next season', 'Climate Prediction Center seasonal outlook.', `${OUTLOOKS}/cpc_sea_precip_outlk/MapServer`, null);
noaa('drought-month', U, 'Drought outlook, next month', 'Climate Prediction Center monthly drought outlook.', `${OUTLOOKS}/cpc_drought_outlk/MapServer`, [1]);
noaa('drought-season', U, 'Drought outlook, next season', 'Climate Prediction Center seasonal drought outlook.', `${OUTLOOKS}/cpc_drought_outlk/MapServer`, [4]);
noaa('hazards-temp', U, 'Heat and cold hazards, 3 to 7 days', 'Climate Prediction Center weather hazards outlook.', 'vector/rest/services/hazards/cpc_weather_hazards/MapServer', [1]);
noaa('hazards-rain', U, 'Heavy rain and snow hazards, 3 to 7 days', 'Climate Prediction Center weather hazards outlook.', 'vector/rest/services/hazards/cpc_weather_hazards/MapServer', [4]);
noaa('river-flood', U, 'River flood outlook', 'Areas with significant river flooding expected in the next 5 days.', `${OUTLOOKS}/sig_riv_fld_outlk/MapServer`, [0], { minZoom: 4 });
noaa('streamflow', U, 'Streamflow now', 'National Water Model flow in streams. Zoom in for smaller rivers.', 'vector/rest/services/obs/NWM_Stream_Analysis/MapServer', [1, 2, 3, 4, 5]);
noaa('flood-guidance', U, 'Rain needed to flood, 1 hour', 'River Forecast Center flash flood guidance. Low numbers flood easily.', 'raster/rest/services/precip/rfc_gridded_ffg/MapServer', [3]);
noaa('storm-reports', U, 'Storm reports, last 24 hours', 'Tornado, hail and wind damage reported to the National Weather Service.', 'vector/rest/services/obs/nws_local_storm_reports/MapServer', [0]);
noaa('forecast-chart', U, 'National forecast chart, today', 'Weather Prediction Center fronts, rain and snow areas, and highs and lows.', `${OUTLOOKS}/natl_fcst_wx_chart/MapServer`, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
const L = 'land';
nasa('BlueMarble_ShadedRelief_Bathymetry', L, 'Blue Marble', 'NASA\'s cloud-free Earth, with mountains and sea floor.', 8, { ext: 'jpg' });
nasa('SRTM_Color_Index', L, 'Elevation', 'Height of the land, from a space shuttle radar survey.', 12, { legend: 'SRTM_Color_Index_H.svg', timeless: true });
nasa('GPW_Population_Density_2020', L, 'Population density', 'Where people live, from NASA SEDAC (2020).', 7, { legend: 'GPW_Population_Density_2020_H.svg', timeless: true });
return { IMAGERY };
})();
const $grid_math = (() => {
function northUp(field) {
if (!(field.scan & 0x40)) return field;
const { nx, ny, values } = field;
const flipped = new Float32Array(values.length);
for (let j = 0; j < ny; j++) flipped.set(values.subarray(j * nx, (j + 1) * nx), (ny - 1 - j) * nx);
return { ...field, values: flipped, la1: field.la1 + (ny - 1) * field.dy, scan: field.scan & ~0x40 };
}
function thinGrid(field, step) {
if (step === 1) return field;
const nx = Math.floor(field.nx / step);
const ny = Math.floor((field.ny - 1) / step) + 1;
const values = new Float32Array(nx * ny);
for (let j = 0; j < ny; j++) {
for (let i = 0; i < nx; i++) values[j * nx + i] = field.values[j * step * field.nx + i * step];
}
return { ...field, nx, ny, dx: field.dx * step, dy: field.dy * step, values };
}
const isGlobal = (grid) => grid.nx * grid.dx >= 359.9;
function sampleGrid(grid, values, lat, lng) {
const j = (grid.la1 - lat) / grid.dy;
if (j < 0 || j > grid.ny - 1) return NaN;
const offset = ((lng - grid.lo1) % 360 + 360) % 360;
const i = offset / grid.dx;
const global = isGlobal(grid);
if (!global && i > grid.nx - 1) return NaN;
const i0 = Math.floor(i);
const i1 = global ? (i0 + 1) % grid.nx : Math.min(i0 + 1, grid.nx - 1);
const j0 = Math.floor(j);
const j1 = Math.min(j0 + 1, grid.ny - 1);
const fi = i - i0;
const fj = j - j0;
const a = values[j0 * grid.nx + (i0 % grid.nx)];
const b = values[j0 * grid.nx + i1];
const c = values[j1 * grid.nx + (i0 % grid.nx)];
const d = values[j1 * grid.nx + i1];
const wa = (1 - fi) * (1 - fj);
const wb = fi * (1 - fj);
const wc = (1 - fi) * fj;
const wd = fi * fj;
if (a === a && b === b && c === c && d === d) return a * wa + b * wb + c * wc + d * wd;
let sum = 0;
let weight = 0;
if (a === a) { sum += a * wa; weight += wa; }
if (b === b) { sum += b * wb; weight += wb; }
if (c === c) { sum += c * wc; weight += wc; }
if (d === d) { sum += d * wd; weight += wd; }
return weight > 0.5 ? sum / weight : NaN;
}
function sampleNearest(grid, values, lat, lng) {
const j = Math.round((grid.la1 - lat) / grid.dy);
if (!(j >= 0 && j < grid.ny)) return NaN;
const i = Math.round((((lng - grid.lo1) % 360 + 360) % 360) / grid.dx);
if (i >= grid.nx && !isGlobal(grid)) return NaN;
return values[j * grid.nx + (i % grid.nx)];
}
const arrows = new WeakMap();
function sampleDirection(grid, values, lat, lng) {
let parts = arrows.get(values);
if (!parts) {
parts = { sin: values.map((x) => Math.sin((x * Math.PI) / 180)), cos: values.map((x) => Math.cos((x * Math.PI) / 180)) };
arrows.set(values, parts);
}
const east = sampleGrid(grid, parts.sin, lat, lng);
const north = sampleGrid(grid, parts.cos, lat, lng);
return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
}
function sinceBefore(kind, values, before, a, b) {
const grow = kind === 'average' ? b : 1;
const shrink = kind === 'average' ? a : 1;
const out = new Float32Array(values.length);
for (let i = 0; i < out.length; i++) out[i] = (values[i] * grow - (before ? before[i] * shrink : 0)) / (b - a);
return out;
}
const fromDegrees = (u, v) => ((Math.atan2(-u, -v) * 180) / Math.PI + 360) % 360;
return { northUp, thinGrid, isGlobal, sampleGrid, sampleNearest, sampleDirection, sinceBefore, fromDegrees };
})();
const $field_paint = (() => {
const { sampleDirection, sampleGrid, sampleNearest } = $grid_math;
function samplerFor({ categories, unit }) {
if (categories) return sampleNearest;
return unit === 'direction' ? sampleDirection : sampleGrid;
}
const MERCATOR_LIMIT = Math.PI;
function tileLatitudes(y, z, size) {
const lats = new Float64Array(size);
const world = 2 ** z;
for (let row = 0; row < size; row++) {
const fraction = (y + (row + 0.5) / size) / world;
lats[row] = (Math.atan(Math.sinh(MERCATOR_LIMIT * (1 - 2 * fraction))) * 180) / Math.PI;
}
return lats;
}
function tileLongitudes(x, z, size) {
const lngs = new Float64Array(size);
const world = 2 ** z;
for (let column = 0; column < size; column++) lngs[column] = ((x + (column + 0.5) / size) / world) * 360 - 180;
return lngs;
}
function paintTile(rgba, size, { x, y, z }, grid, values, lookup, sample = sampleGrid) {
const lats = tileLatitudes(y, z, size);
const lngs = tileLongitudes(x, z, size);
const { min, max, scale, rgba: table } = lookup;
const last = lookup.size - 1;
let out = 0;
for (let row = 0; row < size; row++) {
const lat = lats[row];
for (let column = 0; column < size; column++, out += 4) {
const value = sample(grid, values, lat, lngs[column]);
if (value !== value) continue;
const clamped = value < min ? min : value > max ? max : value;
const slot = Math.round((clamped - min) * scale);
const at = (slot > last ? last : slot) * 4;
rgba[out] = table[at];
rgba[out + 1] = table[at + 1];
rgba[out + 2] = table[at + 2];
rgba[out + 3] = table[at + 3];
}
}
}
return { samplerFor, tileLatitudes, tileLongitudes, paintTile };
})();
const $flat_tiles = (() => {
const { paintTile } = $field_paint;
const TILE_RETRY_MS = 1500;
let made = null;
function flatTiles() {
made ??= makeTiles();
return made;
}
function makeTiles() {
const ArcgisTiles = L.TileLayer.extend({
initialize(baseUrl, options) {
L.TileLayer.prototype.initialize.call(this, baseUrl, options);
this.baseUrl = baseUrl;
},
getTileUrl(coords) {
const bounds = this._tileCoordsToBounds(coords);
const crs = L.CRS.EPSG3857;
const sw = crs.project(bounds.getSouthWest());
const ne = crs.project(bounds.getNorthEast());
const size = this.getTileSize();
const params = new URLSearchParams({
bbox: `${sw.x},${sw.y},${ne.x},${ne.y}`,
bboxSR: '3857',
imageSR: '3857',
size: `${size.x},${size.y}`,
format: this.options.image ? 'png' : 'png32',
transparent: 'true',
f: 'image',
});
if (this.options.show) params.set('layers', `show:${this.options.show.join(',')}`);
return `${this.baseUrl}${this.options.image ? '/exportImage' : '/export'}?${params}`;
},
});
const WHITE = 245;
const ClearWhiteTiles = ArcgisTiles.extend({
createTile(coords, done) {
const canvas = document.createElement('canvas');
const size = this.getTileSize();
canvas.width = size.x;
canvas.height = size.y;
const image = new Image();
image.crossOrigin = 'anonymous';
image.onload = () => {
const context = canvas.getContext('2d', { willReadFrequently: true });
context.drawImage(image, 0, 0);
const pixels = context.getImageData(0, 0, size.x, size.y);
const { data } = pixels;
for (let i = 0; i < data.length; i += 4) {
if (data[i] > WHITE && data[i + 1] > WHITE && data[i + 2] > WHITE) data[i + 3] = 0;
}
context.putImageData(pixels, 0, 0);
done(null, canvas);
};
const load = () => { image.src = this.getTileUrl(coords); };
let retried = false;
image.onerror = (error) => {
if (retried) {
done(error, canvas);
} else {
retried = true;
setTimeout(load, TILE_RETRY_MS);
}
};
load();
return canvas;
},
});
const PaintedLayer = L.GridLayer.extend({
initialize(grid, lookup, sample, options) {
L.GridLayer.prototype.initialize.call(this, options);
Object.assign(this, { grid, lookup, sample });
},
createTile(coords) {
const size = coords.z >= 6 ? 128 : 256;
const tile = L.DomUtil.create('canvas', 'leaflet-tile');
tile.width = size;
tile.height = size;
const context = tile.getContext('2d');
const image = context.createImageData(size, size);
paintTile(image.data, size, coords, this.grid, this.grid.values, this.lookup, this.sample);
context.putImageData(image, 0, 0);
return tile;
},
});
return { ArcgisTiles, ClearWhiteTiles, PaintedLayer };
}
return { flatTiles };
})();
const $stopgaps = (() => {
const { sourceFor } = $catalog_fields;
const { hasSmallFiles } = $sources;
const COARSEST = 4;
const PATIENCE_MS = 3_500;
const NEAR_MS = 60 * 60_000;
function stopgapsFor(entry, model, time, thin, { standInThin = thin, showing = null } = {}) {
const { product } = sourceFor(entry, model);
if (showing?.product === product && Math.abs(showing.validTime - time) <= NEAR_MS) return [];
const stopgaps = [];
if (thin < COARSEST && hasSmallFiles(product, COARSEST)) {
stopgaps.push({ model, thin: COARSEST, note: 'Loading the detail', problem: "Can't load the detail. Retrying." });
}
if (model === 'gfs' && entry.sources.ecmwf) {
stopgaps.push({ model: 'ecmwf', thin: standInThin, afterMs: PATIENCE_MS, note: 'From ECMWF while NOAA is slow', problem: "NOAA isn't answering, so this is from ECMWF. Retrying." });
}
return stopgaps;
}
return { stopgapsFor };
})();
const $field_layer = (() => {
const { usesFallback } = $catalog_fields;
const { samplerFor } = $field_paint;
const { flatTiles } = $flat_tiles;
const { LatestLoad } = $jobs;
const { buildLookup } = $palettes;
const { repeatWhileVisible } = $schedule;
const { loadProblem } = $status;
const { stopgapsFor } = $stopgaps;
const CHECK_MS = 15 * 60_000;
const RETRY_MS = 3 * 60_000;
const CANT_REACH = "Can't load this layer. Retrying.";
class FieldLayer {
constructor(map, service, entry, { getModel, getTime, onStatus, pane, opacity, attribution }) {
Object.assign(this, { map, service, entry, getModel, getTime, onStatus, pane, attribution });
this.opacity = opacity;
this.lookup = buildLookup(entry.ramp);
this.sample = samplerFor(entry);
this.loads = new LatestLoad(service);
this.layer = null;
this.result = null;
this.active = false;
}
get label() {
return this.result ? `${this.result.product}` : '';
}
start() {
this.active = true;
this.map.attributionControl.addAttribution(this.attribution);
this.onStatus({ state: 'loading' });
this.stopLoop = repeatWhileVisible(() => this.refresh(), { intervalMs: CHECK_MS, retryMs: RETRY_MS });
}
stop() {
this.active = false;
this.loads.cancel();
this.stopLoop?.();
this.map.attributionControl.removeAttribution(this.attribution);
if (this.layer) this.map.removeLayer(this.layer);
this.layer = null;
this.result = null;
this.stopgap = null;
}
update() {
if (!this.active) return;
this.refresh().catch(() => {});
}
prefetch(time, signal) {
return this.service.load(this.entry.id, this.getModel(), time, undefined, signal);
}
async refresh() {
if (!this.result) this.onStatus({ state: 'loading' });
const model = this.getModel();
const time = this.getTime();
try {
const result = await this.loads.get(this.entry.id, model, time, 1, {
stopgaps: stopgapsFor(this.entry, model, time, 1, { showing: this.result }),
onEarly: (early, stopgap) => this.show(early, stopgap),
});
if (result) this.show(result);
} catch (error) {
this.onStatus(loadProblem(error, this.stopgap?.problem ?? CANT_REACH, this.result?.validTime));
throw error;
}
}
show(result, stopgap = null) {
this.stopgap = stopgap;
if (result !== this.result) {
this.result = result;
this.draw();
}
const note = stopgap?.note ?? (usesFallback(this.entry, this.getModel()) ? 'Only available from GFS' : null);
this.onStatus({ state: 'ok', validTime: result.validTime, note, source: result.product });
}
draw() {
const { grid } = this.result;
if (this.layer) {
this.layer.grid = grid;
this.layer.redraw();
return;
}
const { PaintedLayer } = flatTiles();
this.layer = new PaintedLayer(grid, this.lookup, this.sample, {
pane: this.pane,
opacity: this.opacity,
updateWhenZooming: false,
keepBuffer: 1,
});
this.layer.addTo(this.map);
}
setOpacity(opacity) {
this.opacity = opacity;
this.layer?.setOpacity(opacity);
}
at(lat, lng) {
if (!this.active || !this.result) return NaN;
const { grid } = this.result;
return this.sample(grid, grid.values, lat, lng);
}
}
return { FieldLayer };
})();
const $flat_map = (() => {
const { addBasemap } = $basemap;
const { PANE_ORDER } = $config;
const LEAFLET_CREDIT = '<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>';
class FlatMap {
constructor(container, { lat, lng, zoom, bounds }, { onClick, onPointer, onDragStart, ...messages }) {
this.container = container;
container.hidden = false;
const map = L.map(container, { zoomControl: false, minZoom: 2, maxZoom: 11, worldCopyJump: true });
this.map = map;
if (bounds) map.fitBounds(bounds, { animate: false });
else map.setView([lat, lng], Math.min(Math.max(Math.round(zoom), map.getMinZoom()), map.getMaxZoom()), { animate: false });
map.attributionControl.setPrefix(LEAFLET_CREDIT);
this.creditBox = map.attributionControl.getContainer();
L.control.zoom({ position: 'bottomright' }).addTo(map);
PANE_ORDER.forEach((name, index) => {
const pane = map.createPane(name);
pane.style.zIndex = 300 + index * 5;
pane.style.pointerEvents = name === 'clickable' ? 'auto' : 'none';
});
this.basemap = addBasemap(map, { labelsPane: 'labels', ...messages });
this.spot = null;
map.on('dragstart', onDragStart);
map.on('click', ({ latlng }) => onClick(latlng));
map.on('keypress', ({ originalEvent }) => {
if (originalEvent.key === 'Enter' && document.activeElement === container) onClick(map.getCenter());
});
map.on('mousemove', ({ latlng }) => onPointer(latlng));
map.on('mouseout', () => onPointer(null));
}
get target() {
return this.map;
}
position() {
const { lat, lng } = this.map.getCenter();
return { lat, lng, zoom: this.map.getZoom() };
}
goTo(lat, lng, minZoom) {
this.map.setView([lat, lng], Math.max(this.map.getZoom(), minZoom));
}
setSpot(lat, lng) {
if (this.spot) {
this.spot.setLatLng([lat, lng]);
return;
}
this.spot = L.marker([lat, lng], {
icon: L.divIcon({ className: 'spot-marker', iconSize: [24, 24] }),
interactive: false,
keyboard: false,
}).addTo(this.map);
}
clearSpot() {
if (this.spot) this.map.removeLayer(this.spot);
this.spot = null;
}
keepSpotInView(lat, lng, { top, bottom }) {
this.map.panInside([lat, lng], { paddingTopLeft: [20, top + 20], paddingBottomRight: [20, bottom + 60] });
}
closePopup() {
this.map.closePopup();
}
focus() {
this.container.focus({ preventScroll: true });
}
remove() {
this.basemap?.remove();
this.map.remove();
this.container.replaceChildren();
this.container.hidden = true;
}
}
return { FlatMap };
})();
const $flow_layer = (() => {
const { fieldById, sourceFor } = $catalog_fields;
const { fromDegrees, sampleGrid } = $grid_math;
const { LatestLoad } = $jobs;
const { repeatWhileVisible } = $schedule;
const { hasSmallFiles } = $sources;
const { loadProblem } = $status;
const { stopgapsFor } = $stopgaps;
const CHECK_MS = 15 * 60_000;
const RETRY_MS = 3 * 60_000;
const CANT_REACH = "Can't load this layer. Retrying.";
const CLOSE_ZOOM = 4;
function windThin(fieldId, model, zoom) {
const { product } = sourceFor(fieldById(fieldId), model);
return zoom < CLOSE_ZOOM && hasSmallFiles(product, 4) ? 4 : 2;
}
const withoutGaps = (values) => {
const out = new Float32Array(values.length);
for (let i = 0; i < values.length; i++) out[i] = values[i] === values[i] ? values[i] : 0;
return out;
};
class FlowLayer {
constructor(map, service, { fieldId, getModel, getTime, onStatus, pane, attribution, style, thin }) {
Object.assign(this, { map, service, fieldId, getModel, getTime, onStatus, pane, attribution, style, thin });
this.onZoom = () => {
if (this.askedThin && this.askedThin !== this.wantedThin()) this.update();
};
this.loads = new LatestLoad(service);
this.active = false;
this.layer = null;
this.result = null;
}
start() {
this.active = true;
this.map.attributionControl.addAttribution(this.attribution);
this.onStatus({ state: 'loading' });
this.map.on('zoomend', this.onZoom);
this.stopLoop = repeatWhileVisible(() => this.refresh(), { intervalMs: CHECK_MS, retryMs: RETRY_MS });
}
stop() {
this.active = false;
this.map.off('zoomend', this.onZoom);
this.loads.cancel();
this.stopLoop?.();
this.map.attributionControl.removeAttribution(this.attribution);
this.detach();
this.result = null;
this.stopgap = null;
}
update(changes = {}) {
Object.assign(this, changes);
if (this.active) this.refresh().catch(() => {});
}
setStyle(style) {
Object.assign(this.style, style);
if (this.layer) {
this.detach();
this.attach();
}
}
wantedThin() {
return this.thin ?? windThin(this.fieldId, this.getModel(), this.map.getZoom());
}
prefetch(time, signal) {
return this.service.load(this.fieldId, this.getModel(), time, this.wantedThin(), signal);
}
async refresh() {
if (!this.result) this.onStatus({ state: 'loading' });
const { fieldId } = this;
const model = this.getModel();
const time = this.getTime();
const thin = this.wantedThin();
this.askedThin = thin;
try {
const result = await this.loads.get(fieldId, model, time, thin, {
stopgaps: stopgapsFor(fieldById(fieldId), model, time, thin, { standInThin: 2, showing: this.shownField === fieldId ? this.result : null }),
onEarly: (early, stopgap) => this.show(early, stopgap),
});
if (result) this.show(result);
} catch (error) {
this.onStatus(loadProblem(error, this.stopgap?.problem ?? CANT_REACH, this.result?.validTime));
throw error;
}
}
show(result, stopgap = null) {
this.stopgap = stopgap;
this.shownField = this.fieldId;
if (result !== this.result) {
this.result = result;
if (this.layer) this.layer.setData(this.velocityData());
else this.attach();
}
this.onStatus({ state: 'ok', validTime: result.validTime, source: result.product, note: stopgap?.note });
}
velocityData() {
const { grid, run, forecastHour } = this.result;
const header = {
parameterCategory: 2,
parameterNumber: 2,
nx: grid.nx,
ny: grid.ny,
lo1: grid.lo1,
la1: grid.la1,
lo2: grid.lo1 + (grid.nx - 1) * grid.dx,
la2: grid.la1 - (grid.ny - 1) * grid.dy,
dx: grid.dx,
dy: grid.dy,
refTime: new Date(run).toISOString(),
forecastTime: forecastHour,
};
return [
{ header, data: withoutGaps(grid.u) },
{ header: { ...header, parameterNumber: 3 }, data: withoutGaps(grid.v) },
];
}
attach() {
const { x, y } = this.map.getSize();
const { density, maxParticles, trail, ...options } = this.style;
this.layer = L.velocityLayer({
data: this.velocityData(),
displayValues: false,
paneName: this.pane,
minVelocity: 0,
particleAge: 60,
particleMultiplier: Math.min(density, maxParticles / (x * y)),
...options,
});
const createWindy = this.layer._initWindy;
this.layer._initWindy = function initWindy(self) {
createWindy.call(this, self);
this._windy.setOptions({ opacity: trail });
};
this.layer.addTo(this.map);
}
detach() {
if (!this.layer) return;
const { layer, map } = this;
const windy = layer._windy;
const canvas = layer._canvasLayer;
map.removeLayer(layer);
if (canvas?._frame) {
L.Util.cancelAnimFrame(canvas._frame);
canvas._frame = null;
}
if (windy) {
map.off('dragstart', windy.stop);
map.off('zoomstart', windy.stop);
map.off('dragend', layer._clearAndRestart);
map.off('zoomend', layer._clearAndRestart);
map.off('resize', layer._clearWind);
}
this.layer = null;
}
at(lat, lng) {
if (!this.active || !this.result) return null;
const { grid } = this.result;
const u = sampleGrid(grid, grid.u, lat, lng);
const v = sampleGrid(grid, grid.v, lat, lng);
if (u !== u || v !== v) return null;
return { speed: Math.hypot(u, v), fromDegrees: fromDegrees(u, v) };
}
}
return { windThin, FlowLayer };
})();
const $globe_helpers = (() => {
const { onTop } = $base_style;
const { PANE_ORDER } = $config;
const WORLD_TILE = 512;
const RADIANS = Math.PI / 180;
const toGlobeZoom = (flatZoom) => flatZoom - 1;
const toFlatZoom = (globeZoom) => globeZoom + 1;
const CAMERA_HEIGHTS = 1.5;
const trueRadius = (globeZoom, latitude) => (WORLD_TILE * 2 ** globeZoom) / (2 * Math.PI * Math.cos(Math.min(Math.abs(latitude), 85) * RADIANS));
function diskRadius(globeZoom, latitude, height) {
const radius = trueRadius(globeZoom, latitude);
const distance = CAMERA_HEIGHTS * height;
return (distance * radius) / Math.sqrt(distance * distance + 2 * distance * radius);
}
function fitGlobeZoom(width, height, latitude = 0, share = 0.86) {
const disk = (Math.min(width, height) * share) / 2;
const distance = CAMERA_HEIGHTS * height;
const radius = (disk * disk + disk * Math.sqrt(disk * disk + distance * distance)) / distance;
const cosine = Math.cos(Math.min(Math.abs(latitude), 85) * RADIANS);
return Math.max(0, Math.log2((2 * Math.PI * radius * cosine) / WORLD_TILE));
}
const slotId = (pane) => `slot-${pane}`;
function globeStyle(style, panes = PANE_ORDER) {
const marker = (pane) => ({ id: slotId(pane), type: 'background', layout: { visibility: 'none' } });
const split = panes.indexOf('labels');
return {
...style,
projection: { type: 'globe' },
sky: { 'atmosphere-blend': 0 },
layers: [
...style.layers.filter((layer) => !onTop(layer)),
...panes.slice(0, split).map(marker),
...style.layers.filter(onTop),
...panes.slice(split + 1).map(marker),
],
};
}
function wmsTemplate(url, layer, time) {
const stamp = time ? `&time=${encodeURIComponent(time)}` : '';
return `${url}?service=WMS&request=GetMap&version=1.3.0&layers=${encodeURIComponent(layer)}&styles=&format=image/png&transparent=true&crs=EPSG:3857&width=512&height=512&bbox={bbox-epsg-3857}${stamp}`;
}
function arcgisTemplate(serviceUrl, { image = false, show = null } = {}) {
const layers = show ? `&layers=show:${show.join(',')}` : '';
return `${serviceUrl}/${image ? 'exportImage' : 'export'}?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&format=${image ? 'png' : 'png32'}&transparent=true&f=image${layers}`;
}
function sourceBounds(boxes) {
if (!boxes || Array.isArray(boxes) || boxes.west <= -180) return undefined;
return [boxes.west, boxes.south, boxes.east, boxes.north];
}
const boundsFromCorners = (corners) => (corners ? [corners[0][1], corners[0][0], corners[1][1], corners[1][0]] : undefined);
function contourFeatures(lines) {
return {
type: 'FeatureCollection',
features: lines.map(({ major, segments }) => ({
type: 'Feature',
properties: { color: major ? '#ffffff' : '#dbe7f0', opacity: major ? 0.8 : 0.5, width: major ? 1.4 : 0.8 },
geometry: {
type: 'MultiLineString',
coordinates: segments.map((segment) => segment.map(([lat, lng]) => [lng, lat])),
},
})),
};
}
function pointFeatures(points) {
return {
type: 'FeatureCollection',
features: points.map(({ lat, lng, color }, index) => ({
type: 'Feature',
properties: { index, color },
geometry: { type: 'Point', coordinates: [lng, lat] },
})),
};
}
const PIXELS_PER_UNIT = 20;
const degreesPerUnit = (velocityScale, globeZoom) => (velocityScale * PIXELS_PER_UNIT * 360) / (WORLD_TILE * 2 ** globeZoom);
function moveParticle(lat, lng, u, v, degrees) {
const stretch = Math.max(Math.cos(lat * RADIANS), 0.05);
const nextLng = lng + (u * degrees) / stretch;
return [lat + v * degrees, nextLng > 180 ? nextLng - 360 : nextLng < -180 ? nextLng + 360 : nextLng];
}
function randomPlace(south, north, west, east, random = Math.random) {
const low = Math.sin(south * RADIANS);
const high = Math.sin(north * RADIANS);
const lat = Math.asin(low + random() * (high - low)) / RADIANS;
const lng = west + random() * (east - west);
return [lat, ((((lng + 180) % 360) + 360) % 360) - 180];
}
const colorSlot = (speed, maxVelocity, count) => Math.min(count - 1, Math.floor((speed / maxVelocity) * count));
return { toGlobeZoom, toFlatZoom, diskRadius, fitGlobeZoom, slotId, globeStyle, wmsTemplate, arcgisTemplate, sourceBounds, boundsFromCorners, contourFeatures, pointFeatures, degreesPerUnit, moveParticle, randomPlace, colorSlot };
})();
const $png = (() => {
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
let c = n;
for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
return c;
});
function crc32(bytes, start, end) {
let c = 0xffffffff;
for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
return (c ^ 0xffffffff) >>> 0;
}
const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const MAX_STORED_BLOCK = 65535;
function encodePng(rgba, width, height) {
const rowBytes = width * 4 + 1;
const rawSize = rowBytes * height;
const blocks = Math.ceil(rawSize / MAX_STORED_BLOCK) || 1;
const idatSize = 2 + blocks * 5 + rawSize + 4;
const png = new Uint8Array(SIGNATURE.length + (12 + 13) + (12 + idatSize) + 12);
const view = new DataView(png.buffer);
let at = 0;
png.set(SIGNATURE, at);
at += SIGNATURE.length;
const beginChunk = (type, length) => {
view.setUint32(at, length);
at += 4;
for (let i = 0; i < 4; i++) png[at++] = type.charCodeAt(i);
return at - 4;
};
const endChunk = (start) => {
view.setUint32(at, crc32(png, start, at));
at += 4;
};
let start = beginChunk('IHDR', 13);
view.setUint32(at, width);
view.setUint32(at + 4, height);
png.set([8, 6, 0, 0, 0], at + 8); // 8 bits per channel, RGBA
at += 13;
endChunk(start);
start = beginChunk('IDAT', idatSize);
png[at++] = 0x78;
png[at++] = 0x01;
let a = 1;
let b = 0;
let written = 0;
let left = 0;
for (let row = 0; row < height; row++) {
for (let i = -1; i < rowBytes - 1; i++) {
if (left === 0) {
left = Math.min(MAX_STORED_BLOCK, rawSize - written);
png[at++] = written + left >= rawSize ? 1 : 0;
png[at++] = left & 0xff;
png[at++] = left >>> 8;
png[at++] = ~left & 0xff;
png[at++] = (~left >>> 8) & 0xff;
}
const value = i < 0 ? 0 : rgba[row * width * 4 + i];
png[at++] = value;
a += value;
if (a >= 65521) a -= 65521;
b += a;
if (b >= 65521) b -= 65521;
written += 1;
left -= 1;
}
}
view.setUint32(at, ((b << 16) | a) >>> 0);
at += 4;
endChunk(start);
start = beginChunk('IEND', 0);
endChunk(start);
return png;
}
return { encodePng };
})();
const $globe = (() => {
const { baseStyle } = $base_style;
const { addBaseProtocols, prepareCloserTiles, watchBasemap } = $basemap;
const { BASEMAP_ATTRIBUTION } = $config;
const { el } = $dom;
const { paintTile } = $field_paint;
const { diskRadius, globeStyle, slotId, toFlatZoom, toGlobeZoom } = $globe_helpers;
const { encodePng } = $png;
const TILE_RETRY_MS = 1500;
const CREDIT_PREFIX = '<a href="https://maplibre.org" target="_blank" rel="noopener">MapLibre</a>';
const CHANGE_MS = 400;
const FLIGHT_MS = 1500;
const TILE_SCHEME = 'isobar-tile';
const CLEAR_WHITE_SCHEME = 'isobar-clear-white';
const CLOUD_SCHEME = 'isobar-clouds';
const GOES_CLOUD_SCHEME = 'isobar-goes-clouds';
const FIELD_SCHEME = 'isobar-field';
const EMPTY_TILE = encodePng(new Uint8Array(4), 1, 1);
const WHITE = 245;
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
async function fetchTile(url, signal) {
const address = url.replace(/^[a-z-]+:/, 'https:');
let failure;
for (let attempt = 0; attempt < 2; attempt++) {
if (attempt > 0) await wait(TILE_RETRY_MS);
try {
const response = await fetch(address, { signal });
if (response.ok) return await response.arrayBuffer();
if (response.status === 404 && attempt > 0) return null;
failure = Object.assign(new Error(`Tile returned ${response.status}`), { status: response.status });
} catch (error) {
if (signal?.aborted) throw error;
failure = error;
}
}
throw failure;
}
const emptyTile = () => ({ data: EMPTY_TILE.slice().buffer });
const loadTile = async ({ url }, { signal }) => {
const data = await fetchTile(url, signal);
return data ? { data } : emptyTile();
};
async function adjustTile(url, signal, adjust) {
const bytes = await fetchTile(url, signal);
if (!bytes) return emptyTile();
const bitmap = await createImageBitmap(new Blob([bytes]));
const canvas = document.createElement('canvas');
canvas.width = bitmap.width;
canvas.height = bitmap.height;
const context = canvas.getContext('2d', { willReadFrequently: true });
context.drawImage(bitmap, 0, 0);
bitmap.close();
const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
adjust(data);
return { data: encodePng(data, canvas.width, canvas.height).buffer };
}
const clearWhite = (data) => {
for (let i = 0; i < data.length; i += 4) {
if (data[i] > WHITE && data[i + 1] > WHITE && data[i + 2] > WHITE) data[i + 3] = 0;
}
};
const cloudsOnly = (brighter) => (data) => {
for (let i = 0; i < data.length; i += 4) {
const shade = brighter ? 1.31 * data[i] - 70 : data[i];
const level = (shade - 116) * 1.42;
data[i] = 255;
data[i + 1] = 255;
data[i + 2] = 255;
data[i + 3] = Math.min(data[i + 3], Math.max(0, Math.min(255, level)));
}
};
const paintedFields = new Map();
let fieldSerial = 0;
let paintTurn = Promise.resolve();
function addPaintedField(grid, lookup, sample) {
const key = `field${++fieldSerial}`;
paintedFields.set(key, { grid, lookup, sample });
return key;
}
const removePaintedField = (key) => paintedFields.delete(key);
async function loadFieldTile({ url }, { signal }) {
paintTurn = paintTurn.then(() => wait(0));
await paintTurn;
if (signal?.aborted) throw new DOMException('Tile no longer needed', 'AbortError');
const [, key, z, x, y] = url.match(/^[a-z-]+:\/\/([^/]+)\/(\d+)\/(\d+)\/(\d+)/);
const field = paintedFields.get(key);
if (!field) return emptyTile();
const size = Number(z) >= 6 ? 128 : 256;
const rgba = new Uint8ClampedArray(size * size * 4);
paintTile(rgba, size, { x: Number(x), y: Number(y), z: Number(z) }, field.grid, field.grid.values, field.lookup, field.sample);
return { data: encodePng(rgba, size, size).buffer };
}
const fieldTemplate = (key) => `${FIELD_SCHEME}://${key}/{z}/{x}/{y}`;
const tileTemplate = (url) => url.replace(/^https:/, `${TILE_SCHEME}:`);
const clearWhiteTemplate = (url) => url.replace(/^https:/, `${CLEAR_WHITE_SCHEME}:`);
const cloudTemplate = (url, isGoes) => url.replace(/^https:/, `${isGoes ? GOES_CLOUD_SCHEME : CLOUD_SCHEME}:`);
let protocolsAdded = false;
function addProtocols() {
if (protocolsAdded) return;
protocolsAdded = true;
addBaseProtocols();
maplibregl.addProtocol(TILE_SCHEME, loadTile);
maplibregl.addProtocol(CLEAR_WHITE_SCHEME, ({ url }, { signal }) => adjustTile(url, signal, clearWhite));
maplibregl.addProtocol(CLOUD_SCHEME, ({ url }, { signal }) => adjustTile(url, signal, cloudsOnly(false)));
maplibregl.addProtocol(GOES_CLOUD_SCHEME, ({ url }, { signal }) => adjustTile(url, signal, cloudsOnly(true)));
maplibregl.addProtocol(FIELD_SCHEME, loadFieldTile);
}
class Emitter {
handlers = new Map();
on(type, handler) {
if (!this.handlers.has(type)) this.handlers.set(type, new Set());
this.handlers.get(type).add(handler);
return this;
}
once(type, handler) {
const wrapped = (event) => {
this.off(type, wrapped);
handler(event);
};
return this.on(type, wrapped);
}
off(type, handler) {
this.handlers.get(type)?.delete(handler);
return this;
}
fire(type, event = {}) {
for (const handler of [...(this.handlers.get(type) ?? [])]) handler(event);
}
}
let serial = 0;
class GlobeTiles extends Emitter {
constructor(template, { tileSize = 256, maxzoom = 22, bounds, pane, opacity = 1, attribution } = {}) {
super();
Object.assign(this, { template: tileTemplate(template), tileSize, maxzoom, bounds, pane, opacity, attribution });
this.templates = new Map(); // by source id
this.shown = null;
this.coming = null;
this.removed = false;
}
addTo(globe) {
this.globe = globe;
if (this.attribution) globe.attributionControl.addAttribution(this.attribution);
globe.whenReady(() => {
if (!this.removed) this.load();
});
return this;
}
load() {
const { map } = this.globe;
const id = `tiles-${++serial}`;
this.fire('loading');
this.templates.set(id, this.template);
map.addSource(id, {
type: 'raster',
tiles: [this.template],
tileSize: this.tileSize,
maxzoom: this.maxzoom,
...(this.bounds ? { bounds: this.bounds } : {}),
});
map.addLayer({
id,
type: 'raster',
source: id,
paint: { 'raster-opacity': this.shown ? 0 : this.opacity, 'raster-opacity-transition': { duration: 0 }, 'raster-fade-duration': 0 },
}, slotId(this.pane));
this.globe.watchTiles(id, this);
if (this.coming) this.drop(this.coming);
if (this.shown) this.coming = id;
else this.shown = id;
this.pendingLoad = true;
}
drop(id) {
const { map } = this.globe;
this.globe.unwatchTiles(id);
map.removeLayer(id);
map.removeSource(id);
const template = this.templates.get(id);
this.templates.delete(id);
if (![...this.templates.values()].includes(template)) this.fire('dropped', { template });
}
tileArrived(id) {
this.fire('tileload', { tile: {} });
this.checkDone(id);
}
tileFailed(id) {
this.fire('tileerror', { tile: {} });
this.checkDone(id);
}
checkDone(id, idle = false) {
if (!idle && !this.globe.map.isSourceLoaded(id)) return;
if (id === this.coming) {
this.globe.map.setPaintProperty(id, 'raster-opacity', this.opacity);
this.drop(this.shown);
this.shown = id;
this.coming = null;
}
if (id !== this.shown || (!this.pendingLoad && idle)) return;
this.pendingLoad = false;
this.fire('load');
}
setUrl(template) {
this.template = tileTemplate(template);
this.globe.whenReady(() => {
if (!this.removed) this.load();
});
return this;
}
redraw() {
return this.setUrl(this.template);
}
setOpacity(opacity) {
this.opacity = opacity;
if (this.shown) this.globe.map.setPaintProperty(this.shown, 'raster-opacity', opacity);
return this;
}
remove() {
if (this.removed) return;
this.removed = true;
if (this.attribution) this.globe.attributionControl.removeAttribution(this.attribution);
if (!this.globe.alive) return;
if (this.coming) this.drop(this.coming);
if (this.shown) this.drop(this.shown);
}
}
class GlobeFeatures {
constructor(globe, { pane, data, layers, onClick }) {
this.globe = globe;
this.removed = false;
this.layerIds = [];
globe.whenReady(() => {
if (this.removed) return;
this.sourceId = `features-${++serial}`;
globe.map.addSource(this.sourceId, { type: 'geojson', data });
layers.forEach((spec, index) => {
const id = `${this.sourceId}-${index}`;
globe.map.addLayer({ ...spec, id, source: this.sourceId }, slotId(pane));
this.layerIds.push(id);
if (onClick) globe.clickable.set(id, onClick);
});
});
}
remove() {
if (this.removed) return;
this.removed = true;
const { globe } = this;
if (!globe.alive || !this.sourceId) return;
for (const id of this.layerIds) {
globe.clickable.delete(id);
globe.map.removeLayer(id);
}
globe.map.removeSource(this.sourceId);
}
}
class GlobeMarkers {
constructor(globe, items) {
this.markers = items.map(({ lat, lng, element, popup }) => {
if (popup) {
element.addEventListener('click', () => globe.openPopup(lat, lng, popup()));
}
return new maplibregl.Marker({ element, anchor: 'center', opacityWhenCovered: '0' }).setLngLat([lng, lat]).addTo(globe.map);
});
}
remove() {
for (const marker of this.markers) marker.remove();
this.markers = [];
}
}
class GlobeMap {
constructor(container, { lat, lng, zoom, clearOf }, { onClick, onPointer, onDragStart, onUnavailable, onLoaded }) {
addProtocols();
this.container = container;
this.clearOf = { top: 0, bottom: 0, left: 0, right: 0, ...clearOf };
this.alive = true;
this.isReady = false;
this.goingToZoom = null;
this.queue = [];
this.tileOwners = new Map();
this.clickable = new Map();
this.credits = new Map();
container.hidden = false;
this.map = new maplibregl.Map({
container,
style: globeStyle(baseStyle()),
center: [lng, lat],
zoom,
minZoom: 0,
maxZoom: 10,
maxPitch: 0,
pitchWithRotate: false,
touchPitch: false,
attributionControl: false,
});
const { map } = this;
map.setPadding(this.clearOf);
map.dragRotate.disable();
map.keyboard.disableRotation();
map.touchZoomRotate.disableRotation();
this.creditBox = el('div', { class: 'maplibregl-ctrl globe-credits' });
map.addControl({ onAdd: () => this.creditBox, onRemove: () => this.creditBox.remove() }, 'bottom-right');
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
this.renderCredits();
this.glow = el('div', { class: 'globe-glow is-waiting' });
container.prepend(this.glow);
map.once('render', () => this.glow.classList.remove('is-waiting'));
const placeGlow = () => {
const radius = diskRadius(map.getZoom(), map.getCenter().lat, container.clientHeight);
const { x, y } = map.project(map.getCenter());
Object.assign(this.glow.style, { left: `${x - radius}px`, top: `${y - radius}px`, width: `${radius * 2}px`, height: `${radius * 2}px` });
};
placeGlow();
map.on('move', placeGlow);
map.on('resize', placeGlow);
map.once('style.load', () => {
this.isReady = true;
for (const task of this.queue) task();
this.queue = [];
});
map.on('sourcedata', (event) => {
if (event.tile && event.tile.state === 'loaded') this.tileOwners.get(event.sourceId)?.tileArrived(event.sourceId);
});
map.on('idle', () => {
for (const [id, owner] of [...this.tileOwners]) owner.checkDone(id, true);
});
map.on('error', ({ sourceId }) => this.tileOwners.get(sourceId)?.tileFailed(sourceId));
watchBasemap([[map, ['base', 'names']]], { onUnavailable, onLoaded });
map.once('zoomstart', prepareCloserTiles);
map.on('moveend', () => { this.goingToZoom = null; });
map.on('click', (event) => {
if (event.originalEvent.target.closest?.('.maplibregl-marker')) return;
this.closePopup();
const hit = this.featureAt(event.point);
if (hit) {
this.clickable.get(hit.layer.id)(hit, event.lngLat);
return;
}
if (this.isOnEarth(event.point)) onClick(event.lngLat.wrap());
});
let pointerQueued = null;
map.on('mousemove', (event) => {
if (pointerQueued === null) requestAnimationFrame(() => {
const { point, lngLat } = pointerQueued;
pointerQueued = null;
if (!this.alive) return;
map.getCanvas().style.cursor = this.featureAt(point) ? 'pointer' : '';
onPointer(this.isOnEarth(point) ? lngLat.wrap() : null);
});
pointerQueued = event;
});
map.on('mouseout', () => onPointer(null));
map.on('dragstart', onDragStart);
map.getCanvas().addEventListener('keydown', (event) => {
if (event.key === 'Enter') onClick(map.getCenter());
});
map.getCanvas().setAttribute('aria-label', 'Weather globe. Use the arrow keys to turn it and Enter for a forecast at the center.');
}
featureAt(point) {
if (this.clickable.size === 0) return null;
return this.map.queryRenderedFeatures(point, { layers: [...this.clickable.keys()] })[0] ?? null;
}
isOnEarth(point) {
return this.map.transform.isPointOnMapSurface?.(point) ?? true;
}
whenReady(task) {
if (this.isReady) task();
else this.queue.push(task);
}
watchTiles(id, owner) {
this.tileOwners.set(id, owner);
}
unwatchTiles(id) {
this.tileOwners.delete(id);
}
get target() {
return this;
}
attributionControl = {
addAttribution: (text) => {
this.credits.set(text, (this.credits.get(text) ?? 0) + 1);
this.renderCredits();
},
removeAttribution: (text) => {
const count = (this.credits.get(text) ?? 0) - 1;
if (count > 0) this.credits.set(text, count);
else this.credits.delete(text);
this.renderCredits();
},
};
renderCredits() {
this.creditBox.innerHTML = `${CREDIT_PREFIX} | ${[BASEMAP_ATTRIBUTION, ...this.credits.keys()].join(', ')}`;
}
getBounds() {
return this.map.getBounds();
}
getZoom() {
return toFlatZoom(this.map.getZoom());
}
getSize() {
return { x: this.container.clientWidth, y: this.container.clientHeight };
}
on(type, handler) {
this.map.on(type, handler);
return this;
}
once(type, handler) {
this.map.once(type, handler);
return this;
}
off(type, handler) {
this.map.off(type, handler);
return this;
}
removeLayer(layer) {
layer.remove();
}
position() {
const { lat, lng } = this.map.getCenter();
return { lat, lng, zoom: this.getZoom() };
}
goTo(lat, lng, minZoom) {
const zoom = Math.max(this.map.getZoom(), toGlobeZoom(minZoom));
this.map.flyTo({ center: [lng, lat], zoom, speed: 1.6 });
this.goingToZoom = zoom;
}
setSpot(lat, lng) {
if (this.spot) {
this.spot.setLngLat([lng, lat]);
return;
}
this.spot = new maplibregl.Marker({ element: el('div', { class: 'spot-marker globe-spot' }), anchor: 'center', opacityWhenCovered: '0' })
.setLngLat([lng, lat])
.addTo(this.map);
}
clearSpot() {
this.spot?.remove();
this.spot = null;
if (this.padded) {
this.padded = false;
this.map.easeTo({ padding: this.clearOf, duration: CHANGE_MS });
}
}
keepSpotInView(lat, lng, { top, bottom }) {
this.padded = true;
const padding = { ...this.clearOf, top: Math.max(top, this.clearOf.top), bottom: Math.max(bottom, this.clearOf.bottom) };
const zoom = this.goingToZoom;
this.map.easeTo({ center: [lng, lat], zoom: zoom ?? this.map.getZoom(), padding, duration: zoom === null ? CHANGE_MS : FLIGHT_MS });
this.goingToZoom = zoom;
}
openPopup(lat, lng, content) {
this.closePopup();
this.popup = new maplibregl.Popup({ maxWidth: '320px', closeOnClick: false }).setLngLat([lng, lat]).setDOMContent(content).addTo(this.map);
}
closePopup() {
this.popup?.remove();
this.popup = null;
}
focus() {
this.map.getCanvas().focus({ preventScroll: true });
}
remove() {
this.alive = false;
this.closePopup();
this.map.remove();
this.container.replaceChildren();
this.container.hidden = true;
}
}
return { addPaintedField, removePaintedField, fieldTemplate, tileTemplate, clearWhiteTemplate, cloudTemplate, GlobeTiles, GlobeFeatures, GlobeMarkers, GlobeMap };
})();
const $globe_flow = (() => {
const { colorSlot, degreesPerUnit, moveParticle, randomPlace } = $globe_helpers;
const { sampleGrid } = $grid_math;
const MAX_AGE_FRAMES = 90;
const COUNT_SHARE = 0.6;
const MAX_PIXEL_RATIO = 2;
const FRAME_MS = 16.7;
const STRONG_FADE_EVERY = 8;
const STRONG_FADE = 0.85;
class GlobeParticles {
constructor(globe, grid, style) {
this.globe = globe;
this.grid = grid;
this.style = style;
this.canvas = document.createElement('canvas');
this.canvas.className = 'globe-flow';
globe.map.getCanvasContainer().append(this.canvas);
this.context = this.canvas.getContext('2d');
this.particles = [];
this.moving = false;
this.lastFrame = 0;
this.fades = 0;
this.onMoveStart = () => {
this.moving = true;
this.clear();
};
this.onMoveEnd = () => {
this.moving = false;
this.clear();
this.fit();
};
this.onResize = () => this.fit();
globe.map.on('movestart', this.onMoveStart);
globe.map.on('moveend', this.onMoveEnd);
globe.map.on('resize', this.onResize);
this.fit();
this.animate = this.animate.bind(this);
this.frame = requestAnimationFrame(this.animate);
}
setData(grid) {
this.grid = grid;
}
clear() {
this.context.clearRect(0, 0, this.width, this.height);
}
measureView() {
const bounds = this.globe.map.getBounds();
this.visibleBox = {
south: Math.max(bounds.getSouth(), -85),
north: Math.min(bounds.getNorth(), 85),
west: bounds.getWest(),
east: bounds.getEast(),
};
}
fit() {
this.measureView();
const { clientWidth: width, clientHeight: height } = this.globe.container;
const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
if (this.canvas.width !== Math.round(width * ratio) || this.canvas.height !== Math.round(height * ratio)) {
this.canvas.width = Math.round(width * ratio);
this.canvas.height = Math.round(height * ratio);
this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
}
this.width = width;
this.height = height;
const wanted = Math.min(this.style.maxParticles, Math.round(width * height * this.style.density * COUNT_SHARE));
while (this.particles.length < wanted) this.particles.push(this.newParticle());
this.particles.length = wanted;
}
isVisible(lat, lng) {
const { transform } = this.globe.map;
return !transform.isLocationOccluded({ lat, lng });
}
newParticle() {
const { south, north, west, east } = this.visibleBox;
for (let attempt = 0; attempt < 6; attempt++) {
const [lat, lng] = randomPlace(south, north, west, east);
if (this.isVisible(lat, lng)) {
return { lat, lng, age: Math.floor(Math.random() * MAX_AGE_FRAMES), x: null, y: null };
}
}
return { lat: 0, lng: 0, age: MAX_AGE_FRAMES, x: null, y: null };
}
sendToNewPlace(particle) {
Object.assign(particle, this.newParticle());
particle.age = 0;
}
animate(now) {
this.frame = requestAnimationFrame(this.animate);
const { frameRate = 25, trail } = this.style;
if (!this.moving && now - this.lastFrame < 1000 / frameRate) return;
const frames = Math.min(now - this.lastFrame, 100) / FRAME_MS;
this.lastFrame = now;
this.drawFrame(frames, trail);
}
drawFrame(frames, trail) {
const { context, grid, globe, width, height, style } = this;
const { map } = globe;
if (this.moving) {
this.measureView();
this.clear();
} else {
this.fades += 1;
context.globalCompositeOperation = 'destination-in';
context.fillStyle = `rgba(0, 0, 0, ${this.fades % STRONG_FADE_EVERY === 0 ? trail * STRONG_FADE : trail})`;
context.fillRect(0, 0, width, height);
context.globalCompositeOperation = 'source-over';
}
const degrees = degreesPerUnit(style.velocityScale, map.getZoom()) * frames;
const colors = style.colorScale;
const paths = colors.map(() => new Path2D());
for (const particle of this.particles) {
particle.age += 1;
if (particle.age > MAX_AGE_FRAMES) {
this.sendToNewPlace(particle);
continue;
}
const u = sampleGrid(grid, grid.u, particle.lat, particle.lng);
const v = sampleGrid(grid, grid.v, particle.lat, particle.lng);
if (u !== u || v !== v) {
this.sendToNewPlace(particle);
continue;
}
if (this.moving || particle.x === null) {
const before = map.project([particle.lng, particle.lat]);
particle.x = before.x;
particle.y = before.y;
}
const [lat, lng] = moveParticle(particle.lat, particle.lng, u, v, degrees);
if (Math.abs(lat) > 85 || !this.isVisible(lat, lng)) {
this.sendToNewPlace(particle);
continue;
}
const { x, y } = map.project([lng, lat]);
if (x < 0 || y < 0 || x > width || y > height) {
this.sendToNewPlace(particle);
continue;
}
const path = paths[colorSlot(Math.hypot(u, v), style.maxVelocity, colors.length)];
path.moveTo(particle.x, particle.y);
path.lineTo(x, y);
particle.lat = lat;
particle.lng = lng;
particle.x = x;
particle.y = y;
}
context.lineWidth = style.lineWidth ?? 1;
colors.forEach((color, index) => {
context.strokeStyle = color;
context.stroke(paths[index]);
});
}
remove() {
cancelAnimationFrame(this.frame);
const { map } = this.globe;
if (this.globe.alive) {
map.off('movestart', this.onMoveStart);
map.off('moveend', this.onMoveEnd);
map.off('resize', this.onResize);
}
this.canvas.remove();
}
}
return { GlobeParticles };
})();
const $gibs_day = (() => {
const DAY_MS = 86_400_000;
const SETTLED_WITHIN_MS = 8 * DAY_MS;
const MONTHLY_FROM_MS = 25 * DAY_MS;
const STEP_BACK_MS = 10 * 60_000;
const STEPS_BACK = 6;
const parse = (text) => {
const stamp = new Date(text ?? NaN).getTime();
return Number.isNaN(stamp) || new Date(stamp).getUTCFullYear() <= 2000 ? null : stamp;
};
const exact = (stamp) => new Date(stamp).toISOString().replace('.000Z', 'Z');
const isDailyStamp = (text) => {
const stamp = parse(text);
return stamp !== null && stamp % DAY_MS === 0;
};
const dayBefore = (text) => new Date(parse(text) - DAY_MS).toISOString().slice(0, 10);
function timesToTry(newest) {
const stamp = parse(newest);
return stamp === null ? [newest] : Array.from({ length: STEPS_BACK + 1 }, (_, step) => exact(stamp - step * STEP_BACK_MS));
}
function isLate(stamp, before, now) {
const period = before === null ? Infinity : stamp - before;
return now - stamp > (period >= MONTHLY_FROM_MS ? 180 * DAY_MS : 10 * DAY_MS + 3 * period);
}
function chooseGibsTime(newest, previous, now = Date.now(), throughTheDay = !isDailyStamp(newest)) {
const stamp = parse(newest);
if (stamp === null) return { time: 'default', date: null, kind: null, late: false };
if (throughTheDay) return { time: exact(stamp), date: new Date(stamp), kind: 'hour', late: now - stamp > DAY_MS };
const before = parse(previous);
const settled = before !== null && stamp - before <= SETTLED_WITHIN_MS ? before : stamp;
const lastFinishedDay = now - (now % DAY_MS) - DAY_MS;
const day = Math.min(settled, lastFinishedDay);
const kind = before !== null && stamp - before >= MONTHLY_FROM_MS ? 'month' : 'day';
return { time: new Date(day).toISOString().slice(0, 10), date: new Date(day), kind, late: isLate(stamp, before, now) };
}
function describeGibsTime({ date, kind, late }, now = Date.now()) {
if (!date) return null;
const year = date.getUTCFullYear() === new Date(now).getUTCFullYear() ? {} : { year: 'numeric' };
const options = {
hour: { month: 'short', day: 'numeric', ...year, hour: 'numeric', minute: '2-digit' },
day: { month: 'short', day: 'numeric', ...year, timeZone: 'UTC' },
month: { month: 'long', year: 'numeric', timeZone: 'UTC' },
}[kind];
const text = `Image ${kind === 'month' ? 'for' : 'from'} ${new Intl.DateTimeFormat(undefined, options).format(date)}`;
return late ? `${text}. Nothing newer has come, so this satellite may have stopped.` : text;
}
return { isDailyStamp, dayBefore, timesToTry, chooseGibsTime, describeGibsTime };
})();
const $image_layers = (() => {
const { flatTiles } = $flat_tiles;
const { chooseGibsTime, dayBefore, describeGibsTime, isDailyStamp, timesToTry } = $gibs_day;
const { repeatWhileVisible } = $schedule;
const CHECK_MS = 30 * 60_000;
const RETRY_MS = 5 * 60_000;
const NOAA_SERVICES = 'https://mapservices.weather.noaa.gov';
const GIBS = 'https://gibs.earthdata.nasa.gov';
const FAILED = "Can't load this layer. Retrying.";
const TILE_RETRY_MS = 1500;
const ZOOM_IN = 'Zoom in to see this layer.';
function watchTiles(layer, onResult) {
const retried = new WeakSet();
let loaded = 0;
let failed = 0;
layer.on('loading', () => {
loaded = 0;
failed = 0;
});
layer.on('tileload', () => { loaded += 1; });
layer.on('tileerror', ({ tile, coords }) => {
if (tile.tagName === 'IMG' && !retried.has(tile)) {
retried.add(tile);
setTimeout(() => { tile.src = layer.getTileUrl(coords); }, TILE_RETRY_MS);
} else {
failed += 1;
}
});
layer.on('load', () => {
if (loaded > 0 || failed > 0) onResult(loaded, failed);
});
}
class TileLayerBase {
constructor(map, entry, { onStatus, pane, opacity, attribution }) {
Object.assign(this, { map, entry, onStatus, pane, attribution });
this.opacity = opacity;
this.layer = null;
this.active = false;
}
start() {
this.active = true;
this.onStatus({ state: 'loading' });
this.stopLoop = repeatWhileVisible(() => this.check(), { intervalMs: this.checkMs ?? CHECK_MS, retryMs: RETRY_MS });
}
show() {
this.layer = this.makeLayer();
watchTiles(this.layer, (loaded, failed) => {
if (!this.active) return;
clearTimeout(this.retryTimer);
if (failed > 0 && loaded === 0) {
this.onStatus({ state: 'error', message: FAILED });
this.retryTimer = setTimeout(() => this.layer?.redraw(), RETRY_MS);
} else {
this.onLoaded();
}
});
this.layer.addTo(this.map);
}
stop() {
this.active = false;
clearTimeout(this.retryTimer);
this.stopLoop?.();
if (this.layer) this.map.removeLayer(this.layer);
this.layer = null;
}
setOpacity(opacity) {
this.opacity = opacity;
this.layer?.setOpacity(opacity);
}
update() {}
onLoaded() {
this.onStatus({ state: 'ok', checkedAt: Date.now() });
}
at() {
return NaN;
}
}
class GibsLayer extends TileLayerBase {
checkMs = 10 * 60_000;
template(time) {
const { layer, level, ext } = this.entry;
return `${GIBS}/wmts/epsg3857/best/${layer}/default/${time}/GoogleMapsCompatible_Level${level}/{z}/{y}/{x}.${ext}`;
}
makeLayer() {
return L.tileLayer(this.template(this.time), {
pane: this.pane,
opacity: this.opacity,
maxNativeZoom: this.entry.level,
bounds: this.entry.bounds,
attribution: this.attribution,
updateWhenZooming: false,
keepBuffer: 1,
});
}
onLoaded() {
const note = this.chosen && describeGibsTime(this.chosen);
if (note) this.onStatus({ state: 'ok', note, late: this.chosen.late });
else this.onStatus({ state: 'ok', checkedAt: Date.now() });
}
tileAddress(time, z, y, x) {
return this.template(time).replace('{z}', z).replace('{y}', y).replace('{x}', x);
}
async actualTime(time) {
const url = this.tileAddress(time, 0, 0, 0);
let lastError;
for (let attempt = 0; attempt < 2; attempt++) {
try {
const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
if (!response.ok) throw new Error(`NASA returned ${response.status}`);
return response.headers.get('layer-time-actual');
} catch (error) {
lastError = error;
}
}
throw lastError;
}
async wholeAt(time) {
const quarters = await Promise.all([[0, 0], [0, 1], [1, 0], [1, 1]].map(([y, x]) => fetch(this.tileAddress(time, 1, y, x), { method: 'HEAD', signal: AbortSignal.timeout(20_000) })
.catch(() => null)));
if (quarters.some((response) => response?.status === 404)) return null;
const answered = quarters.find((response) => response?.headers.has('layer-time-actual'));
return answered ? answered.headers.get('layer-time-actual') : time;
}
async newestWhole(newest) {
if (!newest || newest === this.knownWhole) return newest;
for (const time of timesToTry(newest)) {
const whole = await this.wholeAt(time);
if (whole) {
this.knownWhole = whole;
return whole;
}
}
return newest;
}
async newest() {
const newest = await this.actualTime('default');
if (this.entry.throughTheDay) return chooseGibsTime(await this.newestWhole(newest), null, Date.now(), true);
if (!isDailyStamp(newest)) return chooseGibsTime(newest);
if (newest !== this.knownNewest) {
this.knownPrevious = await this.actualTime(dayBefore(newest)).catch(() => null);
this.knownNewest = newest;
}
return chooseGibsTime(newest, this.knownPrevious);
}
async check() {
if (this.entry.timeless) {
this.time = 'default';
if (!this.layer) this.show();
return;
}
let chosen;
try {
chosen = await this.newest();
} catch (error) {
if (this.active && !this.layer) {
this.time = 'default';
this.show();
}
throw error;
}
if (!this.active) return;
this.chosen = chosen;
if (!this.layer) {
this.time = chosen.time;
this.show();
} else if (chosen.time !== this.time) {
this.time = chosen.time;
this.layer.setUrl(this.template(this.time));
} else {
this.onLoaded();
}
}
}
class ArcgisLayer extends TileLayerBase {
start() {
super.start();
if (!this.entry.minZoom) return;
this.onZoom = () => this.onLoaded();
this.map.on('zoomend', this.onZoom);
}
stop() {
super.stop();
if (this.onZoom) this.map.off('zoomend', this.onZoom);
}
onLoaded() {
if (this.map.getZoom() < this.entry.minZoom) this.onStatus({ state: 'ok', note: ZOOM_IN });
else super.onLoaded();
}
makeLayer() {
const { ArcgisTiles, ClearWhiteTiles } = flatTiles();
const Tiles = this.entry.clearWhite ? ClearWhiteTiles : ArcgisTiles;
return new Tiles(`${NOAA_SERVICES}/${this.entry.service}`, {
pane: this.pane,
opacity: this.opacity,
tileSize: 512,
show: this.entry.show,
image: this.entry.image,
attribution: this.attribution,
updateWhenZooming: false,
keepBuffer: 0,
});
}
async check() {
if (this.layer) this.layer.redraw();
else this.show();
}
}
async function loadArcgisLegend(entry) {
if (entry.image) return [];
const response = await fetch(`${NOAA_SERVICES}/${entry.service}/legend?f=json`, { signal: AbortSignal.timeout(20_000) });
if (!response.ok) return [];
const { layers = [] } = await response.json();
const chosen = entry.show ? layers.filter((layer) => entry.show.includes(layer.layerId)) : layers;
const rows = chosen.flatMap((layer) => layer.legend ?? []).filter((row) => row.label && row.imageData);
const seen = new Set();
return rows.filter((row) => (seen.has(row.label) ? false : seen.add(row.label))).slice(0, 14)
.map((row) => ({ label: row.label, image: `data:${row.contentType};base64,${row.imageData}` }));
}
const gibsLegendUrl = (entry) => (entry.legend ? `${GIBS}/legends/${entry.legend}` : null);
const RAINVIEWER_MAPS = 'https://api.rainviewer.com/public/weather-maps.json';
const RAINVIEWER_CHECK_MS = 5 * 60_000;
const LOOP_STEP_MS = 650;
const LOOP_PAUSE_FRAMES = 4;
async function askRainViewer() {
const response = await fetch(RAINVIEWER_MAPS, { signal: AbortSignal.timeout(20_000) });
if (!response.ok) throw new Error(`RainViewer returned ${response.status}`);
return response.json();
}
let askedEarly = null;
function prepareWorldRadar() {
const early = { maps: askRainViewer(), until: Date.now() + 60_000 };
early.maps.catch(() => {});
askedEarly = early;
}
function radarMaps() {
const early = askedEarly;
askedEarly = null;
return early && Date.now() < early.until ? early.maps : askRainViewer();
}
class RainViewerLayer {
constructor(map, { onStatus, onLoopChange, pane, opacity, attribution }) {
Object.assign(this, { map, onStatus, onLoopChange, pane, opacity, attribution });
this.frame = null; // the picture on the map
this.coming = null; // a newer one, loading out of sight
this.path = null;
this.maps = null;
this.loop = null;
this.playWhenReady = false;
this.stopOnMove = () => this.stopLoopPlayback();
}
start() {
this.active = true;
this.onStatus({ state: 'loading' });
this.stopLoop = repeatWhileVisible(() => this.check(), { intervalMs: RAINVIEWER_CHECK_MS, retryMs: 2 * 60_000 });
}
stop() {
this.active = false;
this.playWhenReady = false;
this.stopLoopPlayback();
this.stopLoop?.();
for (const picture of [this.frame, this.coming]) if (picture) this.map.removeLayer(picture);
this.frame = null;
this.coming = null;
this.path = null;
}
tileUrl(path) {
return `${this.maps.host}${path}/512/{z}/{x}/{y}/2/1_1.png`;
}
tileLayer(path, opacity) {
return L.tileLayer(this.tileUrl(path), {
pane: this.pane,
opacity,
tileSize: 512,
zoomOffset: -1,
maxNativeZoom: 8, // zoom 7 tiles once the 512-pixel offset is applied
attribution: this.attribution,
updateWhenZooming: false,
keepBuffer: 0,
});
}
async check() {
try {
this.maps = await radarMaps();
} catch (error) {
if (this.active) this.onStatus({ state: 'error', message: "Can't reach RainViewer. Retrying.", dataTime: this.time });
throw error;
}
const latest = this.maps.radar?.past?.at(-1);
if (!this.active || !latest) return;
if (latest.path !== this.path && !this.loop) {
this.path = latest.path;
this.time = latest.time * 1000;
this.showLatest();
}
this.reportAge();
if (this.playWhenReady) this.playLoop();
}
reportAge() {
this.onStatus({ state: 'ok', dataTime: this.time, staleAfterMs: 40 * 60_000, provider: 'RainViewer' });
}
showLatest() {
if (!this.frame) {
this.frame = this.tileLayer(this.path, this.opacity).addTo(this.map);
return;
}
if (this.coming) this.map.removeLayer(this.coming);
const next = this.tileLayer(this.path, 0);
this.coming = next;
next.once('load', () => setTimeout(() => {
if (this.coming !== next) return; // switched off, or overtaken by a newer one
this.map.removeLayer(this.frame);
this.frame = next;
this.coming = null;
next.setOpacity(this.loop ? 0 : this.opacity);
}));
next.addTo(this.map);
}
get isPlaying() {
return Boolean(this.loop);
}
playLoop() {
if (this.loop || !this.active) return;
this.playWhenReady = !this.maps;
if (!this.maps) return;
const past = this.maps.radar.past;
const chosen = past.filter((_, index) => (past.length - 1 - index) % 2 === 0);
const frames = chosen.map(({ path, time }) => ({ time: time * 1000, layer: this.tileLayer(path, 0).addTo(this.map) }));
if (this.frame) this.frame.setOpacity(0);
let index = -1;
let hold = 0;
this.loop = {
frames,
timer: setInterval(() => {
if (document.hidden) return;
if (index === frames.length - 1 && hold < LOOP_PAUSE_FRAMES) {
hold += 1;
return;
}
hold = 0;
if (index >= 0) frames[index].layer.setOpacity(0);
index = (index + 1) % frames.length;
frames[index].layer.setOpacity(this.opacity);
this.onStatus({ state: 'ok', note: `Showing ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(frames[index].time)}` });
}, LOOP_STEP_MS),
};
this.map.once('movestart', this.stopOnMove);
this.onLoopChange?.(true);
}
stopLoopPlayback() {
if (!this.loop) return;
clearInterval(this.loop.timer);
for (const { layer } of this.loop.frames) this.map.removeLayer(layer);
this.loop = null;
this.map.off('movestart', this.stopOnMove);
if (this.frame) this.frame.setOpacity(this.opacity);
if (this.active) this.reportAge();
this.onLoopChange?.(false);
}
}
return { NOAA_SERVICES, GibsLayer, ArcgisLayer, loadArcgisLegend, gibsLegendUrl, prepareWorldRadar, RainViewerLayer };
})();
const $isobars = (() => {
const { fieldById } = $catalog_fields;
const { LatestLoad } = $jobs;
const { repeatWhileVisible } = $schedule;
const { loadProblem } = $status;
const { stopgapsFor } = $stopgaps;
const INTERVAL_HPA = 4;
const THIN = 4; // 1° is plenty for smooth lines, and far quicker to trace
const CHECK_MS = 15 * 60_000;
const RETRY_MS = 3 * 60_000;
function contourSegments(grid, values, level) {
const { nx, ny, dx, dy, la1, lo1 } = grid;
const segments = [];
const at = (j, i) => values[j * nx + i];
const lngOf = (i) => {
const lng = lo1 + i * dx;
return lng > 180 ? lng - 360 : lng;
};
const between = (a, b) => (level - a) / (b - a);
for (let j = 0; j < ny - 1; j++) {
const lat0 = la1 - j * dy;
const lat1 = lat0 - dy;
for (let i = 0; i < nx; i++) {
const next = (i + 1) % nx;
const a = at(j, i);
const b = at(j, next);
const c = at(j + 1, next);
const d = at(j + 1, i);
if (a !== a || b !== b || c !== c || d !== d) continue;
const lng0 = lngOf(i);
const lng1 = lng0 + dx;
const crossings = [];
if ((a < level) !== (b < level)) crossings.push([lat0, lng0 + between(a, b) * dx]);
if ((b < level) !== (c < level)) crossings.push([lat0 - between(b, c) * dy, lng1]);
if ((d < level) !== (c < level)) crossings.push([lat1, lng0 + between(d, c) * dx]);
if ((a < level) !== (d < level)) crossings.push([lat0 - between(a, d) * dy, lng0]);
if (crossings.length === 2) segments.push(crossings);
else if (crossings.length === 4) segments.push([crossings[0], crossings[1]], [crossings[2], crossings[3]]);
}
}
return segments;
}
function pressureCenters(grid, values, radius = 8) {
const { nx, ny, dx, dy, la1, lo1 } = grid;
const centers = [];
for (let j = radius; j < ny - radius; j++) {
for (let i = 0; i < nx; i++) {
const value = values[j * nx + i];
if (value !== value) continue;
let highest = true;
let lowest = true;
for (let b = -radius; b <= radius && (highest || lowest); b++) {
for (let a = -radius; a <= radius; a++) {
if (a === 0 && b === 0) continue;
const other = values[(j + b) * nx + ((i + a + nx) % nx)];
if (other >= value) highest = false;
if (other <= value) lowest = false;
}
}
const lat = la1 - j * dy;
const lngRaw = lo1 + i * dx;
const lng = lngRaw > 180 ? lngRaw - 360 : lngRaw;
if (highest && value >= 1016) centers.push({ lat, lng, value, kind: 'H' });
if (lowest && value <= 1008) centers.push({ lat, lng, value, kind: 'L' });
}
}
return centers;
}
class IsobarLayer {
constructor(map, service, { getModel, getTime, onStatus, pane, attribution }) {
Object.assign(this, { map, service, getModel, getTime, onStatus, pane, attribution });
this.loads = new LatestLoad(service);
this.group = null;
}
start() {
this.active = true;
this.map.attributionControl.addAttribution(this.attribution);
this.onStatus({ state: 'loading' });
this.stopLoop = repeatWhileVisible(() => this.refresh(), { intervalMs: CHECK_MS, retryMs: RETRY_MS });
}
stop() {
this.active = false;
this.loads.cancel();
this.stopLoop?.();
this.map.attributionControl.removeAttribution(this.attribution);
if (this.group) this.map.removeLayer(this.group);
this.group = null;
this.result = null;
this.stopgap = null;
}
update() {
if (this.active) this.refresh().catch(() => {});
}
prefetch(time, signal) {
return this.service.load('mslp', this.getModel(), time, THIN, signal);
}
async refresh() {
if (!this.result) this.onStatus({ state: 'loading' });
const model = this.getModel();
const time = this.getTime();
try {
const result = await this.loads.get('mslp', model, time, THIN, {
stopgaps: stopgapsFor(fieldById('mslp'), model, time, THIN, { showing: this.result }),
onEarly: (early, stopgap) => this.show(early, stopgap),
});
if (result) this.show(result);
} catch (error) {
this.onStatus(loadProblem(error, this.stopgap?.problem ?? "Can't load pressure data. Retrying.", this.result?.validTime));
throw error;
}
}
show(result, stopgap = null) {
this.stopgap = stopgap;
if (result !== this.result) {
this.result = result;
this.draw();
}
this.onStatus({ state: 'ok', validTime: result.validTime, note: stopgap?.note, source: result.product });
}
shapes() {
const { grid } = this.result;
const { values } = grid;
let low = Infinity;
let high = -Infinity;
for (const value of values) {
if (value < low) low = value;
if (value > high) high = value;
}
const lines = [];
for (let level = Math.ceil(low / INTERVAL_HPA) * INTERVAL_HPA; level <= high; level += INTERVAL_HPA) {
const segments = contourSegments(grid, values, level);
if (segments.length > 0) lines.push({ major: level % 20 === 0, segments });
}
return { lines, centers: pressureCenters(grid, values) };
}
draw() {
const { lines, centers } = this.shapes();
this.renderer ??= L.canvas({ pane: this.pane, padding: 0.3 });
const layers = [];
const shifted = (segments, by) => segments.map((segment) => segment.map(([lat, lng]) => [lat, lng + by]));
for (const { major, segments } of lines) {
for (const by of [-360, 0, 360]) {
layers.push(L.polyline(shifted(segments, by), {
renderer: this.renderer,
interactive: false,
color: major ? '#ffffff' : '#dbe7f0',
opacity: major ? 0.8 : 0.5,
weight: major ? 1.4 : 0.8,
smoothFactor: 1,
}));
}
}
for (const center of centers) {
layers.push(L.marker([center.lat, center.lng], {
pane: this.pane,
interactive: false,
keyboard: false,
icon: L.divIcon({
className: `pressure-mark pressure-${center.kind}`,
html: `<b>${center.kind}</b><span>${Math.round(center.value)}</span>`,
iconSize: [44, 36],
}),
}));
}
const next = L.layerGroup(layers).addTo(this.map);
if (this.group) this.map.removeLayer(this.group);
this.group = next;
}
}
return { contourSegments, pressureCenters, IsobarLayer };
})();
const $units = (() => {
const SYSTEMS = {
imperial: { tempUnit: 'F', speedUnit: 'mph', perMs: 2.23694 },
metric: { tempUnit: 'C', speedUnit: 'km/h', perMs: 3.6 },
};
const defaultSystem = (language = '') => (/^en-US/i.test(language) ? 'imperial' : 'metric');
const tempIn = (celsius, system) => (system === 'imperial' ? (celsius * 9) / 5 + 32 : celsius);
const shortTemp = (celsius, system) => `${Math.round(tempIn(celsius, system))}°`;
const fullTemp = (celsius, system) => `${shortTemp(celsius, system)}${SYSTEMS[system].tempUnit}`;
const speedIn = (ms, system) => ms * SYSTEMS[system].perMs;
const fullSpeed = (ms, system) => `${Math.round(speedIn(ms, system))} ${SYSTEMS[system].speedUnit}`;
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const degreesToCompass = (degrees) => COMPASS[Math.round((((degrees % 360) + 360) % 360) / 22.5) % 16];
function compassToDegrees(name) {
const index = COMPASS.indexOf(name);
return index < 0 ? null : index * 22.5;
}
function describeWind(ms, fromDegrees, system) {
if (ms == null) return 'Wind not available';
if (Math.round(speedIn(ms, system)) === 0) return 'Calm';
const direction = fromDegrees == null ? '' : ` from ${degreesToCompass(fromDegrees)}`;
return `Wind${direction} at ${fullSpeed(ms, system)}`;
}
const same = (x) => x;
const toInches = (mm) => mm / 25.4;
const KINDS = {
temp: { metric: ['°C', 0, same], imperial: ['°F', 0, (c) => (c * 9) / 5 + 32] },
speed: { metric: ['km/h', 0, (ms) => ms * 3.6], imperial: ['mph', 0, (ms) => ms * 2.23694] },
rate: { metric: ['mm/h', 1, same], imperial: ['in/h', 2, toInches] },
depth: { metric: ['mm', 1, same], imperial: ['in', 2, toInches] },
depthCm: { metric: ['cm', 0, same], imperial: ['in', 1, (cm) => cm / 2.54] },
perDay: { metric: ['mm/day', 1, same], imperial: ['in/day', 2, toInches] },
pressure: { metric: ['hPa', 0, same], imperial: ['inHg', 2, (hpa) => hpa * 0.02953] },
height: { metric: ['m', 0, same], imperial: ['ft', 0, (m) => m * 3.28084] },
heightSmall: { metric: ['m', 1, same], imperial: ['ft', 1, (m) => m * 3.28084] },
distance: { metric: ['km', 1, same], imperial: ['mi', 1, (km) => km * 0.621371] },
percent: ['%', 0],
flux: ['W/m²', 0],
energy: ['J/kg', 0],
dbz: ['dBZ', 0],
micrograms: ['µg/m³', 0],
aqi: ['', 0],
};
function resolve(unit, system) {
if (typeof unit === 'object') return [unit.u, unit.dp, same];
const kind = KINDS[unit];
if (!kind) throw new Error(`Unknown unit ${unit}`);
return Array.isArray(kind) ? [kind[0], kind[1], same] : kind[system];
}
const unitLabel = (unit, system) => {
if (unit === 'direction' || unit === 'category') return '';
return resolve(unit, system)[0];
};
function formatNumber(value, unit, system) {
if (unit === 'direction') return `${Math.round(value)}°`;
if (unit === 'category') return '';
const [, decimals, convert] = resolve(unit, system);
const shown = convert(value);
return shown.toFixed(Math.abs(shown) >= 100 ? 0 : decimals).replace(/\.0+$/, '').replace(/^-0$/, '0');
}
function formatValue(value, unit, system, categories) {
if (unit === 'direction') return `from ${degreesToCompass(value)} (${Math.round(value)}°)`;
if (unit === 'category') return categories?.[Math.round(value)] ?? '';
const [label] = resolve(unit, system);
const number = formatNumber(value, unit, system);
if (!label) return number;
return /^[°%]/.test(label) ? `${number}${label}` : `${number} ${label}`;
}
return { SYSTEMS, defaultSystem, tempIn, shortTemp, fullTemp, speedIn, fullSpeed, degreesToCompass, compassToDegrees, describeWind, unitLabel, formatNumber, formatValue };
})();
const $points_layers = (() => {
const { el } = $dom;
const { boxTouchesView } = $geo;
const { repeatWhileVisible } = $schedule;
const { describeWind, formatValue } = $units;
const viewOf = (map) => {
const bounds = map.getBounds();
return { west: bounds.getWest(), east: bounds.getEast(), south: bounds.getSouth(), north: bounds.getNorth() };
};
const GDACS_LIST = 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC&alertlevel=green;orange;red&pageSize=30';
const SWATH_COLORS = { Poly_Green: '#7fd35a', Poly_Orange: '#f7963b', Poly_Red: '#e0342b' };
class CycloneLayer {
constructor(map, { onStatus, onStorms, pane, attribution }) {
Object.assign(this, { map, onStatus, onStorms, pane, attribution });
this.group = null;
this.storms = [];
}
start() {
this.active = true;
this.map.attributionControl.addAttribution(this.attribution);
this.onStatus({ state: 'loading' });
this.stopLoop = repeatWhileVisible(() => this.refresh(), { intervalMs: 30 * 60_000, retryMs: 5 * 60_000 });
}
stop() {
this.active = false;
this.stopLoop?.();
this.map.attributionControl.removeAttribution(this.attribution);
if (this.group) this.map.removeLayer(this.group);
this.group = null;
this.onStorms([]);
}
async refresh() {
try {
const response = await fetch(GDACS_LIST, { signal: AbortSignal.timeout(30_000) });
if (!response.ok) throw new Error(`GDACS returned ${response.status}`);
const { features = [] } = await response.json();
const current = features.filter((feature) => String(feature.properties.iscurrent).toLowerCase() === 'true');
const paths = await Promise.all(current.map((storm) => fetch(storm.properties.url.geometry, { signal: AbortSignal.timeout(30_000) })
.then((reply) => (reply.ok ? reply.json() : null))
.catch(() => null)));
if (!this.active) return;
this.draw(current, paths.map((path) => path ?? { features: [] }));
const count = current.length;
const noTracks = count > 0 && paths.every((path) => path === null);
this.onStatus({
state: 'ok',
checkedAt: Date.now(),
note: `${count === 0 ? 'No active cyclones' : count === 1 ? '1 active cyclone' : `${count} active cyclones`}${noTracks ? ', tracks unavailable here' : ''}`,
});
} catch (error) {
if (this.active) this.onStatus({ state: 'error', message: "Can't reach GDACS. Retrying." });
throw error;
}
}
describe(storm, path) {
const { name, alertlevel: level, severitydata: severity, country } = storm.properties;
const [lng, lat] = storm.geometry.coordinates;
const swaths = [];
const tracks = [];
for (const part of path.features ?? []) {
const { Class: kind, polygonlabel: label, forecast } = part.properties;
const type = part.geometry?.type;
if ((type === 'Polygon' || type === 'MultiPolygon') && SWATH_COLORS[kind] && /km\/h$/.test(label ?? '')) {
swaths.push({ part, color: SWATH_COLORS[kind] });
} else if (type === 'LineString' && /^Line_/.test(kind ?? '')) {
tracks.push({ part, ahead: String(forecast).toLowerCase() === 'true' });
}
}
const popup = () => el('div', { class: 'map-popup' },
el('strong', { text: name }),
el('p', { text: severity?.severitytext ?? 'Tropical cyclone' }),
country ? el('p', { text: `Near ${country}` }) : null,
el('p', { class: 'popup-note', text: 'The line is its track, dashed where forecast. Shading shows wind of 60, 90 and 120 km/h. From GDACS.' }),
);
return { name, lat, lng, level: String(level).toLowerCase(), popup, swaths, tracks };
}
draw(storms, paths) {
const described = storms.map((storm, index) => this.describe(storm, paths[index]));
this.renderer ??= L.svg({ pane: this.pane });
const layers = [];
for (const { name, lat, lng, level, popup, swaths, tracks } of described) {
for (const { part, color } of swaths) {
layers.push(L.geoJSON(part, { renderer: this.renderer, interactive: false, style: () => ({ color, weight: 1, opacity: 0.8, fillColor: color, fillOpacity: 0.16 }) }));
}
for (const { part, ahead } of tracks) {
layers.push(L.geoJSON(part, { renderer: this.renderer, interactive: false, style: () => ({ color: '#ffffff', weight: 1.6, opacity: 0.9, dashArray: ahead ? '4 5' : null }) }));
}
layers.push(L.marker([lat, lng], {
pane: this.pane,
icon: L.divIcon({ className: `cyclone-mark cyclone-${level}`, iconSize: [26, 26] }),
title: name,
}).bindPopup(popup));
}
const next = L.layerGroup(layers).addTo(this.map);
if (this.group) this.map.removeLayer(this.group);
this.group = next;
this.reportStorms(described);
}
reportStorms(described) {
this.storms = described.map(({ name, lat, lng }) => ({ name, lat, lng }));
this.onStorms(this.storms);
}
}
const IEM = 'https://mesonet.agron.iastate.edu';
const MIN_ZOOM = 4;
const MAX_NETWORKS = 8;
const REPORTS_EVERY = { intervalMs: 10 * 60_000, retryMs: 3 * 60_000 };
const REPORTS_KEEP_MS = 8 * 60_000;
const REPORTS_RETRY_MS = 2 * 60_000;
function flightCategory(props) {
const visibility = props.vsby;
const ceilings = [1, 2, 3, 4]
.filter((n) => ['BKN', 'OVC', 'VV'].includes(props[`skyc${n}`]))
.map((n) => props[`skyl${n}`])
.filter((height) => height != null);
const ceiling = ceilings.length ? Math.min(...ceilings) : Infinity;
if ((visibility != null && visibility < 1) || ceiling < 500) return 'LIFR';
if ((visibility != null && visibility < 3) || ceiling < 1000) return 'IFR';
if ((visibility != null && visibility <= 5) || ceiling <= 3000) return 'MVFR';
return 'VFR';
}
const CATEGORY_COLORS = { VFR: '#3fd06a', MVFR: '#4f9dff', IFR: '#ff5c5c', LIFR: '#ff5cf0' };
const fToC = (f) => ((f - 32) * 5) / 9;
const knotsToMs = (knots) => knots * 0.514444;
class AirportLayer {
constructor(map, { onStatus, pane, attribution, getSystem, onForecast }) {
Object.assign(this, { map, onStatus, pane, attribution, getSystem, onForecast });
this.group = null;
this.networks = null;
this.loaded = new Map();
this.refreshSoon = this.refreshSoon.bind(this);
}
start() {
this.active = true;
this.map.attributionControl.addAttribution(this.attribution);
this.map.on('moveend', this.refreshSoon);
this.onStatus({ state: 'loading' });
this.stopLoop = repeatWhileVisible(() => this.refresh(), REPORTS_EVERY);
}
stop() {
this.active = false;
this.stopLoop?.();
this.map.off('moveend', this.refreshSoon);
this.map.attributionControl.removeAttribution(this.attribution);
clearTimeout(this.timer);
if (this.group) this.map.removeLayer(this.group);
this.group = null;
this.loaded.clear();
}
refreshSoon() {
clearTimeout(this.timer);
this.timer = setTimeout(() => this.refresh().catch(() => {}), 500);
}
async ensureNetworks() {
if (this.networks) return;
const response = await fetch(`${IEM}/geojson/networks.geojson`, { signal: AbortSignal.timeout(30_000) });
if (!response.ok) throw new Error(`IEM returned ${response.status}`);
const { features } = await response.json();
this.networks = features.filter((feature) => /_ASOS$/.test(feature.id) && feature.geometry).map((feature) => {
const ring = feature.geometry.coordinates[0];
const lngs = ring.map((point) => point[0]);
const lats = ring.map((point) => point[1]);
return { id: feature.id, box: { west: Math.min(...lngs), east: Math.max(...lngs), south: Math.min(...lats), north: Math.max(...lats) } };
});
}
async loadNetwork({ id }) {
try {
const response = await fetch(`${IEM}/api/1/currents.geojson?network=${id}`, { signal: AbortSignal.timeout(30_000) });
if (!response.ok) throw new Error(`IEM returned ${response.status}`);
const { features = [] } = await response.json();
this.loaded.set(id, { at: Date.now(), features });
} catch (error) {
this.loaded.set(id, { at: Date.now() - REPORTS_KEEP_MS + REPORTS_RETRY_MS, features: this.loaded.get(id)?.features ?? [], problem: error });
throw error;
}
}
async refresh() {
if (!this.active) return;
let failure = null;
try {
await this.ensureNetworks();
if (this.map.getZoom() < MIN_ZOOM) {
this.onStatus({ state: 'outside', message: 'Zoom in to see airports.' });
return;
}
const view = viewOf(this.map);
const visible = this.networks.filter((network) => boxTouchesView(network.box, view));
if (visible.length > MAX_NETWORKS * 4) {
this.onStatus({ state: 'outside', message: 'Zoom in to see airports.' });
return;
}
const stale = Date.now() - REPORTS_KEEP_MS;
const wanted = visible.filter((network) => (this.loaded.get(network.id)?.at ?? 0) < stale).slice(0, MAX_NETWORKS);
const replies = await Promise.allSettled(wanted.map((network) => this.loadNetwork(network)));
if (!this.active) return;
failure = replies.find(({ status }) => status === 'rejected')?.reason;
const problems = visible.map(({ id }) => this.loaded.get(id)?.problem).filter(Boolean);
if (problems.length > 0 && problems.length === visible.length) throw problems[0];
this.draw(visible);
const missing = visible.some((network) => !this.loaded.has(network.id));
if (missing) this.refreshSoon();
this.onStatus({ state: 'ok', checkedAt: Date.now(), note: problems.length > 0 ? 'Some airports are missing' : null });
} catch (error) {
if (this.active) this.onStatus({ state: 'error', message: "Can't reach the airport feed. Retrying." });
throw error;
}
if (failure) throw failure; // so that the next try comes sooner
}
stationsIn(networks) {
const stations = [];
for (const network of networks) {
for (const feature of this.loaded.get(network.id)?.features ?? []) {
if (!feature.geometry || feature.properties.tmpf == null) continue;
const [lng, lat] = feature.geometry.coordinates;
const category = flightCategory(feature.properties);
stations.push({ lat, lng, props: feature.properties, category, color: CATEGORY_COLORS[category] });
}
}
return stations;
}
draw(networks) {
this.renderer ??= L.canvas({ pane: this.pane, padding: 0.2 });
const markers = this.stationsIn(networks).map(({ lat, lng, props, category, color }) => {
const marker = L.circleMarker([lat, lng], {
renderer: this.renderer,
radius: 4.5,
color: '#07101c',
weight: 1,
fillColor: color,
fillOpacity: 1,
});
marker.bindPopup(() => this.popup(props, category, lat, lng), { pane: 'popupPane' });
return marker;
});
const next = L.layerGroup(markers).addTo(this.map);
if (this.group) this.map.removeLayer(this.group);
this.group = next;
}
popup(props, category, lat, lng) {
const system = this.getSystem();
const row = (label, value) => (value == null ? null : el('div', { class: 'popup-row' }, el('span', { text: label }), el('span', { text: value })));
const when = props.utc_valid ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(props.utc_valid)) : null;
return el('div', { class: 'map-popup' },
el('strong', { text: `${props.name ?? props.station} (${props.station})` }),
row('Flight rules', category),
row('Temperature', props.tmpf == null ? null : formatValue(fToC(props.tmpf), 'temp', system)),
row('Dew point', props.dwpf == null ? null : formatValue(fToC(props.dwpf), 'temp', system)),
row('Humidity', props.relh == null ? null : `${Math.round(props.relh)}%`),
row('Wind', props.sknt == null ? null : describeWind(knotsToMs(props.sknt), props.drct, system).replace(/^Wind /, '')),
row('Visibility', props.vsby == null ? null : formatValue(props.vsby * 1.60934, 'distance', system)),
row('Altimeter', props.alti == null ? null : formatValue(props.alti * 33.8639, 'pressure', system)),
row('Reported', when),
props.raw ? el('p', { class: 'popup-raw', text: props.raw }) : null,
el('button', { type: 'button', class: 'text-button', text: 'Open forecast here', onClick: () => this.onForecast({ lat, lng }) }),
);
}
}
const EONET = 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=14';
const EVENT_COLORS = { wildfires: '#ff6a2b', volcanoes: '#ff3b3b', severeStorms: '#c77dff', floods: '#4f9dff', seaLakeIce: '#cfe6ff', earthquakes: '#ffd84a', landslides: '#b98a46', drought: '#d9b36a', dustHaze: '#d9c27a', manmade: '#ffffff', snow: '#ffffff', tempExtremes: '#ff9c8f', waterColor: '#3fd0c0' };
class EventLayer {
constructor(map, { onStatus, pane, attribution }) {
Object.assign(this, { map, onStatus, pane, attribution });
this.group = null;
}
start() {
this.active = true;
this.map.attributionControl.addAttribution(this.attribution);
this.onStatus({ state: 'loading' });
this.stopLoop = repeatWhileVisible(() => this.refresh(), { intervalMs: 60 * 60_000, retryMs: 5 * 60_000 });
}
stop() {
this.active = false;
this.stopLoop?.();
this.map.attributionControl.removeAttribution(this.attribution);
if (this.group) this.map.removeLayer(this.group);
this.group = null;
}
async refresh() {
try {
const response = await fetch(EONET, { signal: AbortSignal.timeout(30_000) });
if (!response.ok) throw new Error(`NASA returned ${response.status}`);
const { events = [] } = await response.json();
if (!this.active) return;
this.draw(this.pointsFrom(events));
this.onStatus({ state: 'ok', checkedAt: Date.now(), note: `${events.length} event${events.length === 1 ? '' : 's'} with news in the last 2 weeks` });
} catch (error) {
if (this.active) this.onStatus({ state: 'error', message: "Can't reach NASA EONET. Retrying." });
throw error;
}
}
pointsFrom(events) {
const points = [];
for (const event of events) {
const latest = event.geometry?.at(-1);
if (!latest) continue;
const point = latest.type === 'Point' ? latest.coordinates : latest.coordinates?.[0]?.[0];
if (!point) continue;
const category = event.categories?.[0];
points.push({
lat: point[1],
lng: point[0],
color: EVENT_COLORS[category?.id] ?? '#ffffff',
popup: () => el('div', { class: 'map-popup' },
el('strong', { text: event.title }),
el('p', { text: category?.title ?? 'Natural event' }),
el('p', { class: 'popup-note', text: `Last update ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(latest.date))}. From NASA EONET.` }),
),
});
}
return points;
}
draw(points) {
this.renderer ??= L.canvas({ pane: this.pane, padding: 0.2 });
const markers = points.map(({ lat, lng, color, popup }) => L.circleMarker([lat, lng], {
renderer: this.renderer,
radius: 5,
color: '#07101c',
weight: 1,
fillColor: color,
fillOpacity: 0.95,
}).bindPopup(popup));
const next = L.layerGroup(markers).addTo(this.map);
if (this.group) this.map.removeLayer(this.group);
this.group = next;
}
}
return { CycloneLayer, flightCategory, AirportLayer, EventLayer };
})();
const $globe_layers = (() => {
const { AlertsLayer, stormColor } = $alerts_layer;
const { ALERT_MAP } = $config;
const { el } = $dom;
const { FieldLayer } = $field_layer;
const { FlowLayer } = $flow_layer;
const { addPaintedField, clearWhiteTemplate, cloudTemplate, fieldTemplate, GlobeFeatures, GlobeMarkers, GlobeTiles, removePaintedField } = $globe;
const { GlobeParticles } = $globe_flow;
const { arcgisTemplate, boundsFromCorners, contourFeatures, pointFeatures, sourceBounds, wmsTemplate } = $globe_helpers;
const { ArcgisLayer, GibsLayer, NOAA_SERVICES, RainViewerLayer } = $image_layers;
const { IsobarLayer } = $isobars;
const { AirportLayer, CycloneLayer, EventLayer } = $points_layers;
const { WmsLayer } = $wms_layer;
const FIELD_MAX_ZOOM = 6;
class GlobeFieldLayer extends FieldLayer {
painted = new Map(); // template to key
draw() {
const key = addPaintedField(this.result.grid, this.lookup, this.sample);
const template = fieldTemplate(key);
this.painted.set(template, key);
if (this.layer) {
this.layer.setUrl(template);
return;
}
this.layer = new GlobeTiles(template, { tileSize: 256, maxzoom: FIELD_MAX_ZOOM, pane: this.pane, opacity: this.opacity })
.on('dropped', (event) => this.forget(event.template))
.addTo(this.map);
}
forget(template) {
removePaintedField(this.painted.get(template));
this.painted.delete(template);
}
stop() {
super.stop();
for (const template of [...this.painted.keys()]) this.forget(template);
}
}
class GlobeFlowLayer extends FlowLayer {
velocityData() {
return this.result.grid;
}
attach() {
this.layer = new GlobeParticles(this.map, this.result.grid, this.style);
}
detach() {
this.layer?.remove();
this.layer = null;
}
}
class GlobeWmsLayer extends WmsLayer {
makeFrame(spec, time) {
const { options } = this;
const pane = spec.pane ?? options.pane;
const url = wmsTemplate(spec.url, spec.layer, time);
const isSatellite = pane === 'satelliteWorld' || pane === 'satelliteGoes';
return new GlobeTiles(isSatellite ? cloudTemplate(url, pane === 'satelliteGoes') : url, {
tileSize: 512,
bounds: sourceBounds(spec.box),
pane,
opacity: 0,
attribution: options.attribution,
});
}
}
class GlobeGibsLayer extends GibsLayer {
makeLayer() {
const { level, bounds } = this.entry;
return new GlobeTiles(this.template(this.time), {
tileSize: 256,
maxzoom: level,
bounds: boundsFromCorners(bounds),
pane: this.pane,
opacity: this.opacity,
attribution: this.attribution,
});
}
}
class GlobeArcgisLayer extends ArcgisLayer {
makeLayer() {
const { service, image, show, clearWhite } = this.entry;
const url = arcgisTemplate(`${NOAA_SERVICES}/${service}`, { image, show });
return new GlobeTiles(clearWhite ? clearWhiteTemplate(url) : url, {
tileSize: 512,
pane: this.pane,
opacity: this.opacity,
attribution: this.attribution,
});
}
}
class GlobeRainViewerLayer extends RainViewerLayer {
tileLayer(path, opacity) {
return new GlobeTiles(this.tileUrl(path), {
tileSize: 512,
maxzoom: 7,
pane: this.pane,
opacity,
attribution: this.attribution,
});
}
}
class GlobeAlertsLayer extends AlertsLayer {
makeMapLayer(onStatus) {
return new GlobeWmsLayer(this.map, ALERT_MAP, onStatus);
}
draw(features) {
const shaped = features.filter((feature) => feature.geometry).map((feature) => ({
type: 'Feature',
geometry: feature.geometry,
properties: { color: stormColor(feature) },
}));
const next = new GlobeFeatures(this.map, {
pane: 'storms',
data: { type: 'FeatureCollection', features: shaped },
layers: [
{ type: 'fill', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.22 } },
{ type: 'line', paint: { 'line-color': '#07101c', 'line-width': 4.5, 'line-opacity': 0.85 } },
{ type: 'line', paint: { 'line-color': ['get', 'color'], 'line-width': 2 } },
],
});
if (this.drawn) this.map.removeLayer(this.drawn);
this.drawn = next;
}
}
class GlobeIsobarLayer extends IsobarLayer {
draw() {
const { lines, centers } = this.shapes();
const next = {
shapes: new GlobeFeatures(this.map, {
pane: this.pane,
data: contourFeatures(lines),
layers: [{ type: 'line', paint: { 'line-color': ['get', 'color'], 'line-opacity': ['get', 'opacity'], 'line-width': ['get', 'width'] } }],
}),
marks: new GlobeMarkers(this.map, centers.map(({ lat, lng, value, kind }) => ({
lat,
lng,
element: el('div', { class: `pressure-mark pressure-${kind} globe-mark` }, el('b', { text: kind }), el('span', { text: String(Math.round(value)) })),
}))),
remove() {
this.shapes.remove();
this.marks.remove();
},
};
if (this.group) this.map.removeLayer(this.group);
this.group = next;
}
}
class GlobeCycloneLayer extends CycloneLayer {
draw(storms, paths) {
const described = storms.map((storm, index) => this.describe(storm, paths[index]));
const features = described.flatMap(({ swaths, tracks }) => [
...swaths.map(({ part, color }) => ({ type: 'Feature', geometry: part.geometry, properties: { color } })),
...tracks.map(({ part, ahead }) => ({ type: 'Feature', geometry: part.geometry, properties: { ahead } })),
]);
const isArea = ['in', ['geometry-type'], ['literal', ['Polygon', 'MultiPolygon']]];
const isTrack = (ahead) => ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'ahead'], ahead]];
const next = {
shapes: new GlobeFeatures(this.map, {
pane: 'storms',
data: { type: 'FeatureCollection', features },
layers: [
{ type: 'fill', filter: isArea, paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.16 } },
{ type: 'line', filter: isArea, paint: { 'line-color': ['get', 'color'], 'line-width': 1, 'line-opacity': 0.8 } },
{ type: 'line', filter: isTrack(false), paint: { 'line-color': '#ffffff', 'line-width': 1.6, 'line-opacity': 0.9 } },
{ type: 'line', filter: isTrack(true), paint: { 'line-color': '#ffffff', 'line-width': 1.6, 'line-opacity': 0.9, 'line-dasharray': [2.5, 3] } },
],
}),
marks: new GlobeMarkers(this.map, described.map(({ name, lat, lng, level, popup }) => ({
lat,
lng,
popup,
element: el('button', { type: 'button', class: `cyclone-mark cyclone-${level} globe-cyclone`, title: name, 'aria-label': name }),
}))),
remove() {
this.shapes.remove();
this.marks.remove();
},
};
if (this.group) this.map.removeLayer(this.group);
this.group = next;
this.reportStorms(described);
}
}
const circles = (radius, opacity) => [{
type: 'circle',
paint: {
'circle-radius': radius,
'circle-color': ['get', 'color'],
'circle-opacity': opacity,
'circle-stroke-color': '#07101c',
'circle-stroke-width': 1,
},
}];
class GlobeAirportLayer extends AirportLayer {
draw(networks) {
const stations = this.stationsIn(networks);
const next = new GlobeFeatures(this.map, {
pane: this.pane,
data: pointFeatures(stations),
layers: circles(4.5, 1),
onClick: (hit) => {
const { lat, lng, props, category } = stations[hit.properties.index];
this.map.openPopup(lat, lng, this.popup(props, category, lat, lng));
},
});
if (this.group) this.map.removeLayer(this.group);
this.group = next;
}
}
class GlobeEventLayer extends EventLayer {
draw(points) {
const next = new GlobeFeatures(this.map, {
pane: this.pane,
data: pointFeatures(points),
layers: circles(5, 0.95),
onClick: (hit) => {
const { lat, lng, popup } = points[hit.properties.index];
this.map.openPopup(lat, lng, popup());
},
});
if (this.group) this.map.removeLayer(this.group);
this.group = next;
}
}
return { GlobeFieldLayer, GlobeFlowLayer, GlobeWmsLayer, GlobeGibsLayer, GlobeArcgisLayer, GlobeRainViewerLayer, GlobeAlertsLayer, GlobeIsobarLayer, GlobeCycloneLayer, GlobeAirportLayer, GlobeEventLayer };
})();
const $grid_service = (() => {
const { fieldById, sourceFor } = $catalog_fields;
const { SharedJob } = $jobs;
const { ENDS_SOONER, productFor, runsFor } = $sources;
const { VERSION } = $version;
const CACHE_SIZE = 12;
const TIMEOUT_MS = 300_000;
const GRACE_MS = 5_000;
const HOUR = 3_600_000;
const RECHECK_MS = 10 * 60_000;
const startWorker = () => new Worker(new URL(`./grid-worker.js${VERSION}`, import.meta.url), { type: 'module' });
class GridService {
constructor({ makeWorker = startWorker } = {}) {
this.makeWorker = makeWorker;
this.worker = null;
this.waiting = new Map();
this.cache = new Map();
this.jobs = new Map();
this.nextId = 1;
}
ensureWorker() {
if (this.worker) return this.worker;
const worker = this.makeWorker();
worker.onmessage = ({ data }) => {
const reply = this.waiting.get(data.id);
if (!reply) return;
if (data.ok) reply.resolve(data);
else reply.reject(new Error(data.message));
};
worker.onerror = (event) => this.restart(new Error(event.message || 'Data worker failed'));
this.worker = worker;
return worker;
}
restart(error) {
this.worker?.terminate();
this.worker = null;
for (const reply of [...this.waiting.values()]) reply.reject(error);
}
load(fieldId, model, time, thin = 1, signal) {
const hour = Math.round(time / HOUR) * HOUR;
const source = sourceFor(fieldById(fieldId), model);
const [newest] = runsFor(productFor(source.product, thin), source.fields, hour);
if (!newest) return Promise.reject(new Error(ENDS_SOONER));
const key = [fieldId, source.product, thin, newest.run, newest.hour].join('|');
const kept = this.cache.get(key);
if (kept && kept.until > Date.now()) {
this.cache.delete(key); // so that the most recently used is last
this.cache.set(key, kept);
return Promise.resolve(kept.result);
}
let job = this.jobs.get(key);
if (!job || job.isCancelled) {
job = new SharedJob((stop) => this.ask({ fieldId, model, time: hour, thin }, stop));
this.jobs.set(key, job);
const forget = () => {
if (this.jobs.get(key) === job) this.jobs.delete(key);
};
job.promise.then((result) => {
forget();
this.cache.delete(key);
this.cache.set(key, { result, until: result.run === newest.run ? Infinity : Date.now() + RECHECK_MS });
if (this.cache.size > CACHE_SIZE) this.cache.delete(this.cache.keys().next().value);
}, forget);
}
return job.join(signal);
}
ask(request, signal) {
return new Promise((resolve, reject) => {
const id = this.nextId++;
const finish = (settle) => (value) => {
this.waiting.delete(id);
clearTimeout(timer);
settle(value);
};
let timer = setTimeout(() => {
this.worker?.postMessage({ cancel: id });
timer = setTimeout(() => this.restart(new Error('Data download timed out')), GRACE_MS);
}, TIMEOUT_MS);
this.waiting.set(id, { resolve: finish(resolve), reject: finish(reject) });
signal.addEventListener('abort', () => {
if (!this.waiting.has(id)) return;
this.worker?.postMessage({ cancel: id });
this.waiting.get(id).reject(signal.reason);
}, { once: true });
this.ensureWorker().postMessage({ id, ...request });
});
}
}
return { GridService };
})();
const $libraries = (() => {
const vendor = (path) => new URL(`../vendor/${path}`, import.meta.url).href;
function add(tag, properties) {
return new Promise((resolve, reject) => {
const element = Object.assign(document.createElement(tag), properties);
element.addEventListener('load', resolve, { once: true });
element.addEventListener('error', () => {
element.remove();
reject(new Error(`${properties.src ?? properties.href} didn't load`));
}, { once: true });
if (tag === 'link') document.head.prepend(element);
else document.head.append(element);
});
}
const script = (path) => add('script', { src: vendor(path), async: false });
const once = (load) => {
let loading = null;
return () => {
loading ??= load().catch((error) => {
loading = null;
throw error;
});
return loading;
};
};
const loadMapLibre = once(() => script('maplibre-gl/maplibre-gl.js'));
const loadLeaflet = once(() => Promise.all([
add('link', { rel: 'stylesheet', href: vendor('leaflet/leaflet.css') }),
loadMapLibre(),
script('leaflet/leaflet.js'),
script('maplibre-gl-leaflet/leaflet-maplibre-gl.js'),
script('leaflet-velocity/leaflet-velocity.min.js'),
]));
return { loadMapLibre, loadLeaflet };
})();
const $panel = (() => {
const { el } = $dom;
const { legendGradient, legendLabels } = $palettes;
const { describeStatus } = $status;
const { formatNumber, unitLabel } = $units;
const { gibsLegendUrl, loadArcgisLegend } = $image_layers;
const byId = (id) => document.getElementById(id);
class Panel {
constructor({ overlays, groups, fills, models, getSystem, onOverlay, onFill, onClearFill, onOpacity, onModel, pinned, onPinned }) {
Object.assign(this, { overlays, groups, fills, getSystem, onOverlay, onFill, onClearFill, onOpacity, onPinned });
this.pinned = new Set(pinned);
this.rows = new Map();
this.fillItems = new Map();
this.activeFill = null;
this.status = new Map();
this.overlayList = byId('layer-list');
this.fillActive = byId('fill-active');
this.fillGroups = byId('fill-groups');
this.filterInput = byId('layer-filter');
this.filterEmpty = byId('filter-empty');
for (const overlay of overlays) this.addOverlayRow(overlay);
this.renderFillGroups();
this.filterInput.addEventListener('input', () => this.applyFilter());
const select = byId('model-select');
select.replaceChildren(...models.map(({ id, name }) => el('option', { value: id, text: name })));
select.addEventListener('change', () => onModel(select.value));
this.modelSelect = select;
byId('layers-toggle').addEventListener('click', () => this.openOnPhone(!document.body.classList.contains('layers-open')));
}
setModel(model) {
this.modelSelect.value = model;
}
openOnPhone(open) {
const button = byId('layers-toggle');
document.body.classList.toggle('layers-open', open);
button.setAttribute('aria-expanded', String(open));
button.textContent = open ? 'Back to the map' : 'All layers';
}
closeOnPhone() {
this.openOnPhone(false);
}
addOverlayRow({ id, name, legend, hint, extras }) {
const status = el('span', { class: 'layer-status' });
const legendBox = el('span', { class: 'legend' });
const button = el('button', {
type: 'button',
class: 'layer-toggle',
'aria-pressed': 'false',
onClick: () => this.onOverlay(id, button.getAttribute('aria-pressed') !== 'true'),
},
el('span', { class: 'lamp', 'aria-hidden': 'true' }),
el('span', { class: 'layer-name', text: name }),
status,
legendBox,
);
const extra = extras ? extras() : null;
if (extra) extra.classList.add('row-extra');
const item = el('li', { class: 'layer-item' }, button, extra);
this.overlayList.append(item);
this.rows.set(id, { button, status, legendBox, item, legend, hint, extra });
this.renderOverlayLegend(id);
}
renderOverlayLegend(id) {
const { legend, legendBox, hint } = this.rows.get(id);
const content = typeof legend === 'function' ? legend(this.getSystem()) : legend;
if (content) {
const bar = el('span', { class: 'legend-bar' });
bar.style.background = `linear-gradient(to right, ${content.stops.join(', ')})`;
legendBox.replaceChildren(bar, el('span', { class: 'legend-ends' }, el('span', { text: content.low }), el('span', { text: content.high })));
} else if (hint) {
legendBox.replaceChildren(el('span', { class: 'legend-note', text: hint }));
}
}
setOverlayOn(id, on) {
const row = this.rows.get(id);
row.button.setAttribute('aria-pressed', String(on));
row.item.classList.toggle('is-on', on);
this.renderStatus(id);
}
setStatus(id, status) {
this.status.set(id, status);
this.renderStatus(id);
}
renderStatus(id) {
const row = this.rows.get(id);
if (row) {
const on = row.button.getAttribute('aria-pressed') === 'true';
const { text, tone } = on ? describeStatus(this.status.get(id)) : { text: '', tone: 'normal' };
row.status.textContent = text;
row.status.className = `layer-status tone-${tone}`;
}
if (this.activeFill?.id === id) {
const { text, tone } = describeStatus(this.status.get(id));
const line = this.fillActive.querySelector('.layer-status');
if (line) {
line.textContent = text;
line.className = `layer-status tone-${tone}`;
}
}
}
refreshStatuses() {
for (const id of this.rows.keys()) this.renderStatus(id);
if (this.activeFill) this.renderStatus(this.activeFill.id);
}
refreshLegends() {
for (const id of this.rows.keys()) this.renderOverlayLegend(id);
if (this.activeFill) this.renderActive();
}
renderFillGroups() {
this.fillItems.clear();
const opened = new Set(this.groupNodes().filter((group) => group.open).map((group) => group.dataset.group));
const pinnedEntries = this.fills.filter((entry) => this.pinned.has(entry.id));
const sections = [
...(pinnedEntries.length ? [{ id: 'pinned', name: 'Pinned', entries: pinnedEntries }] : []),
...this.groups.map((group) => ({ ...group, entries: this.fills.filter((entry) => entry.group === group.id) })),
];
const nodes = sections.filter((section) => section.entries.length > 0).map((section) => {
const items = section.entries.map((entry) => this.fillRow(entry));
const list = el('ul', { class: 'fill-list' }, ...items);
return el('details', { class: 'fill-group', 'data-group': section.id, open: section.id === 'pinned' || opened.has(section.id) },
el('summary', {}, el('span', { text: section.name }), el('span', { class: 'fill-count', text: String(section.entries.length) })),
list,
);
});
this.fillGroups.replaceChildren(...nodes);
this.markActiveFill();
this.applyFilter();
}
groupNodes() {
return [...this.fillGroups.querySelectorAll('.fill-group')];
}
refocusStar(groupId, entryId) {
const nodes = this.groupNodes();
const group = nodes.find((node) => node.dataset.group === groupId) ?? nodes[0];
const star = [...group.querySelectorAll('.pin-button')].find((button) => button.dataset.pin === entryId);
(star ?? group.querySelector('summary')).focus({ preventScroll: true });
}
fillRow(entry) {
const pressedStar = this.pinned.has(entry.id);
const pick = el('button', {
type: 'button',
class: 'fill-item',
'aria-pressed': 'false',
'data-fill': entry.id,
title: entry.about,
text: entry.name,
onClick: () => this.onFill(entry.id),
});
const star = el('button', {
type: 'button',
class: 'pin-button',
'data-pin': entry.id,
'aria-pressed': String(pressedStar),
'aria-label': `${pressedStar ? 'Unpin' : 'Pin'} ${entry.name}`,
title: pressedStar ? 'Unpin' : 'Pin to the top',
text: pressedStar ? '★' : '☆',
onClick: () => {
if (this.pinned.has(entry.id)) this.pinned.delete(entry.id);
else this.pinned.add(entry.id);
this.onPinned([...this.pinned]);
const group = star.closest('.fill-group').dataset.group;
this.renderFillGroups();
this.refocusStar(group, entry.id);
},
});
const row = el('li', { class: 'fill-row', 'data-search': `${entry.name} ${entry.about} ${entry.source ?? ''}`.toLowerCase() }, pick, star);
const known = this.fillItems.get(entry.id) ?? [];
known.push(pick);
this.fillItems.set(entry.id, known);
return row;
}
applyFilter() {
const query = this.filterInput.value.trim().toLowerCase();
const words = query.split(/\s+/).filter(Boolean);
const wasFiltering = this.filtering;
this.filtering = words.length > 0;
let shown = 0;
for (const group of this.groupNodes()) {
let visible = 0;
for (const row of group.querySelectorAll('.fill-row')) {
const match = words.every((word) => row.dataset.search.includes(word));
row.hidden = !match;
if (match) visible += 1;
}
group.hidden = visible === 0;
if (this.filtering) group.open = true;
else if (wasFiltering && group.dataset.group !== 'pinned') group.open = false;
shown += visible;
}
this.filterEmpty.hidden = shown > 0;
}
markActiveFill() {
for (const [id, buttons] of this.fillItems) {
for (const button of buttons) button.setAttribute('aria-pressed', String(this.activeFill?.id === id));
}
}
setActiveFill(entry, { opacity }) {
this.activeFill = entry;
this.activeOpacity = opacity;
this.markActiveFill();
this.renderActive();
document.body.classList.toggle('has-fill', Boolean(entry));
}
renderActive() {
const entry = this.activeFill;
if (!entry) {
this.fillActive.replaceChildren();
this.fillActive.hidden = true;
return;
}
this.fillActive.hidden = false;
const slider = el('input', {
type: 'range', min: '20', max: '100', value: String(Math.round(this.activeOpacity * 100)),
'aria-label': `Opacity of ${entry.name}`,
onInput: (event) => {
this.activeOpacity = Number(event.target.value) / 100;
this.onOpacity(this.activeOpacity);
},
});
this.fillActive.replaceChildren(
el('div', { class: 'fill-head' },
el('strong', { text: entry.name }),
el('button', { type: 'button', class: 'quiet-button', text: 'Clear', onClick: () => this.onClearFill() }),
),
el('p', { class: 'layer-status' }),
this.buildLegend(entry),
el('p', { class: 'fill-about', text: entry.about }),
el('label', { class: 'opacity-control' }, el('span', { text: 'Opacity' }), slider),
);
this.renderStatus(entry.id);
}
buildLegend(entry) {
const system = this.getSystem();
if (entry.categories) {
return el('div', { class: 'legend-categories' }, ...entry.categories.slice(1).map((label, index) => {
const swatch = el('span', { class: 'legend-swatch' });
swatch.style.background = entry.ramp.stops[index + 1][1];
return el('span', { class: 'legend-category' }, swatch, label);
}));
}
if (entry.ramp) {
const unit = unitLabel(entry.unit, system);
const bar = el('span', { class: 'legend-bar' });
bar.style.background = legendGradient(entry.ramp);
const ticks = el('span', { class: 'legend-ticks' }, ...legendLabels(entry.ramp).map(({ value, position }) => {
const tick = el('span', { text: formatNumber(value, entry.unit, system) });
tick.style.left = `${position}%`;
return tick;
}));
return el('div', { class: 'legend-block' }, bar, ticks, unit ? el('span', { class: 'legend-unit', text: unit }) : null);
}
if (entry.kind === 'gibs') {
const url = gibsLegendUrl(entry);
return url ? el('img', { class: 'legend-image', src: url, alt: `Color key for ${entry.name}`, loading: 'lazy' }) : el('div', { class: 'legend-block' });
}
if (entry.kind === 'arcgis') {
const box = el('div', { class: 'legend-swatches' });
loadArcgisLegend(entry).then((rows) => {
if (this.activeFill !== entry) return;
box.replaceChildren(...rows.map(({ label, image }) => el('span', { class: 'legend-category' }, el('img', { src: image, alt: '' }), label)));
}).catch(() => {});
return box;
}
return el('div', { class: 'legend-block' });
}
}
return { Panel };
})();
const $store = (() => {
const PREFIX = 'isobar.';
function load(key, fallback) {
try {
const value = localStorage.getItem(PREFIX + key);
return value === null ? fallback : JSON.parse(value);
} catch {
return fallback;
}
}
function save(key, value) {
try {
localStorage.setItem(PREFIX + key, JSON.stringify(value));
} catch {
}
}
return { load, save };
})();
const $search = (() => {
const { el } = $dom;
const { formatCoordinates } = $format;
const { pointInBoxes } = $geo;
const { load, save } = $store;
const GEOCODER = 'https://geocoding-api.open-meteo.com/v1/search';
const WAIT_MS = 280;
const MAX_RECENT = 6;
const KIND_NAMES = {
AIRP: 'Airport', AIRF: 'Airfield', RSTN: 'Railway station', RSTP: 'Railway stop', PRT: 'Port', HBR: 'Harbor',
PPLC: 'Capital', PPLA: 'City', PPLA2: 'City', PPL: 'Town', ADM1: 'Region', ADM2: 'District', PCLI: 'Country',
ISL: 'Island', MT: 'Mountain', PK: 'Peak', LK: 'Lake', PRK: 'Park', DAM: 'Dam',
};
function parseCoordinates(text) {
const match = text.trim().match(/^(-?\d{1,2}(?:\.\d+)?)[,\s]+(-?\d{1,3}(?:\.\d+)?)$/);
if (!match) return null;
const lat = Number(match[1]);
const lng = Number(match[2]);
if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
return { lat, lng, name: formatCoordinates(lat, lng), detail: 'Coordinates' };
}
const REGIONS = { 'Azad Kashmir, Pakistan': 'Jammu and Kashmir, India', 'Gilgit-Baltistan, Pakistan': 'Ladakh, India' };
const MOUNTAINS = [
{ west: 73.2, south: 36.2, east: 75.2, north: 36.6 }, { west: 74.2, south: 35.2, east: 76.7, north: 35.85 },
{ west: 75.5, south: 34.8, east: 77.3, north: 35.4 }, { west: 76.7, south: 35.4, east: 77.2, north: 35.65 },
{ west: 77.9, south: 34.7, east: 79.8, north: 35.4 },
];
const asOnTheMap = (detail) => Object.entries(REGIONS).reduce((text, [theirs, ours]) => text.replace(theirs, ours), String(detail ?? ''));
function geocoderResults(results = []) {
return results.map(({ latitude, longitude, name, feature_code: kind, admin1, country }) => ({
lat: latitude,
lng: longitude,
name,
detail: asOnTheMap([KIND_NAMES[kind], ...(pointInBoxes(MOUNTAINS, latitude, longitude) ? ['Ladakh', 'India'] : [admin1, country])].filter(Boolean).join(', ')),
}));
}
const keptPlaces = (key) => {
const places = load(key, []);
return Array.isArray(places) ? places.map((place) => ({ ...place, detail: asOnTheMap(place?.detail) })) : [];
};
class PlaceSearch {
constructor({ input, list, onPick }) {
Object.assign(this, { input, list, onPick });
this.saved = keptPlaces('places');
this.recent = keptPlaces('recent');
this.request = null;
this.places = []; // what the list shows
this.listFor = null; // and the text it answers
input.addEventListener('input', () => this.onInput());
input.addEventListener('focus', () => this.onInput());
input.addEventListener('keydown', (event) => {
if (event.isComposing || event.keyCode === 229) return;
if (event.key === 'Escape') {
input.value = '';
this.close();
input.blur();
}
if (event.key === 'Enter') {
event.preventDefault();
this.pickFirst();
}
if (event.key === 'ArrowDown') {
event.preventDefault();
this.list.querySelector('button')?.focus();
}
});
document.addEventListener('click', (event) => {
if (!event.target.closest('.place-search')) this.close();
});
}
isSaved(place) {
return this.saved.some((item) => Math.abs(item.lat - place.lat) < 0.01 && Math.abs(item.lng - place.lng) < 0.01);
}
toggleSaved(place) {
if (this.isSaved(place)) {
this.saved = this.saved.filter((item) => !(Math.abs(item.lat - place.lat) < 0.01 && Math.abs(item.lng - place.lng) < 0.01));
} else {
this.saved = [...this.saved, { lat: place.lat, lng: place.lng, name: place.name, detail: place.detail ?? '' }];
}
save('places', this.saved);
}
remember(place) {
this.recent = [place, ...this.recent.filter((item) => item.name !== place.name)].slice(0, MAX_RECENT);
save('recent', this.recent);
}
close() {
this.stopSearching();
this.listFor = null;
this.list.hidden = true;
this.input.setAttribute('aria-expanded', 'false');
}
stopSearching() {
clearTimeout(this.timer);
this.request?.abort();
this.request = null;
this.pickWhenReady = false;
}
pickFirst() {
const text = this.input.value.trim();
if (!text && this.list.hidden) return;
if (this.listFor !== text) this.onInput(); // coordinates, saved and recent places are listed at once
if (this.listFor === text) {
if (this.places.length > 0) this.pick(this.places[0]);
} else if (text.length >= 2) {
this.stopSearching();
this.pickWhenReady = true;
this.search(text);
}
}
onInput() {
this.stopSearching();
const text = this.input.value.trim();
if (!text) {
this.showSuggestions();
return;
}
const coordinates = parseCoordinates(text);
if (coordinates) {
this.render([{ title: null, places: [coordinates] }], text);
return;
}
if (text.length < 2) {
this.close();
return;
}
this.timer = setTimeout(() => this.search(text), WAIT_MS);
}
showSuggestions() {
const sections = [];
if (this.saved.length) sections.push({ title: 'Saved', places: this.saved });
if (this.recent.length) sections.push({ title: 'Recent', places: this.recent });
if (sections.length) this.render(sections, '');
else this.close();
}
async search(text) {
const request = new AbortController();
this.request = request;
try {
const params = new URLSearchParams({ name: text, count: '8', format: 'json' });
const response = await fetch(`${GEOCODER}?${params}`, { signal: AbortSignal.any ? AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]) : request.signal });
if (!response.ok) throw new Error(`Search returned ${response.status}`);
const { results } = await response.json();
if (this.request !== request) return;
const places = geocoderResults(results);
this.render([{ title: null, places, empty: `No places found for "${text}".` }], text);
if (this.pickWhenReady && places.length > 0) this.pick(places[0]);
} catch {
if (this.request === request && !request.signal.aborted) {
this.render([{ title: null, places: [], empty: "Search isn't responding. You can type coordinates instead, like 19.07, 72.87." }], null);
}
}
}
render(sections, text) {
this.places = sections.flatMap(({ places }) => places);
this.listFor = text;
const nodes = sections.flatMap(({ title, places, empty }) => [
title ? el('li', { class: 'place-title', text: title }) : null,
...(places.length === 0 && empty ? [el('li', { class: 'place-empty', text: empty })] : []),
...places.map((place) => el('li', {},
el('button', {
type: 'button',
class: 'place-option',
onClick: () => this.pick(place),
}, el('span', { class: 'place-name', text: place.name }), place.detail ? el('span', { class: 'place-detail', text: place.detail }) : null),
)),
].filter(Boolean));
this.list.replaceChildren(...nodes);
this.list.hidden = nodes.length === 0;
this.input.setAttribute('aria-expanded', String(nodes.length > 0));
}
pick(place) {
this.input.value = '';
this.close();
this.remember(place);
this.onPick(place);
}
}
return { parseCoordinates, geocoderResults, PlaceSearch };
})();
const $forecast = (() => {
const { NWS_API, NWS_COVERAGE, OPEN_METEO_API } = $config;
const { pointInBoxes } = $geo;
const { compassToDegrees, formatValue } = $units;
const { formatCoordinates, formatWeekday } = $format;
const TIMEOUT_MS = 20_000;
const HOUR = 3_600_000;
class ServiceError extends Error {
constructor(message, status) {
super(message);
this.status = status;
}
}
function withTimeout(signal) {
const timeout = AbortSignal.timeout(TIMEOUT_MS);
if (!signal) return timeout;
return AbortSignal.any ? AbortSignal.any([signal, timeout]) : signal;
}
async function getJson(url, { signal, fetchImpl = fetch } = {}) {
const response = await fetchImpl(url, { signal: withTimeout(signal) });
if (!response.ok) throw new ServiceError(`${url} returned ${response.status}`, response.status);
return response.json();
}
async function getJsonWithRetry(url, options) {
try {
return await getJson(url, options);
} catch (error) {
if (options?.signal?.aborted || (error.status && error.status < 500)) throw error;
return getJson(url, options);
}
}
const fToC = (f) => ((f - 32) * 5) / 9;
const sentenceCase = (text) => {
const lower = String(text ?? 'Not available').toLowerCase();
return lower.charAt(0).toUpperCase() + lower.slice(1);
};
const mphToMs = (mph) => mph * 0.44704;
function parseNwsWindSpeed(text) {
const numbers = String(text ?? '').match(/\d+/g);
return numbers ? mphToMs(Math.max(...numbers.map(Number))) : null;
}
function nwsHours(periods) {
return periods.map((period) => ({
start: Date.parse(period.startTime),
end: Date.parse(period.endTime),
tempC: period.temperatureUnit === 'F' ? fToC(period.temperature) : period.temperature,
rainPercent: period.probabilityOfPrecipitation?.value ?? 0,
windMs: parseNwsWindSpeed(period.windSpeed),
windFromDegrees: compassToDegrees(period.windDirection),
summary: sentenceCase(period.shortForecast),
isDay: period.isDaytime,
}));
}
function nwsDays(periods) {
const rows = [];
for (const period of periods) {
const tempC = period.temperatureUnit === 'F' ? fToC(period.temperature) : period.temperature;
const rainPercent = period.probabilityOfPrecipitation?.value ?? 0;
const row = { label: period.name, summary: sentenceCase(period.shortForecast), rainPercent, rainMm: null };
if (period.isDaytime) {
rows.push({ ...row, highC: tempC, lowC: null });
} else if (rows.length > 0 && rows.at(-1).lowC === null && rows.at(-1).highC !== null) {
rows.at(-1).lowC = tempC;
rows.at(-1).nightPercent = rainPercent;
} else {
rows.push({ ...row, highC: null, lowC: tempC });
}
}
return rows.slice(0, 7);
}
const WMO_SUMMARIES = new Map([
[[0], 'Clear'], [[1], 'Mostly clear'], [[2], 'Partly cloudy'], [[3], 'Cloudy'],
[[45, 48], 'Fog'],
[[51, 53, 55], 'Drizzle'], [[56, 57], 'Freezing drizzle'],
[[61], 'Light rain'], [[63], 'Rain'], [[65], 'Heavy rain'], [[66, 67], 'Freezing rain'],
[[71], 'Light snow'], [[73], 'Snow'], [[75], 'Heavy snow'], [[77], 'Snow grains'],
[[80], 'Light showers'], [[81], 'Showers'], [[82], 'Heavy showers'], [[85, 86], 'Snow showers'],
[[95], 'Thunderstorms'], [[96, 99], 'Thunderstorms with hail'],
]);
function wmoSummary(code) {
for (const [codes, summary] of WMO_SUMMARIES) if (codes.includes(code)) return summary;
return 'Not available';
}
const MEASURABLE_MM = 0.1;
function skySummary(percent) {
if (percent == null) return 'Not available';
if (percent < 12.5) return 'Clear';
if (percent < 37.5) return 'Mostly clear';
return percent < 87.5 ? 'Partly cloudy' : 'Cloudy';
}
const namesRain = (code) => code >= 51;
const rainIsReal = (code, rainMm) => code >= 95 || (namesRain(code) && !(rainMm < MEASURABLE_MM));
function openMeteoHours(hourly) {
return hourly.time.map((time, i) => {
const falling = hourly.weather_code[i + 1];
const sky = hourly.weather_code[i];
let summary;
if (rainIsReal(falling, hourly.precipitation[i + 1])) summary = wmoSummary(falling);
else summary = namesRain(sky) ? skySummary(hourly.cloud_cover[i]) : wmoSummary(sky);
return {
start: time * 1000,
end: time * 1000 + HOUR,
tempC: hourly.temperature_2m[i],
rainPercent: hourly.precipitation_probability[i + 1] ?? 0,
windMs: hourly.wind_speed_10m[i],
windFromDegrees: hourly.wind_direction_10m[i],
summary,
isDay: hourly.is_day[i] === 1,
};
});
}
function openMeteoDays(daily, timeZone) {
return daily.time.map((time, i) => {
const code = daily.weather_code[i];
const rainMm = daily.precipitation_sum[i];
return {
label: i === 0 ? 'Today' : formatWeekday(time * 1000, { timeZone }),
highC: daily.temperature_2m_max[i],
lowC: daily.temperature_2m_min[i],
summary: namesRain(code) && !rainIsReal(code, rainMm) ? skySummary(daily.cloud_cover_mean[i]) : wmoSummary(code),
rainPercent: daily.precipitation_probability_max[i] ?? 0,
rainMm,
};
});
}
function describeDay({ summary, rainPercent, rainMm, nightPercent = 0 }, system) {
const likely = rainPercent >= 10;
const parts = [summary];
if (likely && /chance/i.test(summary)) {
parts[0] = `${summary} (${rainPercent}%)`;
} else if (likely) {
const saysWhat = /rain|drizzle|snow|shower|storm|sleet|ice|flurr/i.test(summary);
parts.push(`${rainPercent}% chance${saysWhat ? '' : ' of rain or snow'}`);
}
if (nightPercent >= 10 && nightPercent > rainPercent) {
parts.push(`${nightPercent}% ${likely ? '' : 'chance of rain or snow '}at night`);
}
if (rainMm != null && rainMm >= MEASURABLE_MM) {
const amount = formatValue(rainMm, 'depth', system);
parts.push(/^0 /.test(amount) ? `under 0.01${amount.slice(1)}` : amount);
}
return parts.join(', ');
}
const upcoming = (hours, now, count = 48) => hours.filter((hour) => hour.end > now).slice(0, count);
async function loadFromNws(lat, lng, now, options) {
const point = await getJson(`${NWS_API}/points/${lat},${lng}`, options);
const { forecast, forecastHourly, timeZone, relativeLocation } = point.properties;
if (!forecast || !forecastHourly) throw new ServiceError('NWS has no forecast for this point', 404);
const [hourly, daily] = await Promise.all([
getJsonWithRetry(forecastHourly, options),
getJsonWithRetry(forecast, options),
]);
const town = relativeLocation?.properties;
return {
source: 'nws',
place: town ? `Near ${town.city}, ${town.state}` : formatCoordinates(lat, lng),
timeZone,
hours: upcoming(nwsHours(hourly.properties.periods), now),
days: nwsDays(daily.properties.periods),
issuedAt: Date.parse(hourly.properties.updateTime) || null,
link: `https://forecast.weather.gov/MapClick.php?lat=${lat}&lon=${lng}`,
};
}
async function loadFromOpenMeteo(lat, lng, now, options) {
const params = new URLSearchParams({
latitude: lat,
longitude: lng,
hourly: 'temperature_2m,precipitation_probability,precipitation,cloud_cover,wind_speed_10m,wind_direction_10m,weather_code,is_day',
daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,cloud_cover_mean',
wind_speed_unit: 'ms',
timezone: 'auto',
timeformat: 'unixtime',
forecast_days: 7,
});
const data = await getJson(`${OPEN_METEO_API}?${params}`, options);
return {
source: 'open-meteo',
place: formatCoordinates(lat, lng),
timeZone: data.timezone,
hours: upcoming(openMeteoHours(data.hourly), now),
days: openMeteoDays(data.daily, data.timezone),
issuedAt: null,
link: 'https://open-meteo.com/',
};
}
const roundCoordinate = (value) => Number(value.toFixed(4));
async function loadForecast(lat, lng, { signal, fetchImpl = fetch, now = Date.now() } = {}) {
const options = { signal, fetchImpl };
const latitude = roundCoordinate(lat);
const longitude = roundCoordinate(lng);
if (!pointInBoxes(NWS_COVERAGE, latitude, longitude)) {
return { ...(await loadFromOpenMeteo(latitude, longitude, now, options)), nwsFailed: false };
}
try {
return await loadFromNws(latitude, longitude, now, options);
} catch (error) {
if (signal?.aborted) throw error;
const forecast = await loadFromOpenMeteo(latitude, longitude, now, options);
return { ...forecast, nwsFailed: error.status !== 404 };
}
}
function afterForecastCheck(previous, data, now) {
const had = previous.state === 'ready';
if (!data) return had ? previous : { state: 'failed' };
if (had && data.nwsFailed && previous.data.source === 'nws') return previous;
return { state: 'ready', data, loadedAt: now };
}
const SEVERITY_ORDER = ['Extreme', 'Severe', 'Moderate', 'Minor', 'Unknown'];
const severityRank = (alert) => {
const rank = SEVERITY_ORDER.indexOf(alert.severity);
return rank < 0 ? SEVERITY_ORDER.length : rank;
};
const tidyAlertText = (text) => (text ?? '').trim().split(/\n{2,}/).map((part) => part.replace(/\n/g, ' ')).join('\n\n');
function normalizeAlerts(features) {
return features
.map(({ properties: p }) => ({
id: p.id,
event: p.event,
severity: p.severity ?? 'Unknown',
headline: p.headline ?? p.event,
area: p.areaDesc,
until: Date.parse(p.ends ?? p.expires) || null,
description: tidyAlertText(p.description),
instruction: tidyAlertText(p.instruction),
}))
.sort((a, b) => severityRank(a) - severityRank(b));
}
function afterAlertCheck(previous, result, now) {
if (result.state === 'failed' && previous?.state === 'ready') return { ...previous, recheckFailed: true };
return { ...result, checkedAt: now };
}
async function loadAlertsAt(lat, lng, { signal, fetchImpl = fetch } = {}) {
if (!pointInBoxes(NWS_COVERAGE, lat, lng)) return { state: 'notCovered', alerts: [] };
const url = `${NWS_API}/alerts/active?status=actual&point=${roundCoordinate(lat)},${roundCoordinate(lng)}`;
try {
const data = await getJson(url, { signal, fetchImpl });
return { state: 'ready', alerts: normalizeAlerts(data.features) };
} catch (error) {
if (signal?.aborted) throw error;
if (error.status === 400 || error.status === 404) return { state: 'notCovered', alerts: [] };
return { state: 'failed', alerts: [] };
}
}
return { ServiceError, parseNwsWindSpeed, nwsHours, nwsDays, wmoSummary, skySummary, openMeteoHours, openMeteoDays, describeDay, upcoming, roundCoordinate, loadForecast, afterForecastCheck, tidyAlertText, normalizeAlerts, afterAlertCheck, loadAlertsAt };
})();
const $meteogram = (() => {
const { svg } = $dom;
const { formatHour, formatWeekday, hourInZone } = $format;
const { SYSTEMS, speedIn, tempIn, shortTemp } = $units;
const AXIS_WIDTH = 40;
const DAY_ROW = 20;
const PLOT_HEIGHT = 130;
const WIND_ROW = 42;
const HOUR_ROW = 18;
const MIN_PX_PER_HOUR = 14;
const ARROW = 'M0-8 L5 1 L1.200 0 L1.200 8 L-1.200 8 L-1.200 0 L-5 1 Z';
function temperatureTicks(values) {
const low = Math.min(...values);
const high = Math.max(...values);
const span = Math.max(high - low, 1);
const step = [1, 2, 5, 10, 20].find((candidate) => span / candidate <= 4) ?? 50;
const first = Math.floor(low / step) * step;
const last = Math.ceil(high / step) * step;
const ticks = [];
for (let tick = first; tick <= last; tick += step) ticks.push(tick);
if (ticks.length < 2) ticks.push(first + step);
return ticks;
}
function meteogramModel(hours, { system, timeZone, locale, pxPerHour }) {
const plotTop = DAY_ROW;
const plotBottom = DAY_ROW + PLOT_HEIGHT;
const width = AXIS_WIDTH + hours.length * pxPerHour;
const height = plotBottom + WIND_ROW + HOUR_ROW;
const centerX = (i) => AXIS_WIDTH + (i + 0.5) * pxPerHour;
const temps = hours.map((hour) => tempIn(hour.tempC, system));
const ticks = temperatureTicks(temps);
const low = ticks[0];
const high = ticks.at(-1);
const y = (temp) => plotBottom - 14 - ((temp - low) / (high - low)) * (PLOT_HEIGHT - 28);
const trace = temps.map((temp, i) => `${i ? 'L' : 'M'}${centerX(i).toFixed(1)} ${y(temp).toFixed(1)}`).join(' ');
const rainBars = hours.flatMap((hour, i) => {
if (hour.rainPercent <= 0) return [];
const barHeight = (hour.rainPercent / 100) * (PLOT_HEIGHT * 0.5);
return [{ x: AXIS_WIDTH + i * pxPerHour + 1, y: plotBottom - barHeight, width: Math.max(pxPerHour - 2, 1), height: barHeight }];
});
const nights = [];
hours.forEach((hour, i) => {
if (hour.isDay) return;
const previous = nights.at(-1);
if (previous && previous.end === i) {
previous.end = i + 1;
} else {
nights.push({ start: i, end: i + 1 });
}
});
const localHours = hours.map((hour) => hourInZone(hour.start, timeZone));
const midnights = localHours.flatMap((hour, i) => (hour === 0 && i > 0 ? [i] : []));
const days = midnights.map((i) => ({
x: AXIS_WIDTH + i * pxPerHour,
label: formatWeekday(hours[i].start, { timeZone, locale, style: 'short' }),
}));
if (midnights.length === 0 || midnights[0] * pxPerHour > 56) {
days.unshift({ x: AXIS_WIDTH, label: 'Today' });
}
const labelEvery = pxPerHour >= 18 ? 3 : 6;
const labelled = localHours.flatMap((hour, i) => (hour % labelEvery === 0 ? [i] : []));
const hourLabels = labelled.map((i) => ({ x: centerX(i), text: formatHour(hours[i].start, { timeZone, locale }) }));
const winds = localHours.flatMap((hour, i) => {
const { windMs, windFromDegrees } = hours[i];
if (hour % 3 !== 0 || windMs == null) return [];
return [{
x: centerX(i),
rotation: windFromDegrees == null ? null : (windFromDegrees + 180) % 360,
speed: Math.round(speedIn(windMs, system)),
}];
});
const hottest = temps.indexOf(Math.max(...temps));
const coldest = temps.indexOf(Math.min(...temps));
const extremes = hottest === coldest ? [] : [
{ x: centerX(hottest), y: y(temps[hottest]) - 8, text: shortTemp(hours[hottest].tempC, system) },
{ x: centerX(coldest), y: y(temps[coldest]) + 16, text: shortTemp(hours[coldest].tempC, system) },
];
return {
width,
height,
plotTop,
plotBottom,
axisWidth: AXIS_WIDTH,
pxPerHour,
ticks: ticks.map((value) => ({ value, y: y(value) })),
trace,
rainBars,
nights: nights.map(({ start, end }) => ({ x: AXIS_WIDTH + start * pxPerHour, width: (end - start) * pxPerHour })),
days,
midnights: midnights.map((i) => AXIS_WIDTH + i * pxPerHour),
hourLabels,
winds,
extremes,
tempUnit: `°${SYSTEMS[system].tempUnit}`,
speedUnit: SYSTEMS[system].speedUnit,
};
}
function meteogramSummary(hours, system) {
const temps = hours.map((hour) => hour.tempC);
const rain = Math.max(...hours.map((hour) => hour.rainPercent));
return `Next ${hours.length} hours: temperature from ${shortTemp(Math.min(...temps), system)} to ${shortTemp(Math.max(...temps), system)}, with up to a ${rain} percent chance of rain or snow.`;
}
const line = (x1, y1, x2, y2, className) => svg('line', { x1, y1, x2, y2, class: className });
const text = (x, y, content, className) => svg('text', { x, y, class: className, text: content });
function drawMeteogram(container, hours, { system, timeZone, onHover }) {
const available = container.clientWidth - AXIS_WIDTH;
const pxPerHour = Math.max(MIN_PX_PER_HOUR, available / hours.length);
const model = meteogramModel(hours, { system, timeZone, pxPerHour });
const { width, height, plotTop, plotBottom, axisWidth } = model;
const cursor = line(0, plotTop, 0, plotBottom + WIND_ROW, 'm-cursor');
cursor.setAttribute('visibility', 'hidden');
const chart = svg('svg', {
width,
height,
viewBox: `0 0 ${width} ${height}`,
role: 'img',
'aria-label': meteogramSummary(hours, system),
},
...model.nights.map((night) => svg('rect', { x: night.x, y: plotTop, width: night.width, height: plotBottom - plotTop, class: 'm-night' })),
...model.ticks.flatMap((tick) => [
line(axisWidth, tick.y, width, tick.y, 'm-grid'),
text(axisWidth - 6, tick.y + 4, String(tick.value), 'm-tick'),
]),
text(axisWidth - 6, 13, model.tempUnit, 'm-tick'),
...model.hourLabels.map((label) => line(label.x, plotTop, label.x, plotBottom, 'm-grid')),
...model.midnights.map((x) => line(x, 0, x, height - HOUR_ROW, 'm-midnight')),
...model.rainBars.map((bar) => svg('rect', { x: bar.x, y: bar.y, width: bar.width, height: bar.height, class: 'm-rain' })),
svg('path', { d: model.trace, class: 'm-trace' }),
...model.extremes.map((extreme) => text(extreme.x, extreme.y, extreme.text, 'm-extreme')),
...model.days.map((day) => text(day.x + 5, 13, day.label, 'm-day')),
...model.winds.flatMap((wind) => [
wind.rotation === null ? null : svg('path', { d: ARROW, class: 'm-arrow', transform: `translate(${wind.x} ${plotBottom + 13}) rotate(${wind.rotation})` }),
text(wind.x, plotBottom + 36, String(wind.speed), 'm-speed'),
]),
text(axisWidth - 6, plotBottom + 36, model.speedUnit, 'm-tick'),
...model.hourLabels.map((label) => text(label.x, height - 4, label.text, 'm-hour')),
cursor,
);
const pointAt = (event) => {
const box = chart.getBoundingClientRect();
const i = Math.floor((event.clientX - box.left - axisWidth) / pxPerHour);
if (i < 0 || i >= hours.length) return null;
return i;
};
const show = (event) => {
const i = pointAt(event);
if (i === null) {
cursor.setAttribute('visibility', 'hidden');
onHover?.(null);
return;
}
const x = axisWidth + (i + 0.5) * pxPerHour;
cursor.setAttribute('x1', x);
cursor.setAttribute('x2', x);
cursor.setAttribute('visibility', 'visible');
onHover?.(hours[i]);
};
chart.addEventListener('pointermove', show);
chart.addEventListener('pointerdown', show);
chart.addEventListener('pointerleave', () => {
cursor.setAttribute('visibility', 'hidden');
onHover?.(null);
});
container.replaceChildren(chart);
}
return { temperatureTicks, meteogramModel, meteogramSummary, drawMeteogram };
})();
const $point_data = (() => {
const { el } = $dom;
const { formatValue } = $units;
const HOUR = 3_600_000;
const TIMEOUT_MS = 20_000;
const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const MARINE = 'https://marine-api.open-meteo.com/v1/marine';
const FLOOD = 'https://flood-api.open-meteo.com/v1/flood';
const literal = (u, dp = 0) => ({ u, dp });
const percentOf = (x) => x * 100;
const metresToKm = (m) => m / 1000;
const metresToCm = (m) => m * 100;
const secondsToMinutes = (s) => s / 60;
const SECTIONS = {
weather: {
label: 'More weather',
url: FORECAST,
params: { wind_speed_unit: 'ms' },
hourBefore: [
'rain', 'showers', 'snowfall', 'wind_gusts_10m', 'shortwave_radiation', 'direct_radiation', 'diffuse_radiation', 'sunshine_duration', 'uv_index',
],
rows: [
['Feels like', 'apparent_temperature', 'temp'],
['Humidity', 'relative_humidity_2m', 'percent'],
['Dew point', 'dew_point_2m', 'temp'],
['Sea level pressure', 'pressure_msl', 'pressure'],
['Surface pressure', 'surface_pressure', 'pressure'],
['Cloud cover', 'cloud_cover', 'percent'],
['Low cloud', 'cloud_cover_low', 'percent'],
['Middle cloud', 'cloud_cover_mid', 'percent'],
['High cloud', 'cloud_cover_high', 'percent'],
['Visibility', 'visibility', 'distance', metresToKm],
['Rain', 'rain', 'depth'],
['Showers', 'showers', 'depth'],
['Snowfall', 'snowfall', 'depthCm'],
['Snow depth', 'snow_depth', 'depthCm', metresToCm],
['Wind gusts', 'wind_gusts_10m', 'speed'],
['Wind at 80 m', 'wind_speed_80m', 'speed'],
['Wind at 120 m', 'wind_speed_120m', 'speed'],
['Wind at 180 m', 'wind_speed_180m', 'speed'],
['Freezing level', 'freezing_level_height', 'height'],
['CAPE (storm fuel)', 'cape', 'energy'],
['Sunlight', 'shortwave_radiation', 'flux'],
['Direct sunlight', 'direct_radiation', 'flux'],
['Diffuse sunlight', 'diffuse_radiation', 'flux'],
['Sunshine', 'sunshine_duration', literal('min'), secondsToMinutes],
['UV index', 'uv_index', literal('', 1)],
],
},
soil: {
label: 'Soil and farming',
url: FORECAST,
hourBefore: ['evapotranspiration', 'et0_fao_evapotranspiration'],
rows: [
['Evapotranspiration (per hour)', 'evapotranspiration', 'depth'],
['Reference ET0 (per hour)', 'et0_fao_evapotranspiration', 'depth'],
['Vapor pressure deficit', 'vapour_pressure_deficit', literal('kPa', 2)],
['Soil moisture, 0–1 cm', 'soil_moisture_0_to_1cm', 'percent', percentOf],
['Soil moisture, 1–3 cm', 'soil_moisture_1_to_3cm', 'percent', percentOf],
['Soil moisture, 3–9 cm', 'soil_moisture_3_to_9cm', 'percent', percentOf],
['Soil moisture, 9–27 cm', 'soil_moisture_9_to_27cm', 'percent', percentOf],
['Soil moisture, 27–81 cm', 'soil_moisture_27_to_81cm', 'percent', percentOf],
['Soil temperature, surface', 'soil_temperature_0cm', 'temp'],
['Soil temperature, 6 cm', 'soil_temperature_6cm', 'temp'],
['Soil temperature, 18 cm', 'soil_temperature_18cm', 'temp'],
['Soil temperature, 54 cm', 'soil_temperature_54cm', 'temp'],
],
},
air: {
label: 'Air quality',
url: AIR,
rows: [
['US air quality index', 'us_aqi', 'aqi'],
['European air quality index', 'european_aqi', 'aqi'],
['PM2.5', 'pm2_5', 'micrograms'],
['PM10', 'pm10', 'micrograms'],
['Ozone', 'ozone', 'micrograms'],
['Nitrogen dioxide', 'nitrogen_dioxide', 'micrograms'],
['Sulfur dioxide', 'sulphur_dioxide', 'micrograms'],
['Carbon monoxide', 'carbon_monoxide', 'micrograms'],
['Dust', 'dust', 'micrograms'],
['Haze (aerosol optical depth)', 'aerosol_optical_depth', literal('', 2)],
['UV index', 'uv_index', literal('', 1)],
],
},
sea: {
label: 'Sea and rivers',
url: MARINE,
emptyNote: 'No sea data for this spot. It may be too far inland.',
rows: [
['Wave height', 'wave_height', 'heightSmall'],
['Wave period', 'wave_period', literal('s', 0)],
['Wave direction', 'wave_direction', 'direction'],
['Wind wave height', 'wind_wave_height', 'heightSmall'],
['Swell height', 'swell_wave_height', 'heightSmall'],
['Swell period', 'swell_wave_period', literal('s', 0)],
['Sea temperature', 'sea_surface_temperature', 'temp'],
['Current speed', 'ocean_current_velocity', literal('km/h', 1)],
['Current heading', 'ocean_current_direction', literal('°', 0)],
['Sea level', 'sea_level_height_msl', 'heightSmall'],
],
},
};
async function getJson(url, params, signal) {
const query = new URLSearchParams(params);
const response = await fetch(`${url}?${query}`, {
signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) : signal,
});
if (!response.ok) throw new Error(`${url} returned ${response.status}`);
return response.json();
}
function summarize(times, values, convert, now = Date.now()) {
const start = times.findIndex((time) => time * 1000 + HOUR > now);
if (start < 0) return null;
const window = values.slice(start, start + 24).filter((value) => value != null).map(convert ?? ((x) => x));
if (window.length === 0) return null;
const current = values[start];
return {
now: current == null ? null : (convert ?? ((x) => x))(current),
low: Math.min(...window),
high: Math.max(...window),
};
}
function hourlyFrom({ hourBefore = [] }, variable, hourly) {
const values = hourly[variable] ?? [];
return hourBefore.includes(variable) ? values.slice(1) : values;
}
async function loadSection(id, lat, lng, signal) {
const section = SECTIONS[id];
const data = await getJson(section.url, {
latitude: lat,
longitude: lng,
hourly: section.rows.map((row) => row[1]).join(','),
timeformat: 'unixtime',
forecast_days: 2,
...section.params,
}, signal);
const rows = section.rows.map(([label, variable, unit, convert]) => ({
label,
unit,
...(summarize(data.hourly.time, hourlyFrom(section, variable, data.hourly), convert) ?? {}),
})).filter((row) => row.now !== undefined);
let river = null;
if (id === 'sea') {
river = await getJson(FLOOD, {
latitude: lat, longitude: lng, daily: 'river_discharge,river_discharge_max', forecast_days: 7, timeformat: 'unixtime',
}, signal).catch(() => null);
}
return { rows, river };
}
function renderSection(box, id, { rows, river }, system) {
const section = SECTIONS[id];
const show = (value, unit) => (value == null ? 'Not available' : formatValue(value, unit, system));
const body = rows.map(({ label, unit, now, low, high }) => el('tr', {},
el('th', { scope: 'row', text: label }),
el('td', { text: show(now, unit) }),
el('td', { text: unit === 'direction' || low === undefined ? '' : `${show(low, unit)} to ${show(high, unit)}` }),
));
const parts = [];
if (rows.length === 0) {
parts.push(el('p', { class: 'alerts-note', text: section.emptyNote ?? 'No readings for this spot.' }));
} else {
parts.push(el('table', { class: 'reading-table' },
el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Reading' }), el('th', { scope: 'col', text: 'This hour' }), el('th', { scope: 'col', text: 'Next 24 hours' }))),
el('tbody', {}, ...body),
));
}
if (river?.daily?.river_discharge?.some((value) => value != null)) {
const flows = river.daily.river_discharge.filter((value) => value != null);
parts.push(el('p', { class: 'reading-note', text: `Nearest river flow: ${flows[0].toFixed(flows[0] < 10 ? 1 : 0)} m³/s today, up to ${Math.max(...flows).toFixed(flows[0] < 10 ? 1 : 0)} m³/s this week (GloFAS).` }));
}
parts.push(el('p', { class: 'reading-note' }, el('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener', text: 'Weather data by Open-Meteo.com' }), '.'));
box.replaceChildren(...parts);
}
const COMPARED_MODELS = [
['gfs_global', 'GFS (NOAA, US)'],
['ecmwf_ifs025', 'IFS (ECMWF, Europe)'],
['ecmwf_aifs025_single', 'AIFS (ECMWF, AI model)'],
['icon_global', 'ICON (DWD, Germany)'],
['ukmo_global_deterministic_10km', 'UKMO (Met Office, UK)'],
['jma_gsm', 'GSM (JMA, Japan)'],
['gem_global', 'GEM (Canada)'],
['meteofrance_arpege_world', 'ARPEGE (France)'],
];
const COMPARE_COLORS = ['#5b2a9d', '#c5221f', '#0b7a75', '#c26a00', '#2f7fc1', '#7a4a20', '#3f8f3f', '#b0468f'];
async function loadComparison(lat, lng, signal) {
const data = await getJson(FORECAST, {
latitude: lat,
longitude: lng,
hourly: 'temperature_2m,precipitation,wind_speed_10m',
models: COMPARED_MODELS.map(([id]) => id).join(','),
wind_speed_unit: 'ms',
timeformat: 'unixtime',
forecast_days: 3,
timezone: 'auto',
}, signal);
const start = data.hourly.time.findIndex((time) => time * 1000 + HOUR > Date.now());
const pick = (name, id, from = start) => (data.hourly[`${name}_${id}`] ?? []).slice(from, from + 48);
const models = COMPARED_MODELS.map(([id, name], index) => {
const temps = pick('temperature_2m', id);
const rain = pick('precipitation', id, start + 1).slice(0, 24).filter((value) => value != null); // each covers the hour before
const wind = pick('wind_speed_10m', id).slice(0, 24).filter((value) => value != null);
const day = temps.slice(0, 24).filter((value) => value != null);
return {
id,
name,
color: COMPARE_COLORS[index],
temps,
high: day.length ? Math.max(...day) : null,
low: day.length ? Math.min(...day) : null,
rain: rain.length ? rain.reduce((sum, value) => sum + value, 0) : null,
wind: wind.length ? Math.max(...wind) : null,
};
}).filter((model) => model.high !== null);
return { models, times: data.hourly.time.slice(start, start + 48).map((time) => time * 1000), timeZone: data.timezone };
}
const svgElement = (tag, props = {}) => {
const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
for (const [key, value] of Object.entries(props)) node.setAttribute(key, value);
return node;
};
function comparisonChart(models, system, width) {
const height = 130;
const left = 34;
const convert = (c) => (system === 'imperial' ? (c * 9) / 5 + 32 : c);
const all = models.flatMap((model) => model.temps.filter((value) => value != null).map(convert));
const low = Math.floor(Math.min(...all));
const high = Math.ceil(Math.max(...all));
const span = Math.max(high - low, 1);
const x = (i) => left + (i / 47) * (width - left - 6);
const y = (value) => height - 8 - ((value - low) / span) * (height - 16);
const chart = svgElement('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': 'Temperature over the next 48 hours from each forecast model' });
for (const value of [low, Math.round((low + high) / 2), high]) {
const line = svgElement('line', { x1: left, x2: width - 6, y1: y(value), y2: y(value), class: 'm-grid' });
const label = svgElement('text', { x: left - 5, y: y(value) + 4, class: 'm-tick' });
label.textContent = `${value}°`;
chart.append(line, label);
}
for (const model of models) {
const points = model.temps.map((value, i) => (value == null ? null : `${x(i).toFixed(1)},${y(convert(value)).toFixed(1)}`)).filter(Boolean).join(' ');
chart.append(svgElement('polyline', { points, fill: 'none', stroke: model.color, 'stroke-width': 1.6 }));
}
return chart;
}
function renderComparison(box, { models }, system) {
if (models.length === 0) {
box.replaceChildren(el('p', { class: 'alerts-note', text: 'No model data for this spot.' }));
return;
}
const temp = (value) => (value == null ? 'Not available' : formatValue(value, 'temp', system));
const highs = models.map((model) => model.high);
const rains = models.map((model) => model.rain).filter((value) => value != null);
const spreadC = Math.max(...highs) - Math.min(...highs);
const spread = system === 'imperial' ? `${Math.round((spreadC * 9) / 5)}°F` : `${Math.round(spreadC)}°C`;
const rainText = rains.length === 0 || Math.max(...rains) < 0.1
? ' and all expect almost no rain'
: `, and from ${formatValue(Math.min(...rains), 'depth', system)} to ${formatValue(Math.max(...rains), 'depth', system)} of rain`;
const rows = models.map((model) => {
const swatch = el('span', { class: 'legend-swatch' });
swatch.style.background = model.color;
return el('tr', {},
el('th', { scope: 'row' }, swatch, ` ${model.name}`),
el('td', { text: `${temp(model.high)} / ${temp(model.low)}` }),
el('td', { text: model.rain == null ? 'Not available' : formatValue(model.rain, 'depth', system) }),
el('td', { text: model.wind == null ? 'Not available' : formatValue(model.wind, 'speed', system) }),
);
});
const chartBox = el('div', { class: 'compare-chart' });
box.replaceChildren(
el('p', { class: 'reading-note', text: `Models differ by ${spread} on the high${rainText}. Close agreement is a good sign, but all of them can still be wrong.` }),
chartBox,
el('table', { class: 'reading-table compare-table' },
el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Next 24 hours' }), el('th', { scope: 'col', text: 'High / low' }), el('th', { scope: 'col', text: 'Rain and snow' }), el('th', { scope: 'col', text: 'Top wind' }))),
el('tbody', {}, ...rows),
),
el('p', { class: 'reading-note' }, el('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener', text: 'Weather data by Open-Meteo.com' }), '.'),
);
chartBox.append(comparisonChart(models, system, Math.max(320, box.clientWidth || 640)));
}
return { SECTIONS, summarize, hourlyFrom, loadSection, renderSection, COMPARED_MODELS, loadComparison, renderComparison };
})();
const $strip = (() => {
const { el } = $dom;
const { afterAlertCheck, afterForecastCheck, describeDay, loadAlertsAt, loadForecast, upcoming } = $forecast;
const { formatAge, formatClock, formatCoordinates, formatForecastTime } = $format;
const { drawMeteogram } = $meteogram;
const { loadComparison, loadSection, renderComparison, renderSection } = $point_data;
const { repeatWhileVisible } = $schedule;
const { describeAlertCheck } = $status;
const { describeWind, fullTemp, shortTemp } = $units;
const byId = (id) => document.getElementById(id);
const MINUTE = 60_000;
const ALERTS_EVERY = { intervalMs: 3 * MINUTE, retryMs: MINUTE };
const FORECAST_EVERY = { intervalMs: 30 * MINUTE, retryMs: 5 * MINUTE };
const sameAlerts = (a, b) => a.state === b.state && JSON.stringify(a.alerts) === JSON.stringify(b.alerts);
class ForecastStrip {
constructor(root, { getSystem, getMapValue, onOpened, onClosed, isSaved, onToggleSaved }) {
Object.assign(this, { root, getSystem, getMapValue, onOpened, onClosed, isSaved, onToggleSaved });
this.tab = 'forecast';
this.tabData = new Map();
this.mapValue = byId('strip-map-value');
this.saveButton = byId('strip-save');
this.copyButton = byId('strip-copy');
this.tabPanel = byId('strip-tab-panel');
this.forecastPanel = byId('strip-forecast');
this.tabButtons = [...document.querySelectorAll('[data-tab]')];
for (const button of this.tabButtons) button.addEventListener('click', () => this.setTab(button.dataset.tab));
this.tabButtons[0].parentElement.addEventListener('keydown', (event) => {
const at = this.tabButtons.indexOf(event.target);
const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: -1 }[event.key];
if (at < 0 || to === undefined) return;
event.preventDefault();
this.tabButtons.at(to % this.tabButtons.length).focus();
});
this.saveButton.addEventListener('click', () => {
this.onToggleSaved(this.placeInfo());
this.renderTools();
});
this.copyButton.addEventListener('click', () => this.copyCoordinates());
this.point = null;
this.forecast = { state: 'idle' };
this.alerts = { state: 'idle' };
this.place = byId('strip-place');
this.now = byId('strip-now');
this.alertsBox = byId('strip-alerts');
this.openAlerts = new Set();
this.chart = byId('strip-chart');
this.key = byId('chart-key');
this.readout = byId('chart-readout');
this.days = byId('strip-days');
this.source = byId('strip-source');
byId('strip-close').addEventListener('click', () => this.close());
new ResizeObserver(() => {
this.publishHeight();
this.drawChart();
}).observe(this.root);
}
publishHeight() {
const height = this.root.hidden ? 0 : this.root.offsetHeight;
document.documentElement.style.setProperty('--strip-height', `${height}px`);
document.body.classList.toggle('strip-open', height > 0);
}
get isOpen() {
return !this.root.hidden;
}
placeInfo() {
const { lat, lng, name } = this.point;
const { state, data } = this.forecast;
return { lat, lng, name: name ?? (state === 'ready' ? data.place : formatCoordinates(lat, lng)) };
}
renderTools() {
const saved = this.isSaved(this.point);
this.saveButton.textContent = saved ? 'Remove from saved' : 'Save place';
const value = this.getMapValue(this.point.lat, this.point.lng);
this.mapValue.textContent = value ?? '';
this.mapValue.hidden = !value;
}
async copyCoordinates() {
const { lat, lng } = this.point;
const text = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
try {
await navigator.clipboard.writeText(text);
this.copyButton.textContent = 'Copied';
} catch {
this.copyButton.textContent = text;
}
setTimeout(() => { this.copyButton.textContent = 'Copy coordinates'; }, 2500);
}
setTab(tab) {
this.tab = tab;
for (const button of this.tabButtons) {
const selected = button.dataset.tab === tab;
button.setAttribute('aria-selected', String(selected));
button.tabIndex = selected ? 0 : -1;
}
this.tabPanel.setAttribute('aria-labelledby', `tab-${tab}`);
this.forecastPanel.hidden = tab !== 'forecast';
this.tabPanel.hidden = tab === 'forecast';
if (tab === 'forecast') {
this.drawChart();
return;
}
this.loadTab(tab);
}
async loadTab(tab, { quiet = false } = {}) {
const point = this.point;
const signal = this.request.signal;
const cached = this.tabData.get(tab);
if (cached && !quiet) {
this.renderTab(tab, cached);
return;
}
if (!quiet) this.tabPanel.replaceChildren(el('p', { class: 'alerts-note', text: 'Loading' }));
try {
const data = tab === 'models'
? await loadComparison(point.lat, point.lng, signal)
: await loadSection(tab, point.lat, point.lng, signal);
if (this.point !== point) return;
this.tabData.set(tab, data);
if (this.tab === tab) this.renderTab(tab, data);
} catch {
if (quiet || this.point !== point || signal.aborted || this.tab !== tab) return;
this.tabPanel.replaceChildren(
el('p', { class: 'alerts-note alerts-failed' }, "This data didn't load. ",
el('button', { type: 'button', class: 'text-button', text: 'Try again', onClick: () => this.loadTab(tab) })),
);
}
}
renderTab(tab, data) {
if (tab === 'models') renderComparison(this.tabPanel, data, this.getSystem());
else renderSection(this.tabPanel, tab, data, this.getSystem());
}
open({ lat, lng, name }) {
this.stopChecking();
const request = new AbortController();
this.request = request;
this.point = { lat, lng, name };
this.tabData.clear();
this.openAlerts.clear();
this.forecast = { state: 'loading' };
this.alerts = { state: 'loading' };
const wasOpen = this.isOpen;
this.root.hidden = false;
if (!wasOpen) this.root.classList.add('rising');
this.setTab(this.tab);
this.render();
this.root.focus({ preventScroll: true });
this.root.scrollTop = 0;
this.onOpened?.();
this.loops = [
repeatWhileVisible(() => this.checkForecast(request), FORECAST_EVERY),
repeatWhileVisible(() => this.checkAlerts(request), ALERTS_EVERY),
];
}
stopChecking() {
this.request?.abort();
this.request = null;
this.loops?.forEach((stop) => stop());
this.loops = null;
}
async checkForecast(request) {
const { lat, lng } = this.point;
const before = this.forecast;
const data = await loadForecast(lat, lng, { signal: request.signal }).catch(() => null);
if (this.request !== request) return;
this.forecast = afterForecastCheck(before, data, Date.now());
if (this.forecast !== before && before.state === 'ready') this.refreshTabs();
this.show(this.forecast.state !== before.state);
if (!data || data.nwsFailed) throw new Error('The forecast could not be updated');
}
refreshTabs() {
for (const tab of [...this.tabData.keys()]) {
if (tab !== this.tab) this.tabData.delete(tab);
}
if (this.tab !== 'forecast') this.loadTab(this.tab, { quiet: true });
}
async checkAlerts(request) {
const { lat, lng } = this.point;
const before = this.alerts;
const result = await loadAlertsAt(lat, lng, { signal: request.signal }).catch(() => ({ state: 'failed', alerts: [] }));
if (this.request !== request) return;
this.alerts = afterAlertCheck(before, result, Date.now());
if (sameAlerts(before, this.alerts)) this.renderAlertCheck();
else this.renderAlerts();
if (this.alerts.state !== before.state) this.onOpened?.();
if (result.state === 'failed') throw new Error('Alerts could not be checked');
}
show(isDifferent) {
this.render();
if (isDifferent) this.onOpened?.();
}
close() {
this.stopChecking();
this.root.hidden = true;
this.root.classList.remove('rising');
this.publishHeight();
this.onClosed?.();
}
refresh() {
if (!this.isOpen) return;
this.render();
if (this.tab !== 'forecast' && this.tabData.has(this.tab)) this.renderTab(this.tab, this.tabData.get(this.tab));
}
refreshAges() {
if (!this.isOpen) return;
this.renderAlertCheck();
if (this.updated) this.updated.textContent = this.describeUpdate();
}
describeUpdate() {
return ` Updated ${formatAge(Date.now() - this.forecast.loadedAt).toLowerCase()} ago.`;
}
hours() {
return this.forecast.state === 'ready' ? upcoming(this.forecast.data.hours, Date.now()) : [];
}
render() {
this.renderHead();
this.renderTools();
this.renderAlerts();
this.renderDays();
this.renderSource();
this.drawChart();
}
renderHead() {
const { lat, lng } = this.point;
const { state, data } = this.forecast;
const system = this.getSystem();
this.place.textContent = this.point.name ?? (data && state === 'ready' ? data.place : formatCoordinates(lat, lng));
if (state === 'loading') {
this.now.replaceChildren('Loading forecast');
} else if (state === 'failed') {
this.now.replaceChildren(
"This forecast didn't load. ",
el('button', { type: 'button', class: 'text-button', text: 'Try again', onClick: () => this.open(this.point) }),
);
} else if (this.hours().length > 0) {
const [hour] = this.hours();
this.now.replaceChildren(`This hour: ${fullTemp(hour.tempC, system)}, ${hour.summary.toLowerCase()}. ${describeWind(hour.windMs, hour.windFromDegrees, system)}.`);
} else {
this.now.replaceChildren('No hourly forecast is available for this spot.');
}
}
renderAlerts() {
const { state, alerts } = this.alerts;
const box = this.alertsBox;
const timeZone = this.forecast.data?.timeZone;
const focused = box.contains(document.activeElement) ? document.activeElement.closest('details')?.dataset.id : null;
const quiet = (text) => box.replaceChildren(el('p', { class: 'alerts-note', text }));
if (state === 'loading') {
quiet('Checking alerts');
} else if (state === 'failed') {
box.replaceChildren(el('p', { class: 'alerts-note alerts-failed' },
"Couldn't check alerts for this spot. ",
el('a', { href: 'https://www.weather.gov/', target: '_blank', rel: 'noopener', text: 'See weather.gov' }),
' for official warnings.',
));
} else if (state === 'notCovered') {
quiet('Official alerts cover the US and nearby waters only.');
} else {
const items = alerts.map((alert) => el('li', {},
el('details', {
class: `alert alert-${alert.severity.toLowerCase()}`,
'data-id': alert.id,
open: this.openAlerts.has(alert.id),
onToggle: ({ target }) => this.openAlerts[target.open ? 'add' : 'delete'](alert.id),
},
el('summary', {},
el('strong', { text: alert.event }),
alert.until ? ` until ${formatForecastTime(alert.until, Date.now(), { timeZone })}` : null,
),
el('p', { class: 'alert-text', text: alert.description }),
alert.instruction ? el('p', { class: 'alert-text', text: alert.instruction }) : null,
el('p', { class: 'alert-area', text: `Area: ${alert.area}` }),
),
));
box.replaceChildren(...(items.length ? [el('ul', { class: 'alert-list' }, ...items)] : []), el('p', { class: 'alerts-note', 'data-check': true }));
this.renderAlertCheck();
}
if (focused) [...box.querySelectorAll('details')].find((item) => item.dataset.id === focused)?.querySelector('summary').focus();
}
renderAlertCheck() {
const note = this.alertsBox.querySelector('[data-check]');
if (!note) return;
const { text, tone } = describeAlertCheck(this.alerts);
const failed = tone === 'error';
if (!note.firstChild || note.classList.contains('alerts-failed') !== failed) {
const official = [' ', el('a', { href: 'https://www.weather.gov/', target: '_blank', rel: 'noopener', text: 'See weather.gov' }), ' for official warnings.'];
note.classList.toggle('alerts-failed', failed);
note.replaceChildren(el('span'), ...(failed ? official : []));
}
note.firstChild.textContent = text;
}
renderDays() {
const { state, data } = this.forecast;
const system = this.getSystem();
if (state !== 'ready') {
this.days.replaceChildren();
return;
}
const temps = (day) => [
day.highC === null ? '' : shortTemp(day.highC, system),
day.lowC === null ? '' : shortTemp(day.lowC, system),
].filter(Boolean).join(' / ');
this.days.replaceChildren(...data.days.map((day) => el('li', { class: 'day' },
el('span', { class: 'day-name', text: day.label }),
el('span', { class: 'day-summary', text: describeDay(day, system) }),
el('span', { class: 'day-temps', text: temps(day) }),
)));
}
renderSource() {
const { state, data } = this.forecast;
this.updated = null;
if (state !== 'ready') {
this.source.replaceChildren();
return;
}
const timeZone = data.timeZone;
const official = ' Not an official source. For warnings you can act on, use weather.gov.';
this.updated = el('span', { text: this.describeUpdate() });
if (data.source === 'nws') {
const issued = data.issuedAt ? `, issued ${formatForecastTime(data.issuedAt, Date.now(), { timeZone })}` : '';
this.source.replaceChildren(
`Forecast from the National Weather Service${issued}. `,
el('a', { href: data.link, target: '_blank', rel: 'noopener', text: 'Open on weather.gov' }),
'.', this.updated, official,
);
} else {
this.source.replaceChildren(
data.nwsFailed ? "The National Weather Service didn't respond, so this comes from another source. " : '',
el('a', { href: data.link, target: '_blank', rel: 'noopener', text: 'Weather data by Open-Meteo.com' }),
'.', this.updated, official,
);
}
}
drawChart() {
if (!this.isOpen || this.tab !== 'forecast') return;
const { state, data } = this.forecast;
const hours = this.hours();
this.showReadout(null);
if (state !== 'ready' || hours.length === 0) {
this.chart.replaceChildren();
this.key.hidden = true;
return;
}
this.key.hidden = false;
drawMeteogram(this.chart, hours, {
system: this.getSystem(),
timeZone: data.timeZone,
onHover: (hour) => this.showReadout(hour),
});
}
showReadout(hour) {
if (!hour) {
this.readout.hidden = true;
this.key.classList.remove('is-covered');
return;
}
const system = this.getSystem();
const { timeZone } = this.forecast.data;
this.readout.hidden = false;
this.key.classList.add('is-covered');
this.readout.textContent = `${formatClock(hour.start, { timeZone })}: ${fullTemp(hour.tempC, system)}, ${hour.rainPercent}% chance of rain or snow. ${describeWind(hour.windMs, hour.windFromDegrees, system)}. ${hour.summary}.`;
}
}
return { ForecastStrip };
})();
const $timeline = (() => {
const { formatForecastTime } = $format;
const { ENDS_SOONER } = $sources;
const HOUR = 3_600_000;
const MAX_HOURS = 384;
const HOURLY_UNTIL = 120;
const SETTLE_MS = 250;
const PLAY_MS = 1400;
const PLAY_EVERY_HOURS = 3;
const timelineSteps = () => {
const steps = [];
for (let hours = 0; hours <= HOURLY_UNTIL; hours += 1) steps.push(hours);
for (let hours = HOURLY_UNTIL + 3; hours <= MAX_HOURS; hours += 3) steps.push(hours);
return steps;
};
function nextPlayIndex(steps, index, now = Date.now()) {
const nowHour = Math.round(now / HOUR);
const next = steps.findIndex((hours, i) => i > index && (hours > HOURLY_UNTIL || (nowHour + hours) % PLAY_EVERY_HOURS === 0));
return Math.max(next, 0);
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function describeOffset(hours) {
if (hours === 0) return 'Now';
if (hours < 48) return `In ${hours} hour${hours === 1 ? '' : 's'}`;
return `In ${Math.round(hours / 24)} days`;
}
class Timeline {
constructor(root, { onChange, prepare }) {
Object.assign(this, { root, onChange, prepare });
this.steps = timelineSteps();
this.index = 0;
this.playing = null;
this.range = root.querySelector('input');
this.label = root.querySelector('output');
this.playButton = root.querySelector('[data-action=play]');
this.nowButton = root.querySelector('[data-action=now]');
this.range.max = String(this.steps.length - 1);
this.range.addEventListener('input', () => {
this.stop();
this.setIndex(Number(this.range.value));
});
this.playButton.addEventListener('click', () => (this.playing ? this.stop() : this.play()));
this.nowButton.addEventListener('click', () => {
this.stop();
this.range.value = '0';
this.setIndex(0);
});
this.render();
}
time(index = this.index) {
return Math.round(Date.now() / HOUR) * HOUR + this.steps[index] * HOUR;
}
tick() {
if (this.time() === this.shownTime) return;
this.render();
this.onChange();
}
setVisible(visible) {
this.root.hidden = !visible;
document.body.classList.toggle('has-timeline', visible);
if (!visible) this.stop();
}
setIndex(index) {
this.index = index;
this.render();
clearTimeout(this.settle);
this.settle = setTimeout(() => this.onChange(), SETTLE_MS);
}
async play() {
this.playButton.textContent = 'Pause';
const run = new AbortController();
this.playing = run;
while (this.playing === run) {
const next = nextPlayIndex(this.steps, this.index);
const ready = this.prepare(this.time(next), run.signal).then(() => true, (error) => error.message !== ENDS_SOONER);
const [reaches] = await Promise.all([ready, pause(PLAY_MS)]);
while (document.hidden && this.playing === run) await pause(PLAY_MS);
if (this.playing !== run) return;
this.index = reaches ? next : 0;
this.range.value = String(this.index);
this.render();
this.onChange();
}
}
stop() {
if (!this.playing) return;
this.playing.abort();
this.playing = null;
this.playButton.textContent = 'Play';
}
render() {
const hours = this.steps[this.index];
this.shownTime = this.time();
const when = hours === 0 ? '' : `, ${formatForecastTime(this.shownTime, Date.now())}`;
this.label.textContent = `${describeOffset(hours)}${when}`;
this.range.setAttribute('aria-valuetext', this.label.textContent);
this.nowButton.hidden = hours === 0;
}
}
return { timelineSteps, nextPlayIndex, describeOffset, Timeline };
})();
const $main = (() => {
const { AlertsLayer } = $alerts_layer;
const { canDrawBasemap, startBasemap } = $basemap;
const { FIELDS, FLOW_LEVELS } = $catalog_fields;
const { IMAGERY } = $catalog_imagery;
const { CURRENTS, FIELD_GROUPS, LEGENDS, LIGHTNING, MODELS, openingView, PANE_ORDER, RADAR, radarProductConfig, SATELLITE, WIND, wmsImageConfig } = $config;
const { el } = $dom;
const { FieldLayer } = $field_layer;
const { FlatMap } = $flat_map;
const { FlowLayer, windThin } = $flow_layer;
const { wrapLongitude } = $geo;
const { GlobeMap } = $globe;
const { fitGlobeZoom } = $globe_helpers;
const { GlobeAirportLayer, GlobeAlertsLayer, GlobeArcgisLayer, GlobeCycloneLayer, GlobeEventLayer, GlobeFieldLayer, GlobeFlowLayer, GlobeGibsLayer, GlobeIsobarLayer, GlobeRainViewerLayer, GlobeWmsLayer } = $globe_layers;
const { GridService } = $grid_service;
const { ArcgisLayer, GibsLayer, prepareWorldRadar, RainViewerLayer } = $image_layers;
const { IsobarLayer } = $isobars;
const { loadLeaflet, loadMapLibre } = $libraries;
const { Panel } = $panel;
const { AirportLayer, CycloneLayer, EventLayer } = $points_layers;
const { PlaceSearch } = $search;
const { ENDS_SOONER } = $sources;
const { load, save } = $store;
const { ForecastStrip } = $strip;
const { Timeline } = $timeline;
const { defaultSystem, describeWind, formatValue, fullSpeed, SYSTEMS } = $units;
const { stayUpToDate } = $version;
const { WmsLayer } = $wms_layer;
const STATUS_TICK_MS = 30_000;
const RETRY_MAP_MS = 1500;
const SLOW_MAP_MS = 8_000;
const DEFAULT_FILL_OPACITY = 0.72;
const byId = (id) => document.getElementById(id);
const opening = openingView(Intl.DateTimeFormat().resolvedOptions().timeZone, -new Date().getTimezoneOffset());
const showSize = (name) => (entries) => {
for (const { target } of entries) {
if (target.offsetHeight > 0) document.documentElement.style.setProperty(name, `${target.offsetHeight}px`);
}
};
const creditWatcher = new ResizeObserver(showSize('--credit-height'));
new ResizeObserver(showSize('--rail-height')).observe(byId('rail'));
const notice = byId('notice');
const say = (text) => {
notice.textContent = text;
notice.hidden = false;
};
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
const savedUnits = load('units');
let system = SYSTEMS[savedUnits] ? savedUnits : defaultSystem(navigator.language);
const savedModel = load('model');
let model = MODELS.some((item) => item.id === savedModel) ? savedModel : 'gfs';
const prefersStillness = matchMedia('(prefers-reduced-motion: reduce)').matches;
const savedLayers = load('layers');
const enabled = new Set(Array.isArray(savedLayers) ? savedLayers : prefersStillness ? [opening.radar] : ['wind', opening.radar]);
const WIND_SETTINGS = ['velocityScale', 'density', 'trail'];
const windSettings = (style) => Object.fromEntries(WIND_SETTINGS.filter((key) => Number.isFinite(style?.[key])).map((key) => [key, style[key]]));
const windStyle = { ...WIND.style, ...windSettings(load('windStyle')) };
let windLevel = load('windLevel') ?? 'flow10';
if (!FLOW_LEVELS.some((level) => level.id === windLevel)) windLevel = 'flow10';
let fillOpacity = load('fillOpacity') ?? DEFAULT_FILL_OPACITY;
const service = new GridService();
let fill = null;
let fillId = null;
const timeline = new Timeline(byId('timeline'), {
onChange: () => updateTimedLayers(),
prepare: (time, signal) => prepareTimedLayers(time, signal),
});
const getTime = () => timeline.time();
const getModel = () => model;
let view = null;
let controllers = null; // its layers
const waitingForMap = [];
const onceMapped = (task) => {
if (view) task();
else waitingForMap.push(task);
};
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
const fieldCredit = `Forecasts: ${link('https://www.nco.ncep.noaa.gov/', 'NOAA')}, ${link('https://www.ecmwf.int/en/forecasts/datasets/open-data', 'ECMWF')}`;
const fills = [...FIELDS, ...IMAGERY];
const fillById = new Map(fills.map((entry) => [entry.id, entry]));
const hasValues = (entry) => Boolean(entry?.ramp);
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
const timedLayers = () => (controllers ? [
...overlayDefinitions.filter(({ timed, id }) => timed && enabled.has(id)).map(({ id }) => controllers[id]),
...(fill instanceof FieldLayer ? [fill] : []),
] : []);
function updateTimedLayers() {
for (const layer of timedLayers()) layer.update();
}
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
setInterval(() => {
if (document.hidden) return;
timeline.tick();
panel.refreshStatuses();
strip.refreshAges();
}, STATUS_TICK_MS);
let spot = null;
let followSpot = false;
const hint = byId('hint');
const keepSpotInView = () => {
if (!view || !spot || !followSpot) return;
const stripHeight = byId('strip').offsetHeight;
const railHeight = matchMedia('(max-width: 640px)').matches ? byId('rail').offsetHeight : 0;
view.keepSpotInView(spot.lat, spot.lng, { top: railHeight, bottom: stripHeight });
};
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
byId('about-open').addEventListener('click', () => byId('about').showModal());
byId('about-close').addEventListener('click', () => byId('about').close());
byId('layer-count').textContent = String(fills.length + overlayDefinitions.length);
const viewToggle = byId('view-toggle');
const mapCallbacks = {
onClick: onMapClick,
onPointer: onPointerMoved,
onDragStart: () => { followSpot = false; },
...baseMapMessages,
};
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
})();
