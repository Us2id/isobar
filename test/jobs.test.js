import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LatestLoad, SharedJob } from '../js/jobs.js';

// Work that finishes when told to, and notes whether it was cancelled.
function controlled() {
  const work = { starts: 0, cancelled: false };
  work.start = (signal) => {
    work.starts += 1;
    return new Promise((resolve, reject) => {
      work.finish = resolve;
      signal.addEventListener('abort', () => {
        work.cancelled = true;
        reject(signal.reason);
      });
    });
  };
  return work;
}

test('several callers share one piece of work', async () => {
  const work = controlled();
  const job = new SharedJob(work.start);
  const answers = Promise.all([job.join(new AbortController().signal), job.join(new AbortController().signal), job.join()]);
  work.finish('grid');
  assert.deepEqual(await answers, ['grid', 'grid', 'grid']);
  assert.equal(work.starts, 1);
});

test('work goes on while anyone still wants it, and stops once nobody does', async () => {
  const work = controlled();
  const job = new SharedJob(work.start);
  const [first, second] = [new AbortController(), new AbortController()];
  const one = job.join(first.signal);
  const two = job.join(second.signal);
  first.abort();
  await assert.rejects(one, { name: 'AbortError' });
  assert.equal(work.cancelled, false);
  second.abort();
  await assert.rejects(two, { name: 'AbortError' });
  assert.equal(work.cancelled, true);
  assert.equal(job.isCancelled, true);
});

test('letting go after the work is done changes nothing', async () => {
  const work = controlled();
  const job = new SharedJob(work.start);
  const caller = new AbortController();
  const answer = job.join(caller.signal);
  work.finish('grid');
  assert.equal(await answer, 'grid');
  caller.abort();
  assert.equal(work.cancelled, false);
  assert.equal(await job.join(), 'grid', 'and it can still be asked for');
});

test('a layer only hears about the newest thing it asked for', async () => {
  const asked = [];
  const service = {
    load: (fieldId, model, time, thin, signal) => new Promise((resolve, reject) => {
      asked.push({ time, resolve, signal });
      signal.addEventListener('abort', () => reject(signal.reason));
    }),
  };
  const loads = new LatestLoad(service);
  const old = loads.get('t2m', 'gfs', 1);
  const latest = loads.get('t2m', 'gfs', 2);
  assert.equal(asked[0].signal.aborted, true, 'the older download is let go');
  assert.equal(await old, null);
  asked[1].resolve('hour 2');
  assert.equal(await latest, 'hour 2');
  const last = loads.get('t2m', 'gfs', 3);
  loads.cancel();
  assert.equal(await last, null);
});

test('asking again for the same thing does not restart its download', async () => {
  const work = controlled();
  const job = new SharedJob(work.start);
  const loads = new LatestLoad({ load: (fieldId, model, time, thin, signal) => job.join(signal) });
  const first = loads.get('t2m', 'gfs', 1);
  const second = loads.get('t2m', 'gfs', 1);
  assert.equal(work.cancelled, false);
  work.finish('grid');
  assert.equal(await first, null);
  assert.equal(await second, 'grid');
});

// A service whose answers come when the test gives them. Each is known by its model and spacing.
function answering() {
  const asked = new Map();
  const load = (fieldId, model, time, thin, signal) => new Promise((resolve, reject) => {
    asked.set(`${model} ${thin}`, { answer: resolve, fail: reject, signal });
    signal.addEventListener('abort', () => reject(signal.reason));
  });
  return { asked, load };
}
const COARSE = { model: 'gfs', thin: 4, note: 'coarse' };
const OTHER_MODEL = { model: 'ecmwf', thin: 1, note: 'other', afterMs: 40 };
const after = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
function layer(service, stopgaps) {
  const shown = [];
  const loads = new LatestLoad(service);
  const get = (time) => loads.get('t2m', 'gfs', time, 1, { stopgaps, onEarly: (result, { note }) => shown.push(`${result} (${note})`) });
  return { get, shown };
}

test('something coarser shows while the wanted field is on its way', async () => {
  const service = answering();
  const { get, shown } = layer(service, [COARSE, OTHER_MODEL]);
  const wanted = get(1);
  await after(5);
  service.asked.get('gfs 4').answer('quick look');
  await after(5);
  assert.deepEqual(shown, ['quick look (coarse)']);
  service.asked.get('gfs 1').answer('full field');
  assert.equal(await wanted, 'full field');
  await after(50);
  assert.equal(service.asked.has('ecmwf 1'), false, 'the other model was never needed');
});

test('another model stands in when the wanted one takes too long, unless something better shows already', async () => {
  const service = answering();
  const { get, shown } = layer(service, [COARSE, OTHER_MODEL]);
  const wanted = get(1);
  await after(60);
  service.asked.get('ecmwf 1').answer('stand-in');
  await after(5);
  service.asked.get('gfs 4').answer('quick look');
  await after(5);
  assert.deepEqual(shown, ['stand-in (other)', 'quick look (coarse)'], 'the same model is better, however coarse');
  service.asked.get('gfs 1').answer('full field');
  assert.equal(await wanted, 'full field');

  const again = layer(service, [COARSE, OTHER_MODEL]);
  again.get(2);
  await after(60);
  service.asked.get('gfs 4').answer('quick look');
  await after(5);
  service.asked.get('ecmwf 1').answer('stand-in');
  await after(5);
  assert.deepEqual(again.shown, ['quick look (coarse)']);
});

test('nothing else is asked for when the wanted field is already here', async () => {
  const asked = [];
  const service = { load: (fieldId, model, time, thin) => { asked.push(`${model} ${thin}`); return Promise.resolve('kept'); } };
  const { get, shown } = layer(service, [COARSE]);
  assert.equal(await get(1), 'kept');
  await after(5);
  assert.deepEqual(asked, ['gfs 1']);
  assert.deepEqual(shown, []);
});

test('when the wanted field cannot be had, the others get their chance at once, and it still counts as a failure', async () => {
  const service = answering();
  const { get, shown } = layer(service, [{ ...OTHER_MODEL, afterMs: 60_000 }]);
  const wanted = get(1);
  service.asked.get('gfs 1').fail(new Error('NOAA is down'));
  await after(5);
  service.asked.get('ecmwf 1').answer('stand-in');
  await assert.rejects(wanted, /NOAA is down/);
  assert.deepEqual(shown, ['stand-in (other)']);
});

test('moving on drops the early versions of what came before', async () => {
  const service = answering();
  const { get, shown } = layer(service, [COARSE]);
  const old = get(1);
  await after(5);
  const early = service.asked.get('gfs 4');
  const latest = get(2);
  assert.equal(early.signal.aborted, true);
  assert.equal(await old, null);
  await after(5);
  service.asked.get('gfs 1').answer('hour 2');
  assert.equal(await latest, 'hour 2');
  assert.deepEqual(shown, []);
});

test('the other model is not even asked once something better shows', async () => {
  const service = answering();
  const { get, shown } = layer(service, [COARSE, OTHER_MODEL]);
  const wanted = get(1);
  await after(5);
  service.asked.get('gfs 4').answer('quick look');
  await after(60);
  assert.equal(service.asked.has('ecmwf 1'), false, 'it would only take speed away from the wanted field');
  assert.deepEqual(shown, ['quick look (coarse)']);
  service.asked.get('gfs 1').answer('full field');
  assert.equal(await wanted, 'full field');
});
