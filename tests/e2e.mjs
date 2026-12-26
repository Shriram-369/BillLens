import assert from 'node:assert';
const API = 'http://localhost:5000/api';
const user = async () => {
  const r = await fetch(`${API}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `t${Math.random()}@example.com`, password: 'synthetic-password' }),
  });
  assert.equal(r.status, 201);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  return (p, o = {}) => fetch(API + p, { ...o, headers: { cookie, ...o.headers } });
};
// Extraction must be reviewed and saved before the audit will run.
const confirmAll = async (who, sid) => {
  const d = (await (await who(`/audits/${sid}/extracted-data`)).json()).data;
  const r = await who(`/audits/${sid}/extracted-data`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: d.items.map((i) => ({ ...i, confirmed: true })),
      medicines: d.session.medicines.map((m) => ({ ...m, confirmed: true })),
    }),
  });
  assert.equal(r.status, 200);
  return (await r.json()).data;
};
const a = await user(),
  b = await user();
assert.equal((await fetch(`${API}/audits`)).status, 401);
const { data } = await (await a('/audits/demo', { method: 'POST' })).json();
const id = data._id;
assert.equal((await a(`/audits/${id}/extract`, { method: 'POST' })).status, 200);
assert.equal(
  (await a(`/audits/${id}/analyze`, { method: 'POST' })).status,
  409,
  'unreviewed data is not audited',
);
await confirmAll(a, id);
const an = await (await a(`/audits/${id}/analyze`, { method: 'POST' })).json();
assert.ok(an.success);
assert.ok(
  an.data.findings.every((f) => f.sources.length && f.sources[0].page === 1 && f.sources[0].documentName),
  'every finding has a document and page',
);
const found = await (await a(`/audits/${id}/findings`)).json();

assert.ok(JSON.stringify(found).includes('duplicate_charge'));
assert.equal((await a(`/audits/${id}/report`)).headers.get('content-type'), 'application/pdf');
assert.equal((await b(`/audits/${id}`)).status, 404);
assert.equal((await b(`/audits/${id}/analyze`, { method: 'POST' })).status, 404);
assert.deepEqual((await (await b('/audits')).json()).data, []);
const fake = new FormData();
fake.append(
  'hospital_bill',
  new Blob([Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0, 0, 0])], { type: 'application/pdf' }),
  'x.pdf',
);
assert.equal((await a(`/audits/${id}/upload`, { method: 'POST', body: fake })).status, 415);
assert.equal((await a('/auth/logout', { method: 'POST' })).status, 200);
assert.equal((await a('/audits')).status, 401);
console.log('E2E passed');
{
  const A = await user(),
    B = await user();
  const id2 = (await (await A('/audits/demo', { method: 'POST' })).json()).data._id;
  const png = new FormData();
  png.append(
    'hospital_bill',
    new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10])], { type: 'image/png' }),
    'b.png',
  );
  const up = await (await A(`/audits/${id2}/upload`, { method: 'POST', body: png })).json();
  const docId = up.data.find((d) => d.originalName === 'b.png')._id;
  assert.equal((await A(`/audits/${id2}/documents/${docId}/file`)).status, 200);
  assert.equal((await B(`/audits/${id2}/documents/${docId}/file`)).status, 404);
  assert.equal((await B(`/audits/${id2}/evidence`)).status, 404);
  assert.equal((await A(`/audits/${id2}/evidence`)).status, 200);
  assert.equal(
    (
      await A(`/audits/${id2}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: 'hi' }),
      })
    ).status,
    503,
  );
  console.log('v3 extras passed');
}
{
  const A = await user(),
    B = await user();
  const id3 = (await (await A('/audits/demo', { method: 'POST' })).json()).data._id;
  assert.equal((await B(`/audits/${id3}`, { method: 'DELETE' })).status, 404);
  assert.equal((await A(`/audits/${id3}`, { method: 'DELETE' })).status, 200);
  assert.equal((await A(`/audits/${id3}`)).status, 404);
  console.log('delete passed');
}
{
  const A = await user();
  for (let n = 0; n < 2; n++) {
    const id = (await (await A('/audits/demo', { method: 'POST' })).json()).data._id;
    const ex = await (await A(`/audits/${id}/extract`, { method: 'POST' })).json();
    assert.ok(ex.data.items.length >= 5, `demo run ${n + 1} extracted ${ex.data.items.length} items`);
  }
  console.log('demo repeatable passed');
}
{
  const A = await user();
  assert.equal((await fetch(`${API}/medicines/search?q=paracetamol`)).status, 401);
  const r = await (await A('/medicines/search?q=drug%20eluting%20stent&packSize=1&mrp=50000')).json();
  assert.equal(r.data.official.length, 1);
  assert.equal(r.data.official[0].packs[0].packCheck.verdict, 'above_with_max_gst');
  const pc = await (await A('/medicines/search?q=paracetamol%20650')).json();
  assert.equal(pc.data.official[0].packs[0].ceiling, 2.05);
  if (pc.data.productStatus === 'ok') assert.ok(pc.data.products.length > 0);
  const sg = await (await A('/medicines/suggest?q=para')).json();
  assert.ok(
    sg.data.suggestions.some((x) => x.type === 'salt' && /paracetamol/i.test(x.label)),
    'salt suggestion',
  );
  assert.ok(
    (await (await A('/medicines/suggest?q=dolo')).json()).data.suggestions.some(
      (x) => x.type === 'brand' && /dolo/i.test(x.label),
    ),
    'brand suggestion',
  );
  const typo = await (await A('/medicines/search?q=paracetmol%20650')).json();
  assert.equal(typo.data.correctedTo, 'paracetamol 650');
  assert.equal(typo.data.official[0].packs[0].ceiling, 2.05);
  assert.equal(
    (await (await A('/medicines/search?q=pcm%20650')).json()).data.official[0].packs[0].ceiling,
    2.05,
  );
  assert.equal((await A('/medicines/search?q=a')).status, 400);
  console.log('medicine passed');
}
{
  const A = await user(),
    B = await user();
  const id = (await (await A('/audits', { method: 'POST' })).json()).data._id;
  const fd = new FormData();
  const txt = (s, n) => fd.append('files', new Blob([s], { type: 'text/plain' }), n);
  txt(
    'Sunrise Hospital Final Bill. Bill No 1. Room charges 3000.00 Nursing charges 500.00 OT charges 9000.00 Total amount 12500.00 Net payable 12500.00',
    'scan_001.txt',
  );
  txt(
    'Discharge Summary. Date of discharge 10-12-2026. Diagnosis: appendicitis. Procedure performed: appendectomy. Advice on discharge: rest.',
    'scan_002.txt',
  );
  txt(
    'Green Chemist cash memo. Drug licence DL No 55. Batch A1 Expiry 09/28 MRP 30.00 Paracetamol 650',
    'scan_003.txt',
  );
  assert.equal((await A(`/audits/${id}/upload`, { method: 'POST', body: fd })).status, 201);
  assert.equal((await A(`/audits/${id}/extract`, { method: 'POST' })).status, 200);
  const docs = (await (await A(`/audits/${id}`)).json()).data.documents;
  const type = (n) => docs.find((d) => d.originalName === n).documentType;
  assert.equal(type('scan_001.txt'), 'hospital_bill');
  assert.equal(type('scan_002.txt'), 'discharge_summary');
  assert.equal(type('scan_003.txt'), 'pharmacy_bill');
  const d3 = docs.find((d) => d.originalName === 'scan_003.txt')._id;
  const patch = (u, b) => (who) =>
    who(`/audits/${id}/documents/${u}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(b),
    });
  assert.equal((await patch(d3, { documentType: 'bogus' })(A)).status, 400);
  assert.equal((await patch(d3, { documentType: 'prescription' })(B)).status, 404);
  assert.equal((await patch(d3, { documentType: 'prescription' })(A)).status, 200);
  await A(`/audits/${id}/extract`, { method: 'POST' });
  const again = (await (await A(`/audits/${id}`)).json()).data.documents.find(
    (d) => d.originalName === 'scan_003.txt',
  );
  assert.equal(again.documentType, 'prescription');
  console.log('unified upload passed');
}
{
  const A = await user(),
    B = await user();
  const sid = (await (await A('/audits', { method: 'POST' })).json()).data._id;
  const fd = new FormData();
  fd.append(
    'hospital_bill',
    new Blob(['City Hospital Final Bill\nParacetamol 650mg Tablet 10 2 45\nTotal amount 45'], {
      type: 'text/plain',
    }),
    'bill.txt',
  );
  assert.equal((await A(`/audits/${sid}/upload`, { method: 'POST', body: fd })).status, 201);
  const ex = (await (await A(`/audits/${sid}/extract`, { method: 'POST' })).json()).data;
  assert.equal(ex.items[0].needsReview, true);
  const put = async (items) =>
    (
      await (
        await A(`/audits/${sid}/extracted-data`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items }),
        })
      ).json()
    ).data;
  const first = await put(ex.items);
  assert.equal(first.items[0].sourceDocumentId, ex.items[0].sourceDocumentId, 'provenance survives review');
  await put(first.items.map((x) => ({ ...x, confirmed: true })));
  const res = (await (await A(`/audits/${sid}/analyze`, { method: 'POST' })).json()).data.findings;
  assert.ok(
    res.some((f) => f.findingType === 'arithmetic_mismatch' && f.sources[0].text.includes('Paracetamol')),
  );
  console.log('review and evidence passed');

  const found = (await (await A('/medicines/identify?q=Dolo%20650%20Tablet')).json()).data.candidates;
  assert.ok(found.length, 'brand identified');
  const key = found[0].key;
  const save = await A('/medicines/quotes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key,
      pharmacy: 'Test Medical',
      channel: 'local',
      pin: '411001',
      packQty: 15,
      price: 12,
      inStock: true,
    }),
  });
  assert.equal(save.status, 201);
  const qid = (await save.json()).data.id;
  const url = `/medicines/compare?key=${encodeURIComponent(key)}&paid=60&packQty=15&pin=411001`;
  const mine = (await (await A(url)).json()).data;
  assert.equal(mine.nearby.quotes.length, 1);
  assert.equal(mine.substitution.approved, false);
  assert.equal((await (await B(url)).json()).data.nearby.quotes.length, 0, 'quotes are private');
  assert.equal((await B(`/medicines/quotes/${qid}`, { method: 'DELETE' })).status, 404);
  assert.equal((await A('/medicines/compare?key=%7B%24ne%3A1%7D')).status, 400);
  const post = (asOf, price) =>
    A('/medicines/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, pharmacy: 'Old Stores', channel: 'local', packQty: 15, price, asOf }),
    });
  assert.equal((await post('2999-01-01', 1)).status, 400, 'future date refused');
  assert.equal((await post('2024-01-01', 0.5)).status, 201);
  const later = (await (await A(url)).json()).data;
  assert.equal(later.nearby.quotes.length + 0 >= 1, true);
  assert.ok(
    later.cheaper.every((x) => x.source !== 'Brand dataset' && !/Old Stores/.test(x.name)),
    'undated and expired prices never count',
  );
  assert.ok(
    later.history.some((h) => /Old Stores/.test(h.label)),
    'old price stays in history',
  );
  console.log(
    'comparison passed',
    JSON.stringify({ key, brands: mine.brands.total, jan: mine.janAushadhi.items.length }),
  );
}
{
  const A = await user();
  const sid = (await (await A('/audits', { method: 'POST' })).json()).data._id;
  const fd = new FormData();
  fd.append(
    'hospital_bill',
    new Blob(['City Hospital Final Bill\nCBC 1 400 400\nGrand total 400'], { type: 'text/plain' }),
    'bill.txt',
  );
  fd.append(
    'discharge_summary',
    new Blob(
      ['Discharge Summary\nDiagnosis: fever\nMedicines prescribed:\n- Tab Paracetamol 650mg\nAdvice: rest'],
      { type: 'text/plain' },
    ),
    'discharge.txt',
  );
  assert.equal((await A(`/audits/${sid}/upload`, { method: 'POST', body: fd })).status, 201);
  const { session, items } = (await (await A(`/audits/${sid}/extract`, { method: 'POST' })).json()).data;
  assert.equal(session.totalAmount, 400);
  assert.ok(
    session.dischargeSummary.medicines.some((m) => /paracetamol/i.test(m)),
    'medicines from typed notes reach the audit',
  );
  assert.equal((await A(`/audits/${sid}/analyze`, { method: 'POST' })).status, 409);
  await A(`/audits/${sid}/extracted-data`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });
  assert.equal((await A(`/audits/${sid}/analyze`, { method: 'POST' })).status, 200);
  console.log('review without ticks passed');
}

// The downloadable PDFs are also integration fixtures. Exercise both audit IDs, ownership and stale revisions.
{
  const fs = await import('node:fs/promises');
  const A = await user(),
    B = await user(),
    post = { method: 'POST' };
  const s = (await (await A('/audits', post)).json()).data;
  const path = '/audits/' + s.sessionId;
  const fd = new FormData();
  const examples = new URL('../examples/', import.meta.url);
  for (const f of (await fs.readdir(examples)).filter((x) => x.endsWith('.pdf')).sort()) {
    fd.append('files', new Blob([await fs.readFile(new URL(f, examples))], { type: 'application/pdf' }), f);
  }
  assert.equal((await A(path + '/upload', { ...post, body: fd })).status, 201);
  const ex = (await (await A(path + '/extract', post)).json()).data;
  assert.equal(ex.session.totalAmount, 11500);
  assert.equal(ex.items.length, 11);
  assert.equal(ex.session.adjustments.discount, 130);
  const payload = {
    revision: ex.session.revision,
    items: ex.items.map((i) => ({
      ...i,
      confirmed: true,
      priceUnits: i.category === 'medicine' ? 10 : null,
      packMrp: i.category === 'consumable' ? 90 : null,
    })),
  };
  const json = (body) => ({
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
  const put = { ...json(payload), method: 'PUT' };
  const races = await Promise.all([
    A(path + '/extracted-data', put),
    A('/audits/' + s._id + '/extracted-data', put),
  ]);
  assert.deepEqual(races.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await A(path + '/analyze', post)).status, 200);
  const findings = (await (await A(path + '/findings')).json()).data;
  assert.equal(findings.itemsCount, 6);
  assert.equal(findings.review.estimates[0].difference, 1800);
  assert.equal(
    findings.review.estimates[0].changes.find((x) => x.name === 'MRI Brain Plain').difference,
    1500,
  );
  assert.equal(findings.review.reconciliation.delta, 0);
  assert.equal(findings.review.excluded.length, 1);
  assert.ok(findings.review.comparisons.some((x) => x.source === 'CGHS RI089'));
  assert.ok(findings.findings.some((x) => x.findingType === 'duplicate_charge'));
  assert.ok(findings.findings.some((x) => x.findingType === 'consumable_markup' && x.priceDifference === 60));
  assert.ok(!findings.findings.some((x) => x.findingType === 'arithmetic_mismatch'));
  const question = json({ question: 'MRI Brain Plain' });
  const answer = (await (await A(path + '/ask', question)).json()).data;
  assert.match(answer.answer, /7500/);
  assert.equal(answer.source, 'bill');
  assert.equal((await B(path + '/ask', question)).status, 404);
  const pin = '411001';
  const quote = {
    key: 'paracetamol:500mg|tablet||',
    pharmacy: 'Synthetic shop',
    pin,
    channel: 'local',
    packQty: 10,
    price: 5,
    inStock: true,
  };
  assert.equal((await A('/medicines/quotes', json(quote))).status, 201);
  const prices = path + '/medicine-prices?pin=' + pin;
  const price = (await (await A(prices)).json()).data;
  assert.equal(price.rows.length, 1);
  assert.equal(price.rows[0].shops[0].difference, 25);
  assert.equal((await B(prices)).status, 404);
  const report = await A(path + '/report?pin=' + pin);
  assert.equal(report.headers.get('content-type'), 'application/pdf');
  const pdf = Buffer.from(await report.arrayBuffer());
  assert.equal(pdf.slice(0, 4).toString(), '%PDF');
  if (process.env.BILLLENS_TEST_REPORT) await fs.writeFile(process.env.BILLLENS_TEST_REPORT, pdf);
  assert.equal((await A(path + '/dispute-letter', post)).status, 200);
  assert.equal((await A(path, { method: 'DELETE' })).status, 200);
  assert.equal((await A(path + '/report')).status, 404);
  console.log(
    'Four PDFs, estimate, MRP, simultaneous edits, UUID Ask, private price, report and letter passed',
  );
}
