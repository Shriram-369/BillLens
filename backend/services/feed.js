// Checks one row of a pharmacy's price feed. A row without a real, past date is refused: undated prices are how stale savings happen.
const { parseGeneric } = require('./composition');

const feedRow = (r, supplier, now = Date.now()) => {
  const key = parseGeneric(r.composition)?.key;
  const asOf = /^\d{4}-\d{2}-\d{2}$/.test(r.as_of || '') ? new Date(`${r.as_of}T00:00:00Z`) : null;
  const price = Number(r.price),
    packQty = Number(r.pack_qty);
  const error = !key
    ? 'composition not understood'
    : !asOf || Number.isNaN(asOf.getTime())
      ? 'as_of must be YYYY-MM-DD'
      : asOf.toISOString().slice(0, 10) !== r.as_of || asOf.getTime() > now
        ? 'as_of is in the future'
        : !r.product || !r.pharmacy
          ? 'product and pharmacy are required'
          : !['online', 'local'].includes(r.channel)
            ? 'channel must be online or local'
            : r.pin && !/^[1-9]\d{5}$/.test(r.pin)
              ? 'pin must have 6 digits'
              : !(price > 0 && price <= 1e6) ||
                  !(Number.isInteger(packQty) && packQty >= 1 && packQty <= 1000)
                ? 'check price and pack_qty'
                : null;
  if (error) return { error };
  const id = {
    owner: null,
    source: 'feed',
    supplier,
    cmpKey: key,
    product: r.product,
    pharmacy: r.pharmacy,
    channel: r.channel,
    pin: r.pin || null,
    packQty,
    asOf,
  };
  return { id, set: { price, inStock: r.in_stock ? /^y/i.test(r.in_stock) : null } };
};
module.exports = { feedRow };
