// Plain geometry for the tools that make the map files.
function distanceToLine([x, y], [ax, ay], [bx, by]) {
  const length = Math.hypot(bx - ax, by - ay);
  if (length === 0) return Math.hypot(x - ax, y - ay);
  return Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length;
}

// Leaves out the points a line hardly needs (Douglas-Peucker).
export function simplify(points, tolerance) {
  const keep = new Set([0, points.length - 1]);
  const stretches = [[0, points.length - 1]];
  while (stretches.length > 0) {
    const [from, to] = stretches.pop();
    let farthest = 0;
    let at = 0;
    for (let i = from + 1; i < to; i++) {
      const distance = distanceToLine(points[i], points[from], points[to]);
      if (distance > farthest) [farthest, at] = [distance, i];
    }
    if (farthest <= tolerance) continue;
    keep.add(at);
    stretches.push([from, at], [at, to]);
  }
  return points.filter((_, i) => keep.has(i));
}

// The same for a closed ring, which first needs cutting in two at the point farthest from its start.
export function simplifyRing(ring, tolerance) {
  let far = 0;
  let cut = 0;
  ring.forEach(([x, y], i) => {
    const distance = Math.hypot(x - ring[0][0], y - ring[0][1]);
    if (distance > far) [far, cut] = [distance, i];
  });
  const there = simplify(ring.slice(0, cut + 1), tolerance);
  const back = simplify([...ring.slice(cut), ring[0]], tolerance);
  return [...there, ...back.slice(1, -1)];
}

// Positive for an outer ring and negative for a hole, as the tile format has it.
export function area(ring) {
  let sum = 0;
  ring.forEach(([x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length];
    sum += x * nextY - nextX * y;
  });
  return sum / 2;
}

export function isInside([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

// The point of some lines nearest to another point, and how far away it is.
export function nearestOn(lines, [x, y]) {
  let best = { distance: Infinity, point: null };
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1];
      const [bx, by] = line[i];
      const length = (bx - ax) ** 2 + (by - ay) ** 2;
      const along = length === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length));
      const point = [ax + along * (bx - ax), ay + along * (by - ay)];
      const distance = Math.hypot(x - point[0], y - point[1]);
      if (distance < best.distance) best = { distance, point };
    }
  }
  return best;
}

// The parts of a line that lie in a box.
export function clipLine(line, [left, top, right, bottom]) {
  const parts = [];
  let part = [];
  const finish = () => {
    if (part.length > 1) parts.push(part);
    part = [];
  };
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1];
    const [dx, dy] = [line[i][0] - ax, line[i][1] - ay];
    let from = 0;
    let to = 1;
    for (const [step, room] of [[-dx, ax - left], [dx, right - ax], [-dy, ay - top], [dy, bottom - ay]]) {
      if (step === 0) {
        if (room < 0) from = 2;
      } else if (step < 0) from = Math.max(from, room / step);
      else to = Math.min(to, room / step);
    }
    if (from > to) {
      finish();
      continue;
    }
    if (part.length === 0 || from > 0) {
      finish();
      part.push([ax + from * dx, ay + from * dy]);
    }
    part.push([ax + to * dx, ay + to * dy]);
    if (to < 1) finish();
  }
  finish();
  return parts;
}
