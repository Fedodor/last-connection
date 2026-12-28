import test from 'node:test';
import assert from 'node:assert/strict';
import { closestStop, features, metres, nearby } from '../src/geo.js';
const coords = { a: [2, 41], b: [2.01, 41], c: [2.02, 41], d: [2.04, 41] };
test('distance uses longitude first and accounts for latitude', () => {
  assert.equal(metres(coords.a, coords.a), 0);
  assert.equal(metres(coords.a, coords.b), 839);
  assert.equal(metres(coords.a, [2, 41.01]), 1112);
});
test('nearby respects prefiltered candidates, 3 km radius and original sort order', () => {
  const stops = ['c', 'd', 'b'].map((id) => ({ id }));
  assert.deepEqual(nearby(stops, coords, coords.a), [
    { id: 'b', distance: 839 },
    { id: 'c', distance: 1678 },
  ]);
  assert.deepEqual(stops, [{ id: 'c' }, { id: 'd' }, { id: 'b' }]);
  assert.deepEqual(nearby(stops, coords, [0, 0]), []);
});
test('draw walking links only between separate stops and keep line colors', () => {
  const feed = { coords, stations: { a: 'A', b: 'B', c: 'C', d: 'D' }, lines: { L: '#ffffff' } };
  const legs = [
    ['a', 'b'],
    ['c', 'd'],
    ['d', 'a'],
  ].map((stops) => ({ line: 'L', stops }));
  const data = features(feed, legs).features;
  assert.deepEqual(
    data.filter((f) => f.properties.walk).map((f) => f.geometry.coordinates),
    [[coords.b, coords.c]],
  );
  assert.equal(data.filter((f) => f.properties.color === '#ffffff').length, 3);
  assert.equal(data.filter((f) => f.geometry.type === 'Point').length, 4);
  assert.deepEqual(
    data.filter((f) => f.geometry.type === 'Point').map((f) => f.properties.id),
    ['a', 'b', 'c', 'd'],
  );
  assert.deepEqual(features(feed, []).features, []);
});
test('clip a reversed shape between stops and fall back only beyond coverage', () => {
  const bend = [2.015, 41.001];
  const feed = {
    coords,
    stations: {},
    lines: { R: 'red' },
    shapes: { s: [[2, 41], [2.012, 41], bend, [2.018, 41], [2.021, 41]] },
  };
  const paths = features(feed, [{ line: 'R', shape: 's', stops: ['d', 'c', 'b'] }]).features;
  assert.equal(paths[0].properties.approximate, true);
  assert.equal(paths[1].properties.approximate, false);
  assert.deepEqual(paths[1].geometry.coordinates, [
    coords.c,
    [2.018, 41],
    bend,
    [2.012, 41],
    coords.b,
  ]);
});
test('reject extreme detours through distant branches', () => {
  const feed = { coords, stations: {}, lines: {}, shapes: { s: [coords.a, [2, 42], coords.b] } };
  const data = features(feed, [{ shape: 's', stops: ['a', 'b'] }]);
  assert.equal(data.features[0].properties.approximate, true);
});

test('taps choose the closest stop within 16 screen pixels', () => {
  const hits = [14, 2].map((x) => ({
    geometry: { coordinates: [x, 0] },
    properties: { id: String(x) },
  }));
  const pick = (x, y) => closestStop(hits, { x, y }, ([x, y]) => ({ x, y }));
  assert.equal(pick(4, 0), '2');
  assert.equal(pick(13, 1), '14');
  assert.equal(pick(2, 16), '2');
  assert.equal(pick(3, 16), null);
});
