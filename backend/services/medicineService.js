const mongoose = require('mongoose');
const Product = require('../models/MedicineProduct');
const nppa = require('./nppaData');
const { CURRENT_MAX_PCT } = require('./gst');
const { normalizeText } = require('../utils/normalize');

const FORMS = {
  tablet: 'tablet',
  tablets: 'tablet',
  tab: 'tablet',
  capsule: 'capsule',
  capsules: 'capsule',
  cap: 'capsule',
};
const GST_EXAMPLES = [0, CURRENT_MAX_PCT]; // nil-rated or the standard rate on medicines
const strengthRe = /(\d+(?:\.\d+)?)\s*(mg|mcg|gm|g|ml|iu)\b/g;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseQuery = (q) => {
  const t = normalizeText(q);
  const strengths = [...t.matchAll(strengthRe)].map((m) => `${m[1]}${m[2].replace('gm', 'g')}`);
  const words = t.replace(strengthRe, ' ').split(/\s+/).filter(Boolean);
  const nums = strengths.length ? [] : words.filter((w) => /^\d+(\.\d+)?$/.test(w)).map(Number); // a bare number is a strength too
  return {
    strengths,
    nums,
    form: words.map((w) => FORMS[w]).find(Boolean) || null,
    words: words.filter((w) => !FORMS[w] && !/^\d+(\.\d+)?$/.test(w)),
  };
};

const verdict = (price, ceiling) =>
  price <= ceiling
    ? 'at_or_below_ceiling'
    : price <= ceiling * (1 + Math.max(...GST_EXAMPLES) / 100)
      ? 'cannot_tell_gst'
      : 'above_with_max_gst';
const packCheck = (r, packSize, mrp) => {
  if (!(packSize > 0) || !['tablet', 'capsule', 'stent'].includes(r.unitKind)) return null;
  const max = +(r.ceiling * packSize).toFixed(2),
    at = (x) => +(max * (1 + x / 100)).toFixed(2);
  return {
    packSize,
    ceilingExclGst: max,
    withGstExamples: GST_EXAMPLES.map((x) => ({ ratePct: x, price: at(x) })),
    printedMrp: mrp > 0 ? mrp : null,
    verdict: mrp > 0 ? verdict(mrp, max) : null,
  };
};
const official = (rows, packSize, mrp) =>
  rows.map((r) => ({
    ...r,
    verified: Boolean(r.verified),
    packCheck:
      !r.revised && require('./freshness').ofCeiling(r.inForce).status === 'current'
        ? packCheck(r, packSize, mrp)
        : null,
  }));

// ---- shorthand and typo tolerance
const ALIASES = [
  [/\bpcm\b/g, 'paracetamol'],
  [/\bvit(?:amin)?\.? ?c\b/g, 'ascorbic acid'],
  [/\bvit(?:amin)?\.? ?d3\b/g, 'cholecalciferol'],
];
const applyAlias = (q) => ALIASES.reduce((t, [re, to]) => t.replace(re, to), normalizeText(q));
const lev = (a, b, max) => {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
};
let vocab = null,
  salts = null;
const getVocab = async () => {
  if (vocab) return vocab;
  const set = new Set((await Product.distinct('tokens')).filter((t) => /^[a-z]{4,}$/.test(t)));
  nppa.load().rows.forEach((r) =>
    normalizeText(r.drug)
      .split(/\s+/)
      .forEach((t) => t.length >= 4 && set.add(t)),
  );
  return (vocab = [...set]);
};
const getSalts = async () => {
  if (salts) return salts;
  const set = new Set(nppa.load().rows.map((r) => normalizeText(r.drug)));
  if (mongoose.connection.readyState === 1)
    (await Product.distinct('comps.name')).forEach((n) => n && set.add(n));
  return (salts = [...set].filter((n) => n.length > 2).sort());
};
const correctWord = async (t) => {
  if (!/^[a-z]{4,}$/.test(t)) return t;
  const v = await getVocab();
  if (v.includes(t)) return t;
  const max = t.length <= 5 ? 1 : 2;
  let best = null,
    bd = 9;
  for (const w of v) {
    if (w[0] !== t[0] || Math.abs(w.length - t.length) > max) continue;
    const d = lev(t, w, max);
    if (d < bd) {
      bd = d;
      best = w;
    }
  }
  return best && bd <= max ? best : t;
};

