// Moving lines that follow a vector field: wind, or ocean currents. The lines move through one
// forecast time and are sped up so they can be seen. leaflet-velocity draws them.
import { fieldById, sourceFor } from './catalog/fields.js';
import { fromDegrees, sampleGrid } from './grid-math.js';
import { LatestLoad } from './jobs.js';
import { repeatWhileVisible } from './schedule.js';
import { hasSmallFiles } from './sources.js';
import { loadProblem } from './status.js';
import { stopgapsFor } from './stopgaps.js';

const CHECK_MS = 15 * 60_000;
const RETRY_MS = 3 * 60_000;
const CANT_REACH = "Can't load this layer. Retrying.";
// From this zoom on, points 1° apart are too far apart on screen.
const CLOSE_ZOOM = 4;

// How far apart the wind's points can be at a zoom: every 4th is a quarter of the download, but only where
// NOAA has files with just those.
export function windThin(fieldId, model, zoom) {
  const { product } = sourceFor(fieldById(fieldId), model);
  return zoom < CLOSE_ZOOM && hasSmallFiles(product, 4) ? 4 : 2;
}

// leaflet-velocity draws every value it gets, so gaps (land, for currents) become still water.
const withoutGaps = (values) => {
  const out = new Float32Array(values.length);
  for (let i = 0; i < values.length; i++) out[i] = values[i] === values[i] ? values[i] : 0;
  return out;
};

export class FlowLayer {
  // Without `thin`, the spacing of the points follows the zoom.
  constructor(map, service, { fieldId, getModel, getTime, onStatus, pane, attribution, style, thin }) {
    Object.assign(this, { map, service, fieldId, getModel, getTime, onStatus, pane, attribution, style, thin });
    this.onZoom = () => {
      if (this.askedThin && this.askedThin !== this.wantedThin()) this.update();
    };
    this.loads = new LatestLoad(service);
    this.active = false;
    this.layer = null;
    this.result = null;
  }

  start() {
    this.active = true;
    this.map.attributionControl.addAttribution(this.attribution);
    this.onStatus({ state: 'loading' });
    this.map.on('zoomend', this.onZoom);
    this.stopLoop = repeatWhileVisible(() => this.refresh(), { intervalMs: CHECK_MS, retryMs: RETRY_MS });
  }

  stop() {
    this.active = false;
    this.map.off('zoomend', this.onZoom);
    this.loads.cancel();
    this.stopLoop?.();
    this.map.attributionControl.removeAttribution(this.attribution);
    this.detach();
    this.result = null;
    this.stopgap = null;
  }

  // The chosen time, model or height changed.
  update(changes = {}) {
    Object.assign(this, changes);
    if (this.active) this.refresh().catch(() => {});
  }

  // Line settings changed. The animation restarts with them.
  setStyle(style) {
    Object.assign(this.style, style);
    if (this.layer) {
      this.detach();
      this.attach();
    }
  }

  wantedThin() {
    return this.thin ?? windThin(this.fieldId, this.getModel(), this.map.getZoom());
  }

  // Fetches what another time will need, without showing it.
  prefetch(time, signal) {
    return this.service.load(this.fieldId, this.getModel(), time, this.wantedThin(), signal);
  }

  async refresh() {
    if (!this.result) this.onStatus({ state: 'loading' });
    const { fieldId } = this;
    const model = this.getModel();
    const time = this.getTime();
    const thin = this.wantedThin();
    this.askedThin = thin;
    try {
      const result = await this.loads.get(fieldId, model, time, thin, {
        // The wind at another height is no reason to wait with this one.
        stopgaps: stopgapsFor(fieldById(fieldId), model, time, thin, { standInThin: 2, showing: this.shownField === fieldId ? this.result : null }),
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
    this.shownField = this.fieldId;
    if (result !== this.result) {
      this.result = result;
      if (this.layer) this.layer.setData(this.velocityData());
      else this.attach();
    }
    this.onStatus({ state: 'ok', validTime: result.validTime, source: result.product, note: stopgap?.note });
  }

  // The layout leaflet-velocity expects, which matches the grib2json tool's output.
  velocityData() {
    const { grid, run, forecastHour } = this.result;
    const header = {
      parameterCategory: 2,
      parameterNumber: 2,
      nx: grid.nx,
      ny: grid.ny,
      lo1: grid.lo1,
      la1: grid.la1,
      lo2: grid.lo1 + (grid.nx - 1) * grid.dx,
      la2: grid.la1 - (grid.ny - 1) * grid.dy,
      dx: grid.dx,
      dy: grid.dy,
      refTime: new Date(run).toISOString(),
      forecastTime: forecastHour,
    };
    return [
      { header, data: withoutGaps(grid.u) },
      { header: { ...header, parameterNumber: 3 }, data: withoutGaps(grid.v) },
    ];
  }

  attach() {
    const { x, y } = this.map.getSize();
    const { density, maxParticles, trail, ...options } = this.style;
    this.layer = L.velocityLayer({
      data: this.velocityData(),
      displayValues: false,
      paneName: this.pane,
      minVelocity: 0,
      particleAge: 60,
      particleMultiplier: Math.min(density, maxParticles / (x * y)),
      ...options,
    });
    // This setting is only read from setOptions, on an object the layer creates once it's on the map.
    const createWindy = this.layer._initWindy;
    this.layer._initWindy = function initWindy(self) {
      createWindy.call(this, self);
      this._windy.setOptions({ opacity: trail });
    };
    this.layer.addTo(this.map);
  }

  detach() {
    if (!this.layer) return;
    const { layer, map } = this;
    const windy = layer._windy;
    const canvas = layer._canvasLayer;
    map.removeLayer(layer);
    // A redraw may still be queued for the next frame, and it would fail on the removed layer.
    if (canvas?._frame) {
      L.Util.cancelAnimFrame(canvas._frame);
      canvas._frame = null;
    }
    // leaflet-velocity 2.1.4 never removes these listeners, and each one keeps a full copy of
    // the grid in memory. Without this, turning a layer off and on leaks tens of MB each time.
    if (windy) {
      map.off('dragstart', windy.stop);
      map.off('zoomstart', windy.stop);
      map.off('dragend', layer._clearAndRestart);
      map.off('zoomend', layer._clearAndRestart);
      map.off('resize', layer._clearWind);
    }
    this.layer = null;
  }

  // Speed in m/s and where it's coming from, for the readout. Null when off or loading.
  at(lat, lng) {
    if (!this.active || !this.result) return null;
    const { grid } = this.result;
    const u = sampleGrid(grid, grid.u, lat, lng);
    const v = sampleGrid(grid, grid.v, lat, lng);
    if (u !== u || v !== v) return null;
    return { speed: Math.hypot(u, v), fromDegrees: fromDegrees(u, v) };
  }
}
