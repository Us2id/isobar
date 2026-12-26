// The forecast time control: now, or any hour out to 16 days. Hourly at first, then 3-hourly,
// which is how NOAA's files are spaced.
import { formatForecastTime } from './format.js';
import { ENDS_SOONER } from './sources.js';

const HOUR = 3_600_000;
const MAX_HOURS = 384;
const HOURLY_UNTIL = 120;
const SETTLE_MS = 250;
const PLAY_MS = 1400;
const PLAY_EVERY_HOURS = 3;

export const timelineSteps = () => {
  const steps = [];
  for (let hours = 0; hours <= HOURLY_UNTIL; hours += 1) steps.push(hours);
  for (let hours = HOURLY_UNTIL + 3; hours <= MAX_HOURS; hours += 3) steps.push(hours);
  return steps;
};

// The step to play after this one, or 0 at the end. Playing goes through 0, 3 and 6 UTC and so on.
// Those are the hours every model has a file for, and the only ones NOAA has its smaller files for.
export function nextPlayIndex(steps, index, now = Date.now()) {
  const nowHour = Math.round(now / HOUR);
  const next = steps.findIndex((hours, i) => i > index && (hours > HOURLY_UNTIL || (nowHour + hours) % PLAY_EVERY_HOURS === 0));
  return Math.max(next, 0);
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function describeOffset(hours) {
  if (hours === 0) return 'Now';
  if (hours < 48) return `In ${hours} hour${hours === 1 ? '' : 's'}`;
  return `In ${Math.round(hours / 24)} days`;
}

// prepare(time, signal) fetches what the map will need at a time.
export class Timeline {
  constructor(root, { onChange, prepare }) {
    Object.assign(this, { root, onChange, prepare });
    this.steps = timelineSteps();
    this.index = 0;
    this.playing = null;
    this.range = root.querySelector('input');
    this.label = root.querySelector('output');
    this.playButton = root.querySelector('[data-action=play]');
    this.nowButton = root.querySelector('[data-action=now]');
    this.range.max = String(this.steps.length - 1);
    this.range.addEventListener('input', () => {
      this.stop();
      this.setIndex(Number(this.range.value));
    });
    this.playButton.addEventListener('click', () => (this.playing ? this.stop() : this.play()));
    this.nowButton.addEventListener('click', () => {
      this.stop();
      this.range.value = '0';
      this.setIndex(0);
    });
    this.render();
  }

  // What time layers should show, in ms. At "now" this moves on with the clock.
  time(index = this.index) {
    return Math.round(Date.now() / HOUR) * HOUR + this.steps[index] * HOUR;
  }

  // The hour shown moves on with the clock. Calling this now and then keeps the label and the map
  // on the same one.
  tick() {
    if (this.time() === this.shownTime) return;
    this.render();
    this.onChange();
  }

  setVisible(visible) {
    this.root.hidden = !visible;
    document.body.classList.toggle('has-timeline', visible);
    if (!visible) this.stop();
  }

  setIndex(index) {
    this.index = index;
    this.render();
    clearTimeout(this.settle);
    this.settle = setTimeout(() => this.onChange(), SETTLE_MS);
  }

  // Fetches each step while the one before it is on screen, so the map only waits when the connection
  // can't keep up. Starts over once no layer has a forecast that far ahead.
  async play() {
    this.playButton.textContent = 'Pause';
    const run = new AbortController();
    this.playing = run;
    while (this.playing === run) {
      const next = nextPlayIndex(this.steps, this.index);
      const ready = this.prepare(this.time(next), run.signal).then(() => true, (error) => error.message !== ENDS_SOONER);
      const [reaches] = await Promise.all([ready, pause(PLAY_MS)]);
      while (document.hidden && this.playing === run) await pause(PLAY_MS);
      if (this.playing !== run) return;
      this.index = reaches ? next : 0;
      this.range.value = String(this.index);
      this.render();
      this.onChange();
    }
  }

  stop() {
    if (!this.playing) return;
    this.playing.abort();
    this.playing = null;
    this.playButton.textContent = 'Play';
  }

  render() {
    const hours = this.steps[this.index];
    this.shownTime = this.time();
    const when = hours === 0 ? '' : `, ${formatForecastTime(this.shownTime, Date.now())}`;
    this.label.textContent = `${describeOffset(hours)}${when}`;
    this.range.setAttribute('aria-valuetext', this.label.textContent);
    this.nowButton.hidden = hours === 0;
  }
}
