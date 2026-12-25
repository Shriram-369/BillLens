const PDFDocument = require('pdfkit');

const DISCLAIMER_TEXT =
  'This report is an automated preliminary billing review. It is not a legal determination of overcharging, fraud, or medical necessity. Reference prices may have specific eligibility and applicability conditions. All flagged items should be verified with the hospital and relevant authorities.';

const streamAuditReportPDF = (res, session, billItems, findings) => {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="BillLens-Audit-Report-${session.sessionId.slice(0, 8)}.pdf"`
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
  doc.text(`Generated On: ${new Date().toLocaleString()}`);
  doc.text(`Hospital Name: ${session.hospitalName || 'Not specified'}`);
  doc.text(`Patient Name: ${session.patientName || 'Not specified'}`);
  doc.text(`Bill Number: ${session.billNumber || 'Not specified'}`);
  doc.text(`Bill Date: ${session.billDate || 'Not specified'}`);
  doc.text(`Total Bill Amount: INR ${(session.totalAmount || 0).toLocaleString('en-IN')}`);
  doc.text(`Total Items Analyzed: ${billItems.length}`);
  doc.moveDown(1);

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

      const riskColor =
        f.riskLevel === 'high' ? '#DC2626' : f.riskLevel === 'medium' ? '#D97706' : '#0D9488';

      doc
        .fontSize(11)
        .font('Helvetica-Bold')
        .fillColor('#0F172A')
        .text(`${idx + 1}. ${f.itemName} `, { continued: true })
        .fillColor(riskColor)
        .text(`[${f.riskLevel.toUpperCase()} RISK]`);

      doc.fontSize(9.5).font('Helvetica').fillColor('#334155');
      doc.text(`Category: ${f.findingCategoryLabel || f.findingType}  |  Confidence: ${Math.round(f.confidence * 100)}%`);
      doc.text(`Finding: ${f.description}`);

      if (f.aiExplanation) {
        doc.text(`Plain-Language Explanation: ${f.aiExplanation}`);
      }
      if (f.evidence && f.evidence.length > 0) {
        doc.text(`Evidence: ${f.evidence.join(' • ')}`);
      }
      if (f.sources?.length) {
        doc.text(`Found in: ${f.sources.map((s) => (s.page ? `${s.documentName}, page ${s.page}` : s.documentName)).join('; ')}`);
      }
      doc.text(`Reference / Source: ${f.referenceSource || 'Deterministic Rule Engine'}`);
      doc.text(`Recommendation: ${f.recommendation}`);
      if (f.suggestedQuestions && f.suggestedQuestions.length > 0) {
        doc.text(`Suggested Questions: ${f.suggestedQuestions.join(' / ')}`);
      }
      doc.moveDown(0.7);
    });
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
    `attachment; filename="BillLens-Clarification-Letter-${sessionId.slice(0, 8)}.pdf"`
  );
  doc.pipe(res);

  doc
    .font('Helvetica')
    .fontSize(11)
    .fillColor('#0F172A')
    .text(letterText, { lineGap: 4 });

  doc.end();
};

module.exports = { streamAuditReportPDF, streamLetterPDF };
