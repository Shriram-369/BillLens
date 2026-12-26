import test from 'node:test';
import assert from 'node:assert/strict';
import { formatINR } from '../src/utils/formatters.js';
test('Missing data and zero price are different', () => {
  assert.equal(formatINR(null), '—');
  assert.equal(formatINR(0), '₹0');
  assert.equal(formatINR(123456.789), '₹1,23,456.79');
});
