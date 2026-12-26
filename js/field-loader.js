// Finds, downloads and unpacks forecast fields. The data worker and the tools that check the data all
// load through here, so what the tools check is what the map shows.
import { dataTemplate, decodeGrib2 } from './grib2.js';
import { northUp, sinceBefore, thinGrid } from './grid-math.js';
import { loadJpeg2000 } from './jpeg2000.js';
import { SharedJob, Turns } from './jobs.js';
import { ENDS_SOONER, fieldHour, hasSmallFiles, onHost, previousHour, productFor, runsFor, windowStart } from './sources.js';

const STALL_MS = 20_000;
const RETRY_WAIT_MS = 400;
const MAX_INDEXES = 40;
const MAX_GRIDS = 8; // about 4 MB each
// Browsers open about 6 connections to one host. Anything more only waits in line, and would look
// stalled while it does.
const AT_ONCE = 5;
// Fields that sit side by side in a file come in one request when they're no larger than this together.
// Opening a second connection to NOAA takes half a second from far away, as long as such a download.
const TOGETHER_BYTES = 400_000;

// The service itself isn't working, as opposed to a file that isn't there.
class HostProblem extends Error {}
class NotThere extends Error {}

const forgetOldest = (map, limit) => {
  while (map.size > limit) map.delete(map.keys().next().value);
};

export class FieldLoader {
  constructor({ fetchImpl = (...request) => fetch(...request), retryWaitMs = RETRY_WAIT_MS, stallMs = STALL_MS } = {}) {
    Object.assign(this, { fetchImpl, retryWaitMs, stallMs });
    this.indexes = new Map();
    this.grids = new Map();
    this.stretches = new Map();
    this.turns = new Map();
  }

  // The grids a source needs at a time, from the newest run that has them all. `thin` keeps every
  // 2nd or 4th point.
  async load(source, wantedTime, { thin: wantedThin = 1, signal, now = Date.now() } = {}) {
    const product = productFor(source.product, wantedThin);
    const thin = hasSmallFiles(source.product, wantedThin) ? 1 : wantedThin;
    const runs = runsFor(product, source.fields, wantedTime, now);
    if (runs.length === 0) throw new Error(ENDS_SOONER);
    const hosts = product.hosts ?? [null];
    let lastError;
    for (const host of hosts) {
      for (const candidate of runs) {
        try {
          return { candidate, grids: await this.fromRun(product, host, source.fields, candidate, thin, signal) };
        } catch (error) {
          if (signal?.aborted) throw error;
          lastError = error;
          // An older run won't help when a service is down or stalled, but its backup might. The last
          // host is still asked for older runs, because ECMWF's own server doesn't let a page see that
          // a file is missing, only that the request failed.
          if (error instanceof HostProblem && (error.stalled || host !== hosts.at(-1))) break;
        }
      }
    }
    throw lastError;
  }

  // Finds everything first, so nothing is downloaded from a run that turns out to be incomplete.
  async fromRun(product, host, fields, candidate, thin, signal) {
    const plans = await Promise.all(fields.map((field) => this.plan(product, host, candidate, field, thin)));
    signal?.throwIfAborted();
    joinNeighbors(plans.map(({ now }) => now));
    return Promise.all(plans.map((plan) => this.carryOut(plan, signal)));
  }

  async plan(product, host, candidate, field, thin) {
    const { run } = candidate;
    const hour = fieldHour(product, candidate.hour, field);
    const now = await this.locate(product, onHost(product, product.fileUrl(run, hour), host), field);
    if (!field.recent) return { now, thin };
    const start = windowStart(now.entry.time, hour);
    const beforeHour = previousHour(product, hour);
    const before = beforeHour > start ? await this.locate(product, onHost(product, product.fileUrl(run, beforeHour), host), field) : null;
    return { now, before, thin, recent: field.recent, from: before ? beforeHour - start : 0, to: hour - start };
  }

  async carryOut({ now, before, thin, recent, from, to }, signal) {
    const [grid, earlier] = await Promise.all([this.grid(now, signal), before ? this.grid(before, signal) : null]);
    if (!recent) return thinGrid(grid, thin);
    return thinGrid({ ...grid, values: sinceBefore(recent, grid.values, earlier?.values, from, to) }, thin);
  }

  async locate(product, url, field) {
    const entry = product.findField(await this.index(product, url), field);
    if (!entry) throw new Error(`${JSON.stringify(field)} is not in the index`);
    return { url, entry };
  }

  index(product, url) {
    const address = product.indexUrl(url);
    let entries = this.indexes.get(address);
    if (!entries) {
      entries = this.read(address).then((bytes) => product.parseIndex(new TextDecoder().decode(bytes)));
      this.indexes.set(address, entries);
      // A file that isn't there yet may be there next time.
      entries.catch(() => this.indexes.delete(address));
      forgetOldest(this.indexes, MAX_INDEXES);
    }
    return entries;
  }

  // One field of one file, shared by every layer that needs it.
  grid(place, signal) {
    const key = gridKey(place);
    let job = this.grids.get(key);
    if (!job || job.isCancelled) {
      job = new SharedJob((stop) => this.download(place, stop));
      job.promise.catch(() => {
        if (this.grids.get(key) === job) this.grids.delete(key);
      });
    }
    this.grids.delete(key); // so that the most recently used is last
    this.grids.set(key, job);
    forgetOldest(this.grids, MAX_GRIDS);
    return job.join(signal);
  }

