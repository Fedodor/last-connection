import test from 'node:test';
import assert from 'node:assert/strict';
import { evening, boardingPoints, spare, barcelona } from '../src/arrivals.js';

const point = {
  line: 'L3',
  headsign: 'Universitària',
  transfer: { arrival: 1439, departure: 1446, walk: 4 },
};
const arrival = [Date.parse('2026-12-28T23:00:30Z') / 1000, 'L3', 'Universitaria'];

test('compare across midnight with a walk and custom buffer in Barcelona', () => {
  assert.deepEqual(barcelona(arrival[0]), ['2026-12-29', '00:00:30']);
  assert.equal(spare(point, arrival, '2026-12-28', 1), 30);
  assert.equal(spare(point, arrival, '2026-12-28', 2), -30);
});
test('ignore other directions, distant times, wrong dates and boarding stops', () => {
  for (const row of [
    [arrival[0], 'L3', 'Other'],
    [arrival[0], 'L1', arrival[2]],
    [arrival[0] + 901, ...arrival.slice(1)],
  ])
    assert.equal(spare(point, row, '2026-12-28', 0), null);
  assert.equal(spare(point, arrival, '2026-12-29', 0), null);
  assert.equal(spare({ ...point, transfer: null }, arrival, '2026-12-28', 0), null);
});
test('use the directional bus code and the individual metro station, exclude rail', () => {
  const feed = {
    modes: { A: 'bus', B: 'metro', R: 'rail' },
    codes: { x: '45', y: '67' },
    stations: {},
  };
  const trip = {
    legs: [
      { line: 'A', entry: 'x', exit: 'y', stops: ['x', 'y'] },
      { line: 'B', entry: '1.234', exit: '1.235', stops: ['p', 'q'] },
      { line: 'R' },
    ],
    transfers: [{}, {}],
  };
  assert.deepEqual(
    boardingPoints(feed, trip).map((p) => p.code),
    ['45', '67', '234', '235'],
  );
});
test('Barcelona day rolls at 05:00 even on the autumn clock change', () => {
  assert.equal(evening(Date.parse('2026-10-25T03:59:00Z') / 1000), '2026-10-24');
  assert.equal(evening(Date.parse('2026-10-25T04:00:00Z') / 1000), '2026-10-25');
});
