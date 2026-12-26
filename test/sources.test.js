import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  candidates, fieldHour, findEcmwfField, findNoaaField, hasSmallFiles, onHost, parseEcmwfIndex, parseNoaaIndex, previousHour, productFor, PRODUCTS, runsFor, windowStart,
} from '../js/sources.js';

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 10, 6, 12, 42);

test('picks the newest GFS run that should exist and the forecast hour nearest the wanted time', () => {
  const [first, second] = candidates(PRODUCTS.gfs, Date.UTC(2026, 10, 6, 13), NOW);
  assert.equal(first.hour, 7);
  assert.equal(first.validTime, Date.UTC(2026, 10, 6, 13));
  assert.equal(PRODUCTS.gfs.fileUrl(first.run, first.hour), 'https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.20261106/06/atmos/gfs.t06z.pgrb2.0p25.f007');
  assert.equal(second.hour, 13);
  assert.equal(second.validTime, first.validTime, 'an older run still describes the same hour');
});

test('rolls back across midnight for the run date', () => {
  const now = Date.UTC(2026, 0, 1, 3);
  const [first] = candidates(PRODUCTS.gfs, now, now);
  assert.match(PRODUCTS.gfs.fileUrl(first.run, first.hour), /gfs\.20251231\/18\/atmos\/gfs\.t18z\.pgrb2\.0p25\.f009$/);
});

test('moves to the next GFS run only once it should have appeared', () => {
  assert.equal(candidates(PRODUCTS.gfs, NOW, Date.UTC(2026, 10, 6, 15, 59))[0].run, Date.UTC(2026, 10, 6, 6));
  assert.equal(candidates(PRODUCTS.gfs, NOW, Date.UTC(2026, 10, 6, 16, 0))[0].run, Date.UTC(2026, 10, 6, 12));
});

test('GFS files are hourly to 5 days, then 3-hourly', () => {
  assert.equal(PRODUCTS.gfs.step(119.6), 120);
  assert.equal(PRODUCTS.gfs.step(121), 120);
  assert.equal(PRODUCTS.gfs.step(122), 123);
  assert.equal(PRODUCTS.gfs.step(7.4), 7);
});

test('each product rounds to the times it actually has', () => {
  assert.equal(PRODUCTS.gefs.step(8), 9);
  assert.equal(PRODUCTS.cfs.step(10), 12);
  assert.equal(PRODUCTS.ecmwf.step(14), 15);
  assert.equal(PRODUCTS.ecmwf.step(143), 144);
  assert.equal(PRODUCTS.ecmwf.step(148), 150, 'every 6 hours beyond 6 days');
  assert.equal(PRODUCTS.aifs.step(14), 12);
});

test('uses all four ECMWF runs a day, and only the longer two beyond 6 days', () => {
  const now = Date.UTC(2026, 11, 26, 2);
  const cycles = (ahead) => candidates(PRODUCTS.ecmwf, now + ahead * HOUR, now).map(({ run }) => new Date(run).getUTCHours());
  assert.deepEqual(cycles(24), [18, 12, 6, 0]);
  assert.deepEqual(cycles(200), [12, 0]);
  assert.deepEqual(cycles(355), [], 'past the end of the 12 UTC run');
});

test('builds the right file names for every product', () => {
  const run = Date.UTC(2026, 10, 6, 6);
  assert.equal(PRODUCTS.wave.fileUrl(run, 9), 'https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.20261106/06/wave/gridded/gfswave.t06z.global.0p25.f009.grib2');
  assert.equal(PRODUCTS.gefs.fileUrl(run, 9), 'https://noaa-gefs-pds.s3.amazonaws.com/gefs.20261106/06/chem/pgrb2ap25/gefs.chem.t06z.a2d_0p25.f009.grib2');
  assert.equal(PRODUCTS.cfs.fileUrl(run, 18), 'https://noaa-cfs-pds.s3.amazonaws.com/cfs.20261106/06/6hrly_grib_01/ocnf2026110700.01.2026110606.grb2');
  const ecmwfRun = Date.UTC(2026, 10, 6, 0);
  const file = '20261106/00z/ifs/0p25/oper/20261106000000-12h-oper-fc.grib2';
  assert.equal(PRODUCTS.ecmwf.fileUrl(ecmwfRun, 12), `https://storage.googleapis.com/ecmwf-open-data/${file}`);
  assert.equal(onHost(PRODUCTS.ecmwf, PRODUCTS.ecmwf.fileUrl(ecmwfRun, 12), PRODUCTS.ecmwf.hosts[1]), `https://data.ecmwf.int/forecasts/${file}`);
  assert.equal(onHost(PRODUCTS.gfs, 'https://example.test/file', null), 'https://example.test/file', 'a product with one host is left alone');
  assert.equal(PRODUCTS.ecmwf.indexUrl('a/b-12h-oper-fc.grib2'), 'a/b-12h-oper-fc.index');
  assert.equal(PRODUCTS.aifs.fileUrl(ecmwfRun, 6), 'https://storage.googleapis.com/ecmwf-open-data/20261106/00z/aifs-single/0p25/oper/20261106000000-6h-oper-fc.grib2');
});

