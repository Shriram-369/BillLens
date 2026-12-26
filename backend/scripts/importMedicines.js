// Repeatable bulk import. Preserve manually enriched fields and unrelated records.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const { parseCsv } = require('./csv');
const { parseProduct } = require('../services/medicineParse');
const mongoose = require('mongoose');
const Product = require('../models/MedicineProduct');
const crypto = require('crypto');
async function run() {
  const file = process.argv[2],
    ix = process.argv.indexOf('--limit');
  if (!file || !process.env.MONGODB_URI) throw Error('Supply a CSV and MONGODB_URI');
  const csv = fs.readFileSync(file);
  const priceDate =
    crypto.createHash('sha256').update(csv).digest('hex') ===
    '1032846aa3e96db07631d1229ec3ec364e03cd505c1dcbd094f1ecd3f3fe75f5'
      ? require('../services/datasets').BRAND_PRICES_AS_OF
      : null;
  const [head, ...body] = parseCsv(csv.toString('utf8'));
  const col = (re) => head.findIndex((h) => re.test(h.trim()));
  const at = {
    name: col(/^name$/i),
    price: col(/^price/i),
    disc: col(/discontinued/i),
    mfr: col(/^manufacturer/i),
    pack: col(/^pack_size/i),
    c1: col(/^short_composition1/i),
    c2: col(/^short_composition2/i),
    salts: col(/^salt_composition/i),
    code: col(/^(barcode|ean|gtin)$/i),
  };
  if (at.name < 0 || at.pack < 0 || at.c1 < 0) throw Error('Unexpected CSV columns');
  await mongoose.connect(process.env.MONGODB_URI);
  await Product.init();
  let count = 0;
  const limit = ix < 0 ? body.length : Math.min(body.length, Number(process.argv[ix + 1]));
  for (let i = 0; i < limit; i += 1500) {
    const ops = [];
    for (const row of body.slice(i, Math.min(i + 1500, limit))) {
      const r = Object.fromEntries(Object.entries(at).map(([k, j]) => [k, row[j] || '']));
      if (!r.name.trim()) continue;
      const p = parseProduct(r);
      p.priceDate = priceDate;
      if (!(p.price > 0)) {
        p.price = null;
        p.perUnit = null;
      }
      if (r.code) p.barcode = r.code.trim();
      p.genericName = p.comps.map((c) => c.name).join(' + ');
      p.dosageForm = ['tablet', 'capsule'].includes(p.packKind)
        ? p.packKind
        : (
            p.name.match(
              /syrup|suspension|injection|cream|gel|ointment|drops|spray|inhaler|solution|powder/i,
            )?.[0] || ''
          ).toLowerCase();
      const importKey = crypto
        .createHash('sha256')
        .update(JSON.stringify([p.nameLower, p.manufacturer, p.packLabel, p.compKey]))
        .digest('hex');
      ops.push({ updateOne: { filter: { importKey }, update: { $set: p }, upsert: true } });
    }
    if (ops.length) await Product.collection.bulkWrite(ops, { ordered: false });
    count += ops.length;
  }
  console.log('Processed', count, 'listings');
}
run()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
