import { formatAge, formatForecastTime } from './format.js';
import { ENDS_SOONER } from './sources.js';

// The status of a forecast layer that couldn't load. `shown` is the time of what's still on screen.
export const loadProblem = (error, message, shown) => ({
  state: 'error',
  message: error.message === ENDS_SOONER ? 'This forecast ends sooner. Pick an earlier time.' : message,
  dataTime: shown,
});

// Turns a layer's status into the words shown beside it.
// `tone` is 'normal', 'warn' (working but out of date) or 'error' (not working).
export function describeStatus(status, now = Date.now(), options = {}) {
  switch (status?.state) {
    case 'loading':
      return { text: 'Loading', tone: 'normal' };
    case 'outside':
      return { text: status.message, tone: 'normal' };
    case 'error': {
      const shown = status.dataTime ? ` Showing ${formatForecastTime(status.dataTime, now, options)}.` : '';
      return { text: `${status.message}${shown}`, tone: 'error' };
    }
    case 'ok':
      if (status.validTime) {
        const when = formatForecastTime(status.validTime, now, options);
        return { text: status.note ? `Forecast for ${when}. ${status.note}.` : `Forecast for ${when}`, tone: 'normal' };
      }
      if (status.note && !status.checkedAt) return { text: status.note, tone: status.late ? 'warn' : 'normal' };
      if (status.dataTime) {
        const age = now - status.dataTime;
        if (status.staleAfterMs && age > status.staleAfterMs) {
          return { text: `${formatAge(age)} old. ${status.provider ?? 'NOAA'} may be delayed.`, tone: 'warn' };
        }
        return { text: `${formatAge(age)} old`, tone: 'normal' };
      }
      if (status.checkedAt) {
        const note = status.note ? `${status.note}. ` : '';
        return { text: `${note}Checked ${formatAge(now - status.checkedAt).toLowerCase()} ago`, tone: 'normal' };
      }
      return { text: 'On', tone: 'normal' };
    default:
      return { text: '', tone: 'normal' };
  }
}

// The words under the alerts for a spot. A failed check never reads as an all-clear: it says what
// was true at the last good check, and when that was.
export function describeAlertCheck({ state, alerts, checkedAt, recheckFailed }, now = Date.now()) {
  if (state !== 'ready') return { text: '', tone: 'normal' };
  const age = formatAge(now - checkedAt).toLowerCase();
  const none = alerts.length === 0;
  if (recheckFailed) {
    return { text: none ? `Couldn't check again. No alerts were active ${age} ago.` : `Couldn't check for changes. These alerts are from ${age} ago.`, tone: 'error' };
  }
  return { text: `${none ? 'No active alerts here. ' : ''}Checked ${age} ago.`, tone: 'normal' };
}

// Combines the status of each coverage area currently on screen into one.
//   'oldest' shows the oldest data, so the age is never better than the worst area on screen.
//   'first'  shows the first area listed that has data.
export function mergeStatuses(statuses, mode, outsideMessage) {
  if (statuses.length === 0) return { state: 'outside', message: outsideMessage };
  // One area failing while another works is still a problem the visitor should see.
  const failure = statuses.find((status) => status.state === 'error');
  if (failure) return failure;
  const working = statuses.filter((status) => status.state === 'ok');
  if (working.length === 0) return { state: 'loading' };
  if (mode === 'first') return working[0];
  return working.reduce((oldest, status) => ((status.dataTime ?? Infinity) < (oldest.dataTime ?? Infinity) ? status : oldest));
}
