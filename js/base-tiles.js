// Where the base map's shapes come from. The site brings its own small world map, so the map you open with
// needs no other server. Closer than that, tiles come from VersaTiles, with OpenFreeMap as the backup.
// Until a closer tile arrives, the map goes on showing the coarser one, so it's never blank.
import { Turns } from './jobs.js';
import { VERSION } from './version.js';

const FAR_ZOOM = 2;
export const WORLD_ZOOM = 4;
export const LAST_ZOOM = 10; // the closest the map goes

export const DETAIL_HOST = 'https://tiles.versatiles.org';
export const DETAIL = `${DETAIL_HOST}/tiles/osm/{z}/{x}/{y}`;
// Around these places, as [west, south, east, north], the site draws borders from a file of its own, and leaves
// out the map services'. tools/build-world.js makes that file, from the lines in tools/own-borders.json.
export const BORDERS_PACK = 'borders';
const OWN_BORDERS = [[72.3, 32.1, 80.6, 37.3], [91.4, 27.6, 92, 28]];
const BORDER_LAYERS = ['boundary', 'boundaries']; // what the two services call them
const BACKUP = 'https://tiles.openfreemap.org/planet'; // says where this week's tiles are
const STALL_MS = 8_000;
const RETRY_WAIT_MS = 500;
const LONGEST_WAIT_MS = 15_000;
const AT_ONCE = 12;
// Zooming or turning past places asks for their tiles, and drops them again a moment later. With this wait
// first, those never reach the server: hundreds of them on a long way.
const SETTLE_MS = 120;
// How long to leave the main service alone once it has lost this many tiles in a row, and once it has gone
// silent. Silence is often just the connection pausing, and on some networks the backup is far slower.
const REST_MS = 60_000;
const LOST_TILES = 4;
const REST_AFTER_SILENCE_MS = 10_000;
// When neither service answers, the connection has usually dropped for a moment.
const SECOND_ROUND_MS = 3_000;

class Stalled extends Error {}
class NoSuchFile extends Error {}
class Resting extends Error {}

// The world map comes in files of a few tiles each: zooms 0 to 2 together, then blocks of 4 by 4.
export const packName = (z, x, y) => (z <= FAR_ZOOM ? 'world' : `world-${z}-${x >> 2}-${y >> 2}`);

// A pack is the length of a list, the list of where each tile starts and ends, then the tiles.
export function readPack(buffer) {
  const length = new DataView(buffer).getUint32(0, true);
  const places = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
  const from = 4 + length;
  return new Map(Object.entries(places).map(([id, [start, end]]) => [id, buffer.slice(from + start, from + end)]));
}

function isNearOwnBorders(z, x, y) {
  const lng = (column) => (column / 2 ** z) * 360 - 180;
  const lat = (row) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / 2 ** z))) * 180) / Math.PI;
  return OWN_BORDERS.some(([west, south, east, north]) => lng(x) < east && lng(x + 1) > west && lat(y + 1) < north && lat(y) > south);
}

// Puts our borders into a tile in place of its own. A vector tile is a list of layers, each with a name.
export function swapBorders(tile, borders) {
  const bytes = new Uint8Array(tile);
  let at = 0;
  const number = () => {
    let value = 0;
    let scale = 1;
    let byte;
    do {
      byte = bytes[at++];
      value += (byte & 0x7f) * scale;
      scale *= 128;
    } while (byte & 0x80);
    return value;
  };
  const kept = [];
  while (at < bytes.length) {
    const start = at;
    if (number() !== 26) throw new Error("That isn't a vector tile"); // 26 marks a layer
    const size = number();
    const end = at + size;
    let name = null;
    while (at < end && name === null) {
      const tag = number();
      if ((tag & 7) === 0) number();
      else {
        const length = (tag & 7) === 2 ? number() : (tag & 7) === 1 ? 8 : 4;
        if (tag === 10) name = new TextDecoder().decode(bytes.subarray(at, at + length));
        at += length;
      }
    }
    if (!BORDER_LAYERS.includes(name)) kept.push(bytes.subarray(start, end));
    at = end;
  }
  return new Blob([...kept, borders]).arrayBuffer();
}

