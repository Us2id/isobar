// Downloads and unpacks forecast fields off the main thread, so the page never freezes.
import { fieldById, sourceFor } from './catalog/fields.js';
import { combine, FieldLoader } from './field-loader.js';

const loader = new FieldLoader();
const running = new Map();

const shape = (grid) => ({ nx: grid.nx, ny: grid.ny, dx: grid.dx, dy: grid.dy, la1: grid.la1, lo1: grid.lo1 });

self.onmessage = async ({ data: { cancel, id, fieldId, model, time, thin } }) => {
  if (cancel) {
    running.get(cancel)?.abort();
    return;
  }
  const controller = new AbortController();
  running.set(id, controller);
  try {
    const entry = fieldById(fieldId);
    const source = sourceFor(entry, model);
    if (!source) throw new Error(`${fieldId} is not available from ${model}`);
    const { candidate, grids } = await loader.load(source, time, { thin, signal: controller.signal });
    const meta = { run: candidate.run, forecastHour: candidate.hour, validTime: candidate.validTime, product: source.product };
    // Sending an array to the page takes it away from here, and the loader keeps its grids, so the
    // page gets copies. The formula makes one anyway.
    const values = entry.vector
      ? { u: grids[0].values.slice(), v: grids[1].values.slice() }
      : { values: combine(source.value, grids) };
    self.postMessage({ id, ok: true, ...meta, grid: { ...shape(grids[0]), ...values } }, Object.values(values).map((array) => array.buffer));
  } catch (error) {
    self.postMessage({ id, ok: false, message: String(error?.message ?? error) });
  } finally {
    running.delete(id);
  }
};
