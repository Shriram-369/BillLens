const test = require('node:test');
const assert = require('node:assert');
const { analyzeReferencePrices } = require('../services/referenceService');
const run = (itemName, unitPrice) => analyzeReferencePrices([{ itemName, category: 'medicine', quantity: 10, unitPrice, totalPrice: unitPrice * 10 }]);
test('flags a price above the reported ceiling for the same strength', () => {
  const f = run('Paracetamol 650mg Tablet', 6);
  assert.equal(f.length, 1);
  assert.match(f[0].findingCategoryLabel, /NPPA/);
  assert.ok(f[0].confidence <= 0.5);
});
test('does not compare a different strength', () => assert.ok(!run('Paracetamol 500mg Tablet', 15).some((x) => /NPPA/.test(x.referenceSource || ''))));
test('does not flag a price within the allowance', () => assert.equal(run('Paracetamol 650mg Tablet', 1.9).length, 0));
test('stent: matches a named type and flags a price above the ceiling', () => {
  const f = analyzeReferencePrices([{ itemName: 'Drug Eluting Stent', category: 'consumable', quantity: 1, unitPrice: 45000, totalPrice: 45000 }]);
  assert.equal(f.length, 1);
  assert.match(f[0].findingCategoryLabel, /NPPA/);
});
test('stent: no comparison when the type is not stated', () => assert.ok(!analyzeReferencePrices([{ itemName: 'Coronary Stent', category: 'consumable', quantity: 1, unitPrice: 90000, totalPrice: 90000 }]).some((x) => /NPPA/.test(x.findingCategoryLabel || ''))));
test('stent: price within the allowance is not flagged', () => assert.equal(analyzeReferencePrices([{ itemName: 'Bare Metal Stent', category: 'consumable', quantity: 1, unitPrice: 11000, totalPrice: 11000 }]).filter((x) => /NPPA/.test(x.findingCategoryLabel || '')).length, 0));
