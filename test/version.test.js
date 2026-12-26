import assert from 'node:assert/strict';
import { test } from 'node:test';
import { updateIfOld } from '../js/version.js';

// A page of version `mine` while the site has version `latest`. Counts how often it loads itself again.
function page(mine, latest, { status = 200, storage = new Map(), blocked = false, isBusy } = {}) {
  const seen = { asked: [], reloads: 0 };
  const options = {
    isBusy,
    version: mine && `?v=${mine}`,
    fetchImpl: async (url, init) => {
      seen.asked.push([String(url), init.cache]);
      if (latest === null) throw new TypeError('Failed to fetch');
      return new Response(latest, { status });
    },
    storage: () => {
      if (blocked) throw new Error('Access is denied');
      return { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
    },
    reload: () => { seen.reloads += 1; },
  };
  return { seen, check: () => updateIfOld(options) };
}

test('an old page loads again when a newer version is out', async () => {
  const { seen, check } = page('aaaaaaaaaa', 'bbbbbbbbbb\n');
  assert.equal(await check(), true);
  assert.equal(seen.reloads, 1);
  assert.match(seen.asked[0][0], /\/dist\/version\.txt$/);
  assert.equal(seen.asked[0][1], 'no-store', 'or it could hear about the old version');
});

test('a page that is up to date stays as it is', async () => {
  const { seen, check } = page('aaaaaaaaaa', 'aaaaaaaaaa\n');
  assert.equal(await check(), false);
  assert.equal(seen.reloads, 0);
});

test('waits while someone is in the middle of something', async () => {
  const storage = new Map();
  let forecastIsOpen = true;
  const { seen, check } = page('aaaaaaaaaa', 'bbbbbbbbbb', { storage, isBusy: () => forecastIsOpen });
  assert.equal(await check(), false);
  assert.equal(storage.size, 0, 'so that the next check still can');
  forecastIsOpen = false;
  assert.equal(await check(), true);
  assert.equal(seen.reloads, 1);
});

test('never loads again and again for a version it cannot get', async () => {
  const storage = new Map();
  for (let i = 0; i < 4; i++) await page('aaaaaaaaaa', 'bbbbbbbbbb', { storage }).check();
  const last = page('aaaaaaaaaa', 'bbbbbbbbbb', { storage });
  assert.equal(await last.check(), false);
  const next = page('aaaaaaaaaa', 'cccccccccc', { storage });
  assert.equal(await next.check(), true, 'but it does for the one after that');
  const blocked = page('aaaaaaaaaa', 'bbbbbbbbbb', { blocked: true });
  assert.equal(await blocked.check(), false, "and it doesn't start if it couldn't remember");
  assert.equal(blocked.seen.reloads, 0);
});

test('ignores anything that is not a version', async () => {
  for (const [latest, status] of [[null, 200], ['bbbbbbbbbb', 503], ['<!doctype html><title>Sign in to this Wi-Fi</title>', 200], ['', 200]]) {
    const { seen, check } = page('aaaaaaaaaa', latest, { status });
    assert.equal(await check(), false);
    assert.equal(seen.reloads, 0);
  }
  const untouched = page('', 'bbbbbbbbbb');
  assert.equal(await untouched.check(), false);
  assert.equal(untouched.seen.asked.length, 0, 'without a version there is nothing to compare');
});
