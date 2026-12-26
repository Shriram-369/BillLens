const test = require('node:test');
const assert = require('node:assert');
const c = require('../services/composition');
const { parseProduct } = require('../services/medicineParse');
const ds = require('../services/datasets');
const { compare, identify } = require('../services/compareService');
const { lineCheck, itemReasons, medicineReasons, blocking } = require('../services/validation');
const { attachSources } = require('../services/evidence');

const key = (s) => c.parseGeneric(s)?.key;
test('same medicine written differently matches', () => {
  assert.equal(key('Paracetamol Tablets IP 650 mg'), key('paracetamol 650mg tablet'));
  assert.equal(key('Metformin Hydrochloride 0.5g Tablet'), key('metformin 500mg tablet'));
  assert.equal(key('Amoxycillin 500mg and Potassium Clavulanate 125mg Tablets'), key('clavulanic acid 125mg + amoxicillin 500mg tablet'));
});
test('strength, form, release, variant and salt differences never match', () => {
  const base = key('metformin 500mg tablet');
  for (const other of ['metformin 850mg tablet', 'metformin 500mg capsule', 'metformin 500mg SR tablet', 'metformin 500mg dispersible tablet', 'metformin 500mg + glimepiride 1mg tablet']) assert.notEqual(key(other), base, other);
  assert.notEqual(key('metoprolol succinate 50mg tablet'), key('metoprolol tartrate 50mg tablet'));
  assert.notEqual(key('diclofenac sodium 50mg tablet'), key('diclofenac potassium 50mg tablet'));
  assert.notEqual(key('amlodipine 5mg tablet'), key('s-amlodipine 5mg tablet'));
});
test('anything not fully understood has no key', () => {
  for (const s of ['paracetamol tablet', 'Vitamin B-Complex Tablets', 'paracetamol 650mg', 'calcium 500mg and vitamin d3 250 tablet']) assert.equal(key(s) || null, null, s);
});
test('brand rows use the full composition when the dataset has it', () => {
  const p = parseProduct({ name: 'X Tablet', price: '10', disc: 'FALSE', mfr: 'M', pack: 'strip of 10 tablets', c1: 'A (1mg)', c2: 'B (2mg)', salts: 'A (1mg) + B (2mg) + C (3mg)' });
  assert.equal(p.comps.length, 3);
  assert.equal(parseProduct({ name: 'Glyco SR Tablet', price: '10', disc: 'FALSE', mfr: 'M', pack: 'strip of 10 tablets', c1: 'Metformin (500mg)', c2: '' }).cmpKey, 'metformin:500mg|tablet|extended|');
});
test('datasets load', () => {
  assert.equal(ds.janAushadhi().length, 2453);
  assert.equal(ds.retailPrices().length, 68);
  assert.ok(ds.nearbyKendras('411001').kendras.length > 0);
  assert.equal(ds.nearbyKendras('999999').kendras.length, 0);
});
test('comparison answers the three questions and approves nothing', async () => {
  const r = await compare({ key: key('paracetamol 650mg tablet'), paid: 60, packQty: 15, pin: '411001' });
  assert.equal(r.janAushadhi.items[0].perUnit, 1.0313);
  assert.equal(r.government.ceilings[0].price, 2.05);
  assert.equal(r.payingMore.vsCeiling, 'above_with_max_gst');
  assert.equal(r.payingMore.possibleSavingPerPack, 44.53);
  assert.ok(r.nearby.kendras.length);
  assert.equal(r.substitution.approved, false);
});
test('typed names are identified without a database', async () => {
  assert.equal((await identify('paracetamol 650 mg tablet'))[0].key, 'paracetamol:650mg|tablet||');
});
test('narrow-index medicines are marked', () => assert.ok(c.isNarrowIndex(key('levothyroxine 50mcg tablet'))));

