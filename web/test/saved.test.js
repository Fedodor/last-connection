import test from 'node:test';
import assert from 'node:assert/strict';
import { restore } from '../src/saved.js';
test('discard stale, duplicate and invalid favorites but keep reverse journeys', () => {
  const data = [
    ['a'],
    ['a', 'b'],
    ['b', 'a'],
    ['a'],
    ['a', 'a'],
    ['missing'],
    null,
    {},
    [],
    ['toString'],
    ['a', 'b', 'a'],
  ];
  assert.deepEqual(restore(JSON.stringify(data), { a: 'A', b: 'B' }), data.slice(0, 3));
  assert.deepEqual(restore('{', {}), []);
  assert.deepEqual(restore('null', {}), []);
});
