// The three questions: am I paying more than necessary, is there a cheaper equivalent, where can I get it.
// Everything here is deterministic. Nothing approves a substitution.
const mongoose = require('mongoose');
const Product = require('../models/MedicineProduct');
const Quote = require('../models/PriceQuote');
const ds = require('./datasets');
const c = require('./composition');
const { findProducts, applyAlias } = require('./medicineService');

const dbUp = () => mongoose.connection.readyState === 1;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Turn typed text into candidate compositions. The person picks one; nothing is picked by guesswork.
const identify = async (query) => {
  const q = applyAlias(query);
  const found = new Map();
  const add = (key, label, via) => { if (key && !found.has(key)) found.set(key, { key, description: c.describeKey(key), matched: label, via }); };
  const typed = c.parseGeneric(query) || c.parseGeneric(q);
  if (typed?.key) add(typed.key, query.trim(), 'what you typed');
  if (dbUp()) {
    const { found: products, base } = await findProducts(q);
    const squash = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const exact = products.filter((p) => squash(p.name) === squash(query));
    for (const p of exact.length ? exact : [base, ...products].filter(Boolean)) add(p.cmpKey, p.name, 'brand dataset');
  }
  if (!typed?.key) {
    const words = q.split(/\s+/).filter((w) => w && !/^(tab|tablets?|cap|capsules?|mg)$/.test(w));
    const res = words.map((w) => new RegExp(`\\b${esc(w)}`, 'i'));
    ds.janAushadhi().filter((j) => j.key && words.length && res.every((r) => r.test(j.name))).forEach((j) => add(j.key, j.name, 'Jan Aushadhi list'));
  }
  return [...found.values()].slice(0, 10);
};

const searchLinks = (description) => {
  const q = encodeURIComponent(description.replace(/ (tablet|capsule)$/, ''));
  return [
    { name: 'Tata 1mg', url: `https://www.1mg.com/search/all?name=${q}` },
    { name: 'PharmEasy', url: `https://pharmeasy.in/search/all?name=${q}` },
    { name: 'Netmeds', url: `https://www.netmeds.com/products?q=${q}` },
    { name: 'Apollo Pharmacy', url: `https://www.apollopharmacy.in/search-medicines/${q}` },
  ];
};
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const round = (n) => (n == null ? null : +n.toFixed(2));

const compare = async ({ key, paid, packQty, pin, owner }) => {
  const perUnitPaid = paid > 0 && packQty > 0 ? paid / packQty : null;
  const jan = ds.janAushadhi().filter((j) => j.key === key);
  const janPriced = jan.filter((j) => j.perUnit != null).sort((a, b) => a.perUnit - b.perUnit);
  const ceilingRows = ds.ceilings().filter((r) => r.key === key);
  const retail = ds.retailPrices().filter((r) => r.key === key);

  let brands = [], brandCount = 0, brandStatus = 'ok';
  if (!dbUp()) brandStatus = 'database_unavailable';
  else if (!(await Product.exists({ cmpKey: { $ne: null } }))) brandStatus = 'not_imported';
  else {
    // Entries that list only two ingredients without the full composition may be hiding a third.
    const rows = await Product.find({ cmpKey: key, discontinued: false, perUnit: { $gt: 0 } }).sort({ perUnit: 1 }).limit(1000).lean();
    brandCount = rows.length;
    brands = rows.map((p) => ({ name: p.name, manufacturer: p.manufacturer, packLabel: p.packLabel, price: p.price, perUnit: p.perUnit, compositionMayBeIncomplete: !p.fullComposition && p.comps.length >= 2 }));
  }

  const quotes = dbUp() ? (await Quote.find({ cmpKey: key, $or: [{ owner }, { owner: null }] }).sort({ asOf: -1 }).limit(100).lean()) : [];
  const shaped = quotes.map((q) => ({ id: q._id, product: q.product, pharmacy: q.pharmacy, channel: q.channel, pin: q.pin, price: q.price, packQty: q.packQty, perUnit: +(q.price / q.packQty).toFixed(4), inStock: q.inStock, asOf: q.asOf, source: q.source, distanceKm: pin && q.pin ? ds.distanceKm(pin, q.pin) : null }))
    .sort((a, b) => a.perUnit - b.perUnit);

  const usableBrands = brands.filter((b) => !b.compositionMayBeIncomplete);
  const typical = median(usableBrands.map((b) => b.perUnit));
  const cheapest = [
    ...(janPriced[0] ? [{ source: 'Jan Aushadhi', name: janPriced[0].name, perUnit: janPriced[0].perUnit, dated: `PMBI list of ${ds.JA_DATE}` }] : []),
    ...(shaped.filter((q) => q.inStock !== false).slice(0, 1).map((q) => ({ source: q.source === 'feed' ? 'Pharmacy feed' : 'Price you recorded', name: `${q.product} at ${q.pharmacy}`, perUnit: q.perUnit, dated: new Date(q.asOf).toISOString().slice(0, 10) }))),
    ...(usableBrands[0] ? [{ source: 'Brand dataset', name: usableBrands[0].name, perUnit: usableBrands[0].perUnit, dated: 'old listing price, date unknown' }] : []),
  ].sort((a, b) => a.perUnit - b.perUnit);

  const ceiling = ceilingRows.length ? Math.max(...ceilingRows.map((r) => r.ceiling)) : null;
  const vsCeiling = perUnitPaid == null || ceiling == null ? null : perUnitPaid <= ceiling ? 'at_or_below_ceiling' : perUnitPaid <= ceiling * 1.12 ? 'cannot_tell_gst' : 'above_with_max_gst';
  const reference = cheapest.find((x) => x.source !== 'Brand dataset') || cheapest[0] || null;

  return {
    key, description: c.describeKey(key),
    payingMore: {
      paidPerUnit: round(perUnitPaid), ceilingPerUnit: ceiling, vsCeiling, typicalBrandPerUnit: round(typical),
      lowestPerUnit: reference ? round(reference.perUnit) : null, lowestSource: reference?.source || null,
      possibleSavingPerPack: perUnitPaid != null && reference && perUnitPaid > reference.perUnit ? round((perUnitPaid - reference.perUnit) * packQty) : null,
    },
    cheaper: cheapest.filter((x) => perUnitPaid == null || x.perUnit < perUnitPaid),
    janAushadhi: { asOf: ds.JA_DATE, items: jan },
    brands: { status: brandStatus, total: brandCount, items: brands.slice(0, 25) },
    government: {
      ceilings: ceilingRows.map((r) => ({ name: `${r.drug}, ${r.form}`, unit: r.unit, price: r.ceiling, order: r.order, inForce: r.inForce, verified: false })),
      retailPrices: retail.map((r) => ({ composition: r.composition, unit: r.unit, manufacturer: r.manufacturer, price: r.price, order: r.order, date: r.date, url: r.url, verified: false })),
    },
    online: { quotes: shaped.filter((q) => q.channel === 'online'), links: searchLinks(c.describeKey(key)) },
    nearby: pin ? { quotes: shaped.filter((q) => q.channel === 'local').sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9)), ...ds.nearbyKendras(pin) } : null,
    substitution: {
      approved: false,
      narrowTherapeuticIndex: c.isNarrowIndex(key),
      notice: 'Same listed ingredients, strength, form and release type. This is not an approval to switch. Ask your doctor or pharmacist before changing any medicine.',
    },
  };
};

module.exports = { identify, compare };
