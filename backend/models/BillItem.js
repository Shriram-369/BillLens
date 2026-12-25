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
    enum: [
      'procedure',
      'medicine',
      'diagnostic',
      'consumable',
      'room_charge',
      'consultation',
      'other',
    ],
    default: 'other',
  },
  quantity: { type: Number, default: 1 },
  unitPrice: { type: Number, default: 0 },
  totalPrice: { type: Number, default: 0 },
  serviceDate: { type: String, default: null },
  serviceCode: { type: String, default: null },
  pageNumber: { type: Number, default: 1 },
  confidence: { type: Number, default: 0.7 },
});

module.exports = mongoose.model('BillItem', billItemSchema);
