import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync, gzipSync } from 'node:zlib';
import { nameFeatures } from '../js/basemap.js';
import { BaseTiles, BORDERS_PACK, download, keepTrying, LAST_ZOOM, packName, readPack, swapBorders, WORLD_ZOOM } from '../js/base-tiles.js';
import { namesIn, packTiles, slimTile } from '../tools/build-world.js';
import { readTile, writeTile } from '../tools/mvt.js';
import { withOwnBorders } from '../tools/own-borders.js';
import { area, nearestOn, simplify, simplifyRing } from '../tools/shapes.js';

const DATA = new URL('../data/', import.meta.url);
const bufferOf = (bytes) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const file = (name) => readPack(bufferOf(gunzipSync(readFileSync(new URL(`${name}.gz`, DATA)))));
const text = (bytes) => new TextDecoder().decode(bytes);

// ---- The files that come with the site ----
test('the world map has every tile the opening views need', () => {
  const files = new Map();
  for (let z = 0; z <= WORLD_ZOOM; z++) {
    for (let x = 0; x < 2 ** z; x++) {
      for (let y = 0; y < 2 ** z; y++) {
        const name = packName(z, x, y);
        if (!files.has(name)) files.set(name, file(name));
        assert.ok(files.get(name).has(`${z}/${x}/${y}`), `${name} is missing ${z}/${x}/${y}`);
      }
    }
  }
  assert.equal([...files.values()].reduce((sum, tiles) => sum + tiles.size, 0), 341);
  assert.deepEqual(readdirSync(DATA).filter((entry) => entry.endsWith('.gz')).sort(), [...files.keys(), BORDERS_PACK].map((name) => `${name}.gz`).sort(), 'and no file is left over');
});

test('the opening map stays small', () => {
  assert.ok(readFileSync(new URL('world.gz', DATA)).length < 100_000);
  for (const name of readdirSync(DATA)) assert.ok(readFileSync(new URL(name, DATA)).length < 150_000, name);
});

test('the world map shows sea where there is sea, and draws borders', () => {
  const world = file('world');
  let sea = 0;
  let borders = 0;
  for (let x = 0; x < 4; x++) {
    for (let y = 0; y < 4; y++) {
      const { water, boundary } = readTile(new Uint8Array(world.get(`2/${x}/${y}`)));
      sea += water.features.reduce((sum, { parts }) => sum + parts.reduce((total, ring) => total + area(ring), 0), 0) / 4096 ** 2;
      borders += boundary?.features.reduce((sum, { parts }) => sum + parts.length, 0) ?? 0;
    }
  }
  // Two thirds of the map's square is water. The tiles overlap a little at their edges.
  assert.ok(sea / 16 > 0.6 && sea / 16 < 0.75, `${sea / 16}`);
  assert.ok(borders >= 100);
});

// The country borders a straight way from one place to another crosses, on the tiles of one zoom. Undefined if the
// way leaves the tiles there are.
function bordersCrossed(tileAt, z, from, to) {
  const place = ([lng, lat]) => [((lng + 180) / 360) * 2 ** z, ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z];
  const [a, b] = [place(from), place(to)];
  const side = ([px, py], [qx, qy], [rx, ry]) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  let count = 0;
  for (let x = Math.floor(Math.min(a[0], b[0])); x <= Math.max(a[0], b[0]); x++) {
    for (let y = Math.floor(Math.min(a[1], b[1])); y <= Math.max(a[1], b[1]); y++) {
      const tile = tileAt(z, x, y);
      if (!tile) return undefined;
      for (const { props, parts } of readTile(new Uint8Array(tile)).boundary?.features ?? []) {
        if (props.admin_level !== 2) continue;
        for (const line of parts) {
          for (let i = 1; i < line.length; i++) {
            const [p, q] = [line[i - 1], line[i]].map(([px, py]) => [x + px / 4096, y + py / 4096]);
            if (side(a, b, p) > 0 === side(a, b, q) > 0 || side(p, q, a) > 0 === side(p, q, b) > 0) continue;
            // Lines run on a little past the edge of a tile, so only the tile the crossing lies in counts it.
            const along = side(p, q, a) / (side(p, q, a) - side(p, q, b));
            const at = [a[0] + along * (b[0] - a[0]), a[1] + along * (b[1] - a[1])];
            if (Math.floor(at[0]) === x && Math.floor(at[1]) === y) count += 1;
          }
        }
      }
    }
  }
  return count;
}

