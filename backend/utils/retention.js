const fs = require('fs');
const path = require('path');
// Delete uploaded files older than the retention period (the database copy expires through a TTL index).
module.exports = (dir, days) => {
  const cutoff = Date.now() - days * 864e5;
  fs.readdir(dir, (e, names) => (names || []).forEach((n) => {
    const p = path.join(dir, n);
    fs.stat(p, (err, st) => { if (!err && st.isFile() && st.mtimeMs < cutoff) fs.unlink(p, () => {}); });
  }));
};
