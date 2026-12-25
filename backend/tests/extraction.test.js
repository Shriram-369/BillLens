const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const PDFDocument = require('pdfkit');
const gemini = require('../services/geminiClient');
const { extractTextFromFile } = require('../services/ocrService');
const { redact, aiAllowed } = require('../services/privacy');
const { extractStructuredBill } = require('../services/extractionService');

const tmp = (name, data) => { const p = path.join(os.tmpdir(), `${process.pid}-${name}`); fs.writeFileSync(p, data); return p; };
const pdf = async (pages) => {
  const doc = new PDFDocument({ autoFirstPage: false }), chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((r) => doc.on('end', r));
  for (const draw of pages) { doc.addPage(); draw(doc); }
  doc.end(); await done;
  return Buffer.concat(chunks);
};
const vision = { handwritten: true, text: 'Rx Tab ????', header: {}, items: [], medicines: [{ asWritten: 'Amlo?? 5', name: 'Amlodipine', strength: '5mg', uncertain: true, alternatives: ['Amlokind'], confidence: 0.4 }] };

test('mixed PDF: only the scanned page goes to Gemini Vision, with page numbers kept', async (t) => {
  const sent = [];
  gemini.setTransport(async (req) => { sent.push(req); return JSON.stringify(vision); });
  t.after(() => gemini.setTransport(null));
  const file = tmp('mixed.pdf', await pdf([(d) => d.text('Typed page: Room charges quantity 2 unit price 1500 total 3000'), (d) => d.rect(50, 50, 200, 100).fill('black')]));
  const r = await extractTextFromFile(file, 'application/pdf', { allowAI: true });
  assert.deepEqual(r.pages.map((p) => [p.page, p.method]), [[1, 'pdf_parse'], [2, 'gemini_vision']]);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].contents[0].parts[0].inlineData.mimeType, 'image/png');
  assert.equal(r.pages[1].ai.medicines[0].uncertain, true);
});

test('without consent nothing is sent', async (t) => {
  let calls = 0;
  gemini.setTransport(async () => { calls += 1; return '{}'; });
  const before = process.env.TESSERACT_ENABLED;
  process.env.TESSERACT_ENABLED = 'false';
  t.after(() => { gemini.setTransport(null); process.env.TESSERACT_ENABLED = before ?? 'true'; });
  const r = await extractTextFromFile(tmp('a.png', Buffer.from([0x89, 0x50, 0x4e, 0x47])), 'image/png', { allowAI: false });
  await extractStructuredBill('Room Charge 1 100 100', { allowAI: false });
  assert.equal(calls, 0);
  assert.equal(r.pages[0].method, 'unread');
  assert.match(r.warnings[0], /by hand/);
});

test('consent alone is not enough: the operator must enable document processing', () => {
  delete process.env.GEMINI_DOCUMENT_PROCESSING;
  assert.equal(aiAllowed({ aiConsent: true }), false);
});

test('identity lines are removed from text before it is sent', async (t) => {
  let prompt = '';
  gemini.setTransport(async (req) => { prompt = req.contents[0].parts.at(-1).text; return JSON.stringify({ totalAmount: null, items: [] }); });
  t.after(() => gemini.setTransport(null));
  const bill = 'Patient Name: Asha Rao\nMobile: 9876543210\nUHID: 445566\nasha@example.com\nParacetamol 650 10 2 20';
  const r = await extractStructuredBill(bill, { allowAI: true });
  for (const secret of ['Asha', '9876543210', '445566', 'asha@example.com']) assert.ok(!prompt.includes(secret), secret);
  assert.ok(prompt.includes('Paracetamol 650'));
  assert.equal(r.data.patientName, 'Asha Rao'); // still read locally
  assert.equal(redact('Room rent 5000'), 'Room rent 5000');
});

test('missing numbers stay missing', async () => {
  const r = await extractStructuredBill('X-Ray Chest 450', { allowAI: false });
  assert.equal(r.data.items[0].quantity, null);
  assert.equal(r.data.items[0].unitPrice, null);
});
