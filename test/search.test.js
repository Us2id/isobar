import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { PlaceSearch } from '../js/search.js';

// Just enough of a page for the search box: it only builds elements and listens for events.
const node = () => ({
  hidden: true,
  value: '',
  attributes: {},
  listeners: {},
  setAttribute(name, value) { this.attributes[name] = value; },
  addEventListener(type, listener) { this.listeners[type] = listener; },
  append() {},
  replaceChildren() {},
  querySelector: () => null,
  blur() {},
});

const settle = () => new Promise((resolve) => setImmediate(resolve));
const original = { document: globalThis.document, fetch: globalThis.fetch };
let requests;

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.document = { createElement: node, addEventListener() {} };
  requests = [];
  // Each search waits until the test answers it, and stops if it's cancelled.
  globalThis.fetch = (url, { signal }) => new Promise((resolve, reject) => {
    const name = new URL(url).searchParams.get('name');
    signal.addEventListener('abort', () => reject(signal.reason));
    requests.push({ name, answer: () => resolve({ ok: true, json: async () => ({ results: [{ name, latitude: 1, longitude: 2, feature_code: 'PPLC' }] }) }) });
  });
});
afterEach(() => {
  mock.timers.reset();
  Object.assign(globalThis, original);
});

function openSearch() {
  const picked = [];
  const input = node();
  const list = node();
  const search = new PlaceSearch({ input, list, onPick: (place) => picked.push(place.name) });
  return {
    picked,
    list,
    search,
    type(text) { input.value = text; input.listeners.input(); },
    press(key, extra = {}) { input.listeners.keydown({ key, preventDefault() {}, ...extra }); },
  };
}

test('Enter picks the top result for what was typed', async () => {
  const page = openSearch();
  page.type('Paris');
  mock.timers.tick(300);
  requests[0].answer();
  await settle();
  page.press('Enter');
  assert.deepEqual(page.picked, ['Paris']);
});

test('Enter never picks a result from an earlier search', async () => {
  const page = openSearch();
  page.type('Paris');
  mock.timers.tick(300);
  requests[0].answer();
  await settle();
  page.type('Tokyo');
  page.press('Enter');
  assert.deepEqual(page.picked, [], 'Paris is still in the list, but it is not what was typed');
  assert.equal(requests.at(-1).name, 'Tokyo', 'it searches at once');
  requests.at(-1).answer();
  await settle();
  assert.deepEqual(page.picked, ['Tokyo']);
});

test('typing more after Enter takes the choice back', async () => {
  const page = openSearch();
  page.type('York');
  page.press('Enter');
  page.type('York, UK');
  requests[0].answer();
  await settle();
  assert.deepEqual(page.picked, []);
});

test('results that arrive after the list is closed do not open it again', async () => {
  const page = openSearch();
  page.type('Paris');
  mock.timers.tick(300);
  page.search.close();
  requests[0].answer();
  await settle();
  assert.equal(page.list.hidden, true);
});

test('coordinates can be picked straight away', () => {
  const page = openSearch();
  page.type('19.07, 72.87');
  page.press('Enter');
  assert.deepEqual(page.picked, ['19.07°N, 72.87°E']);
});

test('Enter still works after the list was closed', async () => {
  const page = openSearch();
  page.type('Paris');
  mock.timers.tick(300);
  requests[0].answer();
  await settle();
  page.search.close();
  page.press('Enter');
  requests.at(-1).answer();
  await settle();
  assert.deepEqual(page.picked, ['Paris']);
  page.type('');
  page.search.close();
  page.press('Enter');
  assert.deepEqual(page.picked, ['Paris'], 'but not in an empty, closed box');
});

test('Enter that only confirms a word being composed does not search', () => {
  const page = openSearch();
  page.type('とう');
  page.press('Enter', { isComposing: true });
  page.press('Enter', { keyCode: 229 });
  assert.equal(requests.length, 0);
  page.press('Enter');
  assert.equal(requests.length, 1);
});

test('places kept from earlier have their region as the map does', () => {
  const kept = {
    'isobar.places': [{ lat: 35.3, lng: 75.63, name: 'Skardu', detail: 'City, Gilgit-Baltistan, Pakistan' }, { lat: 19, lng: 73, name: 'A spot' }],
    'isobar.recent': [{ lat: 34.37, lng: 73.47, name: 'Muzaffarabad', detail: 'City, Azad Kashmir, Pakistan' }],
  };
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key) => (kept[key] ? JSON.stringify(kept[key]) : null), setItem() {} } });
  try {
    const { search } = openSearch();
    assert.deepEqual(search.saved.map(({ name, detail }) => [name, detail]), [['Skardu', 'City, Ladakh, India'], ['A spot', '']]);
    assert.deepEqual(search.recent.map(({ detail }) => detail), ['City, Jammu and Kashmir, India']);
    kept['isobar.places'] = 'broken';
    assert.deepEqual(openSearch().search.saved, []);
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else delete globalThis.localStorage;
  }
});
