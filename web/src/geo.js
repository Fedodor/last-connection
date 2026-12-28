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
    add(
      'LineString',
      leg.stops.map((id) => feed.coords[id]),
      { color, walk: false },
    );
    for (const id of leg.stops) stations.add(id);
  }
  for (const id of stations) add('Point', feed.coords[id], { name: feed.stations[id] });
  return { type: 'FeatureCollection', features };
}
