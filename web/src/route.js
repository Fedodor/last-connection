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

export function plan(feed, from, to, date, time, buffer) {
  const services = activeServices(feed, date);
  const runs = (leg) => services.has(leg.service);
  const arrive = (j) => (j.second || j.first).end;
  const options = (feed.journeys[from + '-' + to] || [])
    .filter((j) => runs(j.first) && (!j.second || runs(j.second)))
    .sort((a, b) => b.first.start - a.first.start || arrive(a) - arrive(b));
  const usable = options.filter((j) => !j.second || j.margin >= buffer);
  if (!usable.length) return null;
  const last = usable[0];
  const next = usable
    .filter((j) => j.first.start >= time)
    .sort((a, b) => arrive(a) - arrive(b) || a.first.start - b.first.start)[0];
  const rejected = options.find((j) => j.first.start > last.first.start && j.first.start >= time);
  return { last, next, rejected, wait: last.first.start - time };
}
