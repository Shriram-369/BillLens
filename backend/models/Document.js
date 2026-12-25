const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema({
  auditSessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AuditSession',
    required: true,
    index: true,
  },
  originalName: { type: String, required: true },
  documentType: {
    type: String,
    enum: ['hospital_bill', 'discharge_summary', 'pharmacy_bill', 'medical_estimate', 'prescription', 'diagnostic_report', 'other', 'unclassified'],
    required: true,
  },
  mimeType: { type: String, required: true },
  localPath: { type: String, default: null },
  storagePublicId: { type: String, default: null },
  storageResourceType: { type: String, default: null },
  fileUrl: { type: String, default: null },
  extractedText: { type: String, default: '' },
  sha256: { type: String, default: null }, // lets anyone check the stored original is unchanged
  pages: [{ _id: false, page: Number, method: String, confidence: Number }],
  classification: { type: Object, default: null },
  typeLocked: { type: Boolean, default: false },
  extractedData: { type: Object, default: null },
  ocrLines: { type: Array, default: [] },
  ocrConfidence: { type: Number, default: null },
  extractionStatus: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed'],
    default: 'pending',
  },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Document', documentSchema);
