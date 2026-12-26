// The chart-paper strip that opens when someone picks a spot on the map.
import { el } from './dom.js';
import { afterAlertCheck, afterForecastCheck, describeDay, loadAlertsAt, loadForecast, upcoming } from './forecast.js';
import { formatAge, formatClock, formatCoordinates, formatForecastTime } from './format.js';
import { drawMeteogram } from './meteogram.js';
import { loadComparison, loadSection, renderComparison, renderSection } from './point-data.js';
import { repeatWhileVisible } from './schedule.js';
import { describeAlertCheck } from './status.js';
import { describeWind, fullTemp, shortTemp } from './units.js';

const byId = (id) => document.getElementById(id);

// How often an open forecast checks for changes. Warnings can be issued at any minute.
const MINUTE = 60_000;
const ALERTS_EVERY = { intervalMs: 3 * MINUTE, retryMs: MINUTE };
const FORECAST_EVERY = { intervalMs: 30 * MINUTE, retryMs: 5 * MINUTE };

const sameAlerts = (a, b) => a.state === b.state && JSON.stringify(a.alerts) === JSON.stringify(b.alerts);

export class ForecastStrip {
  constructor(root, { getSystem, getMapValue, onOpened, onClosed, isSaved, onToggleSaved }) {
    Object.assign(this, { root, getSystem, getMapValue, onOpened, onClosed, isSaved, onToggleSaved });
    this.tab = 'forecast';
    this.tabData = new Map();
    this.mapValue = byId('strip-map-value');
    this.saveButton = byId('strip-save');
    this.copyButton = byId('strip-copy');
    this.tabPanel = byId('strip-tab-panel');
    this.forecastPanel = byId('strip-forecast');
    this.tabButtons = [...document.querySelectorAll('[data-tab]')];
    for (const button of this.tabButtons) button.addEventListener('click', () => this.setTab(button.dataset.tab));
    // The arrow keys move along the tabs. Enter opens one, so passing over a tab doesn't load it.
    this.tabButtons[0].parentElement.addEventListener('keydown', (event) => {
      const at = this.tabButtons.indexOf(event.target);
      const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: -1 }[event.key];
      if (at < 0 || to === undefined) return;
      event.preventDefault();
      this.tabButtons.at(to % this.tabButtons.length).focus();
    });
    this.saveButton.addEventListener('click', () => {
      this.onToggleSaved(this.placeInfo());
      this.renderTools();
    });
    this.copyButton.addEventListener('click', () => this.copyCoordinates());
    this.point = null;
    this.forecast = { state: 'idle' };
    this.alerts = { state: 'idle' };
    this.place = byId('strip-place');
    this.now = byId('strip-now');
    this.alertsBox = byId('strip-alerts');
    this.openAlerts = new Set();
    this.chart = byId('strip-chart');
    this.key = byId('chart-key');
    this.readout = byId('chart-readout');
    this.days = byId('strip-days');
    this.source = byId('strip-source');
    byId('strip-close').addEventListener('click', () => this.close());

