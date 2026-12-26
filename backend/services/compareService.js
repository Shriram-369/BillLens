// The three questions: am I paying more than necessary, is there a cheaper equivalent, where can I get it.
// Everything here is deterministic. Nothing approves a substitution.
const { maxGstPct } = require('./gst');
const { sameArea, applicableCeiling, estimate } = require('./billPrices');
const mongoose = require('mongoose');
const Product = require('../models/MedicineProduct');
const Quote = require('../models/PriceQuote');
const ds = require('./datasets');
const c = require('./composition');
const fresh = require('./freshness');
const { findProducts, applyAlias } = require('./medicineService');

const dbUp = () => mongoose.connection.readyState === 1;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Turn typed text into candidate compositions. The person picks one; nothing is picked by guesswork.
const identify = async (query) => {
  const q = applyAlias(query);
  const found = new Map();
  const add = (key, label, via) => {
    if (key && !found.has(key)) found.set(key, { key, description: c.describeKey(key), matched: label, via });
  };
  const basic = query
    .toLowerCase()
    .replace(/\b(tab(lets?)?|cap(sules?)?)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  for (const entry of Object.values(require('./medicineKnowledge').KNOWLEDGE)) {
    const label = entry.exampleBrands.find((x) => x.toLowerCase() === basic && /\d/.test(x));
    if (
      label &&
      entry.defaultKey &&
      require('./billPrices').keyFor({
        itemName: query,
        priceComposition: c.describeKey(entry.defaultKey),
      }) === entry.defaultKey
    )
      add(entry.defaultKey, label, 'example brand · verify pack');
  }
  const typed = c.parseGeneric(query) || c.parseGeneric(q);
  if (typed?.key) add(typed.key, query.trim(), 'what you typed');
  if (dbUp()) {
    const { found: products, base } = await findProducts(q);
    const squash = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const exact = products.filter((p) => squash(p.name) === squash(query));
    for (const p of exact.length ? exact : [base, ...products].filter(Boolean))
      if (!p.discontinued && (p.fullComposition || p.comps?.length === 1))
        add(p.cmpKey, p.name, 'brand dataset');
  }
  if (!typed?.key) {
    const words = q.split(/\s+/).filter((w) => w && !/^(tab|tablets?|cap|capsules?|mg)$/.test(w));
    const res = words.map((w) => new RegExp(`\\b${esc(w)}`, 'i'));
    ds.janAushadhi()
      .filter((j) => j.key && words.length && res.every((r) => r.test(j.name)))
      .forEach((j) => add(j.key, j.name, 'Jan Aushadhi list'));
  }
  // Say what each choice has to compare against, so the person is not left guessing.
  return [...found.values()]
    .filter(
      (f) =>
        require('./billPrices').keyFor({ itemName: query, priceComposition: f.description }) === f.key &&
        (f.via !== 'what you typed' ||
          ds.janAushadhi().some((j) => j.key === f.key) ||
          ds.ceilings().some((j) => j.key === f.key)),
    )
    .slice(0, 10)
    .map((f) => ({
      ...f,
      has: {
        janAushadhi: ds.janAushadhi().some((j) => j.key === f.key && j.perUnit != null),
        ceiling: ds.ceilings().some((r) => r.key === f.key),
      },
    }));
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
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null;
};
const round = (n) => (n == null ? null : +n.toFixed(2));

// A series is one product from one source; different products are never joined into a trend.
const history = (key, quotes) => {
  const series = new Map();
  const add = (label, date, perUnit) => {
    if (!series.has(label)) series.set(label, new Map());
    series.get(label).set(date, round(perUnit));
  };
  for (const list of ds.janHistory())
    for (const j of list.items)
      if (j.key === key && j.perUnit != null)
        add(`Jan Aushadhi: ${j.name} (${j.packLabel})`, list.date, j.perUnit);
  const official = (rows, date) =>
    rows
      .filter((r) => r.key === key)
      .forEach((r) =>
        add(
          `NPPA ceiling, excl. GST: ${r.drug}, ${r.form}`.replace(/\s+/g, ' ').toLowerCase(),
          date,
          r.ceiling,
        ),
      );
  official(ds.olderCeilings(), ds.OLD_CEILING_DATE);
  official(ds.ceilings(), '2026-04-01');
  for (const q of [...quotes].reverse())
    add(
      `${q.product} at ${q.pharmacy} (${q.packQty})`,
      new Date(q.asOf).toISOString().slice(0, 10),
      q.perUnit,
    );
  return [...series].map(([label, m]) => {
    const points = [...m]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, perUnit]) => ({ date, perUnit }));
    const first = points[0].perUnit,
      last = points[points.length - 1].perUnit;
    return {
      label,
      points,
      changePct: points.length > 1 && first > 0 ? +(((last - first) / first) * 100).toFixed(1) : null,
    };
  });
};

