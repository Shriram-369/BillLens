const test = require('node:test');
const assert = require('node:assert');
const { locate } = require('../services/evidenceService');
const doc = { _id: 'd1', ocrLines: [{ text: 'Complete Blood Count 400', bbox: { x0: 1, y0: 2, x1: 3, y1: 4 } }, { text: 'Complete Blood Count 400', bbox: { x0: 1, y0: 9, x1: 3, y1: 11 } }, { text: 'Room Charge', bbox: { x0: 0, y0: 0, x1: 1, y1: 1 } }] };
test('locates both duplicate lines', () => assert.equal(locate([{ _id: 'f', itemName: 'Complete Blood Count' }], [doc])[0].matches.length, 2));
test('returns nothing when no line matches', () => assert.equal(locate([{ _id: 'f', itemName: 'MRI Brain' }], [doc])[0].matches.length, 0));
