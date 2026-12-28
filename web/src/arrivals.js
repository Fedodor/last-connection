const local = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Madrid',
  dateStyle: 'short',
  timeStyle: 'medium',
  hourCycle: 'h23',
});

export function barcelona(seconds) {
  return local.format(seconds * 1000).split(' ');
}

export function boardingPoints(feed, trip) {
  const points = [];
  for (const [i, leg] of trip.legs.entries()) {
    const mode = feed.modes[leg.line];
    if (mode === 'rail') continue;
    const add = (platform, id, transfer) => {
      const code = mode === 'bus' ? feed.codes[platform] : platform.split('.')[1];
      if (/^\d{1,6}$/.test(code))
        points.push({
          mode,
          code,
          station: feed.stations[id],
          line: leg.line,
          headsign: leg.headsign,
          transfer,
        });
    };
    add(leg.entry, leg.stops[0]);
    if (trip.transfers[i]) add(leg.exit, leg.stops.at(-1), trip.transfers[i]);
  }
  return points;
}

const normalize = (s) =>
  s
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

// Only compare an arrival at the interchange to the scheduled onward ride.
// Do not assume a particular vehicle corresponds to the planned trip.
export function spare(point, [at, line, destination], date, buffer) {
  const t = point.transfer;
  if (
    !t ||
    line !== point.line ||
    !point.headsign ||
    normalize(destination) !== normalize(point.headsign)
  )
    return null;
  const [day, clock] = barcelona(at);
  const [h, m, s] = clock.split(':').map(Number);
  const seconds = (Date.parse(day) - Date.parse(date)) / 1000 + h * 3600 + m * 60 + s;
  if (Math.abs(seconds - Math.round(t.arrival * 60)) > 900) return null;
  // A repeated or skipped wall-clock hour cannot be resolved from GTFS alone.
  const onward = at + Math.round(t.departure * 60) - seconds;
  const [endDay, endClock] = barcelona(onward);
  const [eh, em, es] = endClock.split(':').map(Number);
  if (
    (Date.parse(endDay) - Date.parse(date)) / 1000 + eh * 3600 + em * 60 + es !==
    Math.round(t.departure * 60)
  )
    return null;
  return Math.round((t.departure - t.walk - buffer) * 60) - seconds;
}

// Service days run through 04:59 local time, including on clock-change nights.
export function evening(seconds) {
  const [day, clock] = barcelona(seconds);
  return clock < '05:00:00' ? new Date(Date.parse(day) - 86400000).toISOString().slice(0, 10) : day;
}
