// Listings remain discoverable even when they lack a reliable comparison key.
const ds = require('./datasets');
const Product = require('../models/MedicineProduct');
const { normalizeText } = require('../utils/normalize');
const { canonicalStrength } = require('./composition');
const forms = [
  'tablet',
  'capsule',
  'syrup',
  'suspension',
  'injection',
  'cream',
  'gel',
  'ointment',
  'drops',
  'inhaler',
  'spray',
  'solution',
  'powder',
  'insulin',
];
const formOf = (name) => forms.find((f) => new RegExp('\\b' + f + 's?\\b', 'i').test(name)) || 'other';
let raw;
function entries() {
  if (!raw) {
    raw = new Map();
    const add = (key, title, source, pack, price) =>
      raw.set(key, {
        key,
        title,
        source,
        pack,
        price,
        asOf: source === 'Jan Aushadhi' ? ds.JA_DATE : null,
        dosageForm: formOf(title),
        matchedVia: source,
        score: 59,
      });
    for (const j of ds.janAushadhi())
      if (!j.key) add('jan:' + j.code, j.name, 'Jan Aushadhi', j.packLabel, j.mrp);
    for (const r of ds.ceilings())
      if (!r.key) add('nppa:' + r.no, r.drug + ' ' + r.form, 'NPPA', r.unit, null);
  }
  return raw;
}
function product(p) {
  return {
    key: 'brand:' + p._id,
    title: p.name,
    manufacturer: p.manufacturer,
    pack: p.packLabel,
    composition: p.compText,
    source: 'Imported brand listing',
    matchedVia: 'brand',
    dosageForm: p.dosageForm || formOf(p.name),
    score: 90,
    comparisonKey: !p.fullComposition && p.comps?.length >= 2 ? null : p.cmpKey || null,
    discontinued: p.discontinued,
  };
}
const lookup = async (key) => {
  if (/^brand:[a-f0-9]{24}$/.test(key)) {
    const p = await Product.findById(key.slice(6)).lean();
    return p ? product(p) : null;
  }
  return entries().get(key);
};
const strengths = (text) =>
  [...text.matchAll(/(\d+(?:\.\d+)?)\s*(mg|mcg|gm|g|iu)\b/gi)]
    .map((m) => canonicalStrength(m[0]))
    .filter(Boolean);
function matches(record, tokens, form, requested) {
  if (form && form !== 'all' && record.dosageForm !== form) return false;
  const label = [record.title, record.composition].join(' ');
  const words = normalizeText(label).split(' ');
  return (
    tokens.every((t) => words.some((w) => w.startsWith(t))) &&
    requested.every((s) => strengths(label).includes(s))
  );
}
module.exports = { entries, product, lookup, forms, strengths, matches };
