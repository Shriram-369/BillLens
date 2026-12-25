// Usage: node scripts/importMedicines.js path/to/updated_indian_medicine_data.csv [--limit N]
// Get the file with: npm run fetch:brands
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const mongoose = require('mongoose');
const { parseCsv } = require('./csv');
const { parseProduct } = require('../services/medicineParse');
const Product = require('../models/MedicineProduct');

(async () => {
  const file = process.argv[2], li = process.argv.indexOf('--limit'), limit = li > 0 ? Number(process.argv[li + 1]) : Infinity;
  if (!file || !process.env.MONGODB_URI) { console.error('Usage: node scripts/importMedicines.js <csv> [--limit N]; MONGODB_URI must be set in backend/.env'); process.exit(1); }
  const [head, ...body] = parseCsv(fs.readFileSync(file, 'utf8'));
  const col = (re) => head.findIndex((h) => re.test(h.trim()));
  const at = { name: col(/^name$/), price: col(/^price/), disc: col(/discontinued/i), mfr: col(/^manufacturer/), pack: col(/^pack_size/), c1: col(/^short_composition1/), c2: col(/^short_composition2/), salts: col(/^salt_composition/) };
  if (at.name < 0 || at.price < 0 || at.pack < 0 || at.c1 < 0) { console.error('Unexpected CSV columns:', head.join(', ')); process.exit(1); }
  const rows = body.slice(0, limit).map((r) => parseProduct(Object.fromEntries(Object.entries(at).map(([k, i]) => [k, i < 0 ? '' : r[i]])))).filter((p) => p.name && p.price > 0);
  await mongoose.connect(process.env.MONGODB_URI);
  await Product.deleteMany({});
  for (let i = 0; i < rows.length; i += 5000) await Product.insertMany(rows.slice(i, i + 5000), { ordered: false });
  await Product.syncIndexes();
  console.log(`Imported ${rows.length} products (${rows.filter((r) => r.cmpKey).length} comparable tablets/capsules)`);
  await mongoose.disconnect();
})();
