const test = require('node:test');
const assert = require('node:assert');
const { discover, suggestSmart, getProfile, getCoverage, parseKey } = require('../services/discoveryService');
const { identifyMedicinePackage } = require('../services/visionService');
const { setTransport } = require('../services/geminiClient');

test('discovery returns featured illustrative examples when query is empty', async () => {
  const out = await discover({ q: '' });
  assert.ok(out.examples.length >= 3);
  assert.equal(out.results.length, 0);
  assert.equal(out.coverage.janAushadhiCount, 2453);
  assert.equal(out.coverage.nppaCeilingsCount, 935);
});

test('smart discovery supports brand, generic, chemical name, alias, partial and typo queries', async () => {
  const byBrand = await discover({ q: 'Dolo' });
  assert.ok(byBrand.results.some((r) => r.key === 'paracetamol:650mg|tablet||'));

  const byAlias = await discover({ q: 'PCM' });
  assert.ok(byAlias.results.some((r) => r.genericName.toLowerCase().includes('paracetamol')));

  const byChem = await discover({ q: 'N-(4-hydroxyphenyl)acetamide' });
  assert.ok(byChem.results.some((r) => r.genericName.toLowerCase().includes('paracetamol')));

  const byPartial = await discover({ q: 'Parace' });
  assert.ok(byPartial.results.length > 0);

  const byTypo = await discover({ q: 'Paracetmol' });
  assert.equal(byTypo.correctedTo, 'paracetamol');
  assert.ok(byTypo.results.some((r) => r.genericName.toLowerCase().includes('paracetamol')));

  const byCombo = await discover({ q: 'Amoxyclav' });
  assert.ok(byCombo.results.some((r) => r.key.includes('amoxicillin') && r.key.includes('clavulanic acid')));
});

test('discovery applies dosage form and strength filters accurately', async () => {
  const out = await discover({ q: 'paracetamol', form: 'tablet', strength: '650mg' });
  assert.ok(out.results.length > 0);
  for (const r of out.results) {
    assert.equal(r.dosageForm, 'tablet');
    assert.ok(r.ingredients.some((i) => i.strength === '650' && i.unit === 'mg'));
  }
});

test('smart autocomplete returns typed suggestions including aliases and chemical names', async () => {
  const aliasSug = await suggestSmart('pcm');
  assert.ok(aliasSug.some((s) => s.type === 'alias' || s.label.toLowerCase().includes('paracetamol')));

  const chemSug = await suggestSmart('hydroxyphenyl');
  assert.ok(chemSug.some((s) => s.type === 'chemical'));
});

test('unified medicine profile separates pricing, uses CDSCO-first regulatory status, and blocks auto-substitution', async () => {
  const profile = await getProfile({
    key: 'paracetamol:650mg|tablet||',
    paid: 60,
    packQty: 15,
    pin: '411001',
  });
  assert.ok(profile);
  assert.equal(profile.identity.genericName, 'Paracetamol');
  assert.equal(profile.identity.chemicalName, 'N-(4-hydroxyphenyl)acetamide');
  assert.equal(profile.composition.ingredients[0].strength, '650');
  assert.equal(profile.composition.ingredients[0].unit, 'mg');
  assert.equal(profile.medicalInfo.hasMedicalInfo, true);
  assert.ok(profile.medicalInfo.uses.length > 0);
  assert.ok(profile.medicalInfo.warnings.length > 0);
  assert.ok(profile.composition.availableFormulations.length > 1);

  // Regulatory info prioritizes CDSCO and never uses a simple unverified Yes/No approval flag.
  const cdsco = profile.regulatory.records.find((r) => r.regulator === 'CDSCO');
  const fda = profile.regulatory.records.find((r) => r.regulator === 'FDA');
  assert.ok(cdsco);
  assert.equal(cdsco.jurisdiction, 'India');
  assert.equal(cdsco.status, 'Approval information unavailable');
  assert.equal(cdsco.verificationStatus, 'not_found');
  assert.ok(fda);
  assert.equal(fda.jurisdiction, 'USA');

  // Price summary separates sources and keeps compareService results intact.
  assert.ok(profile.priceSummary.janAushadhi);
  assert.ok(profile.priceSummary.governmentCeiling);
  assert.equal(profile.priceIntelligence.payingMore.possibleSavingPerPack, 44.53);
  assert.equal(profile.substitution.approved, false);
  assert.ok(profile.dataSources.length >= 4);
});

test('narrow therapeutic index flag is surfaced on levothyroxine profile', async () => {
  const profile = await getProfile({ key: 'levothyroxine:50mcg|tablet||' });
  assert.equal(profile.substitution.narrowTherapeuticIndex, true);
  assert.equal(profile.medicalInfo.hasMedicalInfo, true);
});

test('parseKey extracts structured ingredients, form, release and variant', () => {
  const p = parseKey('domperidone:30mg+pantoprazole:40mg|capsule|extended|');
  assert.equal(p.dosageForm, 'capsule');
  assert.equal(p.releaseType, 'extended');
  assert.equal(p.ingredients.length, 2);
});

test('coverage endpoint reports honest counts', async () => {
  const cov = await getCoverage();
  assert.equal(cov.janAushadhiCount, 2453);
  assert.equal(cov.nppaCeilingsCount, 935);
  assert.equal(cov.nppaRetailCount, 68);
  assert.ok(cov.curatedProfilesCount >= 20);
});

test('identifyMedicinePackage parses Gemini Vision output and builds a safe catalog search query', async () => {
  setTransport(async () => JSON.stringify({
    brandName: 'Dolo-650',
    genericName: 'Paracetamol',
    composition: 'Paracetamol 650 mg',
    ingredients: [{ name: 'Paracetamol', strength: '650', unit: 'mg' }],
    dosageForm: 'tablet',
    releaseType: 'standard',
    manufacturer: 'Micro Labs Ltd',
    packSize: '15 tablets',
    barcode: null,
    uncertain: false,
    confidence: 0.92,
    notes: null,
  }));
  try {
    const res = await identifyMedicinePackage(Buffer.from('fake-img'), 'image/jpeg');
    assert.equal(res.brandName, 'Dolo-650');
    assert.equal(res.searchQuery, 'Paracetamol 650 mg tablet');
    assert.equal(res.uncertain, false);
    assert.equal(res.confidence, 0.92);
  } finally {
    setTransport(null);
  }
});
