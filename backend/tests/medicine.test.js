const test = require('node:test');
const assert = require('node:assert');
const { search } = require('../services/medicineService');
test('old tablet ceilings are shown as historical with no verdict', () => {
  const r = search('paracetamol 650 tablet', { packSize: 15, mrp: 40 });
  assert.equal(r.length, 1); assert.equal(r[0].superseded, true); assert.equal(r[0].packCheck, null);
});
test('never matches a different strength', () => assert.equal(search('paracetamol 500').length, 0));
test('different strengths stay separate rows', () => { const r = search('lorazepam'); assert.equal(r.length, 2); assert.notEqual(r[0].strength, r[1].strength); });
test('verdicts never say a price is fine', () => {
  const v = (mrp) => search('drug eluting stent', { packSize: 1, mrp })[0].packCheck.verdict;
  assert.equal(v(39000), 'at_or_below_ceiling'); assert.equal(v(42000), 'cannot_tell_gst'); assert.equal(v(50000), 'above_with_max_gst');
});
