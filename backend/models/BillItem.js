const mongoose = require('mongoose');

const billItemSchema = new mongoose.Schema({
  auditSessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AuditSession',
    required: true,
    index: true,
  },
  sourceDocumentId: { type: mongoose.Schema.Types.ObjectId },
  sourceDocumentType: { type: String },
  itemName: { type: String, required: true },
  normalizedName: { type: String, required: true, index: true },
  category: {
    type: String,
    enum: ['procedure', 'medicine', 'diagnostic', 'consumable', 'room_charge', 'consultation', 'other'],
    default: 'other',
  },
  quantity: { type: Number, default: null }, // null = not on the document; never invented
  unitPrice: { type: Number, default: null },
  totalPrice: { type: Number, default: null },
  serviceDate: { type: String, default: null },
  packMrp: { type: Number, default: null },
  priceUnits: { type: Number, default: null },
  priceComposition: { type: String, default: '' },
  serviceCode: { type: String, default: null },
  pageNumber: { type: Number, default: 1 },
  confidence: { type: Number, default: 0.7 },
  sourceText: { type: String, default: null },
  extracted: { type: Object, default: null }, // what was read, kept unchanged for evidence
  needsReview: { type: Boolean, default: false },
  reviewReasons: [{ type: String }],
  confirmed: { type: Boolean, default: false },
});

module.exports = mongoose.model('BillItem', billItemSchema);