test('the site\'s own borders hold at every zoom', () => {
  const files = new Map();
  const tileAt = (z, x, y) => {
    const name = z <= WORLD_ZOOM ? packName(z, x, y) : BORDERS_PACK;
    if (!files.has(name)) files.set(name, file(name));
    return files.get(name).get(`${z}/${x}/${y}`);
  };
  const center = [74.8, 34.08];
  const together = [[74.31, 35.92], [75.63, 35.3], [73.6, 34.3], [73.75, 33.15], [77.58, 34.16], [76.6, 36.0], [77.1, 35.42], [79.6, 35.2], [79.2, 34.7], [74.87, 32.73]];
  const apart = [[[73.75, 33.15], [73.73, 32.93]], [[73.6, 34.3], [73.22, 34.15]], [[79.6, 35.2], [79.92, 37.11]], [[79.2, 34.7], [80.7, 34.6]], [[74.31, 35.92], [71.79, 35.85]]];
  for (let z = 0; z <= LAST_ZOOM; z++) {
    // On the farthest zooms, only places well away from the border are sure to be on their side of it.
    for (const place of z < 2 ? together.slice(0, 5) : together) assert.equal(bordersCrossed(tileAt, z, center, place), 0, `zoom ${z}: nothing between ${center} and ${place}`);
    for (const [here, there] of apart) {
      const crossed = bordersCrossed(tileAt, z, here, there);
      // Far out, a place close to the border can fall on the other side of its simplified line.
      if (crossed !== undefined && z >= 4) assert.equal(crossed % 2, 1, `zoom ${z}: a border between ${here} and ${there}`);
    }
  }
});

