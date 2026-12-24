const fs = require('fs');
const SIGS = { 'application/pdf': [0x25, 0x50, 0x44, 0x46], 'image/png': [0x89, 0x50, 0x4e, 0x47], 'image/jpeg': [0xff, 0xd8, 0xff] };
// Multer trusts the client-declared type. Check the real file header and remove files that don't match.
module.exports = (req, res, next) => {
  const files = Object.values(req.files || {}).flat();
  const bad = files.find((f) => {
    const head = Buffer.alloc(512), n = fs.readSync(fs.openSync(f.path, 'r'), head, 0, 512, 0);
    const sig = SIGS[f.mimetype];
    return sig ? !sig.every((b, i) => head[i] === b) : head.subarray(0, n).includes(0);
  });
  if (!bad) return next();
  files.forEach((f) => fs.unlink(f.path, () => {}));
  res.status(415).json({ success: false, error: `${bad.originalname} is not a valid ${bad.mimetype} file.` });
};
