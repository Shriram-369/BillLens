const test = require('node:test');
const assert = require('node:assert');
const PDFDocument = require('pdfkit');
test('renders every PDF page to a PNG image for OCR', async () => {
  const doc = new PDFDocument(), chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((r) => doc.on('end', r));
  doc.text('page one'); doc.addPage().text('page two'); doc.end(); await done;
  const { pdf } = await import('pdf-to-img');
  let n = 0;
  for await (const img of await pdf(Buffer.concat(chunks), { scale: 1 })) { n += 1; assert.equal(img[0], 0x89); assert.equal(img[1], 0x50); }
  assert.equal(n, 2);
});