test('reports nothing for times beyond a forecast', () => {
  assert.deepEqual(candidates(PRODUCTS.ecmwf, NOW + 400 * HOUR, NOW), []);
  assert.ok(candidates(PRODUCTS.gfs, NOW + 300 * HOUR, NOW).length > 0);
});

const NOAA_INDEX = [
  '587:100:d=2026110606:TMP:2 m above ground:6 hour fcst:',
  '588:200:d=2026110606:UGRD:10 m above ground:6 hour fcst:',
  '589:300:d=2026110606:APCP:surface:0-7 hour acc fcst:',
  '590:400:d=2026110606:APCP:surface:6-7 hour acc fcst:',
  '591:500:d=2026110606:TCDC:entire atmosphere:6-7 hour ave fcst:',
  '592:600:d=2026110606:TCDC:entire atmosphere:7 hour fcst:',
  '593:700:d=2026110606:PMTF:surface:24 hour fcst:aerosol=Dust dry:aerosol_size<2.5e-06',
  '594:800:d=2026110606:PMTF:surface:24 hour fcst:aerosol=Total aerosol:aerosol_size<2.5e-06',
].join('\n');

test('reads NOAA index lines, with each field ending before the next starts', () => {
  const entries = parseNoaaIndex(NOAA_INDEX);
  assert.equal(entries[0].start, 100);
  assert.equal(entries[0].end, 199);
  assert.equal(entries.at(-1).end, null, 'the last field runs to the end of the file');
  assert.equal(entries[6].extra, 'aerosol=Dust dry:aerosol_size<2.5e-06');
});

test('tells apart totals, averages and instant values', () => {
  const entries = parseNoaaIndex(NOAA_INDEX);
  assert.equal(findNoaaField(entries, { v: 'APCP', l: 'surface', t: 'total' }).start, 300);
  assert.equal(findNoaaField(entries, { v: 'APCP', l: 'surface', t: 'acc' }).start, 300, 'a total also counts as an accumulation');
  assert.equal(findNoaaField(entries, { v: 'TCDC', l: 'entire atmosphere', t: 'ave' }).start, 500);
  assert.equal(findNoaaField(entries, { v: 'TCDC', l: 'entire atmosphere', t: 'inst' }).start, 600);
  assert.equal(findNoaaField(entries, { v: 'TCDC', l: 'entire atmosphere' }).start, 600, 'with no kind asked for, the instant value wins');
  assert.equal(findNoaaField(entries, { v: 'TMP', l: '2 m above ground' }).start, 100);
  assert.equal(findNoaaField(entries, { v: 'TMP', l: 'surface' }), null);
});

test('finds a total that NOAA counts in days', () => {
  const entries = parseNoaaIndex([
    '1:100:d=2026122506:APCP:surface:18-24 hour acc fcst:',
    '2:200:d=2026122506:APCP:surface:0-1 day acc fcst:',
    '3:300:d=2026122506:TMP:surface:24 hour fcst:',
  ].join('\n'));
  assert.equal(findNoaaField(entries, { v: 'APCP', l: 'surface', t: 'total' }).start, 200);
  assert.equal(findNoaaField(entries, { v: 'APCP', l: 'surface', t: 'acc' }).start, 100, 'the shorter period is still found on its own');
});

test('can pick a field by its extra description', () => {
  const entries = parseNoaaIndex(NOAA_INDEX);
  assert.equal(findNoaaField(entries, { v: 'PMTF', l: 'surface', x: 'aerosol=Total aerosol' }).start, 800);
  assert.equal(findNoaaField(entries, { v: 'PMTF', l: 'surface', x: 'aerosol=Dust dry' }).start, 700);
});

