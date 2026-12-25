const test = require('node:test');
const assert = require('node:assert');
const { applyAlias, lev } = require('../services/medicineService');
const { parseProduct } = require('../services/medicineParse');
test('shorthand names expand', () => { assert.equal(applyAlias('PCM 650'), 'paracetamol 650'); assert.equal(applyAlias('vit c 500'), 'ascorbic acid 500'); });
test('edit distance catches common typos', () => { assert.ok(lev('paracetmol', 'paracetamol', 2) <= 1); assert.ok(lev('amoxcillin', 'amoxicillin', 2) <= 1); assert.ok(lev('crocin', 'dolo', 2) > 2); });
test('products are tokenised by brand, salt and strength', () => {
  const p = parseProduct({ name: 'Dolo 650 Tablet', price: '30', disc: 'FALSE', mfr: 'M', pack: 'strip of 15 tablets', c1: 'Paracetamol (650mg)', c2: '' });
  ['dolo', '650', 'tablet', 'paracetamol', '650mg'].forEach((t) => assert.ok(p.tokens.includes(t), t));
});
