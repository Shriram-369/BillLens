const data = require('../data/referencePrices.json');
const { normalizeText } = require('../utils/normalize');

const SOURCE = 'NPPA_REPORTED';
const FORMS = { tablet: 'tablet', tablets: 'tablet', tab: 'tablet', capsule: 'capsule', capsules: 'capsule', cap: 'capsule' };
const GST_EXAMPLES = [5, 12]; // illustrative GST rates only; the real rate depends on the product
const entries = () => data.entries.filter((e) => ['medicine', 'implant'].includes(e.category) && e.sourceType === SOURCE);
const strengthRe = /(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|iu)\b/g;

const parseQuery = (q) => {
  const t = normalizeText(q);
  const strengths = [...t.matchAll(strengthRe)].map((m) => `${m[1]}${m[2]}`);
  const words = t.replace(strengthRe, ' ').split(/\s+/).filter(Boolean);
  const form = words.map((w) => FORMS[w]).find(Boolean) || null;
  // A bare number ("paracetamol 650") is treated as a strength too, so it can never match another strength.
  const nums = strengths.length ? [] : words.filter((w) => /^\d+(\.\d+)?$/.test(w)).map(Number);
  return { strengths, nums, form, words: words.filter((w) => !FORMS[w] && !/^\d+(\.\d+)?$/.test(w)) };
};

// Compare only identical composition: same name words, same strength, same form. Never different strengths.
const search = (q, { packSize, mrp } = {}) => {
  const p = parseQuery(q);
  if (!p.words.length) return [];
  return entries().filter((e) => {
    const name = normalizeText(`${e.productName} ${(e.aliases || []).join(' ')}`).split(/\s+/);
    return p.words.every((w) => name.some((n) => n.startsWith(w)))
      && (!p.strengths.length || p.strengths.includes(e.strength.toLowerCase()))
      && (!p.nums.length || p.nums.includes(parseFloat(e.strength)))
      && (!p.form || p.form === e.formulation.toLowerCase());
  }).map((e) => {
    const out = { id: e.id, name: e.productName, strength: e.strength, form: e.formulation, unit: e.unit, ceilingPerUnit: e.referencePrice, effectiveDate: e.applicableDate,
      source: e.sourceLabel, sourceUrl: e.sourceUrl, verified: e.verified, conditions: e.applicabilityConditions, equivalence: 'same_composition', packCheck: null };
    out.superseded = Boolean(e.superseded);
    out.supersededNote = e.supersededBy || null;
    if (packSize > 0 && !e.superseded) {
      const max = +(e.referencePrice * packSize).toFixed(2), at = (r) => +(max * (1 + r / 100)).toFixed(2);
      out.packCheck = { packSize, ceilingExclGst: max, withGstExamples: GST_EXAMPLES.map((r) => ({ ratePct: r, price: at(r) })), printedMrp: mrp > 0 ? mrp : null,
        verdict: !(mrp > 0) ? null : mrp <= max ? 'at_or_below_ceiling' : mrp <= at(Math.max(...GST_EXAMPLES)) ? 'cannot_tell_gst' : 'above_with_max_gst' };
    }
    return out;
  });
};

const sources = () => [
  { name: 'NPPA ceiling prices (reported)', status: 'loaded', note: `${entries().length} formulations, unverified and possibly out of date.` },
  { name: 'Pharma Sahi Daam (official NPPA lookup)', status: 'official_lookup', url: 'https://nppaipdms.gov.in/NPPA/PharmaSahiDaam/searchMedicine', note: 'Check the current price here before acting.' },
  { name: 'Jan Aushadhi', status: 'not_loaded', note: 'No verified price list is loaded yet. The Jan Aushadhi Sugam app compares generic and branded MRPs.' },
  { name: 'Online pharmacies', status: 'not_loaded', note: 'No public price feed. BillLens does not scrape pharmacy sites.' },
  { name: 'Nearby pharmacies', status: 'not_loaded', note: 'Local shop prices are not available.' },
];
module.exports = { search, sources, parseQuery };
