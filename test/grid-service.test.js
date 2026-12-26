import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { GridService } from '../js/grid-service.js';

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 26, 3, 0);
const settle = () => new Promise((resolve) => setImmediate(resolve));

// Stands in for the data worker, and answers when the test says so.
function fakeWorker() {
  const worker = { sent: [], terminated: false };
  worker.postMessage = (message) => worker.sent.push(message);
  worker.terminate = () => { worker.terminated = true; };
  worker.jobs = () => worker.sent.filter((message) => message.fieldId);
  worker.answer = (id, extra = {}) => worker.onmessage({ data: { id, ok: true, run: Date.UTC(2026, 11, 25, 18), ...extra } });
  return worker;
}

function makeService() {
  const workers = [];
  const service = new GridService({ makeWorker: () => { workers.push(fakeWorker()); return workers.at(-1); } });
  return { service, workers };
}

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: NOW }));
afterEach(() => mock.timers.reset());

test('keeps one result for every hour that comes from the same file', async () => {
  const { service, workers } = makeService();
  const first = service.load('t2m', 'aifs', NOW);
  workers[0].answer(1);
  const result = await first;
  // AIFS has a file every 6 hours, so 3, 4 and 5 UTC all read the one for 6 UTC.
  assert.equal(await service.load('t2m', 'aifs', NOW + HOUR), result);
  assert.equal(await service.load('t2m', 'aifs', NOW + 2 * HOUR), result);
  assert.equal(workers[0].jobs().length, 1);
  service.load('t2m', 'aifs', NOW + 6 * HOUR);
  assert.equal(workers[0].jobs().length, 2);
});

test('shares a download between layers, and cancels it when both have moved on', async () => {
  const { service, workers } = makeService();
  const [a, b] = [new AbortController(), new AbortController()];
  const one = service.load('t2m', 'gfs', NOW, 1, a.signal);
  const two = service.load('t2m', 'gfs', NOW, 1, b.signal);
  assert.equal(workers[0].jobs().length, 1);
  a.abort();
  await assert.rejects(one);
  assert.equal(workers[0].sent.some((message) => message.cancel), false);
  b.abort();
  await assert.rejects(two);
  assert.deepEqual(workers[0].sent.at(-1), { cancel: 1 });
  workers[0].answer(1);
  await settle();
  const again = service.load('t2m', 'gfs', NOW);
  assert.equal(workers[0].jobs().length, 2, 'a cancelled download starts afresh');
  workers[0].answer(2);
  await again;
});

test('looks again for the newest run after falling back to an older one', async () => {
  const { service, workers } = makeService();
  const load = () => service.load('t2m', 'gfs', NOW);
  const first = load();
  workers[0].answer(1, { run: Date.UTC(2026, 11, 25, 12) });
  await first;
  await load();
  assert.equal(workers[0].jobs().length, 1, 'not straight away');
  mock.timers.tick(11 * 60_000);
  load();
  assert.equal(workers[0].jobs().length, 2);
});

test('says at once when no forecast reaches that far', async () => {
  const { service, workers } = makeService();
  await assert.rejects(service.load('rain168', 'gfs', NOW + 300 * HOUR), /covers this time/);
  assert.equal(workers.length, 0, 'without asking the worker');
});

test('gives up on one endless download without disturbing the others', async () => {
  const { service, workers } = makeService();
  const endless = service.load('t2m', 'gfs', NOW);
  mock.timers.tick(200_000);
  const other = service.load('dew', 'gfs', NOW);
  mock.timers.tick(100_000);
  assert.deepEqual(workers[0].sent.at(-1), { cancel: 1 });
  workers[0].onmessage({ data: { id: 1, ok: false, message: 'This operation was aborted' } });
  await assert.rejects(endless, /aborted/);
  mock.timers.tick(10_000);
  assert.equal(workers[0].terminated, false);
  workers[0].answer(2);
  assert.equal((await other).id, 2);
});

test('replaces a stuck worker, so later requests still work', async () => {
  const { service, workers } = makeService();
  const stuck = service.load('t2m', 'gfs', NOW);
  mock.timers.tick(300_000);
  assert.equal(workers[0].terminated, false, 'it gets a moment to answer');
  mock.timers.tick(5_000);
  await assert.rejects(stuck, /timed out/);
  assert.equal(workers[0].terminated, true);
  const next = service.load('t2m', 'gfs', NOW);
  workers[1].answer(2);
  assert.equal((await next).id, 2);
});

test('passes on what went wrong', async () => {
  const { service, workers } = makeService();
  const load = service.load('t2m', 'gfs', NOW);
  workers[0].onmessage({ data: { id: 1, ok: false, message: 'Index returned 404' } });
  await assert.rejects(load, /Index returned 404/);
});
