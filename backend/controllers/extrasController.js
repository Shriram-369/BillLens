const { billPrices, primaryRows } = require('../services/billPrices');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const AuditSession = require('../models/AuditSession');
const AuditFinding = require('../models/AuditFinding');
const BillItem = require('../models/BillItem');
const Document = require('../models/Document');
const { getLocalPath, removeAll } = require('../services/storageService');
const { locate } = require('../services/evidenceService');
const { answerQuestion } = require('../services/geminiService');
const { documentAiEnabled, textAiAllowed } = require('../services/privacy');

const own = (req) =>
  AuditSession.findOne(require('../middleware/auditWrite').byOwner(req.params.id, req.user._id));
const wrap = (fn) => async (req, res, next) => {
  try {
    const session = await own(req);
    if (!session) return res.status(404).json({ success: false, error: 'Audit session not found.' });
    await fn(req, res, session);
  } catch (e) {
    next(e);
  }
};

exports.prices = wrap(async (req, res, session) => {
  const pin = String(req.query.pin || '');
  if (pin && !/^[1-9]\d{5}$/.test(pin))
    return res.status(400).json({ success: false, error: 'Enter a six-digit PIN code.' });
  if (session.status !== 'analyzed')
    return res.status(409).json({ success: false, error: 'Complete your bill review first.' });
  const items = await BillItem.find({ auditSessionId: session._id, category: 'medicine' }).lean();
  res.set('Cache-Control', 'no-store').json({ success: true, data: await billPrices(session, items, pin) });
});

exports.getEvidence = wrap(async (req, res, session) => {
  const [findings, docs] = await Promise.all([
    AuditFinding.find({ auditSessionId: session._id }),
    Document.find({ auditSessionId: session._id, mimeType: /^image\// }),
  ]);
  res.json({ success: true, data: locate(findings, docs) });
});

exports.getDocumentFile = wrap(async (req, res, session) => {
  const doc =
    mongoose.Types.ObjectId.isValid(req.params.docId) &&
    (await Document.findOne({ _id: req.params.docId, auditSessionId: session._id }));
  if (!doc) return res.status(404).json({ success: false, error: 'File not available.' });
  let file;
  try {
    file = await getLocalPath(doc);
  } catch {
    return res.status(404).json({ success: false, error: 'File not available.' });
  }
  res.type(doc.mimeType).set('Cache-Control', 'private, no-store').sendFile(path.resolve(file));
});

exports.deleteAudit = wrap(async (req, res, session) => {
  const docs = await Document.find({ auditSessionId: session._id });
  const results = await Promise.all(docs.map(removeAll));
  const remoteFailures = results.filter((r) => !r.ok).length;
  await Promise.all([
    AuditFinding.deleteMany({ auditSessionId: session._id }),
    BillItem.deleteMany({ auditSessionId: session._id }),
    Document.deleteMany({ auditSessionId: session._id }),
  ]);
  await session.deleteOne();
  res.json({ success: true, remoteFilesNotDeleted: remoteFailures });
});

const TYPES = [
  'hospital_bill',
  'discharge_summary',
  'pharmacy_bill',
  'medical_estimate',
  'prescription',
  'diagnostic_report',
  'other',
];
exports.setDocumentType = wrap(async (req, res, session) => {
  const type = req.body?.documentType;
  if (!TYPES.includes(type)) return res.status(400).json({ success: false, error: 'Unknown document type.' });
  const doc =
    mongoose.Types.ObjectId.isValid(req.params.docId) &&
    (await Document.findOne({ _id: req.params.docId, auditSessionId: session._id }));
  if (!doc) return res.status(404).json({ success: false, error: 'Document not found.' });
  doc.documentType = type;
  doc.typeLocked = true;
  doc.classification = { ...(doc.classification || {}), type, source: 'user', confidence: 1 };
  await doc.save();
  session.status = 'uploaded';
  session.revision++;
  await session.save();
  res.json({ success: true, data: { _id: doc._id, documentType: type } });
});

const AI_OFF =
  'AI is switched off on this server. Set GEMINI_API_KEY and GEMINI_DOCUMENT_PROCESSING=true in backend/.env, then restart the server.';

exports.allowAsk = wrap(async (req, res, session) => {
  if (req.body?.askConsent !== true)
    return res.status(400).json({ success: false, error: 'Consent is required.' });
  session.askConsent = true;
  await session.save();
  res.json({ success: true });
});

exports.ask = wrap(async (req, res, session) => {
  const question = String(req.body?.question || '')
    .trim()
    .slice(0, 500);
  if (!question) return res.status(400).json({ success: false, error: 'Enter a question.' });
  const { normalizeText } = require('../utils/normalize');
  const { redact } = require('../services/privacy');
  const items = primaryRows(session, await BillItem.find({ auditSessionId: session._id }).lean());
  const findings = await AuditFinding.find({ auditSessionId: session._id }).lean();
  const q = normalizeText(question);
  const matches = items.filter((i) => q.length >= 3 && normalizeText(i.itemName).includes(q));
  if (matches.length) {
    const answer = matches
      .slice(0, 6)
      .map((i) => {
        const f = findings.find(
          (x) => x.itemName === i.itemName && x.findingType !== 'no_reference_available',
        );
        return (
          i.itemName +
          ' · ' +
          (i.quantity != null && i.unitPrice != null ? i.quantity + ' × ₹' + i.unitPrice + ' · ' : '') +
          'billed ₹' +
          (i.totalPrice ?? 'unknown') +
          '. ' +
          (f ? f.description + ' ' + f.recommendation : '')
        );
      })
      .join('\n');
    return res.json({ success: true, data: { answer, source: 'bill' } });
  }
  if (!documentAiEnabled()) return res.status(503).json({ success: false, error: AI_OFF });
  if (!textAiAllowed(session))
    return res
      .status(403)
      .json({
        success: false,
        needsConsent: true,
        error: 'Ask BillLens uses Google Gemini. Turn it on for this audit to continue.',
      });

  const context = JSON.stringify({
    bill: { total: session.totalAmount },
    items: items.slice(0, 150).map((i) => [i.itemName, i.category, i.quantity, i.unitPrice, i.totalPrice]),
    findings: findings.map((f) => ({
      item: f.itemName,
      type: f.findingType,
      risk: f.riskLevel,
      why: f.description,
      evidence: f.evidence,
      ask: f.recommendation,
    })),
  });
  try {
    res.json({
      success: true,
      data: {
        answer: await answerQuestion(
          redact(context, [session.patientName, session.billNumber]),
          redact(question, [session.patientName, session.billNumber]),
        ),
      },
    });
  } catch (e) {
    res
      .status(e.statusCode || 503)
      .json({
        success: false,
        error: e.statusCode
          ? e.message
          : 'The AI assistant is unavailable right now. Your findings are still shown above.',
      });
  }
});
