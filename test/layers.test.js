import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { fieldById } from '../js/catalog/fields.js';
import { FieldLayer } from '../js/field-layer.js';
import { FlowLayer } from '../js/flow-layer.js';
import { prepareWorldRadar, RainViewerLayer } from '../js/image-layers.js';
import { IsobarLayer } from '../js/isobars.js';
import { describeStatus } from '../js/status.js';

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 26, 16);
const after = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// ---- What forecast layers say and show ----
// A service whose answers come when the test gives them, as `gfs 4` for GFS with every 4th point.
function answering() {
  const asked = new Map();
  const load = (fieldId, model, time, thin, signal) => new Promise((resolve, reject) => {
    asked.set(`${model} ${thin}`, {
      answer: (validTime = time) => resolve({ validTime, product: model, thin }),
      fail: () => reject(new Error('Failed to fetch')),
    });
    signal.addEventListener('abort', () => reject(signal.reason));
  });
  return { asked, load, reply: async (key, ...how) => { asked.get(key).answer(...how); await after(2); } };
}

function watch(Layer, args) {
  const service = answering();
  const seen = { drawn: [], said: [] };
  const map = { getZoom: () => 6 };
  let time = NOW;
  const options = {
    getModel: () => 'gfs',
    getTime: () => time,
    onStatus: (status) => seen.said.push(describeStatus(status, NOW, { timeZone: 'UTC', locale: 'en-GB' }).text),
  };
  class Watched extends Layer {
    draw() { seen.drawn.push(`${this.result.product} ${this.result.thin}`); }
    attach() { this.draw(); this.layer = { setData: () => this.draw() }; }
    velocityData() { return null; }
  }
  const layer = new Watched(map, service, ...args(options));
  return { layer, service, seen, moveTo: (next) => { time = next; }, last: () => seen.said.at(-1) };
}
const kinds = {
  color: [FieldLayer, (options) => [fieldById('t2m'), options], 'gfs 1'],
  wind: [FlowLayer, (options) => [{ ...options, fieldId: 'flow10' }], 'gfs 2'],
};

for (const [kind, [Layer, args, wanted]] of Object.entries(kinds)) {
  test(`${kind}: shows a coarse picture, then the full one, and says which`, async () => {
    const { layer, service, seen, last } = watch(Layer, args);
    const done = layer.refresh();
    assert.equal(last(), 'Loading');
    await after(3);
    await service.reply('gfs 4', NOW + HOUR);
    assert.match(last(), /Forecast for .*17:00\. Loading the detail\.$/);
    await service.reply(wanted);
    await done;
    assert.match(last(), /Forecast for .*16:00$/);
    assert.deepEqual(seen.drawn, ['gfs 4', wanted]);
  });

  test(`${kind}: says so when the detail cannot be had, and keeps the picture`, async () => {
    const { layer, service, seen, last } = watch(Layer, args);
    const done = layer.refresh();
    await after(3);
    await service.reply('gfs 4');
    service.asked.get(wanted).fail();
    await assert.rejects(done);
    assert.match(last(), /^Can't load the detail\. Retrying\. Showing .*16:00\.$/);
    // The next try fails too. There's nothing new to show, and the message stays true.
    const again = layer.refresh();
    await after(3);
    service.asked.get(wanted).fail();
    await assert.rejects(again);
    assert.match(last(), /^Can't load the detail\. Retrying\./);
    assert.deepEqual(seen.drawn, ['gfs 4']);
  });

  test(`${kind}: a newer run never blurs the picture on its way in`, async () => {
    const { layer, service, seen } = watch(Layer, args);
    const first = layer.refresh();
    await service.reply(wanted);
    await first;
    service.asked.clear();
    const second = layer.refresh();
    await after(5);
    assert.deepEqual([...service.asked.keys()], [wanted]);
    await service.reply(wanted);
    await second;
    assert.deepEqual(seen.drawn, [wanted, wanted]);
  });
}

test('wind at another height shows a coarse picture first again', async () => {
  const { layer, service } = watch(kinds.wind[0], kinds.wind[1]);
  const first = layer.refresh();
  await service.reply('gfs 2');
  await first;
  service.asked.clear();
  layer.fieldId = 'flow850';
  layer.refresh().catch(() => {});
  await after(5);
  assert.ok(service.asked.has('gfs 4'));
});

test('pressure lines name the model that stands in, and what is wrong', async () => {
  const { layer, service, last } = watch(IsobarLayer, (options) => [options]);
  const failed = assert.rejects(layer.refresh());
  service.asked.get('gfs 4').fail();
  await after(3);
  await service.reply('ecmwf 4');
  await failed;
  assert.match(last(), /^NOAA isn't answering, so this is from ECMWF\. Retrying\. Showing .*16:00\.$/);
});

// ---- World radar ----
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

function radar(times) {
  const pictures = [];
  const onMap = () => pictures.filter((picture) => picture.isOn).map(({ path, opacity }) => `${path} ${opacity}`);
  const map = { removeLayer: (picture) => { picture.isOn = false; }, once() {}, off() {} };
  class Watched extends RainViewerLayer {
    tileLayer(path, opacity) {
      const picture = { path, opacity, isOn: false, addTo: () => { picture.isOn = true; return picture; }, once: (type, handler) => { picture.finish = handler; }, setOpacity: (value) => { picture.opacity = value; } };
      pictures.push(picture);
      return picture;
    }
  }
  const layer = new Watched(map, { onStatus() {}, opacity: 0.8 });
  layer.active = true;
  globalThis.fetch = async () => Response.json({ host: 'https://radar.test', radar: { past: times.map((time) => ({ time, path: `/${time}` })) } });
  return { layer, pictures, onMap };
}

test('switching the radar off takes its picture away, even while that is still loading', async () => {
  const { layer, onMap } = radar([1, 2]);
  await layer.check();
  assert.deepEqual(onMap(), ['/2 0.8'], 'the first picture shows as it loads');
  layer.stop();
  assert.deepEqual(onMap(), []);
});

test('a newer radar picture takes over once it has loaded, and only then', async () => {
  const times = [1, 2];
  const { layer, pictures, onMap } = radar(times);
  await layer.check();
  times.push(3);
  await layer.check();
  assert.deepEqual(onMap(), ['/2 0.8', '/3 0']);
  pictures[1].finish();
  await after(5);
  assert.deepEqual(onMap(), ['/3 0.8']);
  times.push(4);
  await layer.check();
  layer.stop();
  pictures[2].finish();
  await after(5);
  assert.deepEqual(onMap(), [], 'one that finishes after switching off stays away');
});

test('playing the last 2 hours hides the picture that was showing', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  globalThis.document = { hidden: false };
  const { layer, onMap } = radar([1, 2, 3]);
  layer.playLoop();
  assert.equal(layer.isPlaying, false, 'nothing to play yet');
  await layer.check();
  assert.equal(layer.isPlaying, true, 'it starts once the pictures are known');
  assert.deepEqual(onMap(), ['/3 0', '/1 0', '/3 0']);
  layer.stop();
  assert.deepEqual(onMap(), []);
  delete globalThis.document;
});

test('an early list of radar pictures is only used while it is fresh', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  const times = [1];
  const { layer, onMap } = radar(times);
  prepareWorldRadar();
  await after(2);
  times.push(2);
  t.mock.timers.tick(3 * HOUR);
  await layer.check();
  assert.deepEqual(onMap(), ['/2 0.8']);
});
