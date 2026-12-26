import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { ENDS_SOONER } from '../js/sources.js';
import { nextPlayIndex, Timeline, timelineSteps } from '../js/timeline.js';

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 26, 4, 10);

const part = () => ({
  value: '0',
  hidden: false,
  textContent: '',
  attributes: {},
  listeners: {},
  setAttribute(name, value) { this.attributes[name] = value; },
  addEventListener(type, listener) { this.listeners[type] = listener; },
});

function openTimeline(options = {}) {
  const parts = { input: part(), output: part(), '[data-action=play]': part(), '[data-action=now]': part() };
  const root = { hidden: false, querySelector: (selector) => parts[selector] };
  const changes = [];
  const timeline = new Timeline(root, { onChange: () => changes.push(timeline.time()), prepare: async () => {}, ...options });
  return { timeline, changes, range: parts.input, label: parts.output, play: parts['[data-action=play]'] };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));
const pass = async (ms) => {
  mock.timers.tick(ms);
  await settle();
};

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: NOW });
  globalThis.document = { hidden: false, body: { classList: { toggle() {} } } };
});
afterEach(() => {
  mock.timers.reset();
  delete globalThis.document;
});

test('the label and the map move on together as time passes', () => {
  const { timeline, changes, range, label } = openTimeline();
  range.value = '6';
  range.listeners.input();
  mock.timers.tick(300);
  const before = label.textContent;
  assert.equal(changes.length, 1);
  timeline.tick();
  assert.equal(changes.length, 1, 'nothing to do within the same hour');
  mock.timers.tick(2 * HOUR);
  timeline.tick();
  assert.notEqual(label.textContent, before);
  assert.equal(changes.at(-1), Date.UTC(2026, 11, 26, 12));
});

test('tells screen readers the time, not the slider position', () => {
  const { range, label } = openTimeline();
  range.value = '6';
  range.listeners.input();
  assert.match(range.attributes['aria-valuetext'], /^In 6 hours, /);
  assert.equal(range.attributes['aria-valuetext'], label.textContent);
});

test('plays through the hours every model has, and starts over at the end', () => {
  const steps = timelineSteps();
  // It is 4 UTC, so the next such hour is 6 UTC, 2 hours ahead.
  assert.equal(steps[nextPlayIndex(steps, 0, NOW)], 2);
  assert.equal(steps[nextPlayIndex(steps, 2, NOW)], 5);
  assert.equal(steps[nextPlayIndex(steps, 4, NOW)], 5, 'from an hour in between');
  assert.equal(steps[nextPlayIndex(steps, steps.indexOf(119), NOW)], 123);
  assert.equal(steps[nextPlayIndex(steps, steps.indexOf(123), NOW)], 126);
  assert.equal(nextPlayIndex(steps, steps.length - 1, NOW), 0);
});

test('fetches the next step while the current one is showing, and waits for it if it is slow', async () => {
  const asked = [];
  const prepare = (time) => new Promise((resolve) => { asked.push({ hour: (time - Date.UTC(2026, 11, 26, 4)) / HOUR, resolve }); });
  const { timeline, changes, play } = openTimeline({ prepare });
  play.listeners.click();
  assert.deepEqual(asked.map(({ hour }) => hour), [2], 'asked for at once');
  asked[0].resolve();
  await pass(1000);
  assert.equal(changes.length, 0, 'each step stays on screen for a moment');
  await pass(400);
  assert.equal(changes.length, 1);
  assert.deepEqual(asked.map(({ hour }) => hour), [2, 5]);
  await pass(5000);
  assert.equal(changes.length, 1, 'the next step has not arrived');
  asked[1].resolve();
  await settle();
  assert.equal(changes.length, 2);
  timeline.stop();
});

test('stops at once, and lets go of what it was fetching', async () => {
  let signal;
  const { changes, play } = openTimeline({ prepare: async (time, given) => { signal = given; } });
  play.listeners.click();
  play.listeners.click();
  assert.equal(signal.aborted, true);
  assert.equal(play.textContent, 'Play');
  await pass(5000);
  assert.equal(changes.length, 0);
});

test('starts over when the forecast ends, but not for a failed download', async () => {
  let problem = null;
  const { timeline, play } = openTimeline({ prepare: async () => { if (problem) throw new Error(problem); } });
  play.listeners.click();
  await settle();
  problem = 'HTTP 503';
  await pass(1400);
  await pass(1400);
  assert.equal(timeline.steps[timeline.index], 5, 'carries on past a failure');
  problem = ENDS_SOONER;
  await pass(1400);
  await pass(1400);
  assert.equal(timeline.index, 0);
  timeline.stop();
});
