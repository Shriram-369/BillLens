const fs = require('node:fs/promises');
const magic = {
  'application/pdf': [37, 80, 68, 70, 45],
  'image/png': [137, 80, 78, 71, 13, 10, 26, 10],
  'image/jpeg': [255, 216, 255],
};
module.exports = async (req, res, next) => {
  const files = req.file ? [req.file] : Object.values(req.files || {}).flat();
  try {
    for (const f of files) {
      const handle = await fs.open(f.path, 'r');
      const buf = Buffer.alloc(512);
      let n;
      try {
        n = (await handle.read(buf)).bytesRead;
      } finally {
        await handle.close();
      }
      const sig = magic[f.mimetype];
      if (!n || (sig ? !sig.every((b, i) => buf[i] === b) : buf.subarray(0, n).includes(0))) {
        await Promise.allSettled(files.map((file) => fs.unlink(file.path)));
        return res
          .status(415)
          .json({ success: false, error: 'The uploaded file does not match its stated format.' });
      }
    }
    next();
  } catch (e) {
    await Promise.allSettled(files.map((f) => fs.unlink(f.path)));
    next(e);
  }
};
