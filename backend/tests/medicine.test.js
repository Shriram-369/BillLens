const test = require('node:test');
const assert = require('node:assert');
const { search } = require('../services/medicineService');
test('finds the exact strength', () => { const r = search('paracetamol 650 tablet'); assert.equal(r.length, 1); assert.equal(r[0].ceilingPerUnit, 1.78); });
test('never matches a different strength', () => assert.equal(search('paracetamol 500').length, 0));
test('different strengths stay separate rows', () => { const r = search('lorazepam'); assert.equal(r.length, 2); assert.notEqual(r[0].strength, r[1].strength); });
test('pack check verdicts', () => {
  assert.equal(search('paracetamol 650', { packSize: 15, mrp: 40 })[0].packCheck.verdict, 'above_ceiling');
  assert.equal(search('paracetamol 650', { packSize: 15, mrp: 28 })[0].packCheck.verdict, 'within_allowance');
  assert.equal(search('paracetamol 650', { packSize: 15, mrp: 20 })[0].packCheck.verdict, 'within_ceiling');
});
