// Which picture to ask NASA for, given the times it reports for a layer.
const DAY_MS = 86_400_000;
const SETTLED_WITHIN_MS = 8 * DAY_MS;
const MONTHLY_FROM_MS = 25 * DAY_MS;
const STEP_BACK_MS = 10 * 60_000;
const STEPS_BACK = 6;

const parse = (text) => {
  const stamp = new Date(text ?? NaN).getTime();
  // Layers with no real date report a placeholder year.
  return Number.isNaN(stamp) || new Date(stamp).getUTCFullYear() <= 2000 ? null : stamp;
};

const exact = (stamp) => new Date(stamp).toISOString().replace('.000Z', 'Z');

// Layers stamped at midnight come out once a day or less often. The rest update through the day.
export const isDailyStamp = (text) => {
  const stamp = parse(text);
  return stamp !== null && stamp % DAY_MS === 0;
};

// The date to ask for when looking for the image before the newest. NASA answers with the start
// of the period holding that date, which shows how often the layer comes out.
export const dayBefore = (text) => new Date(parse(text) - DAY_MS).toISOString().slice(0, 10);

// The newest time of a layer that updates through the day, and the times before it. The newest picture
// can still be arriving tile by tile, and some times never arrive, so the first whole one is used.
export function timesToTry(newest) {
  const stamp = parse(newest);
  return stamp === null ? [newest] : Array.from({ length: STEPS_BACK + 1 }, (_, step) => exact(stamp - step * STEP_BACK_MS));
}

// A satellite that has stopped looks like any other here: NASA goes on serving its last image. So a
// newest image that is far too old for how often the layer comes out counts as late. Daily layers
// normally run up to 5 days behind, 8- and 16-day averages up to 5 weeks, and monthly ones 5 months.
function isLate(stamp, before, now) {
  const period = before === null ? Infinity : stamp - before;
  return now - stamp > (period >= MONTHLY_FROM_MS ? 180 * DAY_MS : 10 * DAY_MS + 3 * period);
}

// A layer's newest image is still being built: it can have wide holes, and its tiles have come back
// as garbage or changed between requests. So layers that come out often show the image before it.
// Monthly layers keep their newest, which would otherwise be a month behind and has long settled.
// Layers that update through the day are pinned to their exact time, so a newer image reloads. Those
// have a midnight image too, so `throughTheDay` says when a time is one of theirs.
export function chooseGibsTime(newest, previous, now = Date.now(), throughTheDay = !isDailyStamp(newest)) {
  const stamp = parse(newest);
  if (stamp === null) return { time: 'default', date: null, kind: null, late: false };
  if (throughTheDay) return { time: exact(stamp), date: new Date(stamp), kind: 'hour', late: now - stamp > DAY_MS };
  const before = parse(previous);
  const settled = before !== null && stamp - before <= SETTLED_WITHIN_MS ? before : stamp;
  const lastFinishedDay = now - (now % DAY_MS) - DAY_MS;
  const day = Math.min(settled, lastFinishedDay);
  const kind = before !== null && stamp - before >= MONTHLY_FROM_MS ? 'month' : 'day';
  return { time: new Date(day).toISOString().slice(0, 10), date: new Date(day), kind, late: isLate(stamp, before, now) };
}

// "Image from Dec 24", with the year once it isn't this year's, and a warning when it's late.
export function describeGibsTime({ date, kind, late }, now = Date.now()) {
  if (!date) return null;
  const year = date.getUTCFullYear() === new Date(now).getUTCFullYear() ? {} : { year: 'numeric' };
  const options = {
    hour: { month: 'short', day: 'numeric', ...year, hour: 'numeric', minute: '2-digit' },
    day: { month: 'short', day: 'numeric', ...year, timeZone: 'UTC' },
    month: { month: 'long', year: 'numeric', timeZone: 'UTC' },
  }[kind];
  const text = `Image ${kind === 'month' ? 'for' : 'from'} ${new Intl.DateTimeFormat(undefined, options).format(date)}`;
  return late ? `${text}. Nothing newer has come, so this satellite may have stopped.` : text;
}
