const fs = require('fs');
const path = require('path');

const uploadsDir = path.join(__dirname, '..', 'uploads');
// Remote adapter (Cloudinary, private 'authenticated' assets, signed URLs). Replaceable in tests.
const cloud = () => require('../config/cloudinary').cloudinary;
const kind = (doc) => doc.storageResourceType || 'image';
let remote = {
  download: async (doc) => {
    const url = cloud().url(doc.storagePublicId, { resource_type: kind(doc), type: 'authenticated', sign_url: true, secure: true });
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Stored file unavailable (${r.status}).`);
    return Buffer.from(await r.arrayBuffer());
  },
  destroy: (doc) => cloud().uploader.destroy(doc.storagePublicId, { resource_type: kind(doc), type: 'authenticated', invalidate: true }),
};
const setRemote = (r) => { remote = r; };

// A working copy on disk is needed for OCR. If the local file is gone (ephemeral disk, retention sweep), re-fetch it.
const getLocalPath = async (doc) => {
  if (doc.localPath && fs.existsSync(doc.localPath)) return doc.localPath;
  if (!doc.storagePublicId) throw new Error('Uploaded file could not be found on disk for processing.');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const dest = path.join(uploadsDir, `${Date.now()}-${doc._id}${path.extname(doc.originalName || '')}`);
  fs.writeFileSync(dest, await remote.download(doc));
  doc.localPath = dest;
  if (doc.save) await doc.save();
  return dest;
};

// Remove the local copy and the remote asset. Never throws; reports whether the remote delete worked.
const removeAll = async (doc) => {
  if (doc.localPath) fs.unlink(doc.localPath, () => {});
  if (!doc.storagePublicId) return { ok: true };
  try { await remote.destroy(doc); return { ok: true }; } catch (e) { return { ok: false, error: e.message }; }
};
module.exports = { getLocalPath, removeAll, setRemote };
