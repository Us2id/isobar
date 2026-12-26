// Reads and writes vector map tiles, as far as build-world.js and its tests need. The format is described at
// https://github.com/mapbox/vector-tile-spec/tree/master/2.1
const LINE = 2;
const POLYGON = 3;

function* fields(bytes) {
  let at = 0;
  const varint = () => {
    let value = 0;
    let scale = 1;
    let byte;
    do {
      byte = bytes[at++];
      value += (byte & 0x7f) * scale;
      scale *= 128;
    } while (byte & 0x80);
    return value;
  };
  while (at < bytes.length) {
    const tag = varint();
    const wire = tag & 7;
    let value;
    if (wire === 0) value = varint();
    else {
      const length = wire === 2 ? varint() : wire === 1 ? 8 : 4;
      value = bytes.subarray(at, at + length);
      at += length;
    }
    yield { field: Math.floor(tag / 8), value };
  }
}

function varints(bytes) {
  const out = [];
  let value = 0;
  let scale = 1;
  for (const byte of bytes) {
    value += (byte & 0x7f) * scale;
    scale *= 128;
    if (byte & 0x80) continue;
    out.push(value);
    value = 0;
    scale = 1;
  }
  return out;
}

const text = (bytes) => new TextDecoder().decode(bytes);
const signed = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);

function readValue(bytes) {
  const [{ field, value }] = fields(bytes);
  if (field === 1) return text(value);
  if (field === 2) return new DataView(value.buffer, value.byteOffset).getFloat32(0, true);
  if (field === 3) return new DataView(value.buffer, value.byteOffset).getFloat64(0, true);
  if (field === 6) return signed(value);
  if (field === 7) return Boolean(value);
  return value;
}

// Each shape becomes a list of parts, and each part a list of [x, y]. A polygon's rings leave out the last
// point, which repeats the first.
function readShape(bytes) {
  const numbers = varints(bytes);
  const parts = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < numbers.length;) {
    const command = numbers[i] & 7;
    let count = numbers[i++] >> 3;
    if (command === 7) continue;
    for (; count > 0; count--) {
      x += signed(numbers[i++]);
      y += signed(numbers[i++]);
      if (command === 1) parts.push([[x, y]]);
      else parts.at(-1).push([x, y]);
    }
  }
  return parts;
}

export function readTile(bytes) {
  const layers = {};
  for (const { field, value } of fields(bytes)) {
    if (field !== 3) continue;
    const layer = { extent: 4096, features: [] };
    const keys = [];
    const values = [];
    const raw = [];
    for (const part of fields(value)) {
      if (part.field === 1) layers[text(part.value)] = layer;
      else if (part.field === 2) raw.push(part.value);
      else if (part.field === 3) keys.push(text(part.value));
      else if (part.field === 4) values.push(readValue(part.value));
      else if (part.field === 5) layer.extent = part.value;
    }
    for (const bytesOfFeature of raw) {
      const feature = { type: 0, props: {}, parts: [] };
      for (const part of fields(bytesOfFeature)) {
        if (part.field === 2) {
          const tags = varints(part.value);
          for (let i = 0; i < tags.length; i += 2) feature.props[keys[tags[i]]] = values[tags[i + 1]];
        } else if (part.field === 3) feature.type = part.value;
        else if (part.field === 4) feature.parts = readShape(part.value);
      }
      layer.features.push(feature);
    }
  }
  return layers;
}

function varint(number) {
  const out = [];
  let left = number;
  while (left > 127) {
    out.push((left % 128) | 0x80);
    left = Math.floor(left / 128);
  }
  out.push(left);
  return out;
}

const number = (field, value) => [...varint(field * 8), ...varint(value)];
const block = (field, bytes) => [...varint(field * 8 + 2), ...varint(bytes.length), ...bytes];
const zigzag = (n) => (n < 0 ? -n * 2 - 1 : n * 2);

function writeShape({ type, parts }) {
  const out = [];
  let x = 0;
  let y = 0;
  const go = (point) => {
    out.push(zigzag(point[0] - x), zigzag(point[1] - y));
    [x, y] = point;
  };
  for (const part of parts) {
    out.push((1 << 3) | 1);
    go(part[0]);
    out.push(((part.length - 1) << 3) | 2);
    part.slice(1).forEach(go);
    if (type === POLYGON) out.push((1 << 3) | 7);
  }
  return out.flatMap(varint);
}

// Lines and polygons only, with whole numbers as their properties. That's all the world map holds.
export function writeTile(layers) {
  const blocks = Object.entries(layers).filter(([, { features }]) => features.length > 0).map(([name, { extent, features }]) => {
    const keys = [];
    const values = [];
    const slot = (list, item) => {
      if (!list.includes(item)) list.push(item);
      return list.indexOf(item);
    };
    const written = features.map((feature) => {
      if (feature.type !== LINE && feature.type !== POLYGON) throw new Error(`Can't write a shape of type ${feature.type}`);
      const tags = Object.entries(feature.props).flatMap(([key, value]) => [slot(keys, key), slot(values, value)]);
      return block(2, [...(tags.length ? block(2, tags.flatMap(varint)) : []), ...number(3, feature.type), ...block(4, writeShape(feature))]);
    });
    return block(3, [
      ...number(15, 2),
      ...block(1, new TextEncoder().encode(name)),
      ...written.flat(),
      ...keys.flatMap((key) => block(3, new TextEncoder().encode(key))),
      ...values.flatMap((value) => block(4, number(5, value))),
      ...number(5, extent),
    ]);
  });
  return Uint8Array.from(blocks.flat());
}
