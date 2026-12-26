// What a forecast layer can show while the data it wants is still on its way.
import { sourceFor } from './catalog/fields.js';
import { hasSmallFiles } from './sources.js';

const COARSEST = 4;
// How long NOAA gets before ECMWF stands in. NOAA usually answers within 2 seconds, but some days its server
// needs minutes. ECMWF's copy on Google Cloud is steadier, though its files are larger.
const PATIENCE_MS = 3_500;
// A coarse file can be an hour away from the wanted time. What shows already is left alone if it's no further.
const NEAR_MS = 60 * 60_000;

// Best first, for LatestLoad.get. `thin` is how thin the wanted data is, and `standInThin` how thin the other
// model's may be. `showing` is what the layer has on the map now. `note` is said while the wanted data is on its
// way, and `problem` if it can't be had.
export function stopgapsFor(entry, model, time, thin, { standInThin = thin, showing = null } = {}) {
  const { product } = sourceFor(entry, model);
  if (showing?.product === product && Math.abs(showing.validTime - time) <= NEAR_MS) return [];
  const stopgaps = [];
  // The same forecast from a tenth of the download, though perhaps for an hour earlier or later.
  if (thin < COARSEST && hasSmallFiles(product, COARSEST)) {
    stopgaps.push({ model, thin: COARSEST, note: 'Loading the detail', problem: "Can't load the detail. Retrying." });
  }
  if (model === 'gfs' && entry.sources.ecmwf) {
    stopgaps.push({ model: 'ecmwf', thin: standInThin, afterMs: PATIENCE_MS, note: 'From ECMWF while NOAA is slow', problem: "NOAA isn't answering, so this is from ECMWF. Retrying." });
  }
  return stopgaps;
}
