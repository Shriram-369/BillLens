// CGHS package rates (OM of 03.10.2025) as a benchmark. They bind CGHS-empanelled care only, never a private bill.
// Allow unique descriptions, source codes and narrowly defined aliases.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { normalizeText } = require('../utils/normalize');

const ALIASES = {
  LB012: /^(cbc|complete blood count( cbc)?|complete ha?emogram( cbc)?)$/,
  LB124: /^(lft|liver function( test)?( lft)?)$/,
  LB123: /^(kft|rft|(kidney|renal) function( test)?( (kft|rft))?)$/,
  LB125: /^lipid profile$/,
  LB161: /^(tsh|thyroid stimulating hormone( tsh)?)$/,
  LB122: /^(hba1c|glycosylated ha?emoglobin( hba1c)?)$/,
  LB070: /^(crp|c reactive protein) quantitative$/,
  LB058: /^serum creatinine$/,
  LB001: /^urine routine( (and )?microscopy)?$/,
  CI001: /^(ecg|electrocardiogram( ecg)?)$/,
  RI001: /^(2d echo(cardiography)?|echocardiography 2d)$/,
  RI034: /^(x ray chest( pa)?( view)?|chest x ray( pa)?( view)?)$/,
  RI020: /^(usg|ultrasound|ultrasonography) (of )?(whole )?abdomen( (and )?pelvis)?$/,
  RI062: /^(ct( scan)? (head|brain)( plain)|ncct head)$/,
  RI089: /^mri (head|brain)( plain| without contrast)$/,
  RI090: /^mri (head|brain) (with )?contrast$/,
  AG045: /^(appendectomy|appendicectomy)$/,
};
const FILE = path.join(__dirname, '..', 'data', 'source', 'cghs_rates_2025.json.gz');
const pages = JSON.parse(
  zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../data/source/cghs_checked_pages.json.gz'))),
);
let names;
let cache = null;
const rates = () =>
  cache || (cache = new Map(JSON.parse(zlib.gunzipSync(fs.readFileSync(FILE))).map((r) => [r.code, r])));

const match = (itemName) => {
  const name = normalizeText(itemName)
    .replace(/\b(charges?|fees?)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!names) {
    names = new Map();
    for (const row of rates().values()) {
      const label = normalizeText(row.description);
      if (label.length > 5) names.set(label, names.has(label) ? null : row.code);
    }
  }
  const direct = name.match(/^(?:cghs )?([a-z]{2}\d{3})$/);
  const code =
    direct?.[1].toUpperCase() || names.get(name) || Object.keys(ALIASES).find((c) => ALIASES[c].test(name));
  if (!pages[code]) return null;
  const r = code && rates().get(code);
  if (!r) return null;
  const all = Object.values(r.tiers)
    .flatMap((t) => Object.values(t))
    .filter((v) => v > 0);
  return {
    code,
    pages: pages[code],
    description: r.description,
    low: Math.min(...all),
    high: Math.max(...all),
  };
};
module.exports = { match };
