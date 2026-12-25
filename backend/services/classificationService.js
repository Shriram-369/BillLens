// Rule-based document-type detection. Deterministic and explainable: every result lists the phrases that matched.
const RULES = {
  hospital_bill: ['final bill', 'invoice', 'bill no', 'bill number', 'room charge', 'room rent', 'nursing charge', 'ot charge', 'grand total', 'total amount', 'amount payable', 'net payable', 'itemized', 'itemised', 'consultation charge'],
  discharge_summary: ['discharge summary', /discharge date|date of discharge/, 'hospital course', 'advice on discharge', 'condition at discharge', /diagnos(is|es)/, /procedures? performed/, 'treatment given', 'admission date', /medicines? (administered|prescribed)/, /follow[- ]?up/],
  pharmacy_bill: ['pharmacy', 'chemist', 'batch', 'expiry', 'drug licence', 'drug license', 'dl no', 'cash memo', 'pharmacist', 'mrp'],
  medical_estimate: ['estimate', 'estimated cost', 'tentative', 'proforma', 'quotation', 'expected cost', 'package estimate'],
  prescription: ['prescription', 'rx', 'tab.', 'cap.', 'syp', 'dispense', 'sig:', 'registration no'],
  diagnostic_report: ['lab report', 'laboratory report', 'pathology', 'reference range', 'specimen', 'impression', 'radiology', 'sample collected', 'test name'],
};
const FILENAME_HINTS = { discharge: 'discharge_summary', pharmacy: 'pharmacy_bill', estimate: 'medical_estimate', prescription: 'prescription', report: 'diagnostic_report', invoice: 'hospital_bill', bill: 'hospital_bill' };

const classify = (text, filename = '') => {
  const t = ` ${String(text || '').toLowerCase().replace(/\s+/g, ' ')} `;
  const scores = {}, reasons = {};
  for (const [type, phrases] of Object.entries(RULES)) {
    const hit = phrases.filter((p) => (p instanceof RegExp ? p.test(t) : t.includes(p)));
    scores[type] = hit.length; reasons[type] = hit.map(String);
  }
  const amounts = (t.match(/\d[\d,]*\.\d{2}|\u20b9\s?\d|rs\.?\s?\d/g) || []).length;
  if (amounts >= 5) { scores.hospital_bill += 1; scores.pharmacy_bill += 1; }
  const name = String(filename).toLowerCase();
  for (const [k, type] of Object.entries(FILENAME_HINTS)) if (name.includes(k)) { scores[type] += 2; reasons[type].push(`file name: ${k}`); break; }
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [type, top] = ranked[0], second = ranked[1][1];
  if (top < 2) return { type: 'other', confidence: 0.2, reasons: [] };
  return { type, confidence: +Math.min(0.95, 0.35 + (top - second) / (top + 1) * 0.6).toFixed(2), reasons: reasons[type].slice(0, 5) };
};
module.exports = { classify };
