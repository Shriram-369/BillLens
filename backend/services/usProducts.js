const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { canonicalStrength } = require('./composition');
let table;
function records(key) {
  if (!table) {
    table = new Map();
    const src = path.join(__dirname, '../data/source/us_oral_products.json.gz');
    for (const [number, product, type, sponsor, brand, active, dose, form, date] of JSON.parse(
      gunzipSync(fs.readFileSync(src)),
    )) {
      const name = active === 'ACETAMINOPHEN' ? 'paracetamol' : active.toLowerCase();
      const k = name + ':' + canonicalStrength(dose) + '|' + form.toLowerCase() + '||';
      if (!table.has(k)) table.set(k, []);
      table
        .get(k)
        .push({ number, product, type, sponsor, brand, active, dose, form, originalApplicationDate: date });
    }
    for (const rows of table.values())
      rows.sort((a, b) => b.originalApplicationDate.localeCompare(a.originalApplicationDate));
  }
  const hits = table.get(key) || [];
  return {
    count: hits.length,
    examples: hits.slice(0, 5),
    snapshot: '2026-12-21',
    source: 'https://www.fda.gov/drugs/drug-approvals-and-databases/drugsfda-data-files',
  };
}
module.exports = { records };
