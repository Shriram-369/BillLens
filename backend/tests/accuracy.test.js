const test = require('node:test');
const assert = require('node:assert/strict');
const { keyFor } = require('../services/billPrices');
const { analyzeReferencePrices: prices } = require('../services/referenceService');
const { reconcile } = require('../services/reconciliation');
const { supports } = require('../services/supportMatch');
const { match } = require('../services/cghsService');
const { records } = require('../services/usProducts');
const { packageText } = require('../services/packageText');
const { extractStructuredDischargeSummary } = require('../services/extractionService');
const row = {
  category: 'medicine',
  itemName: 'Paracetamol 650mg Tablet',
  priceUnits: 10,
  unitPrice: 6,
  quantity: 10,
  totalPrice: 60,
};
test('No NPPA alert before the order date or without a confirmed unit count', () => {
  for (const date of ['2026-03-31', '2026-04-31', '2026-04-010', null, '01/04/2999'])
    assert.ok(!prices([row], date).some((f) => f.findingType === 'reference_price_deviation'));
  assert.ok(
    !prices([{ ...row, priceUnits: null }], '2026-04-02').some(
      (f) => f.findingType === 'reference_price_deviation',
    ),
  );
});
test('A generic transcription cannot override printed strength, release, ingredients or dosage form', () => {
  for (const itemName of [
    'Dolo 500mg',
    'Paracetamol 650mg SR Tablet',
    'Paracetamol capsule',
    'Ibuprofen 400mg Tablet',
    'Paracetamol syrup',
    'Paracetamol 650mg + Caffeine 50mg Tablet',
  ]) {
    assert.equal(keyFor({ itemName, priceComposition: row.itemName }), null, itemName);
  }
});
test('Demo survey examples stay out of real consumable checks', () => {
  const pack = {
    category: 'consumable',
    itemName: 'IV Cannula 20G',
    quantity: 1,
    unitPrice: 899,
    totalPrice: 899,
  };
  assert.ok(!prices([pack], '2026-11-22').some((f) => f.findingType === 'consumable_markup'));
  assert.ok(prices([{ ...pack, packMrp: 99 }], '2026-11-22').some((f) => f.priceDifference === 800));
  assert.equal(prices([{ ...pack, packMrp: 900 }], '2026-11-22').length, 0);
});
test('CGHS page links and codes match distinct procedures', () => {
  const m = match('MRI brain plain');
  assert.equal(m.code, 'RI089');
  assert.equal(m.pages.length, 3);
  assert.ok(m.high > m.low);
  assert.equal(match('CGHS RI089').high, m.high);
  assert.notEqual(match('MRI Brain with contrast').code, m.code);
  assert.equal(match('MRI Brain plain + angiography')?.code, undefined);
});
test('Supporting notes distinguish negation, strength and contrast', () => {
  assert.equal(supports(row, 'Paracetamol 500 mg tablet'), false);
  assert.equal(supports(row, 'Paracetamol 650 mg tablet not given'), false);
  assert.equal(supports({ itemName: 'MRI Brain plain' }, 'MRI Brain with contrast'), false);
  assert.equal(supports({ itemName: 'CBC' }, 'Complete blood count'), true);
});
test('Unknown totals stay unknown and included taxes are not added twice', () => {
  assert.equal(reconcile({ totalAmount: 100 }, [{ totalPrice: null }]).delta, null);
  assert.equal(reconcile({}, [row]).balanced, null);
  assert.equal(reconcile({ totalAmount: 60, adjustments: { tax: 10 } }, [row]).expected, 60);
  assert.equal(reconcile({ totalAmount: 0.3 }, [{ totalPrice: 0.1 }, { totalPrice: 0.2 }]).delta, 0);
});
test('Drugs@FDA rows carry application identifiers and exclude different release forms', () => {
  const r = records('ibuprofen:400mg|tablet||');
  assert.ok(r.count > 0 && r.examples.every((x) => x.dose === '400MG' && x.number && x.form === 'TABLET'));
  assert.equal(records('ibuprofen:400mg|tablet|extended|').count, 0);
});
test('Local photo reading suggests editable text, never a confirmed medicine', () => {
  const result = packageText({
    text: 'Batch 23456\nMRP 20\nParacetamol 500mg tablet\nExp 10/27',
    confidence: 0.84,
  });
  assert.equal(result.searchQuery, 'Paracetamol 500mg tablet');
  assert.equal(result.uncertain, true);
  assert.equal(packageText({ text: 'MRP 12.45' }), null);
});
test('Inline diagnoses, tests and prescriptions stay in their sections', async () => {
  const x = (
    await extractStructuredDischargeSummary(
      'Diagnosis: Fever\nInvestigations: CBC\nMedicines prescribed:\n- Paracetamol 500mg Tablet\nAdvice: routine follow-up',
    )
  ).data;
  assert.deepEqual(x.tests, ['CBC']);
  assert.deepEqual(x.medicines, ['Paracetamol 500mg Tablet']);
  assert.deepEqual(x.diagnoses, ['Fever']);
});
