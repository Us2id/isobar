// Draws the borders of some areas from lines of our own, instead of the ones in the map services' tiles.
// own-borders.json holds them, in longitude and latitude:
//   borders         country borders
//   area            the land behind them, where the tiles' country borders are left out
//   stateBorders    state borders to add
//   noStateBorders  areas where the tiles' state borders are left out
import { readFileSync } from 'node:fs';
import { clipLine, isInside, nearestOn, simplify } from './shapes.js';

const EXTENT = 4096;
const MARGIN = 64; // how far lines run past the edge of a tile
const KM_AROUND_EARTH = 40_075;
const COUNTRY = 2;
const STATE = 4;

const own = JSON.parse(readFileSync(new URL('./own-borders.json', import.meta.url), 'utf8'));

// Everything in the tile units of a zoom, counted from the top left of the world. Lines are simplified as a
// whole, so that they meet exactly where two tiles do.
const worlds = new Map();
function worldAt(z, tolerance) {
  if (worlds.has(z)) return worlds.get(z);
  const size = EXTENT * 2 ** z;
  const place = ([lng, lat]) => [((lng + 180) / 360) * size, ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * size];
  const lines = (list) => list.map((line) => simplify(line.map(place), tolerance));
  const world = {
    borders: lines(own.borders),
    stateBorders: lines(own.stateBorders),
    area: own.area.map((ring) => ring.map(place)),
    noStateBorders: own.noStateBorders.map((ring) => ring.map(place)),
  };
  worlds.set(z, world);
  return world;
}

// How far a tile's version of a line may lie from ours and still be the same line. Up to zoom 4 the tiles come
// from a much rougher map than beyond.
function nearnessAt(z) {
  const unitKm = (KM_AROUND_EARTH * Math.cos((34 * Math.PI) / 180)) / (EXTENT * 2 ** z);
  return z <= 4 ? 15 / unitKm : Math.max(0.6 / unitKm, 10);
}

const shift = (line, dx, dy) => line.map(([x, y]) => [x - dx, y - dy]);

// Whether any of our areas or lines reach into a tile.
export function hasOwnBorders({ z, x, y }) {
  const { area, borders } = worldAt(z, 1);
  const near = nearnessAt(z);
  const box = [x * EXTENT - near, y * EXTENT - near, (x + 1) * EXTENT + near, (y + 1) * EXTENT + near];
  if ([...borders, ...area.map((ring) => [...ring, ring[0]])].some((line) => clipLine(line, box).length > 0)) return true;
  return area.some((ring) => isInside([(x + 0.5) * EXTENT, (y + 0.5) * EXTENT], ring));
}

// A tile's border lines with ours in place of theirs. Each line is { level, points }, in the tile's units.
export function withOwnBorders(lines, { z, x, y }, tolerance) {
  const world = worldAt(z, tolerance);
  const [left, top] = [x * EXTENT, y * EXTENT];
  const near = nearnessAt(z);
  const reach = near * 4 + MARGIN;
  const around = (list, room) => list.flatMap((line) => clipLine(line, [left - room, top - room, left + EXTENT + room, top + EXTENT + room])).map((line) => shift(line, left, top));
  const borders = around(world.borders, reach);
  const [area, noStateBorders] = [world.area, world.noStateBorders].map((rings) => rings.map((ring) => shift(ring, left, top)));
  const isLeftOut = (level, point) => (level === COUNTRY ? area : noStateBorders).some((ring) => isInside(point, ring)) || nearestOn(borders, point).distance < near;

  const kept = lines.flatMap(({ level, points }) => {
    const runs = [];
    let run = null;
    for (const [a, b] of pieces(points, Math.max(near / 3, 4))) {
      if (isLeftOut(level, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) {
        if (run) run.endsCut = true;
        run = null;
        continue;
      }
      if (!run) {
        run = { points: [a], startsCut: a !== points[0], endsCut: false };
        runs.push(run);
      }
      run.points.push(b);
    }
    return runs.flatMap(({ points: part, startsCut, endsCut }) => {
      // What's left between two cuts, never far from our line, is only the rest of the line it replaces.
      if (startsCut && endsCut && part.every((point) => nearestOn(borders, point).distance < near * 3)) return [];
      // A line that was cut goes on to ours, so that they still meet.
      const join = (point) => {
        const { distance, point: target } = nearestOn(borders, point);
        return distance < near * 3 ? [target] : [];
      };
      return [{ level, points: simplify([...(startsCut ? join(part[0]) : []), ...part, ...(endsCut ? join(part.at(-1)) : [])], 0.5) }];
    });
  });
  // Our state borders go on to the tile's, which on a rough map can end a little way off.
  const states = kept.filter(({ level }) => level === STATE).map(({ points }) => points);
  const goOn = (point) => {
    const { distance, point: target } = nearestOn(states, point);
    return distance > 0.5 && distance < near * 2 ? [target] : [];
  };
  return [
    ...kept,
    ...around(world.borders, MARGIN).map((points) => ({ level: COUNTRY, points })),
    ...around(world.stateBorders, MARGIN).map((points) => ({ level: STATE, points: [...goOn(points[0]), ...points, ...goOn(points.at(-1))] })),
  ].map(({ level, points }) => ({ level, points: points.map((point) => point.map(Math.round)).filter((point, i, all) => i === 0 || point[0] !== all[i - 1][0] || point[1] !== all[i - 1][1]) }))
    .filter(({ points }) => points.length > 1);
}

// Cuts a line into short pieces.
function* pieces(points, longest) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const count = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / longest));
    let from = a;
    for (let k = 1; k <= count; k++) {
      const to = k === count ? b : [a[0] + ((b[0] - a[0]) * k) / count, a[1] + ((b[1] - a[1]) * k) / count];
      yield [from, to];
      from = to;
    }
  }
}
