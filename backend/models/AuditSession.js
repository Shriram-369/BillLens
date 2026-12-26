const mongoose = require('mongoose');

const dischargeSummarySchema = new mongoose.Schema(
  {
    procedures: [{ type: String }],
    diagnoses: [{ type: String }],
    medicines: [{ type: String }],
    tests: [{ type: String }],
    otherRelevantInformation: [{ type: String }],
  },
  { _id: false },
);

const auditSessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, index: true, required: true },
    isDemo: { type: Boolean, default: false },
    primaryDocumentId: mongoose.Schema.Types.ObjectId,
    revision: { type: Number, default: 0 },
    busyToken: { type: String, select: false },
    busyUntil: { type: Date, select: false },
    patientName: { type: String, default: null },
    hospitalName: { type: String, default: null },
    billNumber: { type: String, default: null },
    billDate: { type: String, default: null },
    totalAmount: { type: Number, default: 0 },
    adjustments: { discount: { type: Number, default: 0 }, tax: { type: Number, default: 0 } }, // read from the bill
    dischargeSummary: {
      type: dischargeSummarySchema,
      default: () => ({
        procedures: [],
        diagnoses: [],
        medicines: [],
        tests: [],
        otherRelevantInformation: [],
      }),
    },
    extractionWarnings: [{ type: String }],
    aiConsent: { type: Boolean, default: false },
    // Permission for Ask BillLens and translated explanations only; it never sends documents.
    askConsent: { type: Boolean, default: false },
    medicines: [
      {
        asWritten: String,
        name: String,
        strength: String,
        form: String,
        handwritten: Boolean,
        uncertain: Boolean,
        alternatives: [String],
        confidence: Number,
        sourceDocumentId: mongoose.Schema.Types.ObjectId,
        page: Number,
        confirmed: { type: Boolean, default: false },
        reviewReasons: [String],
      },
    ],
    status: {
      type: String,
      enum: ['created', 'uploaded', 'extracted', 'reviewed', 'analyzed', 'failed'],
      default: 'created',
    },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

auditSessionSchema.index({ owner: 1, createdAt: -1 });
module.exports = mongoose.model('AuditSession', auditSessionSchema);
