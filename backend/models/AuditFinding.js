const mongoose = require('mongoose');

const auditFindingSchema = new mongoose.Schema({
  auditSessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AuditSession',
    required: true,
    index: true,
  },
  itemName: { type: String, required: true },
  category: { type: String, default: 'other' },
  findingType: {
    type: String,
    enum: [
      'arithmetic_mismatch',
      'duplicate_charge',
      'missing_documentation',
      'reference_price_deviation',
      'consumable_markup',
      'no_reference_available',
    ],
    required: true,
  },
  findingCategoryLabel: { type: String, default: '' },
  description: { type: String, required: true },
  evidence: [{ type: String }],
  sources: [{ _id: false, documentId: mongoose.Schema.Types.ObjectId, documentName: String, page: Number, text: String }],
  riskLevel: {
    type: String,
    enum: ['low', 'medium', 'high'],
    required: true,
  },
  confidence: { type: Number, min: 0, max: 1, required: true },
  recommendation: { type: String, required: true },
  referenceSource: { type: String, default: 'Deterministic Audit Engine' },
  hospitalPrice: { type: Number, default: null },
  referencePrice: { type: Number, default: null },
  priceDifference: { type: Number, default: null },
  percentageDifference: { type: Number, default: null },
  benchmarkDate: { type: String, default: null },
  aiExplanation: { type: String, default: null },
  suggestedQuestions: [{ type: String }],
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('AuditFinding', auditFindingSchema);
