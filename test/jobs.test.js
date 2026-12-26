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
