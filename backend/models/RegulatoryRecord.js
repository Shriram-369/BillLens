const mongoose = require('mongoose');
// Regulatory records kept separate from prices and catalog items.
// One medicine can have records across jurisdictions (CDSCO India, US FDA, etc.).
const schema = new mongoose.Schema({
  cmpKey: { type: String, index: true, default: null },
  genericName: { type: String, required: true, index: true },
  regulator: { type: String, enum: ['CDSCO', 'FDA', 'OTHER'], required: true, index: true },
  jurisdiction: { type: String, required: true },
  status: { type: String, required: true },
  approvalDate: { type: String, default: null },
  approvalReference: { type: String, default: null },
  manufacturer: { type: String, default: null },
  marketer: { type: String, default: null },
  sourceName: { type: String, required: true },
  sourceUrl: { type: String, default: null },
  verificationStatus: { type: String, enum: ['verified', 'partial', 'not_found'], default: 'not_found' },
  notes: { type: String, default: '' },
  verifiedAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.models.RegulatoryRecord || mongoose.model('RegulatoryRecord', schema);
