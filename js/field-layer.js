// Colors the map from a forecast field, and answers "what's the value here?".
import { usesFallback } from './catalog/fields.js';
import { samplerFor } from './field-paint.js';
import { flatTiles } from './flat-tiles.js';
import { LatestLoad } from './jobs.js';
import { buildLookup } from './palettes.js';
import { repeatWhileVisible } from './schedule.js';
import { loadProblem } from './status.js';
import { stopgapsFor } from './stopgaps.js';

const CHECK_MS = 15 * 60_000;
const RETRY_MS = 3 * 60_000;
const CANT_REACH = "Can't load this layer. Retrying.";

export class FieldLayer {
  constructor(map, service, entry, { getModel, getTime, onStatus, pane, opacity, attribution }) {
    Object.assign(this, { map, service, entry, getModel, getTime, onStatus, pane, attribution });
    this.opacity = opacity;
    this.lookup = buildLookup(entry.ramp);
    this.sample = samplerFor(entry);
    this.loads = new LatestLoad(service);
    this.layer = null;
    this.result = null;
    this.active = false;
  }

  get label() {
    return this.result ? `${this.result.product}` : '';
  }

  start() {
    this.active = true;
    this.map.attributionControl.addAttribution(this.attribution);
    this.onStatus({ state: 'loading' });
    this.stopLoop = repeatWhileVisible(() => this.refresh(), { intervalMs: CHECK_MS, retryMs: RETRY_MS });
  }

  stop() {
    this.active = false;
    this.loads.cancel();
    this.stopLoop?.();
    this.map.attributionControl.removeAttribution(this.attribution);
    if (this.layer) this.map.removeLayer(this.layer);
    this.layer = null;
    this.result = null;
    this.stopgap = null;
  }

  // The chosen time or model changed.
  update() {
    if (!this.active) return;
    this.refresh().catch(() => {});
  }

  // Fetches what another time will need, without showing it.
  prefetch(time, signal) {
    return this.service.load(this.entry.id, this.getModel(), time, undefined, signal);
  }

  async refresh() {
    if (!this.result) this.onStatus({ state: 'loading' });
    const model = this.getModel();
    const time = this.getTime();
    try {
      const result = await this.loads.get(this.entry.id, model, time, 1, {
        stopgaps: stopgapsFor(this.entry, model, time, 1, { showing: this.result }),
        onEarly: (early, stopgap) => this.show(early, stopgap),
      });
      if (result) this.show(result);
    } catch (error) {
      this.onStatus(loadProblem(error, this.stopgap?.problem ?? CANT_REACH, this.result?.validTime));
      throw error;
    }
  }

  // `stopgap` says what's special about it when it isn't what was asked for, but stands in until that comes.
  show(result, stopgap = null) {
    this.stopgap = stopgap;
    if (result !== this.result) {
      this.result = result;
      this.draw();
    }
    const note = stopgap?.note ?? (usesFallback(this.entry, this.getModel()) ? 'Only available from GFS' : null);
    this.onStatus({ state: 'ok', validTime: result.validTime, note, source: result.product });
  }

  draw() {
    const { grid } = this.result;
    if (this.layer) {
      this.layer.grid = grid;
      this.layer.redraw();
      return;
    }
    const { PaintedLayer } = flatTiles();
    this.layer = new PaintedLayer(grid, this.lookup, this.sample, {
      pane: this.pane,
      opacity: this.opacity,
      updateWhenZooming: false,
      keepBuffer: 1,
    });
    this.layer.addTo(this.map);
  }

  setOpacity(opacity) {
    this.opacity = opacity;
    this.layer?.setOpacity(opacity);
  }

  // NaN where there's no value, or while loading.
  at(lat, lng) {
    if (!this.active || !this.result) return NaN;
    const { grid } = this.result;
    return this.sample(grid, grid.values, lat, lng);
  }
}
