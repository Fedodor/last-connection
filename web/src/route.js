const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

export function clock(minute) {
  const pad = (n) => String(n).padStart(2, '0');
  const seconds = Math.round(minute * 60);
  return (
    pad(Math.floor(seconds / 3600) % 24) +
    ':' +
    pad(Math.floor(seconds / 60) % 60) +
    (seconds % 60 ? ':' + pad(seconds % 60) : '')
  );
}

function activeServices(feed, date) {
  const key = date.replaceAll('-', '');
  const weekday = days[new Date(date + 'T12:00Z').getUTCDay()];
  const services = new Set();
  for (const [id, calendar] of Object.entries(feed.calendar)) {
    if (key >= calendar.start_date && key <= calendar.end_date && calendar[weekday] === '1')
      services.add(id);
  }
  for (const ex of feed.exceptions) {
    if (ex.date !== key) continue;
    if (ex.exception_type === '1') services.add(ex.service_id);
    else services.delete(ex.service_id);
  }
  return services;
}

// A label is specific to the platform used to enter or exit an interchange.
// The destination is grouped by station. Changing platforms requires a GTFS edge.
function scan(feed, trips, origin, destination, time, buffer, reverse, allowWalks) {
  const scale = feed.live ? 60 : 1;
  const better = (a, b) => (reverse ? a > b : a < b);
  const best = new Map();
  let answer;
  for (let round = 0; round < 3; round++) {
    const ready = new Map();
    for (const [platform, label] of best) {
      const add = (other, seconds) => {
        const at = label.time + (reverse ? -1 : 1) * (seconds + buffer * scale);
        if (!ready.has(other) || better(at, ready.get(other).time))
          ready.set(other, { time: at, legs: label.legs });
      };
      if (feed.live) {
        for (const edge of (reverse ? feed.incoming : feed.edges)[platform] ?? [])
          if (allowWalks || !edge.estimated) add(edge.to, edge.seconds);
      } else if (feed.walks[platform] !== undefined) add(platform, feed.walks[platform]);
    }
    let improved = false;
    for (const { line, calls, headsign } of trips) {
      const step = reverse ? -1 : 1;
      let board = -1,
        previous;
      for (let i = reverse ? calls.length - 1 : 0; i >= 0 && i < calls.length; i += step) {
        const { id, arrival, departure, platform = id } = calls[i];
        const at = reverse ? departure : arrival;
        if (board !== -1 && (!best.has(platform) || better(at, best.get(platform).time))) {
          const legs = reverse
            ? []
            : [
                ...previous.legs,
                {
                  line,
                  headsign,
                  start: calls[board].departure / scale,
                  end: arrival / scale,
                  entry: calls[board].platform ?? calls[board].id,
                  exit: platform,
                  stops: calls.slice(board, i + 1).map((call) => call.id),
                },
              ];
          const label = { time: at, legs };
          best.set(platform, label);
          if (id === destination && (!answer || better(at, answer.time))) answer = label;
          improved = true;
        }
        if (board !== -1) continue;
        const label =
          round === 0 ? (id === origin ? { time, legs: [] } : undefined) : ready.get(platform);
        if (label && (reverse ? arrival <= label.time : label.time <= departure)) {
          board = i;
          previous = label;
        }
      }
    }
    if (!improved) break;
  }
  return answer;
}

export function plan(feed, from, to, date, time, buffer, modes = null, allowWalks = true) {
  if (from === to || (feed.live && (date < feed.first || date > feed.last))) return null;
  const scale = feed.live ? 60 : 1;
  const services = activeServices(feed, date);
  const key = date.replaceAll('-', '');
  const trips = feed.trips.filter(
    (t) =>
      (!modes || modes.includes(feed.modes[t.line])) &&
      (t.dates ? t.dates.includes(key) : services.has(t.service)),
  );
  const latest = (reserve) =>
    scan(feed, trips, to, from, Infinity, reserve, true, allowWalks)?.time;
  function journey(start, reserve) {
    const path = scan(feed, trips, from, to, start, reserve, false, allowWalks);
    if (!path) return;
    const { legs } = path;
    const transfers = legs.slice(1).map((leg, i) => {
      const id = leg.stops[0],
        walk = feed.live ? feed.walks[legs[i].exit][leg.entry] / 60 : feed.walks[id];
      const arrival = legs[i].end;
      return {
        id,
        from: legs[i].stops.at(-1),
        estimated: !!feed.estimated?.[legs[i].exit]?.[leg.entry],
        walk,
        arrival,
        departure: leg.start,
        margin: Math.round((leg.start - arrival - walk) * 60) / 60,
      };
    });
    return { legs, transfers, first: legs[0], end: path.time / scale };
  }
  const departure = latest(buffer);
  if (departure === undefined) return null;
  const last = journey(departure, buffer);
  const next = time * scale <= departure ? journey(time * scale, buffer) : undefined;
  const relaxed = buffer && !next ? latest(0) : undefined;
  const rejected =
    relaxed >= time * scale
      ? journey(relaxed, 0).transfers.find((t) => t.margin < buffer)
      : undefined;
  return { last, next, rejected, wait: Math.floor(departure / scale) - time };
}