    new ResizeObserver(() => {
      this.publishHeight();
      this.drawChart();
    }).observe(this.root);
  }

  // The map's own controls sit above the strip, so the page needs to know how tall it is.
  publishHeight() {
    const height = this.root.hidden ? 0 : this.root.offsetHeight;
    document.documentElement.style.setProperty('--strip-height', `${height}px`);
    document.body.classList.toggle('strip-open', height > 0);
  }

  get isOpen() {
    return !this.root.hidden;
  }

  placeInfo() {
    const { lat, lng, name } = this.point;
    const { state, data } = this.forecast;
    return { lat, lng, name: name ?? (state === 'ready' ? data.place : formatCoordinates(lat, lng)) };
  }

  renderTools() {
    const saved = this.isSaved(this.point);
    this.saveButton.textContent = saved ? 'Remove from saved' : 'Save place';
    const value = this.getMapValue(this.point.lat, this.point.lng);
    this.mapValue.textContent = value ?? '';
    this.mapValue.hidden = !value;
  }

  async copyCoordinates() {
    const { lat, lng } = this.point;
    const text = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    try {
      await navigator.clipboard.writeText(text);
      this.copyButton.textContent = 'Copied';
    } catch {
      this.copyButton.textContent = text;
    }
    setTimeout(() => { this.copyButton.textContent = 'Copy coordinates'; }, 2500);
  }

  setTab(tab) {
    this.tab = tab;
    for (const button of this.tabButtons) {
      const selected = button.dataset.tab === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    this.tabPanel.setAttribute('aria-labelledby', `tab-${tab}`);
    this.forecastPanel.hidden = tab !== 'forecast';
    this.tabPanel.hidden = tab === 'forecast';
    if (tab === 'forecast') {
      this.drawChart();
      return;
    }
    this.loadTab(tab);
  }

  // A quiet load looks for newer readings, and leaves the old ones alone until it has them.
  async loadTab(tab, { quiet = false } = {}) {
    const point = this.point;
    const signal = this.request.signal;
    const cached = this.tabData.get(tab);
    if (cached && !quiet) {
      this.renderTab(tab, cached);
      return;
    }
    if (!quiet) this.tabPanel.replaceChildren(el('p', { class: 'alerts-note', text: 'Loading' }));
    try {
      const data = tab === 'models'
        ? await loadComparison(point.lat, point.lng, signal)
        : await loadSection(tab, point.lat, point.lng, signal);
      if (this.point !== point) return;
      this.tabData.set(tab, data);
      if (this.tab === tab) this.renderTab(tab, data);
    } catch {
      if (quiet || this.point !== point || signal.aborted || this.tab !== tab) return;
      this.tabPanel.replaceChildren(
        el('p', { class: 'alerts-note alerts-failed' }, "This data didn't load. ",
          el('button', { type: 'button', class: 'text-button', text: 'Try again', onClick: () => this.loadTab(tab) })),
      );
    }
  }

  renderTab(tab, data) {
    if (tab === 'models') renderComparison(this.tabPanel, data, this.getSystem());
    else renderSection(this.tabPanel, tab, data, this.getSystem());
  }

  open({ lat, lng, name }) {
    this.stopChecking();
    const request = new AbortController();
    this.request = request;
    this.point = { lat, lng, name };
    this.tabData.clear();
    this.openAlerts.clear();
    this.forecast = { state: 'loading' };
    this.alerts = { state: 'loading' };
    const wasOpen = this.isOpen;
    this.root.hidden = false;
    if (!wasOpen) this.root.classList.add('rising');
    this.setTab(this.tab);
    this.render();
    this.root.focus({ preventScroll: true });
    this.root.scrollTop = 0;
    this.onOpened?.();

    this.loops = [
      repeatWhileVisible(() => this.checkForecast(request), FORECAST_EVERY),
      repeatWhileVisible(() => this.checkAlerts(request), ALERTS_EVERY),
    ];
  }

  // Picking another spot cancels the old requests, and their late answers must not overwrite the new
  // ones, so each check makes sure its spot is still the open one.
  stopChecking() {
    this.request?.abort();
    this.request = null;
    this.loops?.forEach((stop) => stop());
    this.loops = null;
  }

  // Throws if there's a reason to try again soon.
  async checkForecast(request) {
    const { lat, lng } = this.point;
    const before = this.forecast;
    const data = await loadForecast(lat, lng, { signal: request.signal }).catch(() => null);
    if (this.request !== request) return;
    this.forecast = afterForecastCheck(before, data, Date.now());
    if (this.forecast !== before && before.state === 'ready') this.refreshTabs();
    this.show(this.forecast.state !== before.state);
    if (!data || data.nwsFailed) throw new Error('The forecast could not be updated');
  }

  // New readings replace the ones in the open tab once they arrive. The other tabs load theirs when
  // they're next opened.
  refreshTabs() {
    for (const tab of [...this.tabData.keys()]) {
      if (tab !== this.tab) this.tabData.delete(tab);
    }
    if (this.tab !== 'forecast') this.loadTab(this.tab, { quiet: true });
  }

  // The same answer again only changes when it was last checked. Nothing else is redrawn, so nobody
  // loses their place in an alert, on the chart or among the links.
  async checkAlerts(request) {
    const { lat, lng } = this.point;
    const before = this.alerts;
    const result = await loadAlertsAt(lat, lng, { signal: request.signal }).catch(() => ({ state: 'failed', alerts: [] }));
    if (this.request !== request) return;
    this.alerts = afterAlertCheck(before, result, Date.now());
    if (sameAlerts(before, this.alerts)) this.renderAlertCheck();
    else this.renderAlerts();
    if (this.alerts.state !== before.state) this.onOpened?.();
    if (result.state === 'failed') throw new Error('Alerts could not be checked');
  }

  // A different kind of answer can change the strip's height, so the map gets to keep the spot in view.
  // One that only brings newer numbers must not move the map.
  show(isDifferent) {
    this.render();
    if (isDifferent) this.onOpened?.();
  }

  close() {
    this.stopChecking();
    this.root.hidden = true;
    this.root.classList.remove('rising');
    this.publishHeight();
    this.onClosed?.();
  }

  // Called when the temperature and speed units change.
  refresh() {
    if (!this.isOpen) return;
    this.render();
    if (this.tab !== 'forecast' && this.tabData.has(this.tab)) this.renderTab(this.tab, this.tabData.get(this.tab));
  }

  // Moves the "2 min ago" texts on between checks. Only those words change, so a link beside them keeps
  // the keyboard focus.
  refreshAges() {
    if (!this.isOpen) return;
    this.renderAlertCheck();
    if (this.updated) this.updated.textContent = this.describeUpdate();
  }

  describeUpdate() {
    return ` Updated ${formatAge(Date.now() - this.forecast.loadedAt).toLowerCase()} ago.`;
  }

  // The hours still ahead, so "This hour" stays right even while the forecast can't be updated.
  hours() {
    return this.forecast.state === 'ready' ? upcoming(this.forecast.data.hours, Date.now()) : [];
  }

  render() {
    this.renderHead();
    this.renderTools();
    this.renderAlerts();
    this.renderDays();
    this.renderSource();
    this.drawChart();
  }

  renderHead() {
    const { lat, lng } = this.point;
    const { state, data } = this.forecast;
    const system = this.getSystem();
    this.place.textContent = this.point.name ?? (data && state === 'ready' ? data.place : formatCoordinates(lat, lng));
    if (state === 'loading') {
      this.now.replaceChildren('Loading forecast');
    } else if (state === 'failed') {
      this.now.replaceChildren(
        "This forecast didn't load. ",
        el('button', { type: 'button', class: 'text-button', text: 'Try again', onClick: () => this.open(this.point) }),
      );
    } else if (this.hours().length > 0) {
      const [hour] = this.hours();
      this.now.replaceChildren(`This hour: ${fullTemp(hour.tempC, system)}, ${hour.summary.toLowerCase()}. ${describeWind(hour.windMs, hour.windFromDegrees, system)}.`);
    } else {
      this.now.replaceChildren('No hourly forecast is available for this spot.');
    }
  }

  // An alert someone has opened to read stays open, and keeps the keyboard focus, through updates.
  renderAlerts() {
    const { state, alerts } = this.alerts;
    const box = this.alertsBox;
    const timeZone = this.forecast.data?.timeZone;
    const focused = box.contains(document.activeElement) ? document.activeElement.closest('details')?.dataset.id : null;
    const quiet = (text) => box.replaceChildren(el('p', { class: 'alerts-note', text }));
    if (state === 'loading') {
      quiet('Checking alerts');
    } else if (state === 'failed') {
      box.replaceChildren(el('p', { class: 'alerts-note alerts-failed' },
        "Couldn't check alerts for this spot. ",
        el('a', { href: 'https://www.weather.gov/', target: '_blank', rel: 'noopener', text: 'See weather.gov' }),
        ' for official warnings.',
      ));
    } else if (state === 'notCovered') {
      quiet('Official alerts cover the US and nearby waters only.');
    } else {
      const items = alerts.map((alert) => el('li', {},
        el('details', {
          class: `alert alert-${alert.severity.toLowerCase()}`,
          'data-id': alert.id,
          open: this.openAlerts.has(alert.id),
          onToggle: ({ target }) => this.openAlerts[target.open ? 'add' : 'delete'](alert.id),
        },
          el('summary', {},
            el('strong', { text: alert.event }),
            alert.until ? ` until ${formatForecastTime(alert.until, Date.now(), { timeZone })}` : null,
          ),
          el('p', { class: 'alert-text', text: alert.description }),
          alert.instruction ? el('p', { class: 'alert-text', text: alert.instruction }) : null,
          el('p', { class: 'alert-area', text: `Area: ${alert.area}` }),
        ),
      ));
      box.replaceChildren(...(items.length ? [el('ul', { class: 'alert-list' }, ...items)] : []), el('p', { class: 'alerts-note', 'data-check': true }));
      this.renderAlertCheck();
    }
    if (focused) [...box.querySelectorAll('details')].find((item) => item.dataset.id === focused)?.querySelector('summary').focus();
  }

  renderAlertCheck() {
    const note = this.alertsBox.querySelector('[data-check]');
    if (!note) return;
    const { text, tone } = describeAlertCheck(this.alerts);
    const failed = tone === 'error';
    if (!note.firstChild || note.classList.contains('alerts-failed') !== failed) {
      const official = [' ', el('a', { href: 'https://www.weather.gov/', target: '_blank', rel: 'noopener', text: 'See weather.gov' }), ' for official warnings.'];
      note.classList.toggle('alerts-failed', failed);
      note.replaceChildren(el('span'), ...(failed ? official : []));
    }
    note.firstChild.textContent = text;
  }

  renderDays() {
    const { state, data } = this.forecast;
    const system = this.getSystem();
    if (state !== 'ready') {
      this.days.replaceChildren();
      return;
    }
    const temps = (day) => [
      day.highC === null ? '' : shortTemp(day.highC, system),
      day.lowC === null ? '' : shortTemp(day.lowC, system),
    ].filter(Boolean).join(' / ');
    this.days.replaceChildren(...data.days.map((day) => el('li', { class: 'day' },
      el('span', { class: 'day-name', text: day.label }),
      el('span', { class: 'day-summary', text: describeDay(day, system) }),
      el('span', { class: 'day-temps', text: temps(day) }),
    )));
  }

  renderSource() {
    const { state, data } = this.forecast;
    this.updated = null;
    if (state !== 'ready') {
      this.source.replaceChildren();
      return;
    }
    const timeZone = data.timeZone;
    const official = ' Not an official source. For warnings you can act on, use weather.gov.';
    this.updated = el('span', { text: this.describeUpdate() });
    if (data.source === 'nws') {
      const issued = data.issuedAt ? `, issued ${formatForecastTime(data.issuedAt, Date.now(), { timeZone })}` : '';
      this.source.replaceChildren(
        `Forecast from the National Weather Service${issued}. `,
        el('a', { href: data.link, target: '_blank', rel: 'noopener', text: 'Open on weather.gov' }),
        '.', this.updated, official,
      );
    } else {
      this.source.replaceChildren(
        data.nwsFailed ? "The National Weather Service didn't respond, so this comes from another source. " : '',
        el('a', { href: data.link, target: '_blank', rel: 'noopener', text: 'Weather data by Open-Meteo.com' }),
        '.', this.updated, official,
      );
    }
  }

  drawChart() {
    if (!this.isOpen || this.tab !== 'forecast') return;
    const { state, data } = this.forecast;
    const hours = this.hours();
    this.showReadout(null);
    if (state !== 'ready' || hours.length === 0) {
      this.chart.replaceChildren();
      this.key.hidden = true;
      return;
    }
    this.key.hidden = false;
    drawMeteogram(this.chart, hours, {
      system: this.getSystem(),
      timeZone: data.timeZone,
      onHover: (hour) => this.showReadout(hour),
    });
  }

  showReadout(hour) {
    if (!hour) {
      this.readout.hidden = true;
      this.key.classList.remove('is-covered');
      return;
    }
    const system = this.getSystem();
    const { timeZone } = this.forecast.data;
    this.readout.hidden = false;
    this.key.classList.add('is-covered');
    this.readout.textContent = `${formatClock(hour.start, { timeZone })}: ${fullTemp(hour.tempC, system)}, ${hour.rainPercent}% chance of rain or snow. ${describeWind(hour.windMs, hour.windFromDegrees, system)}. ${hour.summary}.`;
  }
}
