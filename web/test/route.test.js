import test from 'node:test';
import assert from 'node:assert/strict';
import feed from '../src/timetable.json' with { type: 'json' };
import { plan, clock } from '../src/route.js';

const travel = (buffer = 0, date = '2026-11-12', time = 1410) =>
  plan(feed, 'PAR', 'MAR', date, time, buffer);

test('the last departure is inclusive, but one minute later is too late', () => {
  assert.equal(travel().wait, 10);
  assert.equal(travel(0, undefined, 1420).next.first.start, 1420);
  assert.equal(travel(0, undefined, 1421).next, undefined);
  assert.equal(clock(travel().last.second.end), '00:15');
});
test('transfer margin excludes walking and respects the selected buffer', () => {
  const { last } = travel(2);
  assert.equal(last.walk, 3);
  assert.equal(last.margin, 2);
  assert.equal(last.first.start, 1420);
  assert.equal(travel(3).last.first.start, 1400);
  assert.equal(travel(3).rejected.margin, 2);
  assert.equal(travel(3).next, undefined);
});
test('date exceptions take priority over a weekday', () => {
  assert.equal(travel(0, '2026-11-13').wait, 70);
  assert.equal(travel(0, '2026-12-31').wait, 70);
  assert.equal(travel(0, '2027-01-01').wait, 10);
  assert.equal(travel(0, '2028-01-01'), null);
});
test('direct trips ignore transfer buffer, earlier trains can arrive sooner', () => {
  const direct = plan(feed, 'CAT', 'PAR', '2026-11-12', 1380, 10);
  assert.equal(direct.last.second, undefined);
  assert.ok(direct.next.first.end < direct.last.first.end);
});
test('every station pair is covered in both directions', () => {
  for (const from of Object.keys(feed.stations))
    for (const to of Object.keys(feed.stations)) {
      if (from === to) continue;
      const { last } = plan(feed, from, to, '2026-11-12', 1320, 0);
      assert.equal(last.first.stops[0], from);
      assert.equal((last.second || last.first).stops.at(-1), to);
    }
});
