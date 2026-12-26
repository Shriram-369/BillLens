const express = require('express');
const { auditWrite, authorizeUpload } = require('../middleware/auditWrite');
const router = express.Router();
const upload = require('../middleware/uploadMiddleware');
const verifySignatures = require('../middleware/signatureMiddleware');
const extras = require('../controllers/extrasController');
const controller = require('../controllers/auditController');

router.get('/health', controller.healthCheck);

router.post('/audits', controller.createAuditSession);
router.post('/audits/demo', controller.createDemoAuditSession);
router.get('/audits', controller.getAllAudits);
router.get('/audits/:id', controller.getAuditById);

router.post(
  '/audits/:id/upload',
  authorizeUpload,
  upload.fields([
    { name: 'files', maxCount: Number(process.env.MAX_FILES_PER_AUDIT) || 10 },
    { name: 'hospital_bill', maxCount: 5 },
    { name: 'discharge_summary', maxCount: 5 },
    { name: 'pharmacy_bill', maxCount: 5 },
    { name: 'medical_estimate', maxCount: 5 },
  ]),
  verifySignatures,
  auditWrite(controller.uploadDocuments),
);

router.post('/audits/:id/extract', auditWrite(controller.extractAuditData));
router.get('/audits/:id/extracted-data', controller.getExtractedData);
router.put('/audits/:id/extracted-data', auditWrite(controller.updateExtractedData));

router.patch('/audits/:id/documents/:docId', auditWrite(extras.setDocumentType));
router.get('/audits/:id/medicine-prices', extras.prices);
router.get('/audits/:id/evidence', extras.getEvidence);
router.get('/audits/:id/documents/:docId/file', extras.getDocumentFile);
router.post('/audits/:id/ask', extras.ask);
router.post('/audits/:id/ask-consent', auditWrite(extras.allowAsk));
router.delete('/audits/:id', auditWrite(extras.deleteAudit));
router.post('/audits/:id/analyze', auditWrite(controller.analyzeAudit));
router.get('/audits/:id/findings', controller.getFindings);

router.post('/audits/:id/explanation', auditWrite(controller.generateExplanations));
router.post('/audits/:id/dispute-letter', controller.generateDisputeLetter);
router.get('/audits/:id/report', controller.downloadAuditReport);

module.exports = router;
