const mongoose = require('mongoose');
const Product = require('../models/MedicineProduct');
const nppa = require('./nppaData');
const { normalizeText } = require('../utils/normalize');

const FORMS = { tablet: 'tablet', tablets: 'tablet', tab: 'tablet', capsule: 'capsule', capsules: 'capsule', cap: 'capsule' };
const GST_EXAMPLES = [5, 12]; // illustrative only; the real GST rate depends on the product
const strengthRe = /(\d+(?:\.\d+)?)\s*(mg|mcg|gm|g|ml|iu)\b/g;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseQuery = (q) => {
  const t = normalizeText(q);
  const strengths = [...t.matchAll(strengthRe)].map((m) => `${m[1]}${m[2].replace('gm', 'g')}`);
  const words = t.replace(strengthRe, ' ').split(/\s+/).filter(Boolean);
  const nums = strengths.length ? [] : words.filter((w) => /^\d+(\.\d+)?$/.test(w)).map(Number); // a bare number is a strength too
  return { strengths, nums, form: words.map((w) => FORMS[w]).find(Boolean) || null, words: words.filter((w) => !FORMS[w] && !/^\d+(\.\d+)?$/.test(w)) };
};

const verdict = (price, ceiling) => (price <= ceiling ? 'at_or_below_ceiling' : price <= ceiling * (1 + Math.max(...GST_EXAMPLES) / 100) ? 'cannot_tell_gst' : 'above_with_max_gst');
const packCheck = (r, packSize, mrp) => {
  if (!(packSize > 0) || !['tablet', 'capsule', 'stent'].includes(r.unitKind)) return null;
  const max = +(r.ceiling * packSize).toFixed(2), at = (x) => +(max * (1 + x / 100)).toFixed(2);
  return { packSize, ceilingExclGst: max, withGstExamples: GST_EXAMPLES.map((x) => ({ ratePct: x, price: at(x) })), printedMrp: mrp > 0 ? mrp : null, verdict: mrp > 0 ? verdict(mrp, max) : null };
};
const official = (rows, packSize, mrp) => rows.map((r) => ({ ...r, verified: false, packCheck: packCheck(r, packSize, mrp) }));

const search = async (q, { packSize, mrp } = {}) => {
  const p = parseQuery(q), ql = normalizeText(q);
  let products = [], productStatus = 'ok';
  if (mongoose.connection.readyState !== 1) productStatus = 'database_unavailable';
  else if (!(await Product.estimatedDocumentCount())) productStatus = 'not_imported';
  else {
    const comp = p.words.length ? new RegExp(`^${p.words.map((w) => `(?=.*\\b${esc(w)})`).join('')}${p.strengths.map((s) => `(?=.*\\b${esc(s)})`).join('')}${p.nums.map((n) => `(?=.*\\b${n}(?![\\d.]))`).join('')}`) : null;
    let found = await Product.find({ $or: [{ nameLower: new RegExp(`^${esc(ql)}`) }, ...(comp ? [{ compText: comp }] : [])] }).limit(80).lean();
    // A brand query also lists every brand with the same composition, with the searched brand first.
    const base = found.find((x) => x.nameLower.startsWith(ql)) || null;
    if (base) {
      const same = await Product.find({ compKey: base.compKey }).limit(150).lean();
      found = [...new Map([...found, ...same].map((x) => [String(x._id), x])).values()];
    }
    const byPrice = (a, b) => (a.discontinued - b.discontinued) || ((a.perUnit ?? 1e9) - (b.perUnit ?? 1e9));
    const rest = found.filter((x) => !base || String(x._id) !== String(base._id)).sort(byPrice);
    products = (base ? [{ ...base, queried: true }, ...rest] : rest).slice(0, 25);
  }
  let rows = nppa.officialMatches(p.words, p.strengths, p.nums, p.form);
  if (!rows.length && products.length) { // brand query: use the first brand's composition to find the official ceiling
    const c = products[0].comps;
    rows = nppa.officialMatches(c.flatMap((x) => normalizeText(x.name).split(/\s+/)), c.flatMap((x) => (x.strength ? nppa.strengthsOf(x.strength) : [])), [], products[0].packKind === 'tablet' ? 'tablet' : products[0].packKind === 'capsule' ? 'capsule' : null);
  }
  const ceilingRow = rows.length === 1 && ['tablet', 'capsule'].includes(rows[0].unitKind) ? rows[0] : null;
  products = products.map((x) => ({ ...x, vsCeiling: ceilingRow && x.perUnit != null && x.packKind === ceilingRow.unitKind ? { ceilingPerUnit: ceilingRow.ceiling, listedPerUnit: x.perUnit, suspectLow: x.perUnit < ceilingRow.ceiling * 0.2, verdict: verdict(x.perUnit, ceilingRow.ceiling) } : null }));
  return { official: official(rows.slice(0, 12), packSize, mrp), products, productStatus };
};

const sources = async () => {
  const n = nppa.load().rows.length;
  const count = mongoose.connection.readyState === 1 ? await Product.estimatedDocumentCount() : 0;
  return [
    { name: 'NPPA ceiling prices 2026', status: n ? 'loaded' : 'not_loaded', note: n ? `${n} formulations from the 2026 list (orders dated 25.03.2026 and later revisions). Imported from a supplied file and not yet checked against the gazette.` : 'Run the NPPA import script.' },
    { name: 'Brand listings dataset', status: count ? 'loaded' : 'not_loaded', note: count ? `${count.toLocaleString('en-IN')} brand listings. Prices are listing prices of unknown date, not official figures.` : 'Not imported yet. Run the medicine import script.' },
    { name: 'Pharma Sahi Daam (official NPPA lookup)', status: 'official_lookup', url: 'https://nppaipdms.gov.in/NPPA/PharmaSahiDaam/searchMedicine', note: 'Check the current price here before acting.' },
    { name: 'Jan Aushadhi', status: 'not_loaded', note: 'No verified price list is loaded. The Jan Aushadhi Sugam app compares generic and branded MRPs.' },
    { name: 'Online and nearby pharmacies', status: 'not_loaded', note: 'No public price feed. BillLens does not scrape pharmacy sites.' },
  ];
};
module.exports = { search, sources, parseQuery };
