const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const AuditSession = require('../models/AuditSession');
const AuditFinding = require('../models/AuditFinding');
const BillItem = require('../models/BillItem');
const Document = require('../models/Document');
const { locate } = require('../services/evidenceService');
const { answerQuestion } = require('../services/geminiService');

const own = (req) => mongoose.Types.ObjectId.isValid(req.params.id) && AuditSession.findOne({ _id: req.params.id, owner: req.user._id });
const wrap = (fn) => async (req, res, next) => {
  try {
    const session = await own(req);
    if (!session) return res.status(404).json({ success: false, error: 'Audit session not found.' });
    await fn(req, res, session);
  } catch (e) { next(e); }
};

exports.getEvidence = wrap(async (req, res, session) => {
  const [findings, docs] = await Promise.all([AuditFinding.find({ auditSessionId: session._id }), Document.find({ auditSessionId: session._id, mimeType: /^image\// })]);
  res.json({ success: true, data: locate(findings, docs) });
});

exports.getDocumentFile = wrap(async (req, res, session) => {
  const doc = mongoose.Types.ObjectId.isValid(req.params.docId) && (await Document.findOne({ _id: req.params.docId, auditSessionId: session._id }));
  if (!doc || !doc.localPath || !fs.existsSync(doc.localPath)) return res.status(404).json({ success: false, error: 'File not available.' });
  res.type(doc.mimeType).set('Cache-Control', 'private, max-age=300').sendFile(path.resolve(doc.localPath));
});

exports.deleteAudit = wrap(async (req, res, session) => {
  const docs = await Document.find({ auditSessionId: session._id });
  docs.forEach((d) => d.localPath && fs.unlink(d.localPath, () => {}));
  await Promise.all([AuditFinding.deleteMany({ auditSessionId: session._id }), BillItem.deleteMany({ auditSessionId: session._id }), Document.deleteMany({ auditSessionId: session._id })]);
  await session.deleteOne();
  res.json({ success: true });
});

exports.ask = wrap(async (req, res, session) => {
  const question = String(req.body?.question || '').trim().slice(0, 500);
  if (!question) return res.status(400).json({ success: false, error: 'Enter a question.' });
  const [items, findings] = await Promise.all([BillItem.find({ auditSessionId: session._id }).limit(100).lean(), AuditFinding.find({ auditSessionId: session._id }).lean()]);
  const context = JSON.stringify({
    bill: { hospital: session.hospitalName, billNumber: session.billNumber, total: session.totalAmount },
    items: items.map((i) => [i.itemName, i.category, i.quantity, i.unitPrice, i.totalPrice]),
    findings: findings.map((f) => ({ item: f.itemName, type: f.findingType, risk: f.riskLevel, why: f.description, evidence: f.evidence, ask: f.recommendation })),
  });
  try { res.json({ success: true, data: { answer: await answerQuestion(context, question) } }); }
  catch (e) { res.status(e.statusCode || 503).json({ success: false, error: e.statusCode ? e.message : 'The AI assistant is unavailable right now. Your findings are still shown above.' }); }
});
