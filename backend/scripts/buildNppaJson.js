// Usage: node scripts/buildNppaJson.js [path-to-NPPA-csv]
const fs = require('fs');
const path = require('path');
const { parseCsv } = require('./csv');
const { parseRow } = require('../services/nppaData');
const src = process.argv[2] || path.join(__dirname, '..', 'data', 'source', 'NPPA-DPCO-Price-List-2026-935-Entries.csv');
const rows = parseCsv(fs.readFileSync(src, 'utf8')).slice(1).map(parseRow).filter((r) => r.drug && r.ceiling > 0);
const out = { meta: { source: 'NPPA DPCO ceiling price list 2026, from a supplied CSV', gazette: 'S.O. 1575(E) and related orders dated 25.03.2026', verified: false, count: rows.length }, rows };
fs.writeFileSync(path.join(__dirname, '..', 'data', 'nppaCeiling2026.json'), JSON.stringify(out));
console.log(`Wrote ${rows.length} NPPA rows`);
