import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELDS, fieldById } from '../js/catalog/fields.js';
import { windThin } from '../js/flow-layer.js';
import { fieldHour, productFor, runsFor } from '../js/sources.js';
import { stopgapsFor } from '../js/stopgaps.js';

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 26, 16);
const gaps = (id, model, thin, options) => stopgapsFor(fieldById(id), model, NOW, thin, options);
const names = (stopgaps) => stopgaps.map(({ model, thin, afterMs = 0 }) => `${model} ${thin}${afterMs > 0 ? ' later' : ''}`);

test('a NOAA field shows a coarse version first, and ECMWF stands in if NOAA is slow', () => {
  assert.deepEqual(names(gaps('t2m', 'gfs', 1)), ['gfs 4', 'ecmwf 1 later']);
  assert.deepEqual(names(gaps('feels', 'gfs', 1)), ['gfs 4'], 'ECMWF has no such field');
  assert.deepEqual(names(gaps('mslp', 'gfs', 4)), ['ecmwf 4 later'], 'it asks for the coarse one anyway');
});

test('someone who picked another model only ever sees that model', () => {
  assert.deepEqual(gaps('t2m', 'ecmwf', 1), []);
  assert.deepEqual(gaps('t2m', 'aifs', 1), []);
  assert.deepEqual(names(gaps('feels', 'ecmwf', 1)), ['ecmwf 4'], 'except where it is only available from GFS');
});

test('fields without smaller files have nothing to show sooner', () => {
  assert.deepEqual(gaps('pm25', 'gfs', 1), []);
  assert.deepEqual(gaps('currents', 'gfs', 1), []);
});

test('nothing coarser replaces a picture that is already near enough', () => {
  const showing = (product, hours) => ({ showing: { product, validTime: NOW + hours * HOUR } });
  assert.deepEqual(gaps('t2m', 'gfs', 1, showing('gfs', 0)), [], 'a newer run of the same hour');
  assert.deepEqual(gaps('t2m', 'gfs', 1, showing('gfs', -1)), [], 'the next hour');
  assert.equal(gaps('t2m', 'gfs', 1, showing('gfs', -3)).length, 2, 'a jump in time');
  assert.equal(gaps('t2m', 'gfs', 1, showing('ecmwf', 0)).length, 2, 'the picture is only a stand-in from the other model');
});

test('wind far out comes from the smallest files, and closer in from finer ones', () => {
  assert.equal(windThin('flow10', 'gfs', 3), 4);
  assert.equal(windThin('flow10', 'gfs', 4), 2);
  assert.equal(windThin('flow10', 'ecmwf', 3), 2, 'ECMWF only has large files, so nothing would be saved');
});

test('every coarse version covers the time its field is about', () => {
  const now = Date.UTC(2026, 11, 26, 16, 20);
  const product = productFor('gfs', 4);
  for (const { id, sources } of FIELDS) {
    const source = sources.gfs;
    if (source?.product !== 'gfs') continue;
    for (const ahead of [0, 1, 2, 50, 130]) {
      const [run] = runsFor(product, source.fields, now + ahead * HOUR, now);
      if (!run) continue;
      assert.equal(run.hour % 3, 0, id);
      assert.ok(Math.abs(run.validTime - now - ahead * HOUR) <= 3 * HOUR, `${id} +${ahead} h`);
      for (const field of source.fields) {
        const hour = fieldHour(product, run.hour, field);
        assert.equal(hour % 3, 0, `${id} reads hour ${hour}`);
        if (field.lead) assert.equal(hour - run.hour, field.lead, `${id} is a total over exactly the hours it names`);
      }
    }
  }
});
