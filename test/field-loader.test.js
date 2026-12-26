import assert from 'node:assert/strict';
import { test } from 'node:test';
import { combine, FieldLoader } from '../js/field-loader.js';
import { productFor, PRODUCTS } from '../js/sources.js';
import { simplePacked } from './helpers/grib-encode.js';

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 26, 3, 0);
const RUN = Date.UTC(2026, 11, 25, 18); // the newest GFS run by then, so "now" is its hour 9
const OLDER = RUN - 6 * HOUR;
const GRID = { nx: 4, ny: 2 };

// A stand-in for the public file servers. Files are lists of fields, each with its line in the index.
function fakeServer(files, { fail = () => null } = {}) {
  const requests = [];
  const fetchImpl = async (url, { headers, signal } = {}) => {
    const range = headers?.Range;
    requests.push(range ? `${url} ${range}` : url);
    signal?.throwIfAborted();
    const problem = fail(url, range);
    if (problem instanceof Error) throw problem;
    if (problem) return new Response('', { status: problem });
    const file = files[url.replace(/\.idx$/, '')];
    if (!file) return new Response('', { status: 404 });
    let at = 0;
    const parts = file.map(([index, ints]) => {
      const bytes = simplePacked(GRID, ints, { bits: 12 });
      const start = at;
      at += bytes.length;
      return { line: `1:${start}:d=2026122518:${index}:`, start, bytes };
    });
    if (!range) return new Response(parts.map((part) => part.line).join('\n'));
    const [, start, end] = range.match(/bytes=(\d+)-(\d*)/);
    const whole = new Uint8Array(await new Blob(parts.map((part) => part.bytes)).arrayBuffer());
    return new Response(whole.slice(Number(start), end ? Number(end) + 1 : undefined), { status: 206 });
  };
  return { fetchImpl, requests, downloads: () => requests.filter((request) => request.includes('bytes=')).length };
}

const gfs = (hour, run = RUN) => PRODUCTS.gfs.fileUrl(run, hour);
const flat = (value) => new Array(8).fill(value);
const load = (server, fields, options = {}) => new FieldLoader({ fetchImpl: server.fetchImpl, retryWaitMs: 0 })
  .load({ product: 'gfs', fields }, options.time ?? NOW, { now: NOW, ...options });
const values = ({ grids }) => grids.map((grid) => grid.values[0]);

const TEMP = { v: 'TMP', l: '2 m above ground' };
const SUN = { v: 'DSWRF', l: 'surface', t: 'ave', recent: 'average' };
const SHINE = { v: 'SUNSD', l: 'surface', recent: 'total' };

test('reads a field from the newest run', async () => {
  const server = fakeServer({ [gfs(9)]: [['UGRD:surface:9 hour fcst', flat(1)], ['TMP:2 m above ground:9 hour fcst', flat(21)]] });
  const result = await load(server, [TEMP]);
  assert.deepEqual(result.candidate, { run: RUN, hour: 9, validTime: NOW });
  assert.deepEqual(values(result), [21]);
});

test('falls back to an older run when the newest is missing the file or the field', async () => {
  const older = { [gfs(15, OLDER)]: [['TMP:2 m above ground:15 hour fcst', flat(20)]] };
  assert.equal((await load(fakeServer(older), [TEMP])).candidate.run, OLDER);
  const incomplete = fakeServer({ ...older, [gfs(9)]: [['UGRD:surface:9 hour fcst', flat(1)]] });
  assert.equal((await load(incomplete, [TEMP])).candidate.run, OLDER);
});

test('turns an average that restarts every 6 hours into the last hour', async () => {
  // Averages since hour 6: 100 over the first 2 hours, then 200 over 3, so the third hour alone was 400.
  const server = fakeServer({
    [gfs(9)]: [['DSWRF:surface:6-9 hour ave fcst', flat(200)]],
    [gfs(8)]: [['DSWRF:surface:6-8 hour ave fcst', flat(100)]],
  });
  assert.deepEqual(values(await load(server, [SUN])), [400]);
});

