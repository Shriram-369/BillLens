// Import a price feed from a pharmacy that has agreed in writing to share it.
// Usage: npm run import:quotes -- feed.csv --supplier "Name of the pharmacy that authorised this" [--dry-run]
// CSV header: composition,product,pharmacy,channel(online|local),pin,pack_qty,price,in_stock(yes|no),as_of(YYYY-MM-DD)
// composition is a generic description, e.g. "Paracetamol 650mg Tablet".
// A new date adds a price (keeping history); the same date again corrects it. Nothing is deleted.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const mongoose = require('mongoose');
const { parseCsv } = require('./csv');
const { feedRow } = require('../services/feed');
const Quote = require('../models/PriceQuote');

(async () => {
  const [file, ...args] = process.argv.slice(2);
  const supplier = args[args.indexOf('--supplier') + 1];
  const dry = args.includes('--dry-run');
  if (!file || !args.includes('--supplier') || !supplier || supplier.startsWith('--') || (!dry && !process.env.MONGODB_URI)) {
    console.error('Usage: npm run import:quotes -- feed.csv --supplier "Pharmacy name" [--dry-run]   (MONGODB_URI must be set)'); process.exit(1);
  }
  const [head, ...body] = parseCsv(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const rows = body.map((row) => feedRow(Object.fromEntries(head.map((h, j) => [h.trim(), (row[j] || '').trim()])), supplier));
  rows.forEach((r, i) => r.error && console.log(`Row ${i + 2} rejected: ${r.error}`));
  const good = rows.filter((r) => !r.error);
  let added = 0, corrected = 0;
  if (!dry && good.length) {
    await mongoose.connect(process.env.MONGODB_URI);
    for (const r of good) {
      const res = await Quote.updateOne(r.id, { $set: r.set }, { upsert: true, runValidators: true });
      if (res.upsertedCount) added += 1; else if (res.modifiedCount) corrected += 1;
    }
    await mongoose.disconnect();
  }
  console.log(dry ? `Dry run: ${good.length} rows would be imported, ${rows.length - good.length} rejected.` : `Added ${added}, corrected ${corrected}, unchanged ${good.length - added - corrected}, rejected ${rows.length - good.length}.`);
})();
