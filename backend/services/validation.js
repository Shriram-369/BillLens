// Checks every extracted value before the audit engine may use it.
const { canonicalStrength } = require('./composition');
const LOW = 0.65;
const n = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

const lineCheck = (item) => {
  const q = n(item.quantity), u = n(item.unitPrice), t = n(item.totalPrice);
  if (q === null || u === null || t === null) return { status: 'incomplete' };
  const expected = +(q * u).toFixed(2), tolerance = Math.max(1, Math.abs(t) * 0.005);
  return { status: Math.abs(expected - t) <= tolerance ? 'ok' : 'mismatch', expected, difference: +(t - expected).toFixed(2) };
};

const itemReasons = (item) => {
  const reasons = [], x = item.extracted || {};
  if (!String(item.itemName || '').trim()) reasons.push('Item name is missing.');
  const missing = [['quantity', 'quantity'], ['unitPrice', 'unit price'], ['totalPrice', 'line total']].filter(([k]) => n(item[k]) === null).map(([, label]) => label);
  if (missing.length) reasons.push(`Not found on the document: ${missing.join(', ')}.`);
  if (['quantity', 'unitPrice', 'totalPrice'].some((k) => n(item[k]) !== null && n(item[k]) < 0)) reasons.push('A value is negative (refund or misread?).');
  const check = lineCheck(item);
  if (check.status === 'mismatch') reasons.push(`Quantity × unit price is ${check.expected}, but the line total is ${n(item.totalPrice)}. Check against the document.`);
  if (x.handwritten && item.category === 'medicine') reasons.push('Handwritten medicine: confirm the name and strength against the original.');
  if (x.uncertain) reasons.push('The reader was not sure about this line.');
  if (x.confidence !== undefined && x.confidence < LOW) reasons.push('Low reading confidence.');
  if (x.method === 'tesseract_ocr' && item.category === 'medicine') reasons.push('Medicine read by local OCR: confirm the name and strength.');
  return reasons;
};

// A medicine read by AI or OCR is never trusted on its own.
const medicineReasons = (m) => {
  const reasons = [];
  if (!m.name) reasons.push('The name could not be read.');
  if (m.handwritten) reasons.push('Handwritten: confirm the name and strength against the original.');
  if (m.uncertain) reasons.push(m.alternatives?.length ? `Unsure reading. Could also be: ${m.alternatives.join(', ')}.` : 'Unsure reading.');
  if (m.strength && !canonicalStrength(m.strength)) reasons.push('Check the strength.');
  if (!reasons.length) reasons.push('Read automatically: confirm before it is used.');
  return reasons;
};

// Lines that cannot be confirmed as they are.
const unusable = (item) => !String(item.itemName || '').trim() || n(item.totalPrice) === null;
const blocking = (items, medicines = []) => [
  ...items.filter((i) => unusable(i) || (i.needsReview && !i.confirmed)).map((i) => ({ type: 'item', name: i.itemName, page: i.pageNumber, reasons: i.reviewReasons })),
  ...medicines.filter((m) => !m.confirmed).map((m) => ({ type: 'medicine', name: m.name || m.asWritten, page: m.page, reasons: m.reviewReasons })),
];

module.exports = { lineCheck, itemReasons, medicineReasons, unusable, blocking, n };
