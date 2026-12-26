// Where each forecast product's files live, and how to find one field inside them. No browser
// APIs here, so it runs in the data worker, on the page and in the tests.
const HOUR = 3_600_000;

const pad = (value, width) => String(value).padStart(width, '0');
const yyyymmdd = (time) => new Date(time).toISOString().slice(0, 10).replace(/-/g, '');
const cycleOf = (time) => pad(new Date(time).getUTCHours(), 2);
const yyyymmddhh = (time) => `${yyyymmdd(time)}${cycleOf(time)}`;

const hourlyThenThreeHourly = (hours) => (hours <= 120 ? Math.round(hours) : 120 + Math.round((hours - 120) / 3) * 3);
const threeThenSixHourly = (hours) => (hours <= 144 ? Math.round(hours / 3) * 3 : 144 + Math.round((hours - 144) / 6) * 6);
const everyHours = (step) => (hours) => Math.round(hours / step) * step;

// NOAA's index files are one line per field: number:offset:date:VARIABLE:LEVEL:TIME:extra
export function parseNoaaIndex(text) {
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

// NOAA counts a total from the start of the forecast in days whenever it can: "0-1 day acc fcst", not
// "0-24 hour".
const TIME_KINDS = {
  inst: /^(\d+ hour fcst|anl)$/,
  ave: /^\d+-\d+ hour ave fcst$/,
  acc: /^\d+-\d+ hour acc fcst$/,
  total: /^0-\d+ (hour|day) acc fcst$/,
  max: /^\d+-\d+ hour max fcst$/,
  min: /^\d+-\d+ hour min fcst$/,
};

export function findNoaaField(entries, { v, l, t, x }) {
  const pattern = t ? TIME_KINDS[t] : null;
  const matches = entries.filter((entry) => entry.variable === v && entry.level === l
    && (!pattern || pattern.test(entry.time))
    && (!x || entry.extra.includes(x)));
  if (matches.length === 0) return null;
  // With no time kind asked for, prefer the instant value over an average.
  return matches.find((entry) => TIME_KINDS.inst.test(entry.time)) ?? matches[0];
}

// ECMWF's index files are one JSON object per line.
export function parseEcmwfIndex(text) {
  return text.trim().split('\n').map((line) => {
    const row = JSON.parse(line);
    return { start: row._offset, end: row._offset + row._length - 1, param: row.param, levelist: row.levelist ?? null };
  });
}

// `p` can be a list, for a field whose name changes along the forecast.
export function findEcmwfField(entries, { p, lev }) {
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
// The same GFS grid with only every 2nd or 4th point, for about a third and a tenth of the download. NOAA
// makes these for every third hour only.
const GFS_THINNED = { 2: '0p50', 4: '1p00' };

// ECMWF's files, from its public copy on Google Cloud first. The copy has the same paths, is a minute
// or so behind, and answers steadily, where ECMWF's own server can stall for 20 seconds or more.
const ECMWF_HOSTS = ['https://storage.googleapis.com/ecmwf-open-data', 'https://data.ecmwf.int/forecasts'];
const [ECMWF_DATA] = ECMWF_HOSTS;

// `delayHours` is how long after its start time a run comes out. `maxHours` is how far ahead it goes, or
// a way to work that out from the run. `hosts` lists the places that serve the same files, best first.
// A product without it has just one.
export const PRODUCTS = {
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

// A product as a layer should read it when it needs only every `thin`-th point: from the smaller files if
// there are any, which hold just those points already.
export const productFor = (id, thin = 1) => (id === 'gfs' && SMALL_GFS[thin]) || PRODUCTS[id];
export const hasSmallFiles = (id, thin) => productFor(id, thin) !== PRODUCTS[id];

const lastHour = ({ maxHours }, run) => (typeof maxHours === 'function' ? maxHours(run) : maxHours);

// Runs to try for a wanted time, newest first. Each candidate is that run's forecast hour nearest
// the wanted time. Older runs are fallbacks for when a file hasn't appeared yet.
export function candidates(product, wantedTime, now = Date.now(), count = 4) {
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

// The forecast hour a field actually reads, given its run's hour and any offset it asks for.
//   lead: this many hours later (used for "the next 24 hours" totals)
//   nextSix: the k-th 6-hourly file after this hour (used for daily highs and lows)
export function fieldHour(product, hour, field) {
  if (field.nextSix !== undefined) return (Math.floor(hour / 6) + 1 + field.nextSix) * 6;
  return product.step(hour + (field.lead ?? 0));
}

// What a load fails with when no run reaches far enough ahead. Asking again won't change that.
export const ENDS_SOONER = 'No forecast run covers this time';

// The hour nearest this one from which every total covers exactly the time it promises. Files get
// further apart along a forecast, so "the next 6 hours" can't start at every one of them.
function hourForTotals(product, hour, fields) {
  const leads = fields.flatMap(({ lead }) => lead ?? []);
  const exists = (h) => h > 0 && product.step(h) === h;
  const fits = (h) => exists(h) && leads.every((lead) => exists(h + lead));
  const near = [0, 1, -1, 2, -2, 3, -3].map((shift) => hour + shift);
  return leads.length > 0 ? near.find(fits) ?? hour : hour;
}

// The candidates that have everything a set of fields needs. A 7-day total, say, needs a run that
// goes on for 7 more days.
export const runsFor = (product, fields, wantedTime, now) => candidates(product, wantedTime, now)
  .map(({ run, hour }) => ({ run, hour: hourForTotals(product, hour, fields) }))
  .map(({ run, hour }) => ({ run, hour, validTime: run + hour * HOUR }))
  .filter(({ run, hour }) => fields.every((field) => fieldHour(product, hour, field) <= lastHour(product, run)));

// The forecast hour of the file before this one.
export function previousHour(product, hour) {
  let before = hour - 1;
  while (product.step(before) !== before) before -= 1;
  return before;
}

// The forecast hour an average or running total counts from. NOAA's index says so for averages.
// Sunshine only gives its end, but it restarts with them, every 6 hours.
export const windowStart = (time, hour) => Number(/^(\d+)-\d+ hour/.exec(time)?.[1] ?? Math.floor((hour - 1) / 6) * 6);

// The same file on another of the product's hosts.
export const onHost = ({ hosts }, url, host) => (host ? url.replace(hosts[0], host) : url);
