// Great-circle distance in metres. Only the stop picker needs the user's position.
export function metres([x, y], [lon, lat]) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat - y) * rad) / 2) ** 2 +
    Math.cos(lat * rad) * Math.cos(y * rad) * Math.sin(((lon - x) * rad) / 2) ** 2;
  return Math.round(12742000 * Math.asin(Math.sqrt(Math.min(1, a))));
}

export function nearby(stops, coords, position) {
  return stops
    .map((stop) => ({ ...stop, distance: metres(position, coords[stop.id]) }))
    .filter((stop) => stop.distance <= 3000)
    .sort((a, b) => a.distance - b.distance);
}

export function features(feed, legs) {
  const features = [];
  const add = (type, coordinates, properties) =>
    features.push({ type: 'Feature', geometry: { type, coordinates }, properties });
  const stations = new Set();
  for (const [i, leg] of legs.entries()) {
    const start = leg.stops[0],
      previous = legs[i - 1]?.stops.at(-1);
    if (previous && previous !== start)
      add('LineString', [feed.coords[previous], feed.coords[start]], { walk: true });
    const color = feed.lines[leg.line];
    const stops = leg.stops.map((id) => feed.coords[id]);
    const path = feed.shapes?.[leg.shape];
    const matches = stops.map((p) => path && project(p, path));
    for (let j = 1; j < stops.length; j++) {
      const a = stops[j - 1],
        b = stops[j];
      const section = clip(path, matches[j - 1], matches[j], metres(a, b));
      if (section) {
        section[0] = a;
        section[section.length - 1] = b;
      }
      add('LineString', section ?? [a, b], { color, walk: false, approximate: !section });
    }
    for (const id of leg.stops) stations.add(id);
  }
  for (const id of stations) add('Point', feed.coords[id], { id, name: feed.stations[id] });
  return { type: 'FeatureCollection', features };
}

// Project onto segments, not just vertices. The same rail shape may serve both directions.
function project([x, y], path) {
  const k = Math.cos((y * Math.PI) / 180);
  let best = null,
    distance = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1],
      [c, d] = path[i];
    const dx = (c - a) * k,
      dy = d - b,
      length = dx * dx + dy * dy;
    if (!length) continue;
    const t = Math.max(0, Math.min(1, ((x - a) * k * dx + (y - b) * dy) / length));
    const point = [a + t * (c - a), b + t * (d - b)];
    const error = ((point[0] - x) * k) ** 2 + (point[1] - y) ** 2;
    if (error < distance) {
      best = { point, index: i - 1 + t };
      distance = error;
    }
  }
  return distance * 111320 ** 2 <= 250 ** 2 ? best : null;
}

function clip(path, first, last, direct) {
  if (!first || !last || first.index === last.index) return null;
  const reverse = first.index > last.index;
  const [start, end] = reverse ? [last, first] : [first, last];
  const section = [
    start.point,
    ...path.slice(Math.floor(start.index) + 1, Math.ceil(end.index)),
    end.point,
  ];
  // Reject jumps across loops or branches when the nearest segment is ambiguous.
  let length = 0;
  for (let i = 1; i < section.length; i++) length += metres(section[i - 1], section[i]);
  if (length > direct * 4 + 500 || length < direct * 0.4) return null;
  return reverse ? section.reverse() : section;
}

// Use screen pixels for the tap radius so it stays usable at every zoom level.
export function closestStop(features, point, project) {
  let best = 16 * 16,
    id = null;
  for (const f of features) {
    const pos = project(f.geometry.coordinates);
    const distance = (pos.x - point.x) ** 2 + (pos.y - point.y) ** 2;
    if (distance <= best) {
      id = f.properties.id;
      best = distance;
    }
  }
  return id;
}
