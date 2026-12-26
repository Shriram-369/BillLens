const ds = require('./datasets');
const c = require('./composition');
const fresh = require('./freshness');
const Quote = require('../models/PriceQuote');
const Product = require('../models/MedicineProduct');
const { parseBillDate } = require('./gst');

const money = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const primaryRows = (session, items) => {
  const actual = items.filter((i) => i.sourceDocumentType !== 'medical_estimate');
  const id =
    session.primaryDocumentId ||
    (actual.find((i) => i.sourceDocumentType === 'hospital_bill') || actual.find((i) => i.sourceDocumentId))
      ?.sourceDocumentId;
  return actual.filter((i) => !i.sourceDocumentId || String(i.sourceDocumentId) === String(id));
};
const sameArea = (pin, shop) => {
  if (!pin || !shop) return false;
  if (pin === shop) return true;
  const km = ds.distanceKm(pin, shop);
  return km != null && km <= 15;
};
// Most recent observation wins, even when it reports an item out of stock.
function available(quotes, pin, now = Date.now()) {
  const seen = new Set();
  return [...quotes]
    .filter((q) => q.channel === 'local' && sameArea(pin, q.pin) && q.asOf && +new Date(q.asOf) <= now)
    .sort((a, b) => new Date(b.asOf) - new Date(a.asOf))
    .filter((q) => {
      const id = JSON.stringify([
        q.source,
        q.supplier,
        q.pharmacy,
        q.pin,
        q.product,
        q.packQty,
        q.cmpKey,
      ]).toLowerCase();
      if (seen.has(id)) return false;
      seen.add(id);
      return (
        q.inStock === true &&
        now - new Date(q.asOf) <= 7 * 86400000 &&
        q.price > 0 &&
        Number.isInteger(q.packQty) &&
        q.packQty > 0
      );
    });
}
function estimate(total, units, packPrice, packQty) {
  const packs = Math.ceil(units / packQty);
  const cost = money(packs * packPrice);
  return {
    packQty,
    packPrice,
    packs,
    cost,
    perUnit: money(packPrice / packQty),
    difference: money(total - cost),
    proratedDifference: money(total - (units * packPrice) / packQty),
  };
}
function applicableCeiling(rows, date) {
  const asOf = date ? parseBillDate(date) : Date.now();
  if (asOf == null || asOf > Date.now()) return null;
  const usable = rows
    .filter((r) => !r.revised && r.ceiling > 0 && fresh.ofCeiling(r.inForce, asOf).status === 'current')
    .sort((a, b) => parseBillDate(b.inForce) - parseBillDate(a.inForce));
  const best = usable[0];
  if (!best || usable.some((r) => r.inForce === best.inForce && r.ceiling !== best.ceiling)) return null;
  return best;
}
// A user can transcribe a branded pack, but must correct conflicting bill details first.
function keyFor(item) {
  const label = String(item.itemName || '');
  const candidate = c.parseGeneric(item.priceComposition || label);
  if (!candidate?.key) return null;
  if (!item.priceComposition) return candidate.key;
  const bare = label
    .trim()
    .match(/^[a-z][a-z -]+[ -](\d+(?:\.\d+)?)(?:\s+(?:tab(?:let)?s?|cap(?:sule)?s?))?$/i);
  if (
    bare &&
    candidate.components.length === 1 &&
    candidate.components[0].strength.endsWith('mg') &&
    parseFloat(candidate.components[0].strength) !== Number(bare[1])
  )
    return null;
  if (/\b(syrup|suspension|syp|injection|inj|vial|drops|cream|gel|ointment|inhaler|ml)\b/i.test(label))
    return null;
  for (const [fn, field] of [
    [c.formOf, 'form'],
    [c.variantOf, 'variant'],
    [c.releaseOf, 'release'],
  ]) {
    const printed = fn(label);
    if (printed && printed !== candidate[field]) return null;
  }
  const stated = [...label.matchAll(/\d+(?:\.\d+)?\s*(?:mcg|mg|gm|g|iu)\b/gi)]
    .map((m) => c.canonicalStrength(m[0]))
    .sort();
  if (
    stated.length &&
    stated.join('|') !==
      candidate.components
        .map((x) => x.strength)
        .sort()
        .join('|')
  )
    return null;
  const printed = c.parseGeneric(label);
  if (
    printed?.key &&
    printed.key !== candidate.key &&
    (ds.ceilings().some((x) => x.key === printed.key) || ds.janAushadhi().some((x) => x.key === printed.key))
  )
    return null;
  return candidate.key;
}
async function billPrices(session, items, pin) {
  const lines = primaryRows(session, items).filter((i) => i.category === 'medicine');
  const keys = [...new Set(lines.map(keyFor).filter(Boolean))];
  const [quotes, brands] = keys.length
    ? await Promise.all([
        pin
          ? Quote.find({
              channel: 'local',
              cmpKey: { $in: keys },
              asOf: { $gte: new Date(Date.now() - 8 * 86400000) },
              $or: [{ owner: session.owner }, { owner: null, source: 'feed' }],
            })
              .sort({ asOf: -1, _id: -1 })
              .lean()
          : [],
        Product.distinct('cmpKey', { cmpKey: { $in: keys }, discontinued: false, fullComposition: true }),
      ])
    : [[], []];
  const local = available(quotes, pin);
  const jan = ds.janAushadhi();
  const priceAge = fresh.of('janaushadhi', ds.JA_DATE);
  const rows = lines.map((i) => {
    const key = keyFor(i),
      units = i.priceUnits;
    const row = {
      itemName: i.itemName,
      quantity: i.quantity,
      units,
      total: i.totalPrice,
      page: i.pageNumber,
    };
    if (
      !key ||
      !(
        brands.includes(key) ||
        jan.some((j) => j.key === key) ||
        ds.ceilings().some((r) => r.key === key) ||
        local.some((q) => q.cmpKey === key)
      )
    )
      return {
        ...row,
        reason: 'No exact formulation match. Check the generic name, strength, release and form in Review.',
      };
    if (!Number.isInteger(units) || units <= 0 || units > 10000 || !(i.totalPrice > 0))
      return {
        ...row,
        key,
        reason: 'Confirm the total number of individual tablets or capsules for this charge in Review.',
      };
    const listed = priceAge.usableForSavings
      ? jan
          .filter((j) => j.key === key && j.mrp > 0 && j.packQty > 0)
          .map((j) => ({
            ...estimate(i.totalPrice, units, j.mrp, j.packQty),
            name: j.name,
            date: ds.JA_DATE,
          }))
          .sort((a, b) => a.cost - b.cost)[0]
      : null;
    const shops = local
      .filter((q) => q.cmpKey === key)
      .map((q) => ({
        ...estimate(i.totalPrice, units, q.price, q.packQty),
        pharmacy: q.pharmacy,
        product: q.product,
        source: q.source,
        pin: q.pin,
        distanceKm: pin === q.pin ? 0 : ds.distanceKm(pin, q.pin),
        date: new Date(q.asOf).toISOString().slice(0, 10),
      }))
      .filter((q) => q.difference > 0)
      .sort((a, b) => a.cost - b.cost)
      .slice(0, 4);
    return {
      ...row,
      key,
      description: c.describeKey(key),
      paidPerUnit: money(i.totalPrice / units),
      listed,
      shops,
    };
  });
  return { rows, pin, nearby: pin && rows.length ? ds.nearbyKendras(pin, 5, 15) : null };
}
module.exports = { primaryRows, sameArea, available, estimate, applicableCeiling, billPrices, keyFor };
