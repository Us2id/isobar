// Colors the map from a forecast field, and answers "what's the value here?".
import { sourceFor, usesFallback } from './catalog/fields.js';
import { paintTile, samplerFor } from './field-paint.js';
import { LatestLoad } from './jobs.js';
import { buildLookup } from './palettes.js';
import { repeatWhileVisible } from './schedule.js';
import { loadProblem } from './status.js';

const CHECK_MS = 15 * 60_000;
const RETRY_MS = 3 * 60_000;
const CANT_REACH = "Can't load this layer. Retrying.";

const PaintedLayer = L.GridLayer.extend({
  initialize(grid, lookup, sample, options) {
    L.GridLayer.prototype.initialize.call(this, options);
    Object.assign(this, { grid, lookup, sample });
  },
  createTile(coords) {
    // Above zoom 6 the grid is far coarser than the screen, so a smaller canvas looks the same.
    const size = coords.z >= 6 ? 128 : 256;
    const tile = L.DomUtil.create('canvas', 'leaflet-tile');
    tile.width = size;
    tile.height = size;
    const context = tile.getContext('2d');
    const image = context.createImageData(size, size);
    paintTile(image.data, size, coords, this.grid, this.grid.values, this.lookup, this.sample);
    context.putImageData(image, 0, 0);
    return tile;
  },
});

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
    try {
      const result = await this.loads.get(this.entry.id, this.getModel(), this.getTime());
      if (!result) return;
      if (result !== this.result) {
        this.result = result;
        this.draw();
      }
      const model = this.getModel();
      this.onStatus({
        state: 'ok',
        validTime: result.validTime,
        note: usesFallback(this.entry, model) ? 'Only available from GFS' : null,
        source: sourceFor(this.entry, model).product,
      });
    } catch (error) {
      this.onStatus(loadProblem(error, CANT_REACH, this.result?.validTime));
      throw error;
    }
  }

  draw() {
    const { grid } = this.result;
    if (this.layer) {
      this.layer.grid = grid;
      this.layer.redraw();
      return;
    }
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
