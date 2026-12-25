import assert from 'node:assert';
const API = 'http://localhost:5000/api';
const user = async () => {
  const r = await fetch(`${API}/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `t${Math.random()}@example.com`, password: 'synthetic-password' }) });
  assert.equal(r.status, 201);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  return (p, o = {}) => fetch(API + p, { ...o, headers: { cookie, ...o.headers } });
};
const a = await user(), b = await user();
assert.equal((await fetch(`${API}/audits`)).status, 401);
const { data } = await (await a('/audits/demo', { method: 'POST' })).json();
const id = data._id;
assert.equal((await a(`/audits/${id}/extract`, { method: 'POST' })).status, 200);
const an = await (await a(`/audits/${id}/analyze`, { method: 'POST' })).json();
assert.ok(an.success);
const found = await (await a(`/audits/${id}/findings`)).json();

assert.ok(JSON.stringify(found).includes('duplicate_charge'));
assert.equal((await a(`/audits/${id}/report`)).headers.get('content-type'), 'application/pdf');
assert.equal((await b(`/audits/${id}`)).status, 404);
assert.equal((await b(`/audits/${id}/analyze`, { method: 'POST' })).status, 404);
assert.deepEqual((await (await b('/audits')).json()).data, []);
const fake = new FormData();
fake.append('hospital_bill', new Blob([Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0, 0, 0])], { type: 'application/pdf' }), 'x.pdf');
assert.equal((await a(`/audits/${id}/upload`, { method: 'POST', body: fake })).status, 415);
assert.equal((await a('/auth/logout', { method: 'POST' })).status, 200);
assert.equal((await a('/audits')).status, 401);
console.log('E2E passed');
{
  const A = await user(), B = await user();
  const id2 = (await (await A('/audits/demo', { method: 'POST' })).json()).data._id;
  const png = new FormData();
  png.append('hospital_bill', new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10])], { type: 'image/png' }), 'b.png');
  const up = await (await A(`/audits/${id2}/upload`, { method: 'POST', body: png })).json();
  const docId = up.data.find((d) => d.originalName === 'b.png')._id;
  assert.equal((await A(`/audits/${id2}/documents/${docId}/file`)).status, 200);
  assert.equal((await B(`/audits/${id2}/documents/${docId}/file`)).status, 404);
  assert.equal((await B(`/audits/${id2}/evidence`)).status, 404);
  assert.equal((await A(`/audits/${id2}/evidence`)).status, 200);
  assert.equal((await A(`/audits/${id2}/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'hi' }) })).status, 503);
  console.log('v3 extras passed');
}
{
  const A = await user(), B = await user();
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
  assert.ok(sg.data.suggestions.some((x) => x.type === 'salt' && /paracetamol/i.test(x.label)), 'salt suggestion');
  assert.ok((await (await A('/medicines/suggest?q=dolo')).json()).data.suggestions.some((x) => x.type === 'brand' && /dolo/i.test(x.label)), 'brand suggestion');
  const typo = await (await A('/medicines/search?q=paracetmol%20650')).json();
  assert.equal(typo.data.correctedTo, 'paracetamol 650'); assert.equal(typo.data.official[0].packs[0].ceiling, 2.05);
  assert.equal((await (await A('/medicines/search?q=pcm%20650')).json()).data.official[0].packs[0].ceiling, 2.05);
  assert.equal((await A('/medicines/search?q=a')).status, 400);
  console.log('medicine passed');
}
{
  const A = await user(), B = await user();
  const id = (await (await A('/audits', { method: 'POST' })).json()).data._id;
  const fd = new FormData();
  const txt = (s, n) => fd.append('files', new Blob([s], { type: 'text/plain' }), n);
  txt('Sunrise Hospital Final Bill. Bill No 1. Room charges 3000.00 Nursing charges 500.00 OT charges 9000.00 Total amount 12500.00 Net payable 12500.00', 'scan_001.txt');
  txt('Discharge Summary. Date of discharge 10-12-2026. Diagnosis: appendicitis. Procedure performed: appendectomy. Advice on discharge: rest.', 'scan_002.txt');
  txt('Green Chemist cash memo. Drug licence DL No 55. Batch A1 Expiry 09/28 MRP 30.00 Paracetamol 650', 'scan_003.txt');
  assert.equal((await A(`/audits/${id}/upload`, { method: 'POST', body: fd })).status, 201);
  assert.equal((await A(`/audits/${id}/extract`, { method: 'POST' })).status, 200);
  const docs = (await (await A(`/audits/${id}`)).json()).data.documents;
  const type = (n) => docs.find((d) => d.originalName === n).documentType;
  assert.equal(type('scan_001.txt'), 'hospital_bill'); assert.equal(type('scan_002.txt'), 'discharge_summary'); assert.equal(type('scan_003.txt'), 'pharmacy_bill');
  const d3 = docs.find((d) => d.originalName === 'scan_003.txt')._id;
  const patch = (u, b) => (who) => who(`/audits/${id}/documents/${u}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  assert.equal((await patch(d3, { documentType: 'bogus' })(A)).status, 400);
  assert.equal((await patch(d3, { documentType: 'prescription' })(B)).status, 404);
  assert.equal((await patch(d3, { documentType: 'prescription' })(A)).status, 200);
  await A(`/audits/${id}/extract`, { method: 'POST' });
  const again = (await (await A(`/audits/${id}`)).json()).data.documents.find((d) => d.originalName === 'scan_003.txt');
  assert.equal(again.documentType, 'prescription');
  console.log('unified upload passed');
}
