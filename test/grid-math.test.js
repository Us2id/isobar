import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromDegrees, isGlobal, northUp, sampleDirection, sampleGrid, sampleNearest, sinceBefore, thinGrid } from '../js/grid-math.js';

const GRID = { nx: 4, ny: 3, dx: 90, dy: 45, la1: 45, lo1: 0 };
const VALUES = Float32Array.from([0, 4, 0, 0, 0, 8, 0, 0, 0, 0, 0, 2]);

test('reads a value exactly on a grid point', () => {
  assert.equal(sampleGrid(GRID, VALUES, 0, 90), 8);
});

test('blends between grid points', () => {
  assert.equal(sampleGrid(GRID, VALUES, 45, 45), 2);
  assert.equal(sampleGrid(GRID, VALUES, 22.5, 90), 6);
});

test('wraps across the date line and accepts negative longitudes', () => {
  assert.equal(sampleGrid(GRID, VALUES, -45, -90), 2);
  assert.equal(sampleGrid(GRID, VALUES, -45, 315), 1);
  assert.equal(sampleGrid(GRID, VALUES, -45, -45), 1);
});

test('returns NaN off the grid', () => {
  assert.ok(Number.isNaN(sampleGrid(GRID, VALUES, 46, 0)));
  assert.ok(Number.isNaN(sampleGrid(GRID, VALUES, -46, 0)));
});

test('leaves points with no data out of the blend, so coasts stay clean', () => {
  const values = Float32Array.from([10, NaN, 0, 0, 10, 10, 0, 0, 0, 0, 0, 0]);
  const grid = { nx: 4, ny: 3, dx: 1, dy: 1, la1: 2, lo1: 0 };
  assert.equal(sampleGrid(grid, values, 1.5, 0.5), 10, 'three good corners out of four');
  assert.ok(Number.isNaN(sampleGrid(grid, Float32Array.from([NaN, NaN, 0, 0, NaN, 10, 0, 0, 0, 0, 0, 0]), 1.75, 0.25)), 'mostly missing stays missing');
});

test('does not wrap a grid that stops short of the whole world', () => {
  const regional = { nx: 3, ny: 2, dx: 1, dy: 1, la1: 1, lo1: 10 };
  assert.equal(isGlobal(regional), false);
  assert.equal(isGlobal({ nx: 1440, dx: 0.25 }), true);
  assert.ok(Number.isNaN(sampleGrid(regional, new Float32Array(6), 0.5, 20)));
  assert.equal(sampleGrid(regional, new Float32Array(6).fill(3), 0.5, 11), 3);
});

test('thins a grid and keeps both poles', () => {
  const field = { nx: 8, ny: 5, dx: 0.25, dy: 0.25, la1: 90, lo1: 0, values: Float32Array.from({ length: 40 }, (_, i) => i) };
  const thin = thinGrid(field, 2);
  assert.equal(thin.nx, 4);
  assert.equal(thin.ny, 3);
  assert.equal(thin.dx, 0.5);
  assert.deepEqual([...thin.values.slice(0, 4)], [0, 2, 4, 6]);
  assert.equal(thin.values[4], 16);
  assert.equal(thin.values[8], 32);
  assert.equal(thinGrid(field, 1), field, 'a step of 1 changes nothing');
});

test('flips a grid that runs south to north', () => {
  const south = { nx: 2, ny: 2, dx: 1, dy: 1, la1: 10, lo1: 0, scan: 0x40, values: Float32Array.from([1, 2, 3, 4]) };
  const flipped = northUp(south);
  assert.deepEqual([...flipped.values], [3, 4, 1, 2]);
  assert.equal(flipped.la1, 11);
  const already = { ...south, scan: 0 };
  assert.equal(northUp(already), already);
});

test('averages directions the short way round', () => {
  const grid = { nx: 4, ny: 2, dx: 90, dy: 10, la1: 10, lo1: 0 };
  const near = (lng, values) => sampleDirection(grid, Float32Array.from([...values, ...values]), 5, lng);
  assert.ok(Math.min(near(45, [350, 10, 0, 0]), 360 - near(45, [350, 10, 0, 0])) < 1e-3, 'halfway between 350 and 10 is north, not south');
  assert.ok(Math.abs(near(45, [80, 100, 0, 0]) - 90) < 1e-3);
  assert.ok(Math.abs(near(22.5, [350, 30, 0, 0]) - 359.8) < 1, 'a quarter of the way');
  assert.ok(Number.isNaN(near(45, [NaN, NaN, 0, 0])));
});

test('reads kinds of things from the nearest point, never in between', () => {
  const grid = { nx: 4, ny: 2, dx: 90, dy: 10, la1: 10, lo1: 0 };
  const kinds = Float32Array.from([1, 3, 0, 0, 1, 3, 0, 0]);
  assert.equal(sampleNearest(grid, kinds, 10, 40), 1);
  assert.equal(sampleNearest(grid, kinds, 10, 50), 3);
  assert.equal(sampleNearest(grid, kinds, 10, 350), 1, 'wraps around');
  assert.ok(Number.isNaN(sampleNearest(grid, kinds, 30, 0)));
  assert.ok(Number.isNaN(sampleNearest({ ...grid, dx: 1 }, kinds, 10, 20)), 'outside a regional grid');
});

test('works out what happened between two files', () => {
  const now = Float32Array.from([200, NaN]);
  const before = Float32Array.from([100, 1]);
  assert.deepEqual([...sinceBefore('average', now, before, 2, 3)], [400, NaN]);
  assert.deepEqual([...sinceBefore('average', now, undefined, 0, 1)], [200, NaN]);
  assert.deepEqual([...sinceBefore('total', now, before, 2, 3)], [100, NaN]);
  assert.deepEqual([...sinceBefore('total', now, before, 3, 6)].slice(0, 1), [Math.fround(100 / 3)], 'per hour');
});

test('wind direction is where it comes from', () => {
  assert.equal(fromDegrees(0, -5), 0);
  assert.equal(fromDegrees(5, 0), 270);
  assert.equal(fromDegrees(0, 5), 180);
  assert.equal(fromDegrees(-5, 0), 90);
});