test('quantity x unit price is checked against the line total', () => {
  assert.equal(lineCheck({ quantity: 3, unitPrice: 10.5, totalPrice: 31.5 }).status, 'ok');
  assert.equal(lineCheck({ quantity: 3, unitPrice: 10, totalPrice: 45 }).status, 'mismatch');
  assert.equal(lineCheck({ quantity: null, unitPrice: 10, totalPrice: 45 }).status, 'incomplete');
});
test('uncertain and handwritten readings need confirmation', () => {
  assert.ok(itemReasons({ itemName: 'Amlo', category: 'medicine', quantity: 1, unitPrice: 1, totalPrice: 1, extracted: { handwritten: true } }).length);
  assert.ok(medicineReasons({ name: 'Amlodipine', strength: '5mg' }).length, 'even a clear AI reading needs confirmation');
  assert.equal(blocking([], [{ name: 'A', confirmed: false }]).length, 1);
  assert.equal(blocking([{ itemName: 'A', totalPrice: null, confirmed: true, needsReview: true }]).length, 1);
});
test('every finding keeps its document and page', () => {
  const items = [{ itemName: 'CBC', sourceDocumentId: 'd1', pageNumber: 3, sourceText: 'CBC 400' }];
  const [f, g] = attachSources([{ itemName: 'CBC' }, { itemName: 'Overall Bill Grand Total' }], items, [{ _id: 'd1', originalName: 'bill.pdf' }]);
  assert.deepEqual(f.sources[0], { documentId: 'd1', documentName: 'bill.pdf', page: 3, text: 'CBC 400' });
  assert.equal(g.sources[0].page, 3);
});
test('release type printed only on the pack label is not lost', () => {
  const k = (name, pack) => parseProduct({ name, price: '10', disc: 'FALSE', mfr: 'M', pack, c1: 'Metformin (500mg)', c2: '' }).cmpKey;
  const plain = k('Abc 500 Tablet', 'strip of 10 tablets');
  for (const [n, p] of [['Abc Plus Tablet', 'strip of 10 tablet er'], ['Abc 500 Tablet', 'strip of 10 Tablet DR'], ['Abc 500XL Tablet', 'strip of 10 tablets'], ['Abc-GSR Tablet', 'strip of 10 tablets'], ['Abccontin Tablet', 'strip of 10 tablets'], ['Abc LB Tablet', 'strip of 10 tablets']]) assert.notEqual(k(n, p), plain, `${n} / ${p}`);
});
test('GST allowance is 5% now and 12% for bills dated before 22 Sept 2025', () => {
  const { maxGstPct } = require('../services/gst');
  for (const d of ['2026-12-01', '22/09/2025', '22-Sep-2025', 'unreadable', null]) assert.equal(maxGstPct(d), 5, String(d));
  for (const d of ['2025-09-21', '21/09/2025', '5 Aug 2025', '12.03.24']) assert.equal(maxGstPct(d), 12, d);
});
test('a price 7% over the ceiling is above it even with GST', async () => {
  const r = await compare({ key: key('paracetamol 650mg tablet'), paid: 2.05 * 1.07 * 100, packQty: 100 });
  assert.equal(r.payingMore.vsCeiling, 'above_with_max_gst');
});
test('old prices expire and undated ones never count', () => {
  const f = require('../services/freshness');
  const now = Date.UTC(2026, 11, 26), ago = (d) => new Date(now - d * 86400000);
  assert.deepEqual([0, 30, 31, 90, 91].map((d) => f.of('quote', ago(d), now).status), ['current', 'current', 'ageing', 'ageing', 'expired']);
  assert.equal(f.of('quote', null, now).usableForSavings, false);
  assert.equal(f.of('quote', ago(-10), now).usableForSavings, false);
  assert.equal(f.ofCeiling('01.04.2026', now).status, 'current');
  assert.equal(f.ofCeiling('01.04.2026', Date.UTC(2027, 3, 1)).status, 'expired');
});
test('short-form names are matched only when nothing is left to guess', () => {
  assert.equal(c.parseGeneric('Telmisartan + Indapamide Tablet (40/1.5 Mg)').key, 'indapamide:1.5mg+telmisartan:40mg|tablet||');
  assert.equal(c.parseGeneric('Calcium 500mg and Vitamin D3 250IU Tablets IP').key, 'calcium:500mg+cholecalciferol:250iu|tablet||');
  assert.equal(c.parseGeneric('Metoprolol + Chlorthalidone Tablet (25/6.25 Mg)'), null);
  assert.equal(c.parseGeneric('A + B Tablet (5 Mg)'), null);
  assert.notEqual(c.parseGeneric('S(-)Amlodipine Tablets IP 2.5 mg').key, c.parseGeneric('Amlodipine Tablets IP 2.5 mg').key);
});
test('a pharmacy feed row needs a real past date', () => {
  const { feedRow } = require('../services/feed');
  const r = { composition: 'Paracetamol 650mg Tablet', product: 'P', pharmacy: 'S', channel: 'local', pin: '411001', pack_qty: '15', price: '20', in_stock: 'yes', as_of: '2026-12-20' };
  const now = Date.UTC(2026, 11, 26);
  assert.equal(feedRow(r, 'S', now).set.price, 20);
  for (const bad of [{ as_of: '' }, { as_of: '2027-01-05' }, { price: '0' }, { pack_qty: '1.5' }, { composition: 'something' }]) assert.ok(feedRow({ ...r, ...bad }, 'S', now).error, JSON.stringify(bad));
});