test('uses an average as it is in the first hour after a restart', async () => {
  const server = fakeServer({ [gfs(7)]: [['DSWRF:surface:6-7 hour ave fcst', flat(250)]] });
  const result = await load(server, [SUN], { time: NOW - 2 * HOUR });
  assert.deepEqual(values(result), [250]);
  assert.equal(server.downloads(), 1);
});

test('works between the 3-hourly files beyond 5 days too', async () => {
  const server = fakeServer({
    [gfs(126)]: [['DSWRF:surface:120-126 hour ave fcst', flat(300)]],
    [gfs(123)]: [['DSWRF:surface:120-123 hour ave fcst', flat(200)]],
  });
  assert.deepEqual(values(await load(server, [SUN], { time: RUN + 126 * HOUR })), [400]);
});

test('turns sunshine that builds up over 6 hours into the last hour', async () => {
  const server = fakeServer({
    [gfs(9)]: [['SUNSD:surface:9 hour fcst', flat(4000)]],
    [gfs(8)]: [['SUNSD:surface:8 hour fcst', flat(1000)]],
  });
  assert.deepEqual(values(await load(server, [SHINE])), [3000]);
});

test('downloads a field once, however many layers use it', async () => {
  const server = fakeServer({ [gfs(9)]: [['TMP:2 m above ground:9 hour fcst', flat(21)], ['UGRD:surface:9 hour fcst', flat(1)], ['RH:2 m above ground:9 hour fcst', flat(50)]] });
  const loader = new FieldLoader({ fetchImpl: server.fetchImpl });
  const one = loader.load({ product: 'gfs', fields: [TEMP] }, NOW, { now: NOW });
  const two = loader.load({ product: 'gfs', fields: [TEMP, { v: 'RH', l: '2 m above ground' }] }, NOW, { now: NOW });
  await Promise.all([one, two]);
  assert.equal(server.requests.length, 3, 'one index and two fields');
  await loader.load({ product: 'gfs', fields: [TEMP] }, NOW, { now: NOW });
  assert.equal(server.requests.length, 3);
});

test('reads thinned grids from the smaller files, for the nearest hour that has them', async () => {
  const wind = { v: 'UGRD', l: '10 m above ground' };
  const small = (thin, hour) => productFor('gfs', thin).fileUrl(RUN, hour);
  const server = fakeServer({
    [small(2, 9)]: [['UGRD:10 m above ground:9 hour fcst', flat(7)]],
    [small(4, 12)]: [['UGRD:10 m above ground:12 hour fcst', flat(8)]],
  });
  assert.deepEqual(values(await load(server, [wind], { thin: 2 })), [7]);
  assert.ok(server.requests.every((request) => request.includes('0p50')));
  // Hour 11 has no small file, and 12 is the nearest that does. The answer says which hour it's for.
  const coarse = await load(server, [wind], { thin: 4, time: RUN + 11 * HOUR });
  assert.deepEqual(values(coarse), [8]);
  assert.equal(coarse.candidate.hour, 12);
  assert.equal(coarse.grids[0].nx, GRID.nx, 'the small file is thin already');
});

test('thins a grid itself where there are no smaller files', async () => {
  const url = PRODUCTS.aifs.fileUrl(Date.UTC(2026, 11, 25, 18), 12);
  const field = simplePacked(GRID, [1, 2, 3, 4, 5, 6, 7, 8], { bits: 12 });
  const fetchImpl = async (address, { headers } = {}) => {
    assert.ok(address.startsWith(url.replace('.grib2', '')));
    return headers ? new Response(field, { status: 206 }) : new Response(`{"param":"2t","_offset":0,"_length":${field.length}}`);
  };
  const { grids: [thin] } = await new FieldLoader({ fetchImpl }).load({ product: 'aifs', fields: [{ p: '2t' }] }, NOW, { now: NOW, thin: 2 });
  assert.deepEqual([thin.nx, [...thin.values]], [2, [1, 3]]);
});