const compare = async ({ key, paid, packQty, pin, owner, billDate }) => {
  const perUnitPaid = paid > 0 && packQty > 0 ? paid / packQty : null;
  const jan = ds.janAushadhi().filter((j) => j.key === key);
  const janPriced = jan.filter((j) => j.perUnit != null).sort((a, b) => a.perUnit - b.perUnit);
  const ceilingRows = ds.ceilings().filter((r) => r.key === key);
  const retail = ds.retailPrices().filter((r) => r.key === key);

  let brands = [],
    brandCount = 0,
    brandStatus = 'ok';
  if (!dbUp()) brandStatus = 'database_unavailable';
  else if (!(await Product.exists({ cmpKey: { $ne: null } }))) brandStatus = 'not_imported';
  else {
    // Entries that list only two ingredients without the full composition may be hiding a third.
    const rows = await Product.find({ cmpKey: key, discontinued: false, perUnit: { $gt: 0 } })
      .sort({ perUnit: 1 })
      .limit(1000)
      .lean();
    brandCount = rows.length;
    brands = rows.map((p) => ({
      name: p.name,
      manufacturer: p.manufacturer,
      packLabel: p.packLabel,
      price: p.price,
      perUnit: p.perUnit,
      priceDate: p.priceDate,
      compositionMayBeIncomplete: !p.fullComposition && p.comps.length >= 2,
    }));
  }

  const quotes = dbUp()
    ? await Quote.find({ cmpKey: key, $or: [{ owner }, { owner: null, source: 'feed' }] })
        .sort({ asOf: -1, _id: -1 })
        .limit(500)
        .lean()
    : [];
  const all = quotes.map((q) => ({
    id: q._id,
    product: q.product,
    pharmacy: q.pharmacy,
    channel: q.channel,
    pin: q.pin,
    price: q.price,
    packQty: q.packQty,
    perUnit: +(q.price / q.packQty).toFixed(4),
    inStock: q.inStock,
    asOf: q.asOf,
    source: q.source,
    supplier: q.supplier,
    distanceKm: pin && q.pin ? ds.distanceKm(pin, q.pin) : null,
  }));
  // Only the latest price for a product at a shop is its price now; earlier ones are history.
  const latest = new Map();
  for (const q of all) {
    const id = [q.source, q.supplier, q.channel, q.pharmacy, q.pin, q.product, q.packQty]
      .join('|')
      .toLowerCase();
    if (!latest.has(id)) {
      const freshness = fresh.of('quote', q.asOf);
      if (q.channel === 'local' && Date.now() - new Date(q.asOf) > 7 * 86400000) {
        freshness.usableForSavings = false;
        freshness.status = 'expired';
      }
      latest.set(id, { ...q, freshness });
    }
  }
  const shaped = [...latest.values()]
    .filter((q) => q.channel === 'online' || sameArea(pin, q.pin))
    .sort((a, b) => a.perUnit - b.perUnit);
  const janFresh = fresh.of('janaushadhi', ds.JA_DATE);

  const usableBrands = brands.filter((b) => !b.compositionMayBeIncomplete);
  const typical = median(usableBrands.map((b) => b.perUnit));
  // Savings come only from dated prices that have not expired. Undated brand listings are never counted.
  const nearEnough = shaped.filter(
    (q) =>
      q.inStock === true &&
      q.freshness.usableForSavings &&
      (q.channel === 'online' || Date.now() - new Date(q.asOf) <= 7 * 86400000),
  );
  const cheapest = [
    ...(janPriced[0] && janFresh.usableForSavings
      ? [
          {
            source: 'Jan Aushadhi',
            name: janPriced[0].name,
            perUnit: janPriced[0].perUnit,
            dated: `PMBI list of ${ds.JA_DATE}`,
            freshness: janFresh,
          },
        ]
      : []),
    ...nearEnough.slice(0, 1).map((q) => ({
      source: q.source === 'feed' ? 'Pharmacy feed' : 'Price you recorded',
      name: `${q.product} at ${q.pharmacy}`,
      perUnit: q.perUnit,
      dated: q.freshness.asOf,
      freshness: q.freshness,
    })),
  ].sort((a, b) => a.perUnit - b.perUnit);
  const packOptions =
    paid > 0 && Number.isInteger(packQty) && packQty > 0
      ? [
          ...janPriced
            .filter((j) => janFresh.usableForSavings && j.packQty > 0)
            .map((j) => ({
              ...estimate(paid, packQty, j.mrp, j.packQty),
              name: 'Jan Aushadhi list · stock unknown',
            })),
          ...nearEnough.map((q) => ({
            ...estimate(paid, packQty, q.price, q.packQty),
            name: q.pharmacy + ' · ' + q.freshness.asOf,
          })),
        ].sort((a, b) => a.cost - b.cost)
      : [];
  const notCounted = [
    ...(janPriced[0] && !janFresh.usableForSavings
      ? [`The PMBI list of ${ds.JA_DATE} is too old to count.`]
      : []),
    ...(shaped.some((q) => !q.freshness.usableForSavings)
      ? [`Only local stock reports from the last seven days and online prices up to 90 days old are counted.`]
      : []),
    ...(usableBrands.length
      ? ['Historical brand listings are excluded from current price differences.']
      : []),
  ];

  const ceiling = applicableCeiling(ceilingRows, billDate)?.ceiling ?? null;
  const vsCeiling =
    perUnitPaid == null || ceiling == null
      ? null
      : perUnitPaid <= ceiling
        ? 'at_or_below_ceiling'
        : perUnitPaid <= ceiling * (1 + maxGstPct(billDate) / 100)
          ? 'cannot_tell_gst'
          : 'above_with_max_gst';
  const reference = cheapest[0] || null;

  return {
    key,
    description: c.describeKey(key),
    payingMore: {
      wholePack: packOptions[0] || null,
      gstAssumption: maxGstPct(billDate),
      paidPerUnit: round(perUnitPaid),
      ceilingPerUnit: ceiling,
      vsCeiling,
      typicalOldListingPerUnit: round(typical),
      notCounted,
      lowestPerUnit: reference ? round(reference.perUnit) : null,
      lowestSource: reference?.source || null,
      possibleSavingPerPack:
        perUnitPaid != null && reference && perUnitPaid > reference.perUnit
          ? round((perUnitPaid - reference.perUnit) * packQty)
          : null,
    },
    cheaper: cheapest.filter((x) => perUnitPaid == null || x.perUnit < perUnitPaid),
    janAushadhi: { asOf: ds.JA_DATE, freshness: janFresh, items: jan },
    history: history(key, all),
    brands: {
      pricesAsOf:
        brands.length && brands.every((b) => b.priceDate === ds.BRAND_PRICES_AS_OF)
          ? ds.BRAND_PRICES_AS_OF
          : null,
      status: brandStatus,
      total: brandCount,
      items: brands.slice(0, 25),
    },
    government: {
      ceilings: ceilingRows.map((r) => ({
        name: `${r.drug}, ${r.form}`,
        unit: r.unit,
        price: r.ceiling,
        order: r.order,
        inForce: r.inForce,
        freshness: r.revised ? { status: 'expired' } : fresh.ofCeiling(r.inForce),
        revised: r.revised,
        verified: Boolean(r.verified),
        verifiedAgainst: r.verifiedAgainst || null,
      })),
      retailPrices: retail.map((r) => ({
        composition: r.composition,
        unit: r.unit,
        manufacturer: r.manufacturer,
        price: r.price,
        order: r.order,
        date: r.date,
        url: r.url,
        verified: false,
      })),
    },
    online: { quotes: shaped.filter((q) => q.channel === 'online'), links: searchLinks(c.describeKey(key)) },
    nearby: pin
      ? {
          quotes: shaped
            .filter((q) => q.channel === 'local')
            .sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9)),
          ...ds.nearbyKendras(pin),
        }
      : null,
    substitution: {
      approved: false,
      narrowTherapeuticIndex: c.isNarrowIndex(key),
      notice:
        'Same listed ingredients, strength, form and release type. This is not an approval to switch. Ask your doctor or pharmacist before changing any medicine.',
    },
  };
};

module.exports = { identify, compare };
