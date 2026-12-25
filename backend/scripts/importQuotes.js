// Import a price feed from a pharmacy that has agreed to share it.
// CSV header: composition,product,pharmacy,channel(online|local),pin,pack_qty,price,in_stock(yes|no),as_of(YYYY-MM-DD)
// composition is a generic description, e.g. "Paracetamol 650mg Tablet". Usage: npm run import:quotes -- feed.csv
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const mongoose = require('mongoose');
const { parseCsv } = require('./csv');
const { parseGeneric } = require('../services/composition');
const Quote = require('../models/PriceQuote');

(async () => {
  const file = process.argv[2];
  if (!file || !process.env.MONGODB_URI) { console.error('Usage: npm run import:quotes -- feed.csv (MONGODB_URI must be set)'); process.exit(1); }
  const [head, ...body] = parseCsv(fs.readFileSync(file, 'utf8'));
  await mongoose.connect(process.env.MONGODB_URI);
  let ok = 0; const bad = [];
  for (const [i, row] of body.entries()) {
    const r = Object.fromEntries(head.map((h, j) => [h.trim(), (row[j] || '').trim()]));
    const key = parseGeneric(r.composition)?.key;
    const doc = new Quote({ owner: null, cmpKey: key, product: r.product, pharmacy: r.pharmacy, channel: r.channel, pin: r.pin || null, packQty: r.pack_qty, price: r.price, inStock: r.in_stock ? /^y/i.test(r.in_stock) : null, asOf: r.as_of || undefined, source: 'feed' });
    if (!key || doc.validateSync()) { bad.push(i + 2); continue; }
    await doc.save(); ok += 1;
  }
  console.log(`Imported ${ok} quotes.${bad.length ? ` Skipped rows: ${bad.join(', ')}` : ''}`);
  await mongoose.disconnect();
})();