test('reads ECMWF index lines', () => {
  const text = [
    '{"param":"2t","levtype":"sfc","_offset":0,"_length":100}',
    '{"param":"t","levtype":"pl","levelist":"850","_offset":100,"_length":50}',
    '{"param":"t","levtype":"pl","levelist":"500","_offset":150,"_length":50}',
    '{"param":"vsw","levtype":"sol","levelist":"1","_offset":200,"_length":25}',
  ].join('\n');
  const entries = parseEcmwfIndex(text);
  assert.deepEqual(findEcmwfField(entries, { p: '2t' }), { start: 0, end: 99, param: '2t', levelist: null });
  assert.equal(findEcmwfField(entries, { p: 't', lev: 500 }).start, 150);
  assert.equal(findEcmwfField(entries, { p: 'vsw', lev: 1 }).end, 224);
  assert.equal(findEcmwfField(entries, { p: 't', lev: 700 }), null);
  assert.equal(findEcmwfField(entries, { p: ['2d', '2t'] }).start, 0, 'any of several names');
});

test('leaves out runs that end before everything a field needs', () => {
  const { gfs, ecmwf } = PRODUCTS;
  const total = [{ v: 'APCP', lead: 168 }, { v: 'APCP' }];
  assert.ok(runsFor(gfs, total, NOW + 200 * HOUR, NOW).length > 0);
  assert.deepEqual(runsFor(gfs, total, NOW + 213 * HOUR, NOW), [], 'a 7-day total 9 days ahead needs 16 days and more');
  assert.ok(runsFor(gfs, [{ v: 'TMP' }], NOW + 213 * HOUR, NOW).length > 0);
  assert.deepEqual(runsFor(ecmwf, [{ p: 'tp' }], NOW + 800 * HOUR, NOW), []);
});

test('starts a total where it can cover exactly the time it promises', () => {
  const run = Date.UTC(2026, 10, 6, 0); // both models have this run by NOW
  const span = (product, wanted, lead) => {
    const fields = [{ v: 'APCP', p: 'tp', lead }, { v: 'APCP', p: 'tp' }];
    const { hour } = runsFor(PRODUCTS[product], fields, run + wanted * HOUR, NOW).find((candidate) => candidate.run === run);
    return [hour, fieldHour(PRODUCTS[product], hour, fields[0]) - hour];
  };
  assert.deepEqual(span('gfs', 20, 6), [20, 6]);
  assert.deepEqual(span('gfs', 116, 6), [117, 6], 'files are 3 hours apart beyond 120');
  assert.deepEqual(span('gfs', 5, 168), [6, 168]);
  assert.deepEqual(span('ecmwf', 141, 6), [144, 6], 'and 6 hours apart beyond 144');
  assert.deepEqual(span('ecmwf', 129, 24), [132, 24]);
  for (let hour = 8; hour <= 300; hour++) assert.equal(span('ecmwf', hour, 24)[1], 24, `${hour}`);
});

test('finds the file before one, and when its averages began', () => {
  assert.equal(previousHour(PRODUCTS.gfs, 9), 8);
  assert.equal(previousHour(PRODUCTS.gfs, 120), 119);
  assert.equal(previousHour(PRODUCTS.gfs, 123), 120);
  assert.equal(windowStart('6-9 hour ave fcst', 9), 6);
  assert.equal(windowStart('9 hour fcst', 9), 6, 'sunshine only gives its end');
  assert.equal(windowStart('12 hour fcst', 12), 6);
  assert.equal(windowStart('7 hour fcst', 7), 6);
});

test('reads thinned GFS data from files of its own, for every third hour', () => {
  const run = Date.UTC(2026, 11, 25, 6);
  assert.equal(productFor('gfs', 2).fileUrl(run, 9), 'https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.20261225/06/atmos/gfs.t06z.pgrb2.0p50.f009');
  assert.match(productFor('gfs', 4).fileUrl(run, 126), /pgrb2\.1p00\.f126$/);
  assert.deepEqual([7, 8, 10].map(productFor('gfs', 4).step), [6, 9, 9]);
  assert.equal(productFor('gfs', 1), PRODUCTS.gfs);
  assert.equal(productFor('gfs', 3), PRODUCTS.gfs, 'there are no files with every third point');
  assert.equal(productFor('ecmwf', 4), PRODUCTS.ecmwf);
  assert.deepEqual([hasSmallFiles('gfs', 4), hasSmallFiles('gfs', 1), hasSmallFiles('wave', 4)], [true, false, false]);
});

test('works out which file an offset field reads', () => {
  const { gfs, ecmwf } = PRODUCTS;
  assert.equal(fieldHour(gfs, 9, {}), 9);
  assert.equal(fieldHour(gfs, 9, { lead: 24 }), 33);
  assert.equal(fieldHour(ecmwf, 15, { lead: 6 }), 21);
  assert.equal(fieldHour(gfs, 9, { nextSix: 0 }), 12);
  assert.equal(fieldHour(gfs, 9, { nextSix: 3 }), 30);
  assert.equal(fieldHour(gfs, 12, { nextSix: 0 }), 18, 'starts with the next full 6-hour period');
});