test('fetches small fields that sit side by side in one request', async () => {
  const wind = [{ v: 'UGRD', l: '10 m above ground' }, { v: 'VGRD', l: '10 m above ground' }];
  const files = { [gfs(9)]: [['TMP:surface:9 hour fcst', flat(1)], ['UGRD:10 m above ground:9 hour fcst', flat(3)], ['VGRD:10 m above ground:9 hour fcst', flat(4)], ['RH:surface:9 hour fcst', flat(5)]] };
  const server = fakeServer(files);
  assert.deepEqual(values(await load(server, wind)), [3, 4]);
  assert.equal(server.downloads(), 1);
  // Not when something else lies between them, nor the last field, whose length the index doesn't tell.
  const apart = fakeServer(files);
  assert.deepEqual(values(await load(apart, [wind[0], { v: 'RH', l: 'surface' }])), [3, 5]);
  assert.equal(apart.downloads(), 2);
});

test('tries a request again, and then the backup copy, when a service is down', async () => {
  const [main, backup] = PRODUCTS.ecmwf.hosts;
  const run = Date.UTC(2026, 11, 25, 12);
  const url = PRODUCTS.ecmwf.fileUrl(run, 15);
  const field = simplePacked(GRID, flat(9), { bits: 12 });
  const asked = [];
  const fetchImpl = async (address, { headers } = {}) => {
    asked.push(address.startsWith(main) ? 'main' : 'backup');
    if (address.startsWith(main)) throw new TypeError('Failed to fetch');
    assert.ok(address.startsWith(backup));
    if (!headers) return new Response(`{"param":"2t","_offset":0,"_length":${field.length}}`);
    return new Response(field, { status: 206 });
  };
  const loader = new FieldLoader({ fetchImpl, retryWaitMs: 0 });
  const { grids } = await loader.load({ product: 'ecmwf', fields: [{ p: '2t' }] }, run + 15 * HOUR, { now: NOW });
  assert.equal(grids[0].values[0], 9);
  assert.deepEqual(asked, ['main', 'main', 'backup', 'backup']);
  assert.ok(url.startsWith(main));
});

// A file server that sends its data in small pieces, and can stop part of the way through a reply.
function slowServer(files, bytes, { every = 5, piecesPerReply = Infinity, size = 40 } = {}) {
  const ranges = [];
  const fetchImpl = (url, options) => {
    if (!options.headers) return files.fetchImpl(url, options);
    let at = Number(options.headers.Range.match(/bytes=(\d+)/)[1]);
    ranges.push(at);
    let sent = 0;
    const body = new ReadableStream({
      async pull(controller) {
        if (sent >= piecesPerReply) await new Promise((resolve, reject) => { options.signal.addEventListener('abort', () => reject(options.signal.reason)); });
        await new Promise((resolve) => { setTimeout(resolve, every); });
        controller.enqueue(bytes.slice(at, at + size));
        at += size;
        sent += 1;
        if (at >= bytes.length) controller.close();
      },
    });
    return Promise.resolve(new Response(body, { status: 206 }));
  };
  return { fetchImpl, ranges };
}

const oneField = { [gfs(9)]: [['TMP:2 m above ground:9 hour fcst', flat(21)]] };
const packed = simplePacked(GRID, flat(21), { bits: 12 });

test('lets a slow download finish, as long as data keeps arriving', async () => {
  const { fetchImpl, ranges } = slowServer(fakeServer(oneField), packed, { every: 30 });
  const started = Date.now();
  const { grids } = await new FieldLoader({ fetchImpl, stallMs: 100 }).load({ product: 'gfs', fields: [TEMP] }, NOW, { now: NOW });
  assert.equal(grids[0].values[0], 21);
  assert.ok(Date.now() - started > 120, 'it took longer than the wait for a stall');
  assert.deepEqual(ranges, [0]);
});

test('picks up a stalled download from where it stopped', async () => {
  const { fetchImpl, ranges } = slowServer(fakeServer(oneField), packed, { piecesPerReply: 2 });
  const { grids, candidate } = await new FieldLoader({ fetchImpl, stallMs: 50, retryWaitMs: 0 }).load({ product: 'gfs', fields: [TEMP] }, NOW, { now: NOW });
  assert.equal(grids[0].values[0], 21);
  assert.equal(candidate.run, RUN);
  assert.deepEqual(ranges.slice(0, 3), [0, 80, 160]);
});

