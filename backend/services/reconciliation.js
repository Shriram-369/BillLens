// Work in integer paise. Never combine estimates, invoices and pharmacy receipts.
const { primaryRows } = require('./billPrices');
const Document = require('../models/Document');
const cents = (x) => Math.round(Number(x) * 100);
const rupees = (p) => p / 100;
function reconcile(session, items) {
  const complete =
    items.length > 0 && items.every((i) => i.totalPrice != null && Number.isFinite(Number(i.totalPrice)));
  const sum = items.reduce((n, i) => n + cents(i.totalPrice || 0), 0);
  const tax = cents(session.adjustments?.tax || 0),
    discount = cents(session.adjustments?.discount || 0);
  const declared = session.totalAmount > 0 ? cents(session.totalAmount) : null;
  const inclusive =
    declared != null &&
    (tax || discount) &&
    Math.abs(declared - sum) < Math.abs(declared - (sum + tax - discount));
  const expected = inclusive ? sum : sum + tax - discount;
  const delta = declared == null || !complete ? null : rupees(declared - expected);
  return {
    complete,
    subtotal: rupees(sum),
    tax: rupees(tax),
    discount: rupees(discount),
    adjustmentsIncluded: Boolean(inclusive),
    expected: rupees(expected),
    declared: declared == null ? null : rupees(declared),
    delta,
    balanced: delta == null ? null : Math.abs(delta) <= 1,
  };
}
function grouped(items) {
  const map = new Map();
  for (const item of items) {
    // Deliberately preserve decimal points, strengths, qualifiers and pack punctuation.
    const k = item.itemName.toLowerCase().replace(/\s+/g, ' ').trim();
    const row = map.get(k) || { name: item.itemName, amount: 0, pages: new Set(), missing: false };
    row.missing ||= item.totalPrice == null;
    row.amount += cents(item.totalPrice || 0);
    if (item.sourceDocumentId) row.pages.add(item.pageNumber || 1);
    map.set(k, row);
  }
  return map;
}
function compareDocuments(session, items, docs) {
  const lines = primaryRows(session, items);
  const final = grouped(lines);
  const primary = docs.find((d) => String(d._id) === String(session.primaryDocumentId));
  const estimates = [];
  for (const doc of docs.filter((d) => d.documentType === 'medical_estimate')) {
    const projected = grouped(items.filter((i) => String(i.sourceDocumentId) === String(doc._id)));
    const changes = [];
    for (const key of new Set([...projected.keys(), ...final.keys()])) {
      const a = projected.get(key),
        b = final.get(key);
      const before = a && !a.missing ? rupees(a.amount) : null,
        after = b && !b.missing ? rupees(b.amount) : null;
      if (before === after && before != null) continue;
      changes.push({
        name: (b || a).name,
        before,
        after,
        difference: before != null && after != null ? rupees(b.amount - a.amount) : null,
        estimatePages: [...(a?.pages || [])],
        billPages: [...(b?.pages || [])],
      });
    }
    const total = doc.extractedData?.totalAmount;
    estimates.push({
      name: doc.originalName,
      id: doc._id,
      total: total > 0 ? total : null,
      difference:
        total > 0 && session.totalAmount > 0 ? rupees(cents(session.totalAmount) - cents(total)) : null,
      changes: projected.size ? changes : [],
      readable: projected.size > 0,
    });
  }
  const comparisons = [];
  require('./referenceService').analyzeReferencePrices(lines, session.billDate, false, comparisons);
  return {
    comparisons,
    primaryId: primary?._id || lines.find((i) => i.sourceDocumentId)?.sourceDocumentId,
    bill: primary?.originalName || 'Selected bill',
    reconciliation: reconcile(session, lines),
    estimates,
    excluded: docs
      .filter((d) => ['hospital_bill', 'pharmacy_bill'].includes(d.documentType) && primary && d !== primary)
      .map((d) => d.originalName),
    supportingNotes:
      Object.values(session.dischargeSummary?.toObject?.() || session.dischargeSummary || {}).some(
        (x) => Array.isArray(x) && x.length > 0,
      ) ||
      session.medicines?.some((m) => m.confirmed) ||
      false,
  };
}
async function buildReview(session, items) {
  return compareDocuments(
    session,
    items,
    await Document.find({ auditSessionId: session._id })
      .select('originalName documentType extractedData')
      .lean(),
  );
}
module.exports = { reconcile, compareDocuments, buildReview };