const wait = (ms, signal) => new Promise((resolve, reject) => {
  if (signal?.aborted) {
    reject(signal.reason);
    return;
  }
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => {
    clearTimeout(timer);
    reject(signal.reason);
  }, { once: true });
});

// Goes on until it works, a little less often each time. For what the map can't do without.
export async function keepTrying(task, { waitMs = RETRY_WAIT_MS, signal } = {}) {
  for (let next = waitMs; ; next = Math.min(next * 1.5, LONGEST_WAIT_MS)) {
    try {
      return await task();
    } catch {
      await wait(next, signal);
    }
  }
}

// Downloads a whole file. It gives up when nothing has come for a while, rather than after a set time, so a
// slow connection can still finish. Files that share a connection may come one after another, so anything that
// arrives on the same `line` counts.
export async function download(fetchImpl, url, { signal, stallMs = STALL_MS, line = {} } = {}) {
  const stop = new AbortController();
  const cancel = () => stop.abort(signal.reason);
  signal?.addEventListener('abort', cancel, { once: true });
  const started = Date.now();
  let timer;
  const listen = () => {
    const quietMs = Date.now() - Math.max(started, line.heardAt ?? 0);
    if (quietMs >= stallMs) stop.abort(new Stalled(`${url} stalled`));
    else timer = setTimeout(listen, stallMs - quietMs);
  };
  try {
    signal?.throwIfAborted();
    listen();
    const response = await fetchImpl(url, { signal: stop.signal });
    line.heardAt = Date.now();
    if (response.status === 204) return new ArrayBuffer(0); // nothing to show there
    if (response.status === 404) throw new NoSuchFile(`${url} isn't there`);
    if (!response.ok) throw new Error(`${url} returned ${response.status}`);
    const pieces = [];
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return await new Blob(pieces).arrayBuffer();
      line.heardAt = Date.now();
      pieces.push(value);
    }
  } catch (error) {
    // Older browsers say only that it was stopped, not why.
    throw stop.signal.aborted ? stop.signal.reason : error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

async function inTurn(turns, task, signal) {
  signal?.throwIfAborted();
  await turns.take(signal);
  try {
    return await task();
  } finally {
    turns.give();
  }
}

export class BaseTiles {
  constructor({
    fetchImpl = (...request) => fetch(...request), folder = new URL('../data/', import.meta.url),
    stallMs = STALL_MS, retryWaitMs = RETRY_WAIT_MS, settleMs = SETTLE_MS, secondRoundMs = SECOND_ROUND_MS,
  } = {}) {
    Object.assign(this, { fetchImpl, folder, stallMs, retryWaitMs, settleMs, secondRoundMs });
    this.packs = new Map();
    // Each service has its own places in line, so a slow backup never holds up the main one.
    this.detailTurns = new Turns(AT_ONCE);
    this.backupTurns = new Turns(AT_ONCE);
    this.ownLine = {};
    this.detailLine = {};
    this.lost = 0;
    this.restUntil = 0;
    this.backup = null;
  }

  // One tile, as the bytes of a vector tile. Empty where there's nothing to show.
  async tile(z, x, y, signal) {
    if (z > WORLD_ZOOM) {
      await wait(this.settleMs, signal);
      const [tile, borders] = await Promise.all([this.closeTile(z, x, y, signal), this.ownBorders(z, x, y, signal)]);
      return borders ? swapBorders(tile, borders) : tile;
    }
    // The site's own, or else a map server's, so that the map comes even if the site's files don't. But where the
    // site draws borders itself, the server's never show: the map goes on with a coarser tile until its own
    // arrives, and the farthest zooms, which have no coarser one, do without borders.
    const drawsBorders = isNearOwnBorders(z, x, y);
    return keepTrying(async () => {
      try {
        // The map takes over the memory it's given, so it gets a copy.
        return (await this.pack(packName(z, x, y))).get(`${z}/${x}/${y}`).slice(0);
      } catch (error) {
        signal?.throwIfAborted();
        if (!drawsBorders) return this.fromServers(z, x, y, signal);
        if (z > FAR_ZOOM) throw error;
        return swapBorders(await this.fromServers(z, x, y, signal), new Uint8Array());
      }
    }, { waitMs: this.retryWaitMs, signal });
  }

  async closeTile(z, x, y, signal) {
    try {
      return await this.fromServers(z, x, y, signal);
    } catch {
      signal?.throwIfAborted();
      await wait(this.secondRoundMs, signal);
      return this.fromServers(z, x, y, signal);
    }
  }

  // The borders of a tile where the site draws them itself. Until they're here, the map goes on showing the
  // coarser tile, which has them already.
  async ownBorders(z, x, y, signal) {
    if (!isNearOwnBorders(z, x, y)) return null;
    const pack = await keepTrying(() => this.pack(BORDERS_PACK), { waitMs: this.retryWaitMs, signal });
    return pack.get(`${z}/${x}/${y}`) ?? null;
  }

  pack(name) {
    let pack = this.packs.get(name);
    if (!pack) {
      pack = this.readFile(name);
      this.packs.set(name, pack);
      pack.catch(() => this.packs.delete(name));
    }
    return pack;
  }

  async readFile(name) {
    const get = () => download(this.fetchImpl, new URL(`${name}.gz${VERSION}`, this.folder), { stallMs: this.stallMs, line: this.ownLine });
    const bytes = await get().catch(async (error) => {
      if (error instanceof Stalled) throw error; // a map server is a better bet than waiting as long again
      await wait(this.retryWaitMs);
      return get();
    });
    // Some web servers unpack such files on the way. GitHub's doesn't.
    const [first, second] = new Uint8Array(bytes, 0, 2);
    if (first !== 0x1f || second !== 0x8b) return readPack(bytes);
    return readPack(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }

  // From the main service, or the backup if that doesn't have it.
  async fromServers(z, x, y, signal) {
    const fill = (template) => template.replace('{z}', z).replace('{x}', x).replace('{y}', y);
    for (let attempt = 0; attempt < 2 && Date.now() >= this.restUntil; attempt++) {
      if (attempt > 0) await wait(this.retryWaitMs, signal);
      try {
        const tile = await inTurn(this.detailTurns, async () => {
          // The service may have been given a rest while this tile stood in line.
          if (Date.now() < this.restUntil) throw new Resting();
          try {
            return await download(this.fetchImpl, fill(DETAIL), { signal, stallMs: this.stallMs, line: this.detailLine });
          } catch (error) {
            // Nothing has come from it for any tile, so there's no point in the next ones waiting as long.
            if (error instanceof Stalled) this.rest(REST_AFTER_SILENCE_MS);
            throw error;
          }
        }, signal);
        this.lost = 0;
        return tile;
      } catch (error) {
        signal?.throwIfAborted();
        if (error instanceof Resting || error instanceof Stalled) break;
        // A dropped connection fails every tile on it at once, so those get a second try before they count.
        if (attempt === 0 && !(error instanceof NoSuchFile)) continue;
        this.lost += 1;
        if (this.lost === LOST_TILES) this.rest(REST_MS);
        break;
      }
    }
    const template = await this.backupTemplate();
    return inTurn(this.backupTurns, () => download(this.fetchImpl, fill(template), { signal, stallMs: this.stallMs }), signal);
  }

  rest(ms) {
    this.lost = 0;
    this.restUntil = Date.now() + ms;
  }

  backupTemplate() {
    this.backup ??= download(this.fetchImpl, BACKUP, { stallMs: this.stallMs }).then((bytes) => JSON.parse(new TextDecoder().decode(bytes)).tiles[0]);
    this.backup.catch(() => { this.backup = null; });
    return this.backup;
  }
}
