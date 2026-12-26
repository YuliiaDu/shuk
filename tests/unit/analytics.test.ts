import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatRate, rate } from '../../src/lib/metrics.ts';

test('reports unavailable when the denominator is zero', () => {
  const empty = rate(0, 0);
  assert.equal(empty.value, null);
  assert.equal(formatRate(empty), 'Not enough data');
});

test('matches the documented funnel example', () => {
  assert.deepEqual(rate(2, 3), { value: 2 / 3, numerator: 2, denominator: 3 });
  assert.deepEqual(rate(1, 2), { value: 0.5, numerator: 1, denominator: 2 });
  assert.deepEqual(rate(2, 3).numerator, 2);
});
