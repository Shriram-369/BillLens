const mongoose = require('mongoose');
// User-submitted requests for missing medicines so the catalog can grow over time.
const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  query: { type: String, required: true, trim: true, maxlength: 160 },
  brandName: { type: String, default: '', trim: true, maxlength: 120 },
  genericName: { type: String, default: '', trim: true, maxlength: 160 },
  composition: { type: String, default: '', trim: true, maxlength: 240 },
  manufacturer: { type: String, default: '', trim: true, maxlength: 120 },
  barcode: { type: String, default: '', trim: true, maxlength: 40 },
  notes: { type: String, default: '', trim: true, maxlength: 500 },
  status: { type: String, enum: ['pending', 'reviewed', 'added'], default: 'pending' },
}, { timestamps: true });

module.exports = mongoose.models.MedicineRequest || mongoose.model('MedicineRequest', schema);
