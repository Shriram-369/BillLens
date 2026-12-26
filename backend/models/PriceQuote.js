const mongoose = require('mongoose');
// A price seen at a pharmacy: typed by a user (visible only to them) or imported from a partner feed (owner null).
const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  cmpKey: { type: String, required: true, index: true },
  product: { type: String, required: true },
  pharmacy: { type: String, required: true },
  channel: { type: String, enum: ['online', 'local'], required: true },
  pin: { type: String, default: null },
  packQty: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true, min: 0.01 },
  inStock: { type: Boolean, default: null },
  asOf: { type: Date, default: Date.now },
  source: { type: String, default: 'user' },
  supplier: { type: String, default: null }, // who authorised a feed
});
schema.index({ cmpKey: 1, owner: 1, asOf: -1, _id: -1 });
module.exports = mongoose.models.PriceQuote || mongoose.model('PriceQuote', schema);
