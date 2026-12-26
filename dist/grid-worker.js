// Made by tools/build.js. Change the files in js/ and css/ instead, then run: npm run build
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
const $aec = (() => {
const PREPROCESS = 8;
const RESTRICTED = 16;
const PAD_RSI = 32;
const ROS = 5;
const SECOND_EXTENSION = (() => {
const table = [];
for (let i = 0, k = 0; i < 13; i++) {
const start = k;
for (let j = 0; j <= i; j++, k++) {
table[2 * k] = i;
table[2 * k + 1] = start;
}
}
return table;
})();
function idLength(bits, flags) {
if (bits > 16) return 5;
if (bits > 8) return 4;
if (flags & RESTRICTED && bits <= 4) return bits <= 2 ? 1 : 2;
return 3;
}
function decodeAec(data, { bits, blockSize, rsi, flags, count }) {
const idBits = idLength(bits, flags);
const uncompressed = 2 ** idBits - 1;
const preprocess = Boolean(flags & PREPROCESS);
const intervalSamples = rsi * blockSize;
const out = new Float64Array(count + intervalSamples);
let pos = 0;
const read = (n) => {
let i = pos >>> 3;
const off = pos & 7;
pos += n;
const avail = 8 - off;
const first = data[i++] & (0xff >>> off);
if (n <= avail) return first >>> (avail - n);
let v = first;
let need = n - avail;
while (need >= 8) {
v = v * 256 + data[i++];
need -= 8;
}
if (need > 0) v = v * (1 << need) + (data[i] >>> (8 - need));
return v;
};
const readUnary = () => {
let zeros = 0;
for (;;) {
const i = pos >>> 3;
if (i >= data.length) throw new Error('Compressed data ended early');
const off = pos & 7;
const masked = data[i] & (0xff >>> off);
if (masked === 0) {
zeros += 8 - off;
pos += 8 - off;
} else {
const run = Math.clz32(masked) - 24 - off;
zeros += run;
pos += run + 1;
return zeros;
}
}
};
let n = 0;
while (n < count) {
const start = n;
let needReference = preprocess;
while (n - start < intervalSamples && n < count) {
const reference = needReference ? 1 : 0;
needReference = false;
const id = read(idBits);
if (id === uncompressed) {
for (let i = 0; i < blockSize; i++) out[n++] = read(bits);
} else if (id === 0) {
const secondExtension = read(1) === 1;
if (reference) out[n++] = read(bits);
if (secondExtension) {
let i = reference;
while (i < blockSize) {
const m = readUnary();
if (2 * m + 1 >= SECOND_EXTENSION.length) throw new Error('Invalid compressed block');
const low = m - SECOND_EXTENSION[2 * m + 1];
if ((i & 1) === 0) {
out[n++] = SECOND_EXTENSION[2 * m] - low;
i += 1;
}
out[n++] = low;
i += 1;
}
} else {
let zeroBlocks = readUnary() + 1;
if (zeroBlocks === ROS) {
const used = Math.floor((n - start) / blockSize);
zeroBlocks = Math.min(rsi - used, 64 - (used % 64));
} else if (zeroBlocks > ROS) {
zeroBlocks -= 1;
}
n += zeroBlocks * blockSize - reference; // already zero
}
} else {
const k = id - 1;
if (reference) out[n++] = read(bits);
const samples = blockSize - reference;
const first = n;
const scale = 2 ** k;
for (let i = 0; i < samples; i++) out[n++] = readUnary() * scale;
if (k > 0) for (let i = 0; i < samples; i++) out[first + i] += read(k);
}
}
if (flags & PAD_RSI) pos = ((pos + 7) >>> 3) << 3;
}
const result = new Float64Array(count);
if (!preprocess) {
result.set(out.subarray(0, count));
return result;
}
const xmax = 2 ** bits - 1;
const middle = Math.floor(xmax / 2) + 1;
let x = 0;
for (let i = 0; i < count; i++) {
const d = out[i];
if (i % intervalSamples === 0) {
x = d;
} else {
const half = Math.ceil(d / 2);
const odd = d % 2 === 1;
const room = x < middle ? x : xmax - x;
if (half <= room) x = odd ? x - half : x + half;
else x = x < middle ? d : xmax - d;
}
result[i] = x;
}
return result;
}
return { decodeAec };
})();
const $grib2 = (() => {
const { decodeAec } = $aec;
const u16 = (a, o) => (a[o] << 8) | a[o + 1];
const u32 = (a, o) => a[o] * 16777216 + ((a[o + 1] << 16) | (a[o + 2] << 8) | a[o + 3]);
const sm = (a, o, n) => {
let v = a[o] & 0x7f;
for (let i = 1; i < n; i++) v = v * 256 + a[o + i];
return a[o] & 0x80 ? -v : v;
};
function bitReader(d) {
return (pos, n) => {
if (n === 0) return 0;
let i = pos >>> 3;
const off = pos & 7;
const avail = 8 - off;
const b = d[i++] & (0xff >>> off);
if (n <= avail) return b >>> (avail - n);
let v = b;
let need = n - avail;
while (need >= 8) {
v = v * 256 + d[i++];
need -= 8;
}
if (need > 0) v = v * (1 << need) + (d[i] >>> (8 - need));
return v;
};
}
function readGrid(s3) {
const grid = { template3: u16(s3, 12), nx: u32(s3, 30), ny: u32(s3, 34) };
if (grid.template3 === 0) {
Object.assign(grid, {
la1: sm(s3, 46, 4) / 1e6,
lo1: sm(s3, 50, 4) / 1e6,
flags: s3[54],
dx: u32(s3, 63) / 1e6,
dy: u32(s3, 67) / 1e6,
scan: s3[71],
});
} else if (grid.template3 === 30) {
Object.assign(grid, {
la1: sm(s3, 38, 4) / 1e6,
lo1: sm(s3, 42, 4) / 1e6,
flags: s3[46],
lov: sm(s3, 51, 4) / 1e6,
dx: sm(s3, 55, 4) / 1e3,
dy: sm(s3, 59, 4) / 1e3,
scan: s3[64],
lat0: sm(s3, 65, 4) / 1e6,
});
} else {
throw new Error(`grid template ${grid.template3}`);
}
grid.gridRelative = Boolean(grid.flags & 8);
return grid;
}
function unpackSimple(d, count, bits, reference, binaryScale, decimalScale) {
const rd = bitReader(d);
const out = new Float32Array(count);
for (let i = 0, pos = 0; i < count; i++, pos += bits) out[i] = (reference + rd(pos, bits) * binaryScale) / decimalScale;
return out;
}
function unpackComplex(d, s5, count, bits, reference, binaryScale, decimalScale) {
const rd = bitReader(d);
const management = s5[22];
if (management > 2) throw new Error(`missing-value management ${management}`);
const groupCount = u32(s5, 31);
const widthRef = s5[35];
const widthBits = s5[36];
const lengthRef = u32(s5, 37);
const lengthStep = s5[41];
const lastLength = u32(s5, 42);
const lengthBits = s5[46];
const order = s5[47];
const extra = s5[48];
if (order !== 1 && order !== 2) throw new Error(`spatial differencing order ${order}`);
const first = sm(d, 0, extra);
let offset = extra;
let second = 0;
if (order === 2) {
second = sm(d, offset, extra);
offset += extra;
}
const minimum = sm(d, offset, extra);
offset += extra;
let pos = offset * 8;
const align = () => { pos = ((pos + 7) >>> 3) << 3; };
const refs = new Int32Array(groupCount);
const widths = new Int32Array(groupCount);
const lengths = new Int32Array(groupCount);
for (let g = 0; g < groupCount; g++, pos += bits) refs[g] = rd(pos, bits);
align();
for (let g = 0; g < groupCount; g++, pos += widthBits) widths[g] = widthRef + rd(pos, widthBits);
align();
for (let g = 0; g < groupCount; g++, pos += lengthBits) lengths[g] = lengthRef + rd(pos, lengthBits) * lengthStep;
align();
lengths[groupCount - 1] = lastLength;
const values = new Int32Array(count);
const missing = management ? new Uint8Array(count) : null;
const refAllOnes = 2 ** bits - 1;
let n = 0;
for (let g = 0; g < groupCount; g++) {
const ref = refs[g];
const width = widths[g];
const length = lengths[g];
if (width === 0) {
const gap = management && (ref === refAllOnes || (management === 2 && ref === refAllOnes - 1));
if (gap) missing.fill(1, n, n + length);
else values.fill(ref, n, n + length);
n += length;
} else {
const allOnes = 2 ** width - 1;
for (let i = 0; i < length; i++, pos += width, n++) {
const raw = rd(pos, width);
if (management && (raw === allOnes || (management === 2 && raw === allOnes - 1))) missing[n] = 1;
else values[n] = ref + raw;
}
}
}
if (n !== count) throw new Error(`group lengths sum to ${n}, expected ${count}`);
let seen = 0;
let previous = 0;
let beforePrevious = 0;
const out = new Float32Array(count);
for (let i = 0; i < count; i++) {
if (missing && missing[i]) {
out[i] = NaN;
continue;
}
let x;
if (seen === 0) x = first;
else if (seen === 1 && order === 2) x = second;
else if (order === 1) x = values[i] + minimum + previous;
else x = values[i] + minimum + 2 * previous - beforePrevious;
beforePrevious = previous;
previous = x;
seen += 1;
out[i] = (reference + x * binaryScale) / decimalScale;
}
return out;
}
function sectionLength(bytes, p) {
const length = u32(bytes, p);
if (!(length >= 5 && p + length <= bytes.length)) throw new Error('This message is cut short or damaged');
return length;
}
function dataTemplate(bytes) {
let p = 16;
while (bytes[p + 4] !== 5) p += sectionLength(bytes, p);
return u16(bytes, p + 9);
}
function fromIntegers(integers, count, reference, binaryScale, decimalScale) {
if (integers.length < count) throw new Error(`Got ${integers.length} values, expected ${count}`);
const out = new Float32Array(count);
for (let i = 0; i < count; i++) out[i] = (reference + integers[i] * binaryScale) / decimalScale;
return out;
}
function decodeGrib2(bytes, { jpeg2000 } = {}) {
const sec = {};
let p = 16;
while (!(bytes[p] === 55 && bytes[p + 1] === 55 && bytes[p + 2] === 55 && bytes[p + 3] === 55)) {
const length = sectionLength(bytes, p);
sec[bytes[p + 4]] = bytes.subarray(p, p + length);
p += length;
}
const s5 = sec[5];
const s6 = sec[6];
const d = sec[7].subarray(5);
const grid = readGrid(sec[3]);
const total = grid.nx * grid.ny;
const count = u32(s5, 5);
const t5 = u16(s5, 9);
const reference = new DataView(s5.buffer, s5.byteOffset + 11, 4).getFloat32(0);
const binaryScale = 2 ** sm(s5, 15, 2);
const decimalScale = 10 ** sm(s5, 17, 2);
const bits = s5[19];
let unpacked;
if (t5 === 0) unpacked = unpackSimple(d, count, bits, reference, binaryScale, decimalScale);
else if (t5 === 3) unpacked = unpackComplex(d, s5, count, bits, reference, binaryScale, decimalScale);
else if (t5 === 40 || t5 === 42) {
if (bits === 0 || d.length === 0) {
unpacked = new Float32Array(count).fill(reference / decimalScale);
} else if (t5 === 40) {
if (!jpeg2000) throw new Error('This field needs the JPEG 2000 decoder');
unpacked = fromIntegers(jpeg2000(d), count, reference, binaryScale, decimalScale);
} else {
const integers = decodeAec(d, { bits, flags: s5[21], blockSize: s5[22], rsi: u16(s5, 23), count });
unpacked = fromIntegers(integers, count, reference, binaryScale, decimalScale);
}
} else throw new Error(`data template ${t5}`);
const indicator = s6[5];
let values = unpacked;
if (indicator === 0) {
const map = s6.subarray(6);
values = new Float32Array(total).fill(NaN);
let next = 0;
for (let i = 0; i < total; i++) {
if (map[i >>> 3] & (0x80 >>> (i & 7))) values[i] = unpacked[next++];
}
if (next !== count) throw new Error(`bitmap has ${next} points, expected ${count}`);
} else if (indicator !== 255) {
throw new Error(`bitmap indicator ${indicator}`);
}
return { ...grid, template5: t5, npts: total, values };
}
return { dataTemplate, decodeGrib2 };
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
const $jpeg2000 = (() => {
let decoder = null;
async function loadJpeg2000() {
if (!decoder) {
const { JpxImage } = await import('../vendor/jpx/jpx.js');
decoder = (bytes) => {
const image = new JpxImage();
image.failOnCorruptedImage = true; // otherwise damaged data comes back as wrong numbers
image.parse(bytes);
if (image.tiles.length !== 1) throw new Error(`Expected one image tile, got ${image.tiles.length}`);
return image.tiles[0].items;
};
}
return decoder;
}
return { loadJpeg2000 };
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
const $field_loader = (() => {
const { dataTemplate, decodeGrib2 } = $grib2;
const { northUp, sinceBefore, thinGrid } = $grid_math;
const { loadJpeg2000 } = $jpeg2000;
const { SharedJob, Turns } = $jobs;
const { ENDS_SOONER, fieldHour, hasSmallFiles, onHost, previousHour, productFor, runsFor, windowStart } = $sources;
const STALL_MS = 20_000;
const RETRY_WAIT_MS = 400;
const MAX_INDEXES = 40;
const MAX_GRIDS = 8; // about 4 MB each
const AT_ONCE = 5;
const TOGETHER_BYTES = 400_000;
class HostProblem extends Error {}
class NotThere extends Error {}
const forgetOldest = (map, limit) => {
while (map.size > limit) map.delete(map.keys().next().value);
};
class FieldLoader {
constructor({ fetchImpl = (...request) => fetch(...request), retryWaitMs = RETRY_WAIT_MS, stallMs = STALL_MS } = {}) {
Object.assign(this, { fetchImpl, retryWaitMs, stallMs });
this.indexes = new Map();
this.grids = new Map();
this.stretches = new Map();
this.turns = new Map();
}
async load(source, wantedTime, { thin: wantedThin = 1, signal, now = Date.now() } = {}) {
const product = productFor(source.product, wantedThin);
const thin = hasSmallFiles(source.product, wantedThin) ? 1 : wantedThin;
const runs = runsFor(product, source.fields, wantedTime, now);
if (runs.length === 0) throw new Error(ENDS_SOONER);
const hosts = product.hosts ?? [null];
let lastError;
for (const host of hosts) {
for (const candidate of runs) {
try {
return { candidate, grids: await this.fromRun(product, host, source.fields, candidate, thin, signal) };
} catch (error) {
if (signal?.aborted) throw error;
lastError = error;
if (error instanceof HostProblem && (error.stalled || host !== hosts.at(-1))) break;
}
}
}
throw lastError;
}
async fromRun(product, host, fields, candidate, thin, signal) {
const plans = await Promise.all(fields.map((field) => this.plan(product, host, candidate, field, thin)));
signal?.throwIfAborted();
joinNeighbors(plans.map(({ now }) => now));
return Promise.all(plans.map((plan) => this.carryOut(plan, signal)));
}
async plan(product, host, candidate, field, thin) {
const { run } = candidate;
const hour = fieldHour(product, candidate.hour, field);
const now = await this.locate(product, onHost(product, product.fileUrl(run, hour), host), field);
if (!field.recent) return { now, thin };
const start = windowStart(now.entry.time, hour);
const beforeHour = previousHour(product, hour);
const before = beforeHour > start ? await this.locate(product, onHost(product, product.fileUrl(run, beforeHour), host), field) : null;
return { now, before, thin, recent: field.recent, from: before ? beforeHour - start : 0, to: hour - start };
}
async carryOut({ now, before, thin, recent, from, to }, signal) {
const [grid, earlier] = await Promise.all([this.grid(now, signal), before ? this.grid(before, signal) : null]);
if (!recent) return thinGrid(grid, thin);
return thinGrid({ ...grid, values: sinceBefore(recent, grid.values, earlier?.values, from, to) }, thin);
}
async locate(product, url, field) {
const entry = product.findField(await this.index(product, url), field);
if (!entry) throw new Error(`${JSON.stringify(field)} is not in the index`);
return { url, entry };
}
index(product, url) {
const address = product.indexUrl(url);
let entries = this.indexes.get(address);
if (!entries) {
entries = this.read(address).then((bytes) => product.parseIndex(new TextDecoder().decode(bytes)));
this.indexes.set(address, entries);
entries.catch(() => this.indexes.delete(address));
forgetOldest(this.indexes, MAX_INDEXES);
}
return entries;
}
grid(place, signal) {
const key = gridKey(place);
let job = this.grids.get(key);
if (!job || job.isCancelled) {
job = new SharedJob((stop) => this.download(place, stop));
job.promise.catch(() => {
if (this.grids.get(key) === job) this.grids.delete(key);
});
}
this.grids.delete(key); // so that the most recently used is last
this.grids.set(key, job);
forgetOldest(this.grids, MAX_GRIDS);
return job.join(signal);
}
async download({ url, entry, stretch }, signal) {
const bytes = stretch
? (await this.stretch(url, stretch, signal)).subarray(entry.start - stretch.start, entry.end + 1 - stretch.start)
: await this.read(url, { entry, signal });
const jpeg2000 = dataTemplate(bytes) === 40 ? await loadJpeg2000() : undefined;
return northUp(decodeGrib2(bytes, { jpeg2000 }));
}
stretch(url, entry, signal) {
const key = `${url}#${entry.start}-${entry.end}`;
let job = this.stretches.get(key);
if (!job || job.isCancelled) {
job = new SharedJob((stop) => this.read(url, { entry, signal: stop }));
this.stretches.set(key, job);
const forget = () => {
if (this.stretches.get(key) === job) this.stretches.delete(key);
};
job.promise.then(forget, forget);
}
return job.join(signal);
}
async read(url, { entry, signal } = {}) {
let pieces = [];
let size = 0;
let fruitless = 0;
for (;;) {
const sizeBefore = size;
const range = entry ? `bytes=${entry.start + size}-${entry.end ?? ''}` : null;
try {
await this.request(url, range, signal, (piece) => {
pieces.push(piece);
size += piece.length;
});
return joined(pieces, size);
} catch (error) {
if (signal?.aborted || !(error instanceof HostProblem)) throw error;
if (entry?.end != null && entry.start + size > entry.end) return joined(pieces, size);
fruitless = entry && size > sizeBefore ? 0 : fruitless + 1;
if (fruitless === 2) throw error;
if (!entry) {
pieces = [];
size = 0;
}
await new Promise((resolve) => setTimeout(resolve, this.retryWaitMs));
signal?.throwIfAborted();
}
}
}
async request(url, range, signal, onPiece) {
const { host } = new URL(url);
if (!this.turns.has(host)) this.turns.set(host, new Turns(AT_ONCE));
const turns = this.turns.get(host);
await turns.take(signal);
const stop = new AbortController();
const cancel = () => stop.abort(signal.reason);
signal?.addEventListener('abort', cancel, { once: true });
let stalled = false;
let timer;
const stillComing = () => {
clearTimeout(timer);
timer = setTimeout(() => {
stalled = true;
stop.abort();
}, this.stallMs);
};
const options = range ? { headers: { Range: range }, cache: 'no-store' } : {};
try {
stillComing();
const response = await this.fetchImpl(url, { ...options, signal: stop.signal });
const { status } = response;
if (status !== (range ? 206 : 200)) {
response.body?.cancel().catch(() => {}); // it could be a whole file, at hundreds of MB
if (status >= 500 || status === 429 || status === 200) throw new HostProblem(`Expected ${range ? 'part of the file' : 'an index'}, got HTTP ${status}`);
throw new NotThere(`${range ? 'File' : 'Index'} returned ${status}`);
}
const reader = response.body.getReader();
for (;;) {
const { done, value } = await reader.read();
if (done) return;
stillComing();
onPiece(value);
}
} catch (error) {
if (signal?.aborted || error instanceof HostProblem || error instanceof NotThere) throw error;
throw Object.assign(new HostProblem(stalled ? 'The download stalled' : error.message), { stalled });
} finally {
clearTimeout(timer);
signal?.removeEventListener('abort', cancel);
turns.give();
}
}
}
const gridKey = ({ url, entry }) => `${url}#${entry.start}`;
function joinNeighbors(places) {
const rows = [...new Map(places.map((place) => [gridKey(place), place])).values()].sort((a, b) => a.entry.start - b.entry.start);
let group = [];
const finish = () => {
if (group.length > 1) {
const stretch = { start: group[0].entry.start, end: group.at(-1).entry.end };
for (const place of group) place.stretch = stretch;
}
group = [];
};
for (const place of rows) {
const last = group.at(-1);
const follows = last && last.url === place.url && last.entry.end + 1 === place.entry.start;
if (!follows || place.entry.end === null || place.entry.end + 1 - group[0].entry.start > TOGETHER_BYTES) finish();
if (place.entry.end !== null) group.push(place);
}
finish();
}
function joined(pieces, size) {
const bytes = new Uint8Array(size);
let at = 0;
for (const piece of pieces) {
bytes.set(piece, at);
at += piece.length;
}
return bytes;
}
function combine(value, grids) {
const inputs = grids.map((grid) => grid.values);
const size = inputs[0].length;
const out = new Float32Array(size);
if (inputs.length === 1) {
const [a] = inputs;
for (let i = 0; i < size; i++) out[i] = value(a[i]);
} else if (inputs.length === 2) {
const [a, b] = inputs;
for (let i = 0; i < size; i++) out[i] = value(a[i], b[i]);
} else {
const args = new Array(inputs.length);
for (let i = 0; i < size; i++) {
for (let k = 0; k < inputs.length; k++) args[k] = inputs[k][i];
out[i] = value(...args);
}
}
return out;
}
return { FieldLoader, combine };
})();
const $grid_worker = (() => {
const { fieldById, sourceFor } = $catalog_fields;
const { combine, FieldLoader } = $field_loader;
const loader = new FieldLoader();
const running = new Map();
const shape = (grid) => ({ nx: grid.nx, ny: grid.ny, dx: grid.dx, dy: grid.dy, la1: grid.la1, lo1: grid.lo1 });
self.onmessage = async ({ data: { cancel, id, fieldId, model, time, thin } }) => {
if (cancel) {
running.get(cancel)?.abort();
return;
}
const controller = new AbortController();
running.set(id, controller);
try {
const entry = fieldById(fieldId);
const source = sourceFor(entry, model);
if (!source) throw new Error(`${fieldId} is not available from ${model}`);
const { candidate, grids } = await loader.load(source, time, { thin, signal: controller.signal });
const meta = { run: candidate.run, forecastHour: candidate.hour, validTime: candidate.validTime, product: source.product };
const values = entry.vector
? { u: grids[0].values.slice(), v: grids[1].values.slice() }
: { values: combine(source.value, grids) };
self.postMessage({ id, ok: true, ...meta, grid: { ...shape(grids[0]), ...values } }, Object.values(values).map((array) => array.buffer));
} catch (error) {
self.postMessage({ id, ok: false, message: String(error?.message ?? error) });
} finally {
running.delete(id);
}
};
})();
