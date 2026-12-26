const PDFDocument = require('pdfkit');

// PDFKit's built-in Helvetica has no Devanagari glyphs. Preserve mixed-script text in letters and explanations.
const devanagari = require('node:path').join(__dirname, '../data/fonts/NotoSansDevanagari-Regular.ttf');
function multilingual(doc, value, opts = {}) {
  const text = String(value).replace(/₹/g, 'INR ');
  for (const line of text.split(/\r?\n/)) {
    const runs = line.match(/[\u0900-\u097f\u200c\u200d]+|[^\u0900-\u097f\u200c\u200d]+/gu);
    if (!runs) {
      doc.moveDown();
      continue;
    }
    runs.forEach((run, index) =>
      doc
        .font(/[\u0900-\u097f]/u.test(run) ? devanagari : 'Helvetica')
        .text(run, { ...opts, continued: index < runs.length - 1 }),
    );
  }
  doc.font('Helvetica');
}

const DISCLAIMER_TEXT =
  'This report is an automated preliminary billing review. It is not a legal determination of overcharging, fraud, or medical necessity. Reference prices may have specific eligibility and applicability conditions. All flagged items should be verified with the hospital and relevant authorities.';

const streamAuditReportPDF = (res, session, billItems, findings, prices) => {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="BillLens-Audit-Report-${session.sessionId.slice(0, 8)}.pdf"`,
  );

  doc.pipe(res);

  doc
    .fillColor('#0F172A')
    .fontSize(22)
    .font('Helvetica-Bold')
    .text('BillLens', { continued: true })
    .fillColor('#0D9488')
    .text('  |  Medical Bill Audit Report');

  doc
    .fillColor('#475569')
    .fontSize(10)
    .font('Helvetica')
    .text("Don't Just Pay Your Medical Bill. Understand It.")
    .moveDown(0.8);

  doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#CBD5E1').stroke().moveDown(0.8);

  doc.fillColor('#0F172A').fontSize(13).font('Helvetica-Bold').text('Audit & Bill Information');
  doc.moveDown(0.3).fontSize(10).font('Helvetica').fillColor('#334155');
  doc.text(`Audit Session ID: ${session.sessionId}`);
  doc.text(`Generated On: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST'}`);
  multilingual(doc, `Hospital Name: ${session.hospitalName || 'Not specified'}`);
  multilingual(doc, `Patient Name: ${session.patientName || 'Not specified'}`);
  doc.text(`Bill Number: ${session.billNumber || 'Not specified'}`);
  doc.text(`Bill Date: ${session.billDate || 'Not specified'}`);
  doc.text(`Total Bill Amount: INR ${(session.totalAmount || 0).toLocaleString('en-IN')}`);
  doc.text(`Total Items Analyzed: ${billItems.length}`);
  doc.moveDown(1);

  const gaps = findings.filter((f) => f.findingType === 'no_reference_available');
  findings = findings.filter((f) => f.findingType !== 'no_reference_available');
  if (session.isDemo) doc.text('Synthetic demonstration. Includes simulated benchmarks.').moveDown();
  if (prices?.review) {
    const { bill, reconciliation: r, estimates, excluded, supportingNotes } = prices.review;
    const amount = (x) =>
      x == null ? 'unknown' : 'INR ' + x.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    doc
      .font('Helvetica-Bold')
      .fontSize(13)
      .text('Bill totals and estimates')
      .moveDown(0.3)
      .font('Helvetica')
      .fontSize(10);
    doc.text('Selected bill: ' + bill);
    doc.text(
      'Subtotal ' +
        amount(r.subtotal) +
        '   /   Tax ' +
        amount(r.tax) +
        '   /   Discount ' +
        amount(r.discount),
    );
    if (r.adjustmentsIncluded)
      doc.text('Adjustments appear to be included in the line totals. Check the original bill.');
    doc.text(
      'Calculated ' +
        amount(r.complete ? r.expected : null) +
        '   /   Printed ' +
        amount(r.declared) +
        '   /   Printed minus calculated ' +
        amount(r.delta),
    );
    if (excluded.length) doc.text('Excluded invoices: ' + excluded.join(', '));
    if (!supportingNotes) doc.text('No supporting notes available for cross-checking.');
    if (prices.review.comparisons.length) {
      doc.moveDown().font('Helvetica-Bold').text('Price references per unit').font('Helvetica');
      doc.text('Differences are for review. Eligibility, package terms and taxes may change what applies.');
      for (const x of prices.review.comparisons)
        doc
          .moveDown(0.35)
          .text(
            x.item +
              '   /   Billed ' +
              amount(x.paid) +
              ' per ' +
              x.unit +
              '   /   ' +
              x.source +
              ' ' +
              amount(x.limit) +
              '   /   Difference ' +
              amount(x.delta),
          )
          .text(x.detail);
    }
    for (const e of estimates) {
      doc
        .moveDown(0.5)
        .text(
          'Estimate ' +
            e.name +
            '   /   ' +
            amount(e.total) +
            '   /   Final minus estimate ' +
            amount(e.difference),
        );
      if (!e.readable) doc.text('No itemised estimate available.');
      for (const x of e.changes)
        doc.text(
          x.name +
            '   /   Estimate ' +
            amount(x.before) +
            '   /   Bill ' +
            amount(x.after) +
            '   /   Change ' +
            amount(x.difference),
        );
    }
    doc.moveDown();
  }
  const high = findings.filter((f) => f.riskLevel === 'high').length;
  const medium = findings.filter((f) => f.riskLevel === 'medium').length;
  const low = findings.filter((f) => f.riskLevel === 'low').length;

  doc.fillColor('#0F172A').fontSize(13).font('Helvetica-Bold').text('Findings Summary & Risk Distribution');
  doc.moveDown(0.3).fontSize(10).font('Helvetica').fillColor('#334155');
  doc.text(`Total Findings Flagged for Review: ${findings.length}`);
  doc.text(`High Risk: ${high}   |   Medium Risk: ${medium}   |   Low Risk: ${low}`);
  doc.moveDown(1);

  doc.fillColor('#0F172A').fontSize(13).font('Helvetica-Bold').text('Detailed Audit Findings');
  doc.moveDown(0.5);

  if (findings.length === 0) {
    doc
      .fontSize(10)
      .font('Helvetica')
      .fillColor('#334155')
      .text('No discrepancies were flagged by the deterministic audit rules.');
  } else {
    findings.forEach((f, idx) => {
      if (doc.y > 680) doc.addPage();

      const riskColor = f.riskLevel === 'high' ? '#DC2626' : f.riskLevel === 'medium' ? '#D97706' : '#0D9488';

      doc
        .fontSize(11)
        .font('Helvetica-Bold')
        .fillColor('#0F172A')
        .text(`${idx + 1}. ${f.itemName} `, { continued: true })
        .fillColor(riskColor)
        .text(`[${f.riskLevel.toUpperCase()} RISK]`);

      doc.fontSize(9.5).font('Helvetica').fillColor('#334155');
      doc.text(
        `Category: ${f.findingCategoryLabel || f.findingType}  |  Confidence: ${Math.round(f.confidence * 100)}%`,
      );
      doc.text(`Finding: ${f.description}`);

      if (f.aiExplanation && f.aiExplanation !== f.description) {
        multilingual(doc, `Plain-Language Explanation: ${f.aiExplanation}`);
      }
      if (f.evidence && f.evidence.length > 0) {
        doc.text(`Evidence: ${f.evidence.join(' • ')}`);
      }
      if (f.sources?.length) {
        doc.text(
          `Found in: ${f.sources.map((s) => (s.page ? `${s.documentName}, page ${s.page}` : s.documentName)).join('; ')}`,
        );
      }
      doc.text(`Reference / Source: ${f.referenceSource || 'Deterministic Rule Engine'}`);
      doc.text(`Recommendation: ${f.recommendation}`);
      if (f.suggestedQuestions && f.suggestedQuestions.length > 0) {
        multilingual(doc, `Suggested Questions: ${f.suggestedQuestions.join(' / ')}`);
      }
      doc.moveDown(0.7);
    });
  }

  if (gaps.length)
    doc
      .font('Helvetica')
      .fontSize(10)
      .text(
        'No applicable reference found for ' +
          gaps.length +
          ' lines: ' +
          gaps.map((f) => f.itemName).join(', '),
      );
  if (prices?.rows.length) {
    doc
      .addPage()
      .font('Helvetica-Bold')
      .fontSize(16)
      .fillColor('#0F172A')
      .text('Medicine price check')
      .moveDown();
    doc
      .font('Helvetica')
      .fontSize(10)
      .text(
        'Full packs needed for the confirmed quantity. Reference prices are indicative. Confirm stock, price and suitability with a pharmacist before changing medicines.',
      )
      .moveDown();
    for (const r of prices.rows) {
      if (doc.y > 620) doc.addPage();
      doc
        .font('Helvetica-Bold')
        .text(r.itemName + '  /  Billed INR ' + r.total)
        .font('Helvetica');
      if (r.reason) doc.text(r.reason);
      else {
        doc.text(r.description + '  /  ' + r.units + ' units');
        const entry = (label, x) =>
          doc.text(
            label +
              ' (' +
              x.date +
              '): ' +
              x.packs +
              ' x ' +
              x.packQty +
              ' units, INR ' +
              x.cost +
              ' total. Bill minus pack cost: INR ' +
              x.difference,
          );
        if (r.listed) entry('Jan Aushadhi list MRP, stock unknown', r.listed);
        for (const q of r.shops)
          entry(q.pharmacy + ' ' + q.pin + ' / ' + q.product + ' (' + q.source + ', stock reported then)', q);
        if (!r.listed && !r.shops.length)
          doc.text('No matching dated list price or lower local quote available.');
      }
      doc.moveDown();
    }
  }
  if (doc.y > 700) doc.addPage();
  doc.moveDown(0.5);
  doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#CBD5E1').stroke().moveDown(0.6);
  doc.fillColor('#0F172A').fontSize(10).font('Helvetica-Bold').text('Important Disclaimer');
  doc.moveDown(0.2).fontSize(9).font('Helvetica').fillColor('#475569').text(DISCLAIMER_TEXT);

  doc.end();
};

const streamLetterPDF = (res, letterText, sessionId) => {
  const doc = new PDFDocument({ margin: 60, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="BillLens-Clarification-Letter-${sessionId.slice(0, 8)}.pdf"`,
  );
  doc.pipe(res);

  doc.font('Helvetica').fontSize(11).fillColor('#0F172A');
  multilingual(doc, letterText, { lineGap: 4 });

  doc.end();
};

module.exports = { streamAuditReportPDF, streamLetterPDF };
