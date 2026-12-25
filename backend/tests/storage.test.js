const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { getLocalPath, removeAll, setRemote } = require('../services/storageService');
const doc = () => ({ _id: 'd1', originalName: 'bill.pdf', localPath: '/nonexistent/x.pdf', storagePublicId: 'billlens/x', storageResourceType: 'image' });
test('re-fetches a missing local file from remote storage', async () => {
  setRemote({ download: async () => Buffer.from('%PDF-test'), destroy: async () => {} });
  const d = doc(), p = await getLocalPath(d);
  assert.equal(fs.readFileSync(p, 'utf8'), '%PDF-test'); assert.equal(d.localPath, p); fs.unlinkSync(p);
});
test('fails clearly when there is no local or remote copy', async () => {
  await assert.rejects(getLocalPath({ localPath: '/nope', originalName: 'a.pdf' }), /could not be found/);
});
test('delete removes the remote asset and reports failures', async () => {
  const destroyed = [];
  setRemote({ download: async () => Buffer.alloc(0), destroy: async (d) => { destroyed.push(d.storagePublicId); } });
  assert.deepEqual(await removeAll(doc()), { ok: true }); assert.deepEqual(destroyed, ['billlens/x']);
  setRemote({ download: async () => Buffer.alloc(0), destroy: async () => { throw new Error('offline'); } });
  assert.equal((await removeAll(doc())).ok, false);
});