test('gives up when a download gets no further, without starting over on an older run', async () => {
  const both = { ...oneField, [gfs(15, OLDER)]: [['TMP:2 m above ground:15 hour fcst', flat(20)]] };
  const { fetchImpl, ranges } = slowServer(fakeServer(both), packed, { piecesPerReply: 0 });
  await assert.rejects(new FieldLoader({ fetchImpl, stallMs: 40, retryWaitMs: 0 }).load({ product: 'gfs', fields: [TEMP] }, NOW, { now: NOW }), /stalled/);
  assert.deepEqual(ranges, [0, 0]);
});

test('a download waiting for its turn does not count as stalled', async () => {
  const names = Array.from({ length: 12 }, (_, i) => `V${i}`);
  const files = fakeServer({ [gfs(9)]: names.flatMap((name) => [[`${name}:surface:9 hour fcst`, flat(1)], [`${name}:between:9 hour fcst`, flat(0)]]) });
  let open = 0;
  let most = 0;
  const fetchImpl = async (url, options) => {
    open += 1;
    most = Math.max(most, open);
    await new Promise((resolve) => { setTimeout(resolve, 30); });
    open -= 1;
    return files.fetchImpl(url, options);
  };
  const loader = new FieldLoader({ fetchImpl, stallMs: 60 });
  const { grids } = await loader.load({ product: 'gfs', fields: names.map((v) => ({ v, l: 'surface' })) }, NOW, { now: NOW });
  assert.equal(grids.length, 12);
  assert.ok(most <= 5, `${most} at once`);
});

test('asks the backup for an older run too, when it cannot say that the newest is missing', async () => {
  const [main, backup] = PRODUCTS.ecmwf.hosts;
  const [newest, older] = [Date.UTC(2026, 11, 25, 18), Date.UTC(2026, 11, 25, 12)];
  const field = simplePacked(GRID, flat(9), { bits: 12 });
  // Google is down. ECMWF's own server refuses to let a page read its "not found" replies.
  const fetchImpl = async (address, { headers } = {}) => {
    if (address.startsWith(main)) return new Response('', { status: 503 });
    assert.ok(address.startsWith(backup));
    if (address.includes('/18z/')) throw new TypeError('Failed to fetch');
    return headers ? new Response(field, { status: 206 }) : new Response(`{"param":"2t","_offset":0,"_length":${field.length}}`);
  };
  const now = newest + 7.1 * HOUR;
  const { candidate } = await new FieldLoader({ fetchImpl, retryWaitMs: 0 }).load({ product: 'ecmwf', fields: [{ p: '2t' }] }, now, { now });
  assert.equal(candidate.run, older);
});

test('gets past a single failed request without changing runs', async () => {
  let failures = 1;
  const server = fakeServer({ [gfs(9)]: [['TMP:2 m above ground:9 hour fcst', flat(21)]] }, { fail: (url, range) => (range && failures-- > 0 ? 503 : null) });
  assert.equal((await load(server, [TEMP])).candidate.run, RUN);
});

test('says when no run reaches far enough, without asking for anything', async () => {
  const server = fakeServer({});
  await assert.rejects(load(server, [{ v: 'APCP', l: 'surface', t: 'total', lead: 168 }], { time: NOW + 300 * HOUR }), /covers this time/);
  assert.equal(server.requests.length, 0);
});

test('stops when nobody wants the answer any more', async () => {
  const caller = new AbortController();
  const server = fakeServer({ [gfs(9)]: [['TMP:2 m above ground:9 hour fcst', flat(21)]] }, { fail: () => { caller.abort(); return null; } });
  await assert.rejects(load(server, [TEMP], { signal: caller.signal }), { name: 'AbortError' });
  assert.equal(server.downloads(), 0);
});

test('applies a formula to every point', () => {
  const grids = [{ values: Float32Array.from([1, NaN]) }, { values: Float32Array.from([2, 2]) }, { values: Float32Array.from([3, 3]) }];
  assert.deepEqual([...combine((a) => a * 10, grids.slice(0, 1))], [10, NaN]);
  assert.deepEqual([...combine((a, b) => a + b, grids.slice(0, 2))], [3, NaN]);
  assert.deepEqual([...combine((a, b, c) => a + b + c, grids)], [6, NaN]);
});