const UNIT_ONLY = new Set(['mg', 'mcg', 'g', 'gm', 'ml', 'iu']);
const tokenRegexes = (q) =>
  normalizeText(q)
    .split(/\s+/)
    .filter((t) => t && !UNIT_ONLY.has(t))
    .map((t) =>
      /^\d/.test(t) ? new RegExp(`^${esc(t.replace(/gm$/, 'g'))}([^\\d.]|$)`) : new RegExp(`^${esc(t)}`),
    );

// Brand names keep punctuation ("Relikast-LC", "30mg/40mg"); allow any separator, or none, between typed words.
const flexName = (t) => new RegExp(`^${t.split(/\s+/).filter(Boolean).map(esc).join('[^a-z0-9]*')}`);
const squash = (s) => s.replace(/[^a-z0-9]/g, '');
const findProducts = async (q) => {
  const ql = normalizeText(q),
    re = tokenRegexes(q);
  const [byName, byTokens] = await Promise.all([
    Product.find({ nameLower: flexName(ql) })
      .limit(80)
      .lean(),
    re.length
      ? Product.find({ $and: re.map((r) => ({ tokens: r })) })
          .limit(150)
          .lean()
      : [],
  ]);
  return {
    found: [...new Map([...byName, ...byTokens].map((x) => [String(x._id), x])).values()],
    base: byName.find((x) => squash(x.nameLower) === squash(ql)) || byName[0] || null,
    ql,
  };
};

const run = async (q, { packSize, mrp }) => {
  const p = parseQuery(q);
  let products = [],
    productStatus = 'ok';
  if (mongoose.connection.readyState !== 1) productStatus = 'database_unavailable';
  else if (!(await Product.estimatedDocumentCount())) productStatus = 'not_imported';
  else if (!(await Product.exists({ tokens: { $exists: true } }))) productStatus = 'reimport_needed';
  else {
    let { found, base, ql } = await findProducts(q);
    if (base) {
      // brand query: also list every brand with the same composition
      // Same strength is not enough: release type and form must match too (e.g. SR is not plain).
      const same = base.cmpKey ? await Product.find({ cmpKey: base.cmpKey }).limit(150).lean() : [];
      found = base.cmpKey ? [...new Map([base, ...same].map((x) => [String(x._id), x])).values()] : [base];
    }
    const byPrice = (a, b) => a.discontinued - b.discontinued || (a.perUnit ?? 1e9) - (b.perUnit ?? 1e9);
    const rest = found.filter((x) => !base || String(x._id) !== String(base._id)).sort(byPrice);
    products = (base ? [{ ...base, queried: true }, ...rest] : rest).slice(0, 25);
  }
  let rows = nppa.officialMatches(p.words, p.strengths, p.nums, p.form);
  if (!rows.length && products.length) {
    const c = products[0].comps;
    rows = nppa.officialMatches(
      c.flatMap((x) => normalizeText(x.name).split(/\s+/)),
      c.flatMap((x) => (x.strength ? nppa.strengthsOf(x.strength) : [])),
      [],
      products[0].packKind === 'tablet' ? 'tablet' : products[0].packKind === 'capsule' ? 'capsule' : null,
    );
  }
  const ceilingRow = rows.length === 1 && ['tablet', 'capsule'].includes(rows[0].unitKind) ? rows[0] : null;
  products = products.map((x) => ({
    ...x,
    vsCeiling:
      ceilingRow && x.perUnit != null && x.packKind === ceilingRow.unitKind
        ? {
            ceilingPerUnit: ceilingRow.ceiling,
            listedPerUnit: x.perUnit,
            suspectLow: x.perUnit < ceilingRow.ceiling * 0.2,
            verdict: verdict(x.perUnit, ceilingRow.ceiling),
          }
        : null,
  }));
  // one card per drug and form; the NPPA list has one row per pack size
  const groups = new Map();
  official(rows.slice(0, 40), packSize, mrp).forEach((r) => {
    const k = `${r.drug}|${r.form}`;
    if (!groups.has(k))
      groups.set(k, { drug: r.drug, form: r.form, order: r.order, inForce: r.inForce, packs: [] });
    groups.get(k).packs.push(r);
  });
  return { official: [...groups.values()].slice(0, 12), products, productStatus };
};

const search = async (q, opts = {}) => {
  const q1 = applyAlias(q);
  let out = await run(q1, opts);
  if (!out.official.length && !out.products.length) {
    // nothing found: try correcting spelling
    const fixed = (await Promise.all(q1.split(/\s+/).map(correctWord))).join(' ');
    if (fixed !== q1) {
      const again = await run(fixed, opts);
      if (again.official.length || again.products.length)
        out = { ...again, correctedFrom: q.trim(), correctedTo: fixed };
    }
  }
  return out;
};

