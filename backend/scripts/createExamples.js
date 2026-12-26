// Small reproducible fictional fixtures for the four-document audit.
const PDF = require('pdfkit');
const fs = require('node:fs');
const path = require('node:path');
const out = path.join(__dirname, '../../examples');
fs.mkdirSync(out, { recursive: true });
function make(file, title, sub, lines, footer) {
  const doc = new PDF({
    size: 'A4',
    margin: 48,
    info: { Title: title, Author: 'BillLens synthetic test data' },
  });
  doc.pipe(fs.createWriteStream(path.join(out, file)));
  doc.rect(0, 0, 596, 9).fill('#0d887a');
  doc
    .fillColor('#067367')
    .font('Helvetica-Bold')
    .fontSize(11)
    .text('BILLLENS     /     TRAINING EXAMPLE', 48, 49);
  doc.fillColor('#143554').fontSize(25).text(title, 48, 91);
  doc.font('Helvetica').fontSize(12).text(sub, 48, 132);
  doc.moveTo(48, 170).lineTo(547, 170).strokeColor('#b4cad7').stroke();
  let y = 195;
  for (const line of lines) {
    if (Array.isArray(line)) {
      const head = line[0] === 'Description';
      if (head) doc.rect(47, y - 7, 499, 26).fill('#e4f5f3');
      line.forEach((item, i) =>
        doc
          .fillColor(head ? '#0b655b' : '#163454')
          .font(head ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(11)
          .text(String(item), [53, 331, 388, 471][i], y, { lineBreak: false }),
      );
      y += 31;
    } else {
      doc.fillColor('#163454').font('Helvetica').fontSize(12).text(line, 53, y, { lineBreak: false });
      y += 30;
    }
  }
  doc.moveTo(48, 691).lineTo(547, 691).strokeColor('#b4cad7').stroke();
  doc.font('Helvetica-Bold').fillColor('#0a6258').fontSize(11).text(footer, 48, 713);
  doc
    .font('Helvetica')
    .fillColor('#516573')
    .fontSize(10)
    .text('Synthetic training data only. All names, amounts and events are fictional.', 48, 752);
  doc.end();
}
const head = ['Description', 'Qty', 'Rate', 'Amount'];
make(
  '01_hospital_bill.pdf',
  'Final bill',
  'Example District Hospital    /    Itemised invoice    /    INR',
  [
    'Bill No: EX-001',
    'Bill Date: 20/12/2026',
    head,
    ['Room Rent', 1, 3000, 3000],
    ['Complete Blood Count', 1, 400, 400],
    ['Complete Blood Count', 1, 400, 400],
    ['MRI Brain Plain', 1, 7500, 7500],
    ['Paracetamol 500mg Tablet', 10, 3, 30],
    ['IV Cannula 20G', 2, 150, 300],
    'Subtotal 11630',
    'Discount 130',
    'Grand Total 11500',
  ],
  'All amounts in INR. Each tablet is one unit.',
);
make(
  '02_pharmacy_receipt.pdf',
  'Pharmacy cash memo',
  'Example Chemist    /    Pharmacy    /    INR',
  ['Drug Licence DEMO-ONLY', head, ['Paracetamol 500mg Tablet', 10, 2, 20], 'Total Amount 20'],
  'Separate receipt for comparison only.',
);
make(
  '03_treatment_estimate.pdf',
  'Treatment estimate',
  'Example District Hospital    /    Tentative quotation    /    INR',
  [
    'Expected cost',
    head,
    ['Room Rent', 1, 3000, 3000],
    ['Complete Blood Count', 1, 400, 400],
    ['MRI Brain Plain', 1, 6000, 6000],
    ['IV Cannula 20G', 2, 150, 300],
    'Grand Total 9700',
  ],
  'Provisional estimate only. Actual charges may vary.',
);
make(
  '04_discharge_summary.pdf',
  'Discharge summary',
  'Example District Hospital    /    Care record',
  [
    'Date of discharge: 20/12/2026',
    'Investigations: CBC',
    'Medicines prescribed:',
    '- Paracetamol 500mg Tablet',
    'Advice on discharge: Synthetic training record.',
  ],
  'For software testing only.',
);
