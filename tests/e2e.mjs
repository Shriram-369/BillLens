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
  assert.equal(r.data.results.length, 1);
  assert.equal(r.data.results[0].packCheck.verdict, 'above_with_max_gst');
  assert.equal((await A('/medicines/search?q=a')).status, 400);
  console.log('medicine passed');
}
