const fs = require('fs');
const path = require('path');
// Local working copies only. Audit records and remote assets have separate lifecycles.
module.exports = (dir, days) => {
  const cutoff = Date.now() - days * 864e5;
  fs.readdir(dir, (e, names) =>
    (names || []).forEach((n) => {
      const p = path.join(dir, n);
      fs.stat(p, (err, st) => {
        if (!err && st.isFile() && st.mtimeMs < cutoff) fs.unlink(p, () => {});
      });
    }),
  );
};
