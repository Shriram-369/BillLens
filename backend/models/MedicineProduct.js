const mongoose = require('mongoose');
// Brand listings imported from a supplied dataset and enriched medicine catalog entries.
// Prices are listing prices of unknown date, not official figures.
const ingredientSchema = new mongoose.Schema(
  {
    name: String,
    strength: String,
    unit: String,
  },
  { _id: false },
);

const dataSourceSchema = new mongoose.Schema(
  {
    name: String,
    url: { type: String, default: null },
    type: { type: String, default: 'catalog' },
    updatedAt: { type: Date, default: null },
  },
  { _id: false },
);

const schema = new mongoose.Schema(
  {
    importKey: { type: String, index: true, unique: true, sparse: true },
    tokens: { type: [String], index: true },
    name: String,
    nameLower: { type: String, index: true },
    brandNames: { type: [String], default: [] },
    genericName: { type: String, default: '', index: true },
    chemicalName: { type: String, default: '', index: true },
    aliases: { type: [String], default: [], index: true },
    barcode: { type: String, default: null, index: true },
    price: Number,
    priceDate: String,
    discontinued: Boolean,
    manufacturer: String,
    packLabel: String,
    packQty: Number,
    packKind: String,
    packSize: { type: Number, default: null },
    perUnit: Number,
    dosageForm: { type: String, default: '' },
    releaseType: { type: String, default: '' },
    route: { type: String, default: '' },
    comps: [{ _id: false, name: String, strength: String }],
    ingredients: { type: [ingredientSchema], default: [] },
    compKey: { type: String, index: true },
    compText: String,
    cmpKey: { type: String, index: true },
    fullComposition: Boolean,
    uses: { type: [String], default: [] },
    sideEffects: { type: [String], default: [] },
    warnings: { type: [String], default: [] },
    interactions: { type: [String], default: [] },
    storage: { type: String, default: '' },
    prescriptionRequired: { type: String, default: '' },
    dataSources: { type: [dataSourceSchema], default: [] },
    lastVerifiedAt: { type: Date, default: null },
  },
  { versionKey: false },
);
module.exports = mongoose.models.MedicineProduct || mongoose.model('MedicineProduct', schema);
