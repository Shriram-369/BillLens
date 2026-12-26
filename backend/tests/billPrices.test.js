const test = require('node:test');
const assert = require('node:assert/strict');
const { estimate, available, primaryRows, keyFor } = require('../services/billPrices');
const { discover } = require('../services/discoveryService');
test('Whole pack costs can reverse a per-unit saving', () => {
  const r = estimate(12, 11, 10, 10);
  assert.equal(r.packs, 2);
  assert.equal(r.difference, -8);
  assert.equal(r.proratedDifference, 1);
});
test('Exclude estimates and extra receipts when auditing the final bill', () => {
  const bill = { sourceDocumentId: 'a', sourceDocumentType: 'hospital_bill' };
  assert.deepEqual(
    primaryRows({ primaryDocumentId: 'a' }, [
      bill,
      { ...bill, sourceDocumentId: 'b' },
      { sourceDocumentType: 'medical_estimate' },
    ]),
    [bill],
  );
});
test('Latest local stock wins and quotes expire at seven days', () => {
  const now = Date.now(),
    q = { asOf: new Date(now - 5000), channel: 'local', pin: '411001', packQty: 10, price: 5, inStock: true };
  assert.equal(available([q], q.pin, now).length, 1);
  for (const change of [
    { inStock: false },
    { inStock: null },
    { asOf: new Date(now - 7 * 86400000 - 1) },
    { pin: '110001' },
    { asOf: new Date(now + 1) },
  ]) {
    assert.equal(available([{ ...q, ...change }], q.pin, now).length, 0);
  }
  assert.equal(available([q, { ...q, asOf: new Date(now), inStock: false }], q.pin, now).length, 0);
});
test('Strength, formulation, and unknown medicines stay distinct', async () => {
  assert.notEqual(
    keyFor({ itemName: 'Metformin 500mg Tablet' }),
    keyFor({ itemName: 'Metformin 500mg XR Tablet' }),
  );
  assert.equal((await discover({ q: 'zzzzzzzz 500mg tablet' })).results.length, 0);
  const hits = (await discover({ q: 'levothyroxine 50mcg' })).results;
  assert.ok(hits.length);
  assert.ok(hits.every((i) => !i.key.includes('0.15mg')));
});
