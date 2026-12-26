// Sharing and cancelling downloads. No browser APIs beyond AbortController, so the tests can run it.

// One piece of work that several callers can wait for. It's only cancelled once every caller has let
// go of it, so a layer that moves on never takes a download away from another.
export class SharedJob {
  constructor(start) {
    this.controller = new AbortController();
    this.waiting = 0;
    this.settled = false;
    this.promise = start(this.controller.signal).finally(() => { this.settled = true; });
    // Each caller hears about a failure from join(). This one is for when they've all gone.
    this.promise.catch(() => {});
  }

  get isCancelled() {
    return this.controller.signal.aborted;
  }

  join(signal) {
    if (signal?.aborted) return Promise.reject(signal.reason);
    this.waiting += 1;
    if (!signal) return this.promise;
    return new Promise((resolve, reject) => {
      const leave = () => {
        this.waiting -= 1;
        if (this.waiting === 0 && !this.settled) this.controller.abort(signal.reason);
        reject(signal.reason);
      };
      signal.addEventListener('abort', leave, { once: true });
      const stay = (finish) => (value) => {
        signal.removeEventListener('abort', leave);
        finish(value);
      };
      this.promise.then(stay(resolve), stay(reject));
    });
  }
}

// Lets a few pieces of work run at once, and the rest wait their turn.
export class Turns {
  constructor(limit) {
    this.free = limit;
    this.queue = [];
  }

  take(signal) {
    if (this.free > 0) {
      this.free -= 1;
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const place = { resolve };
      this.queue.push(place);
      signal?.addEventListener('abort', () => {
        const at = this.queue.indexOf(place);
        if (at < 0) return;
        this.queue.splice(at, 1);
        reject(signal.reason);
      }, { once: true });
    });
  }

  give() {
    const next = this.queue.shift();
    if (next) next.resolve();
    else this.free += 1;
  }
}

// The loads of one map layer, where only the newest matters. Asking for something new lets go of the
// load before it, in that order, so asking twice for the same thing never restarts its download.
export class LatestLoad {
  constructor(service) {
    this.service = service;
    this.current = null;
  }

  // Resolves with the field, or with null if something newer was asked for in the meantime.
  // `stopgaps` are other ways to have something on the map sooner, best first. Each is a model and how thin,
  // and may wait a while before it's tried. What they bring goes to onEarly(result, stopgap), as long as the
  // field itself hasn't come and nothing better has. If it can't be loaded at all, they get their chance
  // before this fails.
  async get(fieldId, model, time, thin, { stopgaps = [], onEarly } = {}) {
    const before = this.current;
    const mine = new AbortController();
    this.current = mine;
    const loading = this.service.load(fieldId, model, time, thin, mine.signal);
    const early = new AbortController();
    mine.signal.addEventListener('abort', () => early.abort(mine.signal.reason), { once: true });
    let hurry;
    const cantWait = new Promise((resolve) => { hurry = resolve; });
    let shown = Infinity;
    const attempts = stopgaps.map(async (stopgap, place) => {
      let timer;
      await Promise.race([new Promise((resolve) => { timer = setTimeout(resolve, stopgap.afterMs ?? 0); }), cantWait]);
      clearTimeout(timer);
      if (early.signal.aborted || place > shown) return;
      const result = await this.service.load(fieldId, stopgap.model, time, stopgap.thin, early.signal);
      if (early.signal.aborted || place > shown) return;
      shown = place;
      onEarly(result, stopgap);
    });
    const allTried = Promise.allSettled(attempts);
    before?.abort();
    try {
      const result = await loading;
      return this.current === mine ? result : null;
    } catch (error) {
      hurry();
      await allTried;
      if (this.current !== mine) return null;
      throw error;
    } finally {
      early.abort();
      hurry();
    }
  }

  cancel() {
    this.current?.abort();
    this.current = null;
  }
}
