// Usage: node scripts/importMedicines.js path/to/indian_medicine_data.csv [--limit N]
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const mongoose = require('mongoose');
const { parseCsv } = require('./csv');
const { parseProduct } = require('../services/medicineParse');
const Product = require('../models/MedicineProduct');

(async () => {
  const file = process.argv[2], li = process.argv.indexOf('--limit'), limit = li > 0 ? Number(process.argv[li + 1]) : Infinity;
  if (!file || !process.env.MONGODB_URI) { console.error('Usage: node scripts/importMedicines.js <csv> [--limit N]; MONGODB_URI must be set in backend/.env'); process.exit(1); }
  const rows = parseCsv(fs.readFileSync(file, 'utf8')).slice(1, 1 + limit).map((r) => parseProduct({ name: r[1], price: r[2], disc: r[3], mfr: r[4], pack: r[6], c1: r[7], c2: r[8] })).filter((p) => p.name && p.price >= 0);
  await mongoose.connect(process.env.MONGODB_URI);
  await Product.deleteMany({});
  for (let i = 0; i < rows.length; i += 5000) await Product.insertMany(rows.slice(i, i + 5000), { ordered: false });
  await Product.collection.createIndex({ compKey: 1, discontinued: 1, perUnit: 1 });
  console.log(`Imported ${rows.length} products`);
  await mongoose.disconnect();
})();
