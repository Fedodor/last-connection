export function prepare(raw) {
  if (!raw.packed) return raw;
  const { packed, parents, walks, ...feed } = raw;
  const edges = {},
    incoming = {};
  for (const [a, links] of Object.entries(walks)) {
    for (const [b, seconds] of Object.entries(links)) {
      const estimated = !!feed.estimated?.[a]?.[b];
      (incoming[b] ??= []).push({ to: a, seconds, estimated });
      (edges[a] ??= []).push({ to: b, seconds, estimated });
    }
  }
  const trips = packed.map(([line, service, rows, dates, headsign, shape]) => ({
    line,
    service,
    dates,
    headsign,
    shape,
    calls: rows.map(([platform, arrival, departure]) => ({
      id: parents[platform],
      platform,
      arrival,
      departure,
    })),
  }));
  return { ...feed, trips, edges, incoming, walks, live: true };
}
