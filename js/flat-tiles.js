// Tile layers for the flat map that Leaflet doesn't have. They're made the first time one is needed, because
// Leaflet itself only arrives once someone opens the flat map.
import { paintTile } from './field-paint.js';

const TILE_RETRY_MS = 1500;
let made = null;

export function flatTiles() {
  made ??= makeTiles();
  return made;
}

function makeTiles() {
  // NOAA ArcGIS services draw any rectangle on request, so each tile asks for its own.
  const ArcgisTiles = L.TileLayer.extend({
    initialize(baseUrl, options) {
      L.TileLayer.prototype.initialize.call(this, baseUrl, options);
      this.baseUrl = baseUrl;
    },
    getTileUrl(coords) {
      const bounds = this._tileCoordsToBounds(coords);
      const crs = L.CRS.EPSG3857;
      const sw = crs.project(bounds.getSouthWest());
      const ne = crs.project(bounds.getNorthEast());
      const size = this.getTileSize();
      const params = new URLSearchParams({
        bbox: `${sw.x},${sw.y},${ne.x},${ne.y}`,
        bboxSR: '3857',
        imageSR: '3857',
        size: `${size.x},${size.y}`,
        format: this.options.image ? 'png' : 'png32',
        transparent: 'true',
        f: 'image',
      });
      if (this.options.show) params.set('layers', `show:${this.options.show.join(',')}`);
      return `${this.baseUrl}${this.options.image ? '/exportImage' : '/export'}?${params}`;
    },
  });

  // For services that paint "nothing to report" in plain white, which glares on a dark map.
  const WHITE = 245;
  const ClearWhiteTiles = ArcgisTiles.extend({
    createTile(coords, done) {
      const canvas = document.createElement('canvas');
      const size = this.getTileSize();
      canvas.width = size.x;
      canvas.height = size.y;
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => {
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, size.x, size.y);
        const { data } = pixels;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] > WHITE && data[i + 1] > WHITE && data[i + 2] > WHITE) data[i + 3] = 0;
        }
        context.putImageData(pixels, 0, 0);
        done(null, canvas);
      };
      const load = () => { image.src = this.getTileUrl(coords); };
      let retried = false;
      image.onerror = (error) => {
        if (retried) {
          done(error, canvas);
        } else {
          retried = true;
          setTimeout(load, TILE_RETRY_MS);
        }
      };
      load();
      return canvas;
    },
  });

  // Colors from a forecast field, painted as each tile is asked for.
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

  return { ArcgisTiles, ClearWhiteTiles, PaintedLayer };
}
