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
  assert.equal(clock(travel().last.end), '00:15');
});
test('transfer margin excludes walking and respects the selected buffer', () => {
  const { last } = travel(2);
  assert.equal(last.transfers[0].walk, 3);
  assert.equal(last.transfers[0].margin, 2);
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
  assert.equal(direct.last.transfers.length, 0);
  assert.ok(direct.next.first.end < direct.last.first.end);
});
test('every station pair is covered in both directions', () => {
  for (const from of Object.keys(feed.stations))
    for (const to of Object.keys(feed.stations)) {
      if (from === to) continue;
      const { last } = plan(feed, from, to, '2026-11-12', 1320, 0);
      assert.equal(last.first.stops[0], from);
      assert.equal(last.legs.at(-1).stops.at(-1), to);
    }
});

test('two changes with different walking times and midnight rollover', () => {
  const journey = plan(feed, 'PAR', 'CIU', '2026-11-12', 1410, 2).last;
  assert.deepEqual(
    journey.legs.map((l) => l.line),
    ['L3', 'L1', 'L4'],
  );
  assert.deepEqual(
    journey.transfers.map((t) => t.walk),
    [3, 4],
  );
  assert.equal(journey.end, 1465);
  assert.equal(plan(feed, 'PAR', 'CIU', '2026-11-12', 1410, 3).last.first.start, 1380);
});

// Independent exhaustive oracle for the small demo. No round labels or pruning.
test('last and earliest agree with exhaustive boarding for the entire network', () => {
  const stops = Object.keys(feed.stations);
  for (const [date, buffer, late] of [
    ['2026-11-12', 0, false],
    ['2026-11-13', 3, true],
    ['2027-01-01', 10, false],
  ]) {
    const trips = feed.trips.filter((t) => late || t.service === 'BASE');
    for (const origin of stops) {
      const last = {},
        earliest = {};
      function visit(id, ready, depth, start) {
        for (const { calls } of trips) {
          const index = calls.findIndex((c) => c.id === id && c.departure >= ready);
          if (index < 0) continue;
          const departure = start ?? calls[index].departure;
          for (const stop of calls.slice(index + 1)) {
            last[stop.id] = Math.max(last[stop.id] ?? 0, departure);
            if (departure >= 1410)
              earliest[stop.id] = Math.min(earliest[stop.id] ?? Infinity, stop.arrival);
            if (depth < 3 && feed.walks[stop.id] != null)
              visit(stop.id, stop.arrival + feed.walks[stop.id] + buffer, depth + 1, departure);
          }
        }
      }
      visit(origin, 0, 1);
      for (const to of stops.filter((id) => id !== origin)) {
        const result = plan(feed, origin, to, date, 1410, buffer);
        assert.equal(result?.last.first.start, last[to], origin + to);
        assert.equal(result?.next?.end, earliest[to], origin + to);
      }
    }
  }
});

test('extra margin applies to every change and cannot require leaving in the past', () => {
  const result = plan(feed, 'PAR', 'CIU', '2026-11-12', 1340, 1);
  assert.ok(result.safer.first.start < result.last.first.start);
  assert.ok(result.safer.transfers.every((change) => change.margin >= 6));
  assert.equal(travel().safer, undefined);
  assert.equal(travel(0, undefined, 1400).safer.first.start, 1400);
});

test('missing an early connection still permits a later train but missing the last does not', () => {
  const result = travel(0, undefined, 1370);
  const rescue = result.recover(result.next, 0);
  assert.ok(rescue.first.start > result.next.transfers[0].departure);
  assert.equal(rescue.first.stops[0], 'CAT');
  assert.equal(rescue.first.stops.at(-1), 'MAR');
  assert.equal(result.recover(result.last, 0), undefined);
  assert.throws(() => result.recover(result.next, 0, 0), RangeError);
});
