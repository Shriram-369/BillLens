const mongoose = require('mongoose');
// Brand listings imported from a supplied dataset. Prices are listing prices of unknown date, not official figures.
const schema = new mongoose.Schema({
  tokens: { type: [String], index: true }, name: String, nameLower: { type: String, index: true }, price: Number, discontinued: Boolean, manufacturer: String,
  packLabel: String, packQty: Number, packKind: String, perUnit: Number,
  comps: [{ _id: false, name: String, strength: String }], compKey: { type: String, index: true }, compText: String,
  cmpKey: { type: String, index: true }, fullComposition: Boolean,
}, { versionKey: false });
module.exports = mongoose.models.MedicineProduct || mongoose.model('MedicineProduct', schema);