test('no border around its own ends in the middle of nowhere', () => {
  // The zooms whose country and state borders are both drawn.
  for (const [z, ...tiles] of [[4, [11, 6]], [7, [91, 50], [92, 50]], [8, [180, 101], [181, 101], [184, 101]]]) {
    const pack = z <= WORLD_ZOOM ? file(packName(z, ...tiles[0])) : file(BORDERS_PACK);
    for (const [x, y] of tiles) {
      const lines = readTile(new Uint8Array(pack.get(`${z}/${x}/${y}`))).boundary.features.flatMap(({ parts }) => parts);
      const [left, right] = [72.3, 80.6].map((lng) => (((lng + 180) / 360) * 2 ** z - x) * 4096);
      const [top, bottom] = [37.3, 32.1].map((lat) => (((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z - y) * 4096);
      for (const line of lines) {
        for (const [end, rest] of [[line[0], line.slice(3)], [line.at(-1), line.slice(0, -3)]]) {
          const [px, py] = end;
          if (px <= 0 || py <= 0 || px >= 4096 || py >= 4096 || px < left || px > right || py < top || py > bottom) continue;
          const others = [...lines.filter((other) => other !== line), rest].filter((other) => other.length > 1);
          assert.ok(nearestOn(others, end).distance < 12, `${z}/${x}/${y}: a line ends at ${end}`);
        }
      }
    }
  }
});

test('other borders go on to the site\'s own', () => {
  // At zoom 8, a line that runs through the area, and one that only ends at its edge.
  const place = { z: 8, x: 180, y: 101 };
  const lines = withOwnBorders([{ level: 2, points: [[0, 2000], [4096, 2000]] }], place, 5);
  const isLevel = ([[ax, ay], [bx, by]]) => ay === 2000 && by === 2000 && Math.abs(bx - ax) > 100;
  const pairs = lines.flatMap(({ points }) => points.slice(1).map((point, i) => [points[i], point])).filter(isLevel);
  assert.equal(pairs.length, 1, 'only the stretch before the new border is left of it');
  const outside = lines.find(({ points }) => points[0][0] === 0 && points[0][1] === 2000);
  assert.ok(outside.points.at(-1)[0] > 1000 && outside.points.at(-1)[0] < 3500);
  const ends = outside.points.at(-1);
  const meets = lines.some((line) => line !== outside && line.points.some((point, i, all) => i > 0 && Math.hypot(point[0] - ends[0], point[1] - ends[1]) + Math.hypot(all[i - 1][0] - ends[0], all[i - 1][1] - ends[1]) - Math.hypot(point[0] - all[i - 1][0], point[1] - all[i - 1][1]) < 1));
  assert.ok(meets, 'and what stays goes on to the new border');
});

test('the list of names has the places people look for, each in its spot', () => {
  const rows = JSON.parse(readFileSync(new URL('names.json', DATA), 'utf8'));
  const find = (kind, name) => rows.find((row) => row[0] === kind && row[1] === name);
  const near = ([, , lng, lat], [wantLat, wantLng]) => Math.hypot(lng - wantLng, lat - wantLat) < 1;
  assert.ok(near(find('city', 'Mumbai'), [19.08, 72.88]));
  assert.ok(near(find('city', 'Sydney'), [-33.87, 151.21]) || rows.some((row) => row[1] === 'Sydney' && near(row, [-33.87, 151.21])));
  assert.equal(find('city', 'New Delhi').at(-1), 2, 'a national capital');
  for (const name of ['India', 'Brazil', 'United States', 'Australia', 'Nigeria']) assert.ok(find('country', name), name);
  for (const name of ['Jammu and Kashmir', 'California', 'Queensland']) assert.ok(find('state', name), name);
  assert.equal(rows.filter(([kind]) => kind === 'continent').length > 5, true);
  assert.ok(rows.every(([, name]) => name && name[0] <= '\u024f'), 'all in Latin letters');
  const { features } = nameFeatures(rows);
  assert.deepEqual(features[3].properties.order, 3, 'the more important of two colliding names comes first');
  assert.equal(features[0].geometry.type, 'Point');
  // Of two countries the tiles rank the same, the one with more people gets the room.
  const place = (name) => rows.indexOf(find('country', name));
  for (const [more, fewer] of [['Germany', 'Belgium'], ['United States', 'Canada'], ['Belgium', 'Bangladesh']]) assert.ok(place(more) < place(fewer), `${more} before ${fewer}`);
});

// ---- Making them ----
test('writes a tile that reads back the same', () => {
  const layers = {
    water: { extent: 4096, features: [{ type: 3, props: {}, parts: [[[0, 0], [100, 0], [100, 300], [0, 300]], [[10, 10], [10, 20], [20, 20]]] }] },
    boundary: { extent: 4096, features: [{ type: 2, props: { admin_level: 2 }, parts: [[[-64, 5], [4000, 4160]], [[1, 1], [2, 900], [3, 1]]] }, { type: 2, props: { admin_level: 4 }, parts: [[[7, 7], [8, 8]]] }] },
  };
  assert.deepEqual(readTile(writeTile({ ...layers, empty: { extent: 4096, features: [] } })), layers);
});

test('leaves out points nobody can see, and keeps corners', () => {
  assert.deepEqual(simplify([[0, 0], [50, 1], [100, 0], [100, 100]], 2), [[0, 0], [100, 0], [100, 100]]);
  const square = [[0, 0], [50, 1], [100, 0], [100, 100], [50, 99], [0, 100]];
  assert.deepEqual(simplifyRing(square, 2), [[0, 0], [100, 0], [100, 100], [0, 100]]);
  assert.equal(area(simplifyRing(square, 2)), 10_000);
});

test('keeps only what the map draws', () => {
  const island = { type: 3, props: { class: 'ocean' }, parts: [[[0, 0], [4096, 0], [4096, 4096], [0, 4096]], [[10, 10], [10, 200], [200, 200]], [[500, 500], [500, 502], [502, 502]]] };
  const line = (props) => ({ type: 2, props, parts: [[[0, 0], [900, 900]]] });
  const tile = {
    water: { extent: 4096, features: [island] },
    boundary: { extent: 4096, features: [line({ admin_level: 2, maritime: 0 }), line({ admin_level: 2, maritime: 1 }), line({ admin_level: 4, maritime: 0 }), line({ class: 'aboriginal_lands' })] },
    transportation: { extent: 4096, features: [line({ class: 'motorway' })] },
  };
  const far = slimTile(tile, { z: 2, x: 0, y: 0 });
  assert.equal(far.water.features[0].parts.length, 2, 'an island 2 units across is far too small to see');
  assert.deepEqual(far.boundary.features.map(({ props }) => props), [{ admin_level: 2 }], 'no lines at sea, and states only closer in');
  assert.deepEqual(slimTile(tile, { z: 3, x: 0, y: 0 }).boundary.features.map(({ props }) => props.admin_level), [2, 4]);
  assert.equal(far.transportation, undefined);
});

test('takes each name once, from the tile it lies in', () => {
  const place = (x, y, props) => ({ type: 1, props: { class: 'city', rank: 2, ...props }, parts: [[[x, y]]] });
  const tile = { place: { extent: 4096, features: [place(2048, 2048, { name_en: 'Here', capital: 2 }), place(-10, 5, { name: 'Next door' }), place(5, 5, { name: 'Village', class: 'village' })] } };
  assert.deepEqual(namesIn(tile, { z: 1, x: 1, y: 0 }), [['city', 'Here', 90, 66.51, 2, 2]]);
});

// ---- Reading them on the page ----
const tileBytes = (label) => new TextEncoder().encode(label);
const pack = (tiles) => gzipSync(packTiles(tiles.map(([id, label]) => [id, tileBytes(label)])));
function servers(reply) {
  const asked = [];
  const fetchImpl = async (url, options = {}) => {
    asked.push(String(url));
    return reply(String(url), options);
  };
  return { asked, tiles: new BaseTiles({ fetchImpl, folder: new URL('https://isobar.test/data/'), stallMs: 60, retryWaitMs: 1, settleMs: 2, secondRoundMs: 20 }) };
}
const BACKUP_LIST = JSON.stringify({ tiles: ['https://backup.test/this-week/{z}/{x}/{y}.pbf'] });

test('reads far-out tiles from the site itself, one download for many', async () => {
  const { asked, tiles } = servers(() => new Response(pack([['2/1/1', 'one'], ['2/2/1', 'two']])));
  assert.equal(text(await tiles.tile(2, 1, 1)), 'one');
  assert.equal(text(await tiles.tile(2, 2, 1)), 'two');
  assert.equal(text(await tiles.tile(2, 1, 1)), 'one', 'the map keeps what it is given, so each time it gets a copy');
  assert.deepEqual(asked, ['https://isobar.test/data/world.gz']);
});

test('asks a map server only for closer tiles, or if the file does not come', async () => {
  const { asked, tiles } = servers((url) => (url.includes('/data/') ? new Response('', { status: 500 }) : new Response('from afar')));
  assert.equal(text(await tiles.tile(6, 45, 27)), 'from afar');
  assert.deepEqual(asked, ['https://tiles.versatiles.org/tiles/osm/6/45/27']);
  assert.equal(text(await tiles.tile(3, 2, 3)), 'from afar');
  const own = 'https://isobar.test/data/world-3-0-0.gz';
  assert.deepEqual(asked.slice(1), [own, own, 'https://tiles.versatiles.org/tiles/osm/3/2/3']);
});

test('reads its own files even if a web server has unpacked them on the way', async () => {
  const { tiles } = servers(() => new Response(packTiles([['0/0/0', tileBytes('whole world')]])));
  assert.equal(text(await tiles.tile(0, 0, 0)), 'whole world');
});

const layerOf = (name, level) => writeTile({ [name]: { extent: 4096, features: [{ type: 2, props: { admin_level: level }, parts: [[[0, 0], [9, 9]]] }] } });
const joinedTile = (...layers) => bufferOf(Buffer.concat(layers));

test('puts its own borders into a tile, and leaves everything else in it alone', async () => {
  const roads = layerOf('streets', 1);
  for (const theirs of ['boundaries', 'boundary']) {
    const tile = await swapBorders(joinedTile(layerOf('ocean', 3), layerOf(theirs, 2), roads), layerOf('boundary', 4));
    const layers = readTile(new Uint8Array(tile));
    assert.deepEqual(Object.keys(layers), ['ocean', 'streets', 'boundary']);
    assert.equal(layers.boundary.features[0].props.admin_level, 4);
  }
  assert.equal((await swapBorders(new ArrayBuffer(0), new Uint8Array())).byteLength, 0);
  assert.throws(() => swapBorders(bufferOf(Buffer.from('<html>')), new Uint8Array()), /vector tile/);
});

test('swaps borders only in the tiles it has its own for, and shows none until it has them', async () => {
  let isReady = false;
  const theirs = joinedTile(layerOf('ocean', 3), layerOf('boundaries', 2));
  const own = gzipSync(packTiles([['7/90/50', layerOf('boundary', 4)]]));
  const { asked, tiles } = servers((url) => {
    if (!url.endsWith('borders.gz')) return new Response(theirs);
    if (!isReady) throw new TypeError('Failed to fetch');
    return new Response(own);
  });
  const names = async (...tile) => Object.keys(readTile(new Uint8Array(await tiles.tile(...tile))));
  assert.deepEqual(await names(7, 20, 50), ['ocean', 'boundaries']);
  assert.ok(!asked.some((url) => url.endsWith('borders.gz')), 'nobody else downloads that file');
  let shown = null;
  const waiting = names(7, 90, 50).then((layers) => { shown = layers; });
  await new Promise((resolve) => { setTimeout(resolve, 30); });
  assert.equal(shown, null, 'the map keeps the coarser tile meanwhile');
  isReady = true;
  await waiting;
  assert.deepEqual(shown, ['ocean', 'boundary']);
  assert.deepEqual(await names(7, 91, 50), ['ocean', 'boundaries'], 'a tile next door that needs nothing of its own');
});

test('where the site draws borders itself, a map server never does', async () => {
  let isReady = false;
  const theirs = joinedTile(layerOf('ocean', 3), layerOf('boundaries', 2));
  const { asked, tiles } = servers((url) => {
    if (!url.endsWith('.gz')) return new Response(theirs);
    if (!isReady) throw new TypeError('Failed to fetch');
    return new Response(gzipSync(packTiles([['4/11/6', layerOf('boundary', 4)]])));
  });
  const names = async (...tile) => Object.keys(readTile(new Uint8Array(await tiles.tile(...tile))));
  assert.deepEqual(await names(2, 2, 1), ['ocean'], 'far out, land and water without borders');
  assert.deepEqual(await names(4, 2, 6), ['ocean', 'boundaries'], 'elsewhere the server stands in');
  asked.length = 0;
  let shown = null;
  const waiting = names(4, 11, 6).then((layers) => { shown = layers; });
  await new Promise((resolve) => { setTimeout(resolve, 30); });
  assert.equal(shown, null, 'the map keeps the coarser tile meanwhile');
  assert.ok(asked.every((url) => url.endsWith('.gz')), 'and no server is asked');
  isReady = true;
  await waiting;
  assert.deepEqual(shown, ['boundary'], "until the site's own arrives");
});

test('nothing to show there is an answer, not a failure', async () => {
  const { asked, tiles } = servers(() => new Response(null, { status: 204 }));
  assert.equal((await tiles.tile(7, 1, 1)).byteLength, 0);
  assert.equal(asked.length, 1);
});

test('a server that has moved its tiles does not turn the sea into land', async () => {
  const { asked, tiles } = servers((url) => (url.includes('versatiles') ? new Response('', { status: 404 }) : new Response(url.endsWith('/planet') ? BACKUP_LIST : 'backup')));
  assert.equal(text(await tiles.tile(7, 1, 1)), 'backup');
  assert.equal(asked.filter((url) => url.includes('versatiles')).length, 1, 'asking for the same address again would be no use');
});

test('turns to the backup, and leaves a failing server alone for a while', async () => {
  const { asked, tiles } = servers((url) => {
    if (url.includes('versatiles')) throw new TypeError('Failed to fetch');
    return new Response(url.endsWith('/planet') ? BACKUP_LIST : 'backup');
  });
  const main = () => asked.filter((url) => url.includes('versatiles')).length;
  assert.equal(text(await tiles.tile(6, 1, 1)), 'backup');
  assert.equal(main(), 2, 'each tile gets a second try');
  for (let y = 2; y < 8; y++) assert.equal(text(await tiles.tile(6, 1, y)), 'backup');
  assert.equal(main(), 8, 'after losing four tiles in a row it goes straight to the backup');
  assert.equal(asked.filter((url) => url.endsWith('/planet')).length, 1, 'where the backup keeps its tiles is asked once');
  assert.ok(asked.includes('https://backup.test/this-week/6/1/1.pbf'));
});

const never = (url, { signal }) => new Promise((resolve, reject) => { signal.addEventListener('abort', () => reject(signal.reason)); });

test('when the main server goes silent, every tile in view turns to the backup together', async () => {
  const { asked, tiles } = servers((url, options) => (url.includes('versatiles') ? never(url, options) : new Response(url.endsWith('/planet') ? BACKUP_LIST : 'backup')));
  const started = Date.now();
  const all = await Promise.all(Array.from({ length: 40 }, (_, y) => tiles.tile(7, 1, y)));
  assert.deepEqual(new Set(all.map(text)), new Set(['backup']));
  assert.ok(Date.now() - started < 60 * 2.5, `${Date.now() - started} ms, and one round of waiting takes 60`);
  assert.equal(asked.filter((url) => url.includes('versatiles')).length, 12, 'those standing in line never bother it');
});

test('tiles stuck at a slow backup do not hold up the main server once it is back', async () => {
  let isSilent = true;
  const { asked, tiles } = servers((url, options) => {
    if (url.endsWith('/planet')) return new Response(BACKUP_LIST);
    if (url.includes('backup')) return new Promise((resolve) => { setTimeout(() => resolve(new Response('backup')), 200); });
    return isSilent ? never(url, options) : new Response('tile');
  });
  const stuck = Array.from({ length: 12 }, (_, y) => tiles.tile(7, 1, y));
  while (asked.filter((url) => url.includes('backup.test')).length < 12) await new Promise((resolve) => { setTimeout(resolve, 5); });
  isSilent = false;
  tiles.restUntil = 0; // its short rest is over
  const started = Date.now();
  assert.equal(text(await tiles.tile(7, 2, 1)), 'tile');
  assert.ok(Date.now() - started < 100, `${Date.now() - started} ms, and the backup takes 200`);
  await Promise.all(stuck);
});

test('a tile waiting behind others on the same connection has not stalled', async () => {
  // A slow connection that hands over one tile after another, each sooner than the wait for a stall.
  let line = Promise.resolve();
  const { asked, tiles } = servers(() => {
    line = line.then(() => new Promise((resolve) => { setTimeout(resolve, 35); }));
    return line.then(() => new Response('tile'));
  });
  const all = await Promise.all([1, 2, 3, 4, 5, 6].map((y) => tiles.tile(7, 1, y)));
  assert.deepEqual(all.map(text), Array(6).fill('tile'));
  assert.equal(asked.length, 6, 'none was given up and asked for again');
});

test('a connection that drops for a moment costs no closer tiles', async () => {
  let isDown = true;
  setTimeout(() => { isDown = false; }, 15);
  const { tiles } = servers(() => {
    if (isDown) throw new TypeError('Failed to fetch');
    return new Response('tile');
  });
  assert.equal(text(await tiles.tile(7, 1, 1)), 'tile');
});

test('goes on trying for the coastlines, because nothing coarser could show instead', async () => {
  let left = 9;
  const { tiles } = servers((url) => {
    left -= 1;
    if (left > 0 || !url.includes('/data/')) throw new TypeError('Failed to fetch');
    return new Response(pack([['0/0/0', 'whole world']]));
  });
  assert.equal(text(await tiles.tile(0, 0, 0)), 'whole world');
});

test('a file of its own that never answers does not leave the map empty', async () => {
  const { tiles } = servers((url, options) => (url.includes('/data/') ? never(url, options) : new Response('from afar')));
  assert.equal(text(await tiles.tile(2, 1, 1)), 'from afar');
});

test('goes on until it works, and stops when told to', async () => {
  let tries = 0;
  const task = async () => {
    tries += 1;
    if (tries < 4) throw new Error('not yet');
    return 'names';
  };
  assert.equal(await keepTrying(task, { waitMs: 1 }), 'names');
  const caller = new AbortController();
  setTimeout(() => caller.abort(), 10);
  await assert.rejects(keepTrying(async () => { throw new Error('never'); }, { waitMs: 1, signal: caller.signal }), { name: 'AbortError' });
});

test('says why a download stopped', async () => {
  await assert.rejects(download(never, 'https://x.test/a', { stallMs: 10 }), /stalled/);
  await assert.rejects(download(async () => new Response('', { status: 500 }), 'https://x.test/a'), /returned 500/);
});

test('one dropped connection is not held against the server', async () => {
  const { asked, tiles } = servers((url) => {
    if (asked.filter((earlier) => earlier === url).length === 1) throw new TypeError('Failed to fetch');
    return new Response('tile');
  });
  const all = await Promise.all([1, 2, 3, 4, 5, 6].map((y) => tiles.tile(6, 1, y)));
  assert.deepEqual(all.map(text), Array(6).fill('tile'));
  assert.ok(asked.every((url) => url.includes('versatiles')));
});

test('never asks for a tile the map only passes by', async () => {
  const { asked, tiles } = servers(() => new Response('tile'));
  const passing = new AbortController();
  const tile = tiles.tile(6, 1, 1, passing.signal);
  passing.abort();
  await assert.rejects(tile, { name: 'AbortError' });
  assert.deepEqual(asked, []);
});

test('stops when the map has moved on', async () => {
  const caller = new AbortController();
  const { asked, tiles } = servers((url, { signal }) => new Promise((resolve, reject) => { signal.addEventListener('abort', () => reject(signal.reason)); }));
  const tile = tiles.tile(6, 1, 1, caller.signal);
  setTimeout(() => caller.abort(), 20);
  await assert.rejects(tile, { name: 'AbortError' });
  assert.equal(asked.length, 1, 'without trying again');
});
