const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

export function clock(minute) {
  const pad = (n) => String(n).padStart(2, '0');
  return pad(Math.floor(minute / 60) % 24) + ':' + pad(minute % 60);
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

// Each round boards one more train. Read only the previous round so input
// order cannot create an extra transfer. Walk times depend only on the stop.
function scan(trips, walks, origin, destination, time, buffer, reverse = false) {
  let best = new Map([[origin, { time, legs: [] }]]);
  const better = (a, b) => (reverse ? a > b : a < b);
  for (let round = 0; round < 3; round++) {
    const next = new Map(best);
    let improved = false;
    for (const { line, calls } of trips) {
      const step = reverse ? -1 : 1;
      let board = -1,
        previous;
      for (let i = reverse ? calls.length - 1 : 0; i >= 0 && i < calls.length; i += step) {
        const { id, arrival, departure } = calls[i];
        const at = reverse ? departure : arrival;
        if (board !== -1 && (!next.has(id) || better(at, next.get(id).time))) {
          const legs = reverse
            ? []
            : [
                ...previous.legs,
                {
                  line,
                  start: calls[board].departure,
                  end: arrival,
                  stops: calls.slice(board, i + 1).map((call) => call.id),
                },
              ];
          next.set(id, { time: at, legs });
          improved = true;
        }
        const label = best.get(id);
        if (board !== -1 || !label || (id !== origin && walks[id] === undefined)) continue;
        const change = id === origin ? 0 : walks[id] + buffer;
        if (reverse ? arrival + change <= label.time : label.time + change <= departure) {
          board = i;
          previous = label;
        }
      }
    }
    best = next;
    if (!improved) break;
  }
  return best.get(destination);
}

export function plan(feed, from, to, date, time, buffer) {
  if (from === to) return null;
  const services = activeServices(feed, date);
  const trips = feed.trips.filter((trip) => services.has(trip.service));
  const latest = (reserve) => scan(trips, feed.walks, to, from, Infinity, reserve, true)?.time;
  function journey(start, reserve) {
    const path = scan(trips, feed.walks, from, to, start, reserve);
    if (!path) return;
    const { legs } = path;
    const transfers = legs.slice(1).map((leg, i) => {
      const id = leg.stops[0],
        walk = feed.walks[id],
        arrival = legs[i].end;
      return { id, walk, arrival, departure: leg.start, margin: leg.start - arrival - walk };
    });
    return { legs, transfers, first: legs[0], end: path.time };
  }
  const departure = latest(buffer);
  if (departure === undefined) return null;
  const last = journey(departure, buffer);
  const next = time <= departure ? journey(time, buffer) : undefined;
  const relaxed = buffer && !next ? latest(0) : undefined;
  const rejected =
    relaxed >= time ? journey(relaxed, 0).transfers.find((t) => t.margin < buffer) : undefined;
  return { last, next, rejected, wait: departure - time };
}
