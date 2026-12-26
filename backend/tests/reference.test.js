const test = require('node:test');
const assert = require('node:assert');
const { analyzeReferencePrices } = require('../services/referenceService');
const run = (itemName, unitPrice) =>
  analyzeReferencePrices(
    [{ itemName, category: 'medicine', quantity: 10, priceUnits: 10, unitPrice, totalPrice: unitPrice * 10 }],
    '2026-05-01',
  );
test('flags a price above the 2026 ceiling for the same strength', () => {
  const f = run('Paracetamol 650mg Tablet', 6);
  assert.equal(f.length, 1);
  assert.match(f[0].findingCategoryLabel, /NPPA/);
  assert.equal(f[0].referencePrice, 2.05);
});
test('uses the matching strength only', () =>
  run('Paracetamol 500mg Tablet', 15).forEach((f) => assert.notEqual(f.referencePrice, 2.05)));
test('stent: matches a named type and flags a price above the ceiling', () => {
  const f = analyzeReferencePrices(
    [
      {
        itemName: 'Drug Eluting Stent',
        category: 'consumable',
        quantity: 1,
        unitPrice: 45000,
        totalPrice: 45000,
      },
    ],
    '2026-05-01',
  );
  assert.equal(f.length, 1);
  assert.match(f[0].findingCategoryLabel, /NPPA/);
});
test('stent: no comparison when the type is not stated', () =>
  assert.ok(
    !analyzeReferencePrices([
      {
        itemName: 'Coronary Stent',
        category: 'consumable',
        quantity: 1,
        unitPrice: 90000,
        totalPrice: 90000,
      },
    ]).some((x) => /NPPA/.test(x.findingCategoryLabel || '')),
  ));
test('stent: price within the allowance is not flagged', () =>
  assert.equal(
    analyzeReferencePrices([
      {
        itemName: 'Bare Metal Stent',
        category: 'consumable',
        quantity: 1,
        unitPrice: 11000,
        totalPrice: 11000,
      },
    ]).filter((x) => /NPPA/.test(x.findingCategoryLabel || '')).length,
    0,
  ));
