// The page's way to ask for forecast data. Owns the data worker, remembers recent results, shares a
// download when two layers want the same field, and stops one that nobody wants any more.
import { fieldById, sourceFor } from './catalog/fields.js';
import { SharedJob } from './jobs.js';
import { ENDS_SOONER, productFor, runsFor } from './sources.js';
import { VERSION } from './version.js';

const CACHE_SIZE = 12;
// Long enough for a slow connection. The loader notices a stalled download itself, much sooner.
const TIMEOUT_MS = 300_000;
const GRACE_MS = 5_000;
const HOUR = 3_600_000;
// How long to keep an answer from an older run before looking again for the newest one.
const RECHECK_MS = 10 * 60_000;

const startWorker = () => new Worker(new URL(`./grid-worker.js${VERSION}`, import.meta.url), { type: 'module' });

export class GridService {
  constructor({ makeWorker = startWorker } = {}) {
    this.makeWorker = makeWorker;
    this.worker = null;
    this.waiting = new Map();
    this.cache = new Map();
    this.jobs = new Map();
    this.nextId = 1;
  }

  ensureWorker() {
    if (this.worker) return this.worker;
    const worker = this.makeWorker();
    worker.onmessage = ({ data }) => {
      const reply = this.waiting.get(data.id);
      if (!reply) return;
      if (data.ok) reply.resolve(data);
      else reply.reject(new Error(data.message));
    };
    worker.onerror = (event) => this.restart(new Error(event.message || 'Data worker failed'));
    this.worker = worker;
    return worker;
  }

  // Gives up on the worker and everything it was doing. The next request starts a new one.
  restart(error) {
    this.worker?.terminate();
    this.worker = null;
    for (const reply of [...this.waiting.values()]) reply.reject(error);
  }

  // time is when the map should show, in ms. Results are kept by the file they come from rather than
  // the hour asked for, because most models only have a file every 3 or 6 hours.
  load(fieldId, model, time, thin = 1, signal) {
    const hour = Math.round(time / HOUR) * HOUR;
    const source = sourceFor(fieldById(fieldId), model);
    const [newest] = runsFor(productFor(source.product, thin), source.fields, hour);
    if (!newest) return Promise.reject(new Error(ENDS_SOONER));
    const key = [fieldId, source.product, thin, newest.run, newest.hour].join('|');
    const kept = this.cache.get(key);
    if (kept && kept.until > Date.now()) {
      this.cache.delete(key); // so that the most recently used is last
      this.cache.set(key, kept);
      return Promise.resolve(kept.result);
    }
    let job = this.jobs.get(key);
    if (!job || job.isCancelled) {
      job = new SharedJob((stop) => this.ask({ fieldId, model, time: hour, thin }, stop));
      this.jobs.set(key, job);
      const forget = () => {
        if (this.jobs.get(key) === job) this.jobs.delete(key);
      };
      job.promise.then((result) => {
        forget();
        this.cache.delete(key);
        this.cache.set(key, { result, until: result.run === newest.run ? Infinity : Date.now() + RECHECK_MS });
        if (this.cache.size > CACHE_SIZE) this.cache.delete(this.cache.keys().next().value);
      }, forget);
    }
    return job.join(signal);
  }

  ask(request, signal) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      const finish = (settle) => (value) => {
        this.waiting.delete(id);
        clearTimeout(timer);
        settle(value);
      };
      // A working worker answers at once when told to stop, and its other downloads carry on. One that
      // doesn't answer is stuck, and would hold up everything after this too.
      let timer = setTimeout(() => {
        this.worker?.postMessage({ cancel: id });
        timer = setTimeout(() => this.restart(new Error('Data download timed out')), GRACE_MS);
      }, TIMEOUT_MS);
      this.waiting.set(id, { resolve: finish(resolve), reject: finish(reject) });
      signal.addEventListener('abort', () => {
        if (!this.waiting.has(id)) return;
        this.worker?.postMessage({ cancel: id });
        this.waiting.get(id).reject(signal.reason);
      }, { once: true });
      this.ensureWorker().postMessage({ id, ...request });
    });
  }
}