const suggest = async (q) => {
  const q1 = applyAlias(q),
    ql = normalizeText(q1);
  if (ql.length < 2) return [];
  const go = async (text) => {
    const t = normalizeText(text),
      first = t.split(/\s+/)[0];
    const salt = (await getSalts())
      .filter((n) => n.startsWith(t) || n.includes(` ${t}`))
      .sort((a, b) => b.startsWith(t) - a.startsWith(t) || a.length - b.length)
      .slice(0, 4)
      .map((n) => ({
        type: 'salt',
        label: n.replace(/\b\w/g, (c) => c.toUpperCase()),
        sub: 'Generic name',
        value: n,
      }));
    let brands = [];
    if (mongoose.connection.readyState === 1 && (await Product.exists({ tokens: { $exists: true } }))) {
      const re = tokenRegexes(text);
      const rows = await Product.find({
        $or: [{ nameLower: flexName(t) }, ...(re.length ? [{ $and: re.map((r) => ({ tokens: r })) }] : [])],
      })
        .select('name manufacturer packLabel discontinued nameLower')
        .limit(60)
        .lean();
      const seen = new Set();
      brands = rows
        .sort(
          (a, b) =>
            a.discontinued - b.discontinued ||
            b.nameLower.startsWith(t) - a.nameLower.startsWith(t) ||
            a.name.length - b.name.length,
        )
        .filter((x) => !seen.has(x.nameLower) && seen.add(x.nameLower))
        .slice(0, 8)
        .map((x) => ({
          type: 'brand',
          label: x.name,
          sub: `${x.manufacturer} · ${x.packLabel}${x.discontinued ? ' · discontinued' : ''}`,
          value: x.name,
        }));
    }
    if (!brands.length)
      brands = require('./medicineKnowledge')
        .searchKnowledge(t)
        .filter((x) => x.matchedVia === 'brand')
        .map((x) => ({
          type: 'brand',
          label: x.matchedValue,
          sub: 'Example brand · check strength',
          value: x.matchedValue,
        }));
    return [...salt, ...brands].slice(0, 10);
  };
  let out = await go(q1);
  if (!out.length && ql.length >= 4) {
    const fixed = (await Promise.all(ql.split(/\s+/).map(correctWord))).join(' ');
    if (fixed !== ql) out = await go(fixed);
  }
  return out;
};

const sources = async () => {
  const n = nppa.load().rows.length;
  const count = mongoose.connection.readyState === 1 ? await Product.estimatedDocumentCount() : 0;
  return [
    {
      name: 'NPPA ceiling prices 2026',
      status: n ? 'loaded' : 'not_loaded',
      note: n
        ? `${n} formulations from the 2026 list (orders dated 25.03.2026 and later revisions). Imported from a supplied file and not yet checked against the gazette.`
        : 'Run the NPPA import script.',
    },
    {
      name: 'Brand listings dataset',
      status: count ? 'loaded' : 'not_loaded',
      note: count
        ? `${count.toLocaleString('en-IN')} brand listings. Listing prices as of November 2022, not official figures.`
        : 'Not imported yet. Run the medicine import script.',
    },
    {
      name: 'Pharma Sahi Daam (official NPPA lookup)',
      status: 'official_lookup',
      url: 'https://nppaipdms.gov.in/NPPA/PharmaSahiDaam/searchMedicine',
      note: 'Check the current price here before acting.',
    },
    {
      name: 'Jan Aushadhi (PMBI)',
      status: 'loaded',
      note: `Product and MRP list dated ${require('./datasets').JA_DATE}.`,
      url: 'https://janaushadhi.gov.in/product-portfolio/product-mrp-list',
    },
    {
      name: 'NPPA notified retail prices',
      status: 'loaded',
      note: 'Three 2026 notifications (31 Jul, 27 Aug, 2 Nov) only. Each applies to the named manufacturer.',
    },
    {
      name: 'Online and nearby pharmacies',
      status: 'user_quotes',
      note: 'No public price or stock feed. Prices you record, or a feed a pharmacy shares, are shown. BillLens does not scrape pharmacy sites.',
    },
  ];
};
module.exports = { search, suggest, sources, parseQuery, applyAlias, findProducts, lev };
