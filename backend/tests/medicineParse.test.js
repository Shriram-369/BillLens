const test = require('node:test');
const assert = require('node:assert');
const { parseComposition, parsePack, parseProduct } = require('../services/medicineParse');
test('composition', () => assert.deepEqual(parseComposition('Amoxycillin  (500mg) '), { name: 'amoxicillin', strength: '500mg' }));
test('pack per unit', () => { assert.deepEqual(parsePack('strip of 10 tablets'), { qty: 10, kind: 'tablet' }); assert.deepEqual(parsePack('bottle of 100 ml Syrup'), { qty: 100, kind: 'ml' }); });
test('product price per unit', () => assert.equal(parseProduct({ name: 'X 650 Tablet', price: '30', disc: 'FALSE', mfr: 'M', pack: 'strip of 15 tablets', c1: 'Paracetamol (650mg)', c2: '' }).perUnit, 2));