  async download({ url, entry, stretch }, signal) {
    const bytes = stretch
      ? (await this.stretch(url, stretch, signal)).subarray(entry.start - stretch.start, entry.end + 1 - stretch.start)
      : await this.read(url, { entry, signal });
    const jpeg2000 = dataTemplate(bytes) === 40 ? await loadJpeg2000() : undefined;
    return northUp(decodeGrib2(bytes, { jpeg2000 }));
  }

  // A part of a file holding several fields, which the first of them to be downloaded asks for.
  stretch(url, entry, signal) {
    const key = `${url}#${entry.start}-${entry.end}`;
    let job = this.stretches.get(key);
    if (!job || job.isCancelled) {
      job = new SharedJob((stop) => this.read(url, { entry, signal: stop }));
      this.stretches.set(key, job);
      const forget = () => {
        if (this.stretches.get(key) === job) this.stretches.delete(key);
      };
      job.promise.then(forget, forget);
    }
    return job.join(signal);
  }

  // A whole index, or one entry's part of a file. Requests to these services fail now and then, and a
  // weak connection can stop part of the way. So each gets a second try, and a part picks up from where
  // it stopped, for as long as every try gets further.
  async read(url, { entry, signal } = {}) {
    let pieces = [];
    let size = 0;
    let fruitless = 0;
    for (;;) {
      const sizeBefore = size;
      const range = entry ? `bytes=${entry.start + size}-${entry.end ?? ''}` : null;
      try {
        await this.request(url, range, signal, (piece) => {
          pieces.push(piece);
          size += piece.length;
        });
        return joined(pieces, size);
      } catch (error) {
        if (signal?.aborted || !(error instanceof HostProblem)) throw error;
        if (entry?.end != null && entry.start + size > entry.end) return joined(pieces, size);
        fruitless = entry && size > sizeBefore ? 0 : fruitless + 1;
        if (fruitless === 2) throw error;
        if (!entry) {
          pieces = [];
          size = 0;
        }
        await new Promise((resolve) => setTimeout(resolve, this.retryWaitMs));
        signal?.throwIfAborted();
      }
    }
  }

  // One request, handing over each piece as it arrives. It gives up when nothing has come for a while,
  // rather than after a set time, so that a slow connection can still finish.
  async request(url, range, signal, onPiece) {
    const { host } = new URL(url);
    if (!this.turns.has(host)) this.turns.set(host, new Turns(AT_ONCE));
    const turns = this.turns.get(host);
    await turns.take(signal);
    const stop = new AbortController();
    const cancel = () => stop.abort(signal.reason);
    signal?.addEventListener('abort', cancel, { once: true });
    let stalled = false;
    let timer;
    const stillComing = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        stalled = true;
        stop.abort();
      }, this.stallMs);
    };
    // Parts of files skip the browser's cache, which handles them badly. Chrome held parallel parts
    // of one NOAA file for up to 30 s, and hung on every other part from ECMWF. Without it they take
    // about a second. The grids kept here do the cache's job. Tested 2026-11-06.
    const options = range ? { headers: { Range: range }, cache: 'no-store' } : {};
    try {
      stillComing();
      const response = await this.fetchImpl(url, { ...options, signal: stop.signal });
      const { status } = response;
      if (status !== (range ? 206 : 200)) {
        response.body?.cancel().catch(() => {}); // it could be a whole file, at hundreds of MB
        if (status >= 500 || status === 429 || status === 200) throw new HostProblem(`Expected ${range ? 'part of the file' : 'an index'}, got HTTP ${status}`);
        throw new NotThere(`${range ? 'File' : 'Index'} returned ${status}`);
      }
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        stillComing();
        onPiece(value);
      }
    } catch (error) {
      if (signal?.aborted || error instanceof HostProblem || error instanceof NotThere) throw error;
      throw Object.assign(new HostProblem(stalled ? 'The download stalled' : error.message), { stalled });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      turns.give();
    }
  }
}

const gridKey = ({ url, entry }) => `${url}#${entry.start}`;

// Marks small fields that follow each other in the same file, like the two parts of the wind.
function joinNeighbors(places) {
  const rows = [...new Map(places.map((place) => [gridKey(place), place])).values()].sort((a, b) => a.entry.start - b.entry.start);
  let group = [];
  const finish = () => {
    if (group.length > 1) {
      const stretch = { start: group[0].entry.start, end: group.at(-1).entry.end };
      for (const place of group) place.stretch = stretch;
    }
    group = [];
  };
  for (const place of rows) {
    const last = group.at(-1);
    const follows = last && last.url === place.url && last.entry.end + 1 === place.entry.start;
    if (!follows || place.entry.end === null || place.entry.end + 1 - group[0].entry.start > TOGETHER_BYTES) finish();
    if (place.entry.end !== null) group.push(place);
  }
  finish();
}

function joined(pieces, size) {
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const piece of pieces) {
    bytes.set(piece, at);
    at += piece.length;
  }
  return bytes;
}

// Runs a field's formula over every grid point. Each input's missing points stay missing.
export function combine(value, grids) {
  const inputs = grids.map((grid) => grid.values);
  const size = inputs[0].length;
  const out = new Float32Array(size);
  if (inputs.length === 1) {
    const [a] = inputs;
    for (let i = 0; i < size; i++) out[i] = value(a[i]);
  } else if (inputs.length === 2) {
    const [a, b] = inputs;
    for (let i = 0; i < size; i++) out[i] = value(a[i], b[i]);
  } else {
    const args = new Array(inputs.length);
    for (let i = 0; i < size; i++) {
      for (let k = 0; k < inputs.length; k++) args[k] = inputs[k][i];
      out[i] = value(...args);
    }
  }
  return out;
}
