import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare } from '../src/load.js';
import { clock, plan } from '../src/route.js';

function sample(gap, walks = { x: { y: 45 } }) {
  return prepare({
    first: '2026-12-28',
    last: '2026-12-28',
    calendar: {},
    exceptions: [{ date: '20261228', service_id: 's', exception_type: '1' }],
    parents: { a: 'A', x: 'X', y: 'X', b: 'B' },
    walks,
    packed: [
      [
        'L3',
        's',
        [
          ['a', 86000, 86001],
          ['x', 86401, 86403],
        ],
      ],
      [
        'L1',
        's',
        [
          ['y', 86401 + gap, 86401 + gap],
          ['b', 86700, 86705],
        ],
      ],
    ],
  });
}
const search = (feed, buffer = 0) => plan(feed, 'A', 'B', '2026-12-28', 1400, buffer);

test('one second can decide a platform change across midnight', () => {
  assert.equal(search(sample(44)), null);
  const exact = search(sample(45));
  assert.equal(exact.next.transfers[0].margin, 0);
  assert.equal(clock(exact.last.first.start), '23:53:21');
  assert.equal(clock(exact.last.end), '00:05');
  assert.equal(search(sample(104), 1), null);
  assert.ok(search(sample(105), 1).next);
});
test('a shared parent never implies a transfer and edges are directional', () => {
  assert.equal(search(sample(90, {})), null);
  assert.equal(search(sample(90, { y: { x: 45 } })), null);
  assert.ok(plan(sample(44), 'X', 'B', '2026-12-28', 1400, 0).next);
  assert.equal(plan(sample(45), 'A', 'B', '2026-12-29', 1400, 0), null);
});

test('mixed itinerary needs both modes and uses the dated evening window', () => {
  const feed = prepare({
    first: '2027-01-01',
    last: '2027-01-02',
    calendar: {},
    exceptions: [],
    parents: { a: 'A', b: 'B', x: 'X', y: 'Y' },
    walks: { x: { y: 300 } },
    estimated: { x: { y: true } },
    modes: { 46: 'bus', R1: 'rail' },
    packed: [
      [
        '46',
        'prior',
        [
          ['a', 82800, 82800],
          ['x', 86280, 86280],
        ],
        ['20270101'],
        'Harbour',
      ],
      [
        'R1',
        'tomorrow',
        [
          ['y', 86580, 86580],
          ['b', 88200, 88200],
        ],
        ['20270101'],
        'Mataró',
      ],
    ],
  });
  const route = (day, modes) => plan(feed, 'A', 'B', day, 1350, 0, modes);
  const result = route('2027-01-01', ['bus', 'rail']);
  assert.equal(plan(feed, 'A', 'B', '2027-01-01', 1350, 0, null, false), null);
  assert.equal(result.last.first.headsign, 'Harbour');
  assert.equal(result.last.transfers[0].estimated, true);
  assert.equal(result.last.transfers[0].from, 'X');
  assert.equal(result.last.transfers[0].id, 'Y');
  assert.equal(result.last.transfers[0].margin, 0);
  assert.equal(route('2027-01-01', ['rail']), null);
  assert.equal(route('2027-01-02', ['bus', 'rail']), null);
});

test('recovery cannot teleport across platforms, use a disabled mode or board too early', () => {
  const feed = sample(45);
  feed.modes = { L3: 'metro', L1: 'metro', B: 'bus' };
  for (const [platform, departure, line] of [
    ['x', 86510, 'L1'],
    ['y', 86525, 'B'],
    ['y', 86505, 'L1'],
    ['y', 86580, 'L1'],
  ]) {
    feed.trips.push({
      line,
      service: 's',
      calls: [
        { id: 'X', platform, arrival: departure, departure },
        { id: 'B', platform: 'b', arrival: departure + 300, departure: departure + 300 },
      ],
    });
  }
  const result = plan(feed, 'A', 'B', '2026-12-28', 1400, 0, ['metro']);
  assert.equal(result.next.legs[1].entry, 'y');
  assert.equal(result.recover(result.next, 0).first.start, 86580 / 60);
  assert.equal(result.recover(result.next, 0, 3), undefined);
});
