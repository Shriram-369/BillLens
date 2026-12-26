const { billPrices, primaryRows } = require('../services/billPrices');
const fs = require('fs');
const crypto = require('crypto');
const { itemReasons, medicineReasons, blocking, n } = require('../services/validation');
const { attachSources } = require('../services/evidence');
const { aiAllowed, documentAiEnabled, textAiAllowed } = require('../services/privacy');
const { classify } = require('../services/classificationService');
const { getLocalPath } = require('../services/storageService');
const path = require('path');
const mongoose = require('mongoose');

const AuditSession = require('../models/AuditSession');
const Document = require('../models/Document');
const BillItem = require('../models/BillItem');
const AuditFinding = require('../models/AuditFinding');

const { extractTextFromFile } = require('../services/ocrService');
const { extractStructuredBill, extractStructuredDischargeSummary } = require('../services/extractionService');
const { runDeterministicAudit } = require('../services/auditService');
const {
  isGeminiConfigured,
  generateFindingsExplanations,
  generateClarificationLetterAI,
} = require('../services/geminiService');
const { isCloudinaryConfigured, uploadPrivateToCloudinary } = require('../config/cloudinary');
const { streamAuditReportPDF, streamLetterPDF } = require('../services/reportService');
const { normalizeText } = require('../utils/normalize');

const ensureDbConnected = (res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      error:
        'Database is not connected. Configure a valid MONGODB_URI in backend/.env and restart the server.',
    });
    return false;
  }
  return true;
};

const findSessionByParam = (id, owner) =>
  AuditSession.findOne(require('../middleware/auditWrite').byOwner(id, owner));
exports.healthCheck = (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    services: {
      mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'not_configured_or_disconnected',
      gemini: isGeminiConfigured() ? 'configured' : 'missing_api_key_fallback_active',
      documentAi: documentAiEnabled(),
      cloudinary: isCloudinaryConfigured() ? 'configured' : 'local_temp_fallback_active',
    },
    notice: 'Authenticated audit service. Review extracted information before relying on it.',
  });
};

exports.createAuditSession = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;
    const session = await AuditSession.create({
      sessionId: crypto.randomUUID(),
      status: 'created',
      owner: req.user._id,
      aiConsent: req.body?.aiConsent === true,
    });
    res.status(201).json({ success: true, data: session });
  } catch (err) {
    next(err);
  }
};

exports.createDemoAuditSession = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;

    const demoDir = path.join(__dirname, '..', 'data', 'demo');
    // Copy the samples: the pipeline deletes processed files, which must never be the originals.
    const upDir = path.join(__dirname, '..', 'uploads');
    fs.mkdirSync(upDir, { recursive: true });
    const stamp = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    const copy = (name) => {
      const dest = path.join(upDir, `${stamp}-${name}`);
      fs.copyFileSync(path.join(demoDir, name), dest);
      return dest;
    };
    const billPath = copy('sample_hospital_bill.txt');
    const dischargePath = copy('sample_discharge_summary.txt');

    const session = await AuditSession.create({
      sessionId: crypto.randomUUID(),
      status: 'uploaded',
      isDemo: true,
      owner: req.user._id,
    });

    await Document.create([
      {
        auditSessionId: session._id,
        originalName: 'sample_hospital_bill.txt',
        documentType: 'hospital_bill',
        mimeType: 'text/plain',
        localPath: billPath,
        extractionStatus: 'pending',
      },
      {
        auditSessionId: session._id,
        originalName: 'sample_discharge_summary.txt',
        documentType: 'discharge_summary',
        mimeType: 'text/plain',
        localPath: dischargePath,
        extractionStatus: 'pending',
      },
    ]);

    res.status(201).json({
      success: true,
      message: 'Synthetic demo session created. Proceed to extraction.',
      data: session,
    });
  } catch (err) {
    next(err);
  }
};

exports.getAllAudits = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;
    const sessions = await AuditSession.find({ owner: req.user._id }).sort({ createdAt: -1 }).limit(25);
    res.json({ success: true, data: sessions });
  } catch (err) {
    next(err);
  }
};

exports.getAuditById = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;
    const session = await findSessionByParam(req.params.id, req.user._id);
    if (!session) {
      return res.status(404).json({ success: false, error: 'Audit session not found.' });
    }
    const documents = await Document.find({ auditSessionId: session._id }).select('-localPath');
    res.json({ success: true, data: { session, documents } });
  } catch (err) {
    next(err);
  }
};

exports.uploadDocuments = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;
    const session = await findSessionByParam(req.params.id, req.user._id);
    if (!session) {
      return res.status(404).json({ success: false, error: 'Audit session not found.' });
    }

    const uploadedFiles = req.files || {};
    const incoming = Object.values(uploadedFiles).flat();
    const maxFiles = Number(process.env.MAX_FILES_PER_AUDIT) || 10;
    if (incoming.length + (await Document.countDocuments({ auditSessionId: session._id })) > maxFiles) {
      await Promise.allSettled(incoming.map((x) => fs.promises.unlink(x.path)));
      return res
        .status(400)
        .json({ success: false, error: 'Each audit supports up to ' + maxFiles + ' documents.' });
    }
    const fieldTypes = ['files', 'hospital_bill', 'discharge_summary', 'pharmacy_bill', 'medical_estimate'];

    const createdDocs = [];
    for (const field of fieldTypes) {
      const filesForField = uploadedFiles[field] || [];
      for (const file of filesForField) {
        let cloudUrl = null;
        let remote = null;
        if (isCloudinaryConfigured()) {
          try {
            remote = await uploadPrivateToCloudinary(file.path, session.sessionId);
            cloudUrl = remote ? remote.url : null;
          } catch (cloudErr) {
            console.warn(`[CLOUDINARY FALLBACK] Remote storage unavailable.`);
          }
        }

        const docRecord = await Document.create({
          auditSessionId: session._id,
          originalName: file.originalname,
          documentType: field === 'files' ? 'unclassified' : field,
          classification:
            field === 'files'
              ? null
              : { type: field, confidence: 1, reasons: ['chosen by user'], source: 'user' },
          typeLocked: field !== 'files',
          mimeType: file.mimetype,
          sha256: crypto.createHash('sha256').update(fs.readFileSync(file.path)).digest('hex'),
          localPath: file.path,
          fileUrl: cloudUrl,
          storagePublicId: remote ? remote.publicId : null,
          storageResourceType: remote ? remote.resourceType : null,
          extractionStatus: 'pending',
        });
        createdDocs.push(docRecord);
      }
    }

    if (createdDocs.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Please upload at least one valid document (PDF, JPG, or PNG).',
      });
    }

    session.status = 'uploaded';
    session.isDemo = false;
    session.revision++;
    await session.save();

    res.status(201).json({
      success: true,
      data: createdDocs.map((d) => ({
        _id: d._id,
        originalName: d.originalName,
        documentType: d.documentType,
        extractionStatus: d.extractionStatus,
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.extractAuditData = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;
    const session = await findSessionByParam(req.params.id, req.user._id);
    if (!session) {
      return res.status(404).json({ success: false, error: 'Audit session not found.' });
    }

    const documents = await Document.find({ auditSessionId: session._id });
    if (documents.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No documents uploaded for this audit session.',
      });
    }

    const allowAI = aiAllowed(session);
    const warnings = [];
    if (session.aiConsent && !documentAiEnabled())
      warnings.push('AI reading is switched off on this server, so only local reading was used.');
    const billDocs = [];
    const medicines = [];
    let clinicalText = '';
    const clinicalPages = [];

    for (const docRecord of documents) {
      try {
        docRecord.extractionStatus = 'processing';
        await docRecord.save();

        const result = await extractTextFromFile(await getLocalPath(docRecord), docRecord.mimeType, {
          allowAI,
        });
        docRecord.ocrLines = result.lines;
        docRecord.extractedText = result.text;
        docRecord.ocrConfidence = result.confidence;
        docRecord.pages = result.pages.map((p) => ({
          page: p.page,
          method: p.method,
          confidence: p.confidence,
        }));
        if (!docRecord.typeLocked) {
          const c = classify(result.text, docRecord.originalName);
          docRecord.documentType = c.type;
          docRecord.classification = { ...c, source: 'auto' };
          if (c.confidence < 0.4)
            warnings.push(
              `${docRecord.originalName}: could not tell what kind of document this is. Please check its type.`,
            );
        }
        docRecord.extractionStatus = 'completed';
        await docRecord.save();
        warnings.push(...result.warnings.map((w) => `${docRecord.originalName}: ${w}`));

        if (['hospital_bill', 'pharmacy_bill', 'medical_estimate'].includes(docRecord.documentType)) {
          billDocs.push({ doc: docRecord, pages: result.pages });
        } else {
          for (const page of result.pages) {
            for (const m of page.ai?.medicines || []) {
              medicines.push({
                ...m,
                sourceDocumentId: docRecord._id,
                page: page.page,
                confirmed: false,
                reviewReasons: medicineReasons(m),
              });
            }
          }
          if (['discharge_summary', 'prescription', 'diagnostic_report'].includes(docRecord.documentType)) {
            clinicalText += `\n--- ${docRecord.originalName} ---\n${result.text}\n`;
            clinicalPages.push(
              ...result.pages.map((p) => ({
                documentId: docRecord._id,
                page: p.page,
                method: p.method,
                text: p.text,
              })),
            );
          }
        }
        // Files are kept (private) until the audit is deleted or the retention period ends.
      } catch (ocrErr) {
        docRecord.extractionStatus = 'failed';
        await docRecord.save();
        warnings.push(
          `Extraction failed for ${docRecord.originalName}: Check the file format, page count and password protection.`,
        );
      }
    }

    const staged = [];
    // Each bill document is extracted page by page. Header fields and the total come from the primary
    // document (hospital bill first); every item remembers its document and page.
    const rank = { hospital_bill: 0, pharmacy_bill: 1, medical_estimate: 2 };
    billDocs.sort((x, y) => rank[x.doc.documentType] - rank[y.doc.documentType]);
    const categories = [
      'procedure',
      'medicine',
      'diagnostic',
      'consumable',
      'room_charge',
      'consultation',
      'other',
    ];
    let primaryDone = false;
    session.primaryDocumentId = null;
    session.adjustments = { tax: 0, discount: 0 };
    Object.assign(session, {
      hospitalName: null,
      patientName: null,
      billNumber: null,
      billDate: null,
      totalAmount: 0,
    });
    for (const { doc, pages } of billDocs) {
      const adjustments = { tax: 0, discount: 0 };
      const header = {
        hospitalName: null,
        patientName: null,
        billNumber: null,
        billDate: null,
        totalAmount: null,
      };
      const rows = [];
      for (const page of pages) {
        if (!page.ai && !page.text.trim()) continue;
        let structured = page.ai && { ...page.ai.header, items: page.ai.items };
        if (!structured) {
          const billResult = await extractStructuredBill(page.text, { allowAI });
          warnings.push(...billResult.warnings.map((w) => `${doc.originalName}: ${w}`));
          structured = billResult.data;
        }
        for (const k of ['hospitalName', 'patientName', 'billNumber', 'billDate'])
          header[k] = header[k] || structured[k] || null;
        const pageAdjustments =
          structured.adjustments ||
          require('../services/billParser').adjustmentsOf(page.text.split(/\r?\n/).map((l) => l.trim()));
        for (const k of ['discount', 'tax']) adjustments[k] += n(pageAdjustments[k]) || 0;
        header.totalAmount = n(structured.totalAmount) ?? header.totalAmount; // grand total is normally on the last page
        for (const item of structured.items || []) {
          const read = {
            itemName: String(item.itemName || '').trim() || 'Unnamed Item',
            category: categories.includes(item.category) ? item.category : 'other',
            quantity: n(item.quantity),
            unitPrice: n(item.unitPrice),
            totalPrice: n(item.totalPrice),
            sourceText: item.sourceText || null,
            serviceDate: item.serviceDate || null,
          };
          const extracted = {
            ...read,
            method: page.method,
            confidence: typeof item.confidence === 'number' ? item.confidence : 0.7,
            handwritten: item.handwritten === true,
            uncertain: item.uncertain === true,
          };
          const reviewReasons = itemReasons({ ...read, extracted });
          rows.push({
            ...read,
            extracted,
            reviewReasons,
            needsReview: reviewReasons.length > 0,
            confirmed: false,
            auditSessionId: session._id,
            sourceDocumentId: doc._id,
            sourceDocumentType: doc.documentType,
            normalizedName: normalizeText(read.itemName) || 'unnamed',
            pageNumber: page.page,
            confidence: extracted.confidence,
          });
        }
      }
      doc.extractedData = { ...header, adjustments, patientName: undefined, itemCount: rows.length };
      await doc.save();
      if (!primaryDone && doc.documentType !== 'medical_estimate' && rows.length) {
        session.primaryDocumentId = doc._id;
        Object.assign(session, { ...header, adjustments, totalAmount: header.totalAmount || 0 });
        primaryDone = true;
      }
      staged.push(...rows);
    }

    session.dischargeSummary = {
      procedures: [],
      diagnoses: [],
      medicines: [],
      tests: [],
      otherRelevantInformation: [],
    };
    if (clinicalText.trim()) {
      const dsResult = await extractStructuredDischargeSummary(clinicalText, { allowAI });
      warnings.push(...dsResult.warnings);
      // Preserve the direct text workflow. Handwriting, OCR and AI readings require confirmation.
      if (!allowAI && clinicalPages.every((p) => ['plain_text', 'pdf_parse'].includes(p.method)))
        session.dischargeSummary = dsResult.data;
      else {
        const seen = new Set(
          medicines.map((m) => normalizeText([m.name, m.strength].filter(Boolean).join(' '))),
        );
        for (const name of dsResult.data.medicines || []) {
          if (!name || seen.has(normalizeText(name))) continue;
          const from =
            clinicalPages.find((p) => p.text.toLowerCase().includes(String(name).toLowerCase())) ||
            clinicalPages[0];
          const m = {
            asWritten: name,
            name,
            handwritten: false,
            uncertain: false,
            alternatives: [],
            sourceDocumentId: from?.documentId,
            page: from?.page || 1,
          };
          medicines.push({ ...m, confirmed: false, reviewReasons: medicineReasons(m) });
        }
        session.dischargeSummary = { ...dsResult.data, medicines: [] };
      }
    }
    session.medicines = medicines;

    if (!staged.length && (await BillItem.exists({ auditSessionId: session._id }))) {
      return res.status(422).json({
        success: false,
        error: 'No new charges found. Kept your previous lines. Check document types and retry.',
      });
    }
    const saved = staged.length ? await BillItem.insertMany(staged) : [];
    await BillItem.deleteMany({ auditSessionId: session._id, _id: { $nin: saved.map((i) => i._id) } });
    await AuditFinding.deleteMany({ auditSessionId: session._id });
    if (!primaryDone)
      warnings.push('No itemised final bill found. Add final charges manually or check the document types.');
    session.revision++;
    session.extractionWarnings = warnings;
    session.status = 'extracted';
    await session.save();

    const savedItems = await BillItem.find({ auditSessionId: session._id });

    res.json({
      success: true,
      data: { session, items: savedItems, warnings },
    });
  } catch (err) {
    next(err);
  }
};

exports.getExtractedData = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;
    const session = await findSessionByParam(req.params.id, req.user._id);
    if (!session) {
      return res.status(404).json({ success: false, error: 'Audit session not found.' });
    }
    const items = await BillItem.find({ auditSessionId: session._id });
    const documents = await Document.find({ auditSessionId: session._id }).select(
      'originalName documentType mimeType extractionStatus ocrConfidence classification extractedData pages',
    );
    res.json({ success: true, data: { session, items, documents } });
  } catch (err) {
    next(err);
  }
};

exports.updateExtractedData = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;
    const session = await findSessionByParam(req.params.id, req.user._id);
    if (!session) {
      return res.status(404).json({ success: false, error: 'Audit session not found.' });
    }

    const {
      hospitalName,
      patientName,
      billNumber,
      billDate,
      totalAmount,
      items,
      dischargeSummary,
      medicines,
    } = req.body;

    if (session.status === 'uploaded')
      return res
        .status(409)
        .json({ success: false, error: 'The documents changed. Re-run extraction before saving.' });
    const bad = (error) => res.status(400).json({ success: false, error });
    if (
      ['hospitalName', 'patientName', 'billNumber', 'billDate'].some(
        (k) => req.body[k] != null && (typeof req.body[k] !== 'string' || req.body[k].length > 300),
      )
    )
      return bad('Check the bill details.');
    if (
      dischargeSummary &&
      (typeof dischargeSummary !== 'object' ||
        Array.isArray(dischargeSummary) ||
        Object.values(dischargeSummary).some(
          (list) => !Array.isArray(list) || list.some((x) => typeof x !== 'string'),
        ))
    )
      return bad('Check the supporting notes.');
    if (req.body.revision != null && req.body.revision !== session.revision)
      return res.status(409).json({
        success: false,
        error: 'This review changed in another tab. Reload to see the latest data.',
      });
    if (
      Array.isArray(items) &&
      items.some(
        (i) =>
          i?.category === 'medicine' &&
          i?.priceComposition &&
          i?.priceUnits &&
          !require('../services/billPrices').keyFor(i),
      )
    )
      return bad(
        'A medicine entry conflicts with its label or is incomplete. Check the generic formulation or clear the unit count to skip pricing.',
      );
    if (
      items !== undefined &&
      (!Array.isArray(items) ||
        items.length > 5000 ||
        items.some(
          (i) =>
            !i ||
            typeof i.itemName !== 'string' ||
            i.itemName.length > 400 ||
            !i.itemName.trim() ||
            ['unitPrice', 'totalPrice', 'quantity'].some(
              (k) => i[k] != null && i[k] !== '' && (n(i[k]) == null || Math.abs(n(i[k])) > 1e10),
            ),
        ))
    )
      return bad('Check the item names and amounts. Up to 5,000 lines can be reviewed per audit.');
    if (totalAmount != null && (n(totalAmount) == null || n(totalAmount) < 0))
      return bad('Check the final bill amount.');
    if (medicines !== undefined && (!Array.isArray(medicines) || medicines.some((m) => !m?._id)))
      return bad('Invalid medicine review.');
    if (req.body.primaryDocumentId && String(session.primaryDocumentId) !== req.body.primaryDocumentId) {
      const chosen =
        mongoose.isObjectIdOrHexString(req.body.primaryDocumentId) &&
        (await Document.findOne({
          _id: req.body.primaryDocumentId,
          auditSessionId: session._id,
          documentType: { $in: ['hospital_bill', 'pharmacy_bill'] },
        }));
      if (!chosen) return res.status(400).json({ success: false, error: 'Select a valid final bill.' });
      session.primaryDocumentId = chosen._id;
      const h = chosen.extractedData || {};
      Object.assign(session, {
        hospitalName: h.hospitalName || null,
        billNumber: h.billNumber || null,
        billDate: h.billDate || null,
        totalAmount: h.totalAmount || 0,
        adjustments: h.adjustments || { tax: 0, discount: 0 },
      });
    }
    if (req.body.adjustments) {
      for (const k of ['tax', 'discount']) {
        const value = n(req.body.adjustments[k]);
        if (value == null || value < 0 || value > 1e10)
          return bad('Tax and discount must be positive amounts or zero.');
        session.adjustments[k] = value;
      }
    }
    if (hospitalName !== undefined) session.hospitalName = hospitalName;
    if (patientName !== undefined) session.patientName = patientName;
    if (billNumber !== undefined) session.billNumber = billNumber;
    if (billDate !== undefined) session.billDate = billDate;
    if (totalAmount !== undefined) session.totalAmount = Number(totalAmount) || 0;
    if (dischargeSummary)
      session.dischargeSummary = Object.fromEntries(
        Object.entries(dischargeSummary).map(([k, v]) => [k, v.map((x) => x.trim()).filter(Boolean)]),
      );

    if (Array.isArray(medicines)) {
      const sent = new Map(medicines.map((m) => [String(m._id), m]));
      // Only medicines that were read can be edited or removed; provenance stays server-side.
      session.medicines = session.medicines
        .filter((m) => sent.has(String(m._id)))
        .map((m) => {
          const edit = sent.get(String(m._id));
          if (edit.name !== undefined) m.name = String(edit.name || '').slice(0, 120) || null;
          if (edit.strength !== undefined) m.strength = String(edit.strength || '').slice(0, 60) || null;
          m.confirmed = edit.confirmed === true && Boolean(m.name);
          return m;
        });
    }

    if (Array.isArray(items)) {
      const existing = new Map(
        (await BillItem.find({ auditSessionId: session._id }).lean()).map((i) => [String(i._id), i]),
      );
      const categories = [
        'procedure',
        'medicine',
        'diagnostic',
        'consumable',
        'room_charge',
        'consultation',
        'other',
      ];
      const requested = items.map((i) => i._id).filter(Boolean);
      if (requested.some((id) => !existing.has(String(id))) || requested.length !== new Set(requested).size)
        return bad('Some lines are stale or repeated. Reload the bill before saving.');
      if (
        items.some(
          (i) =>
            i.priceUnits != null &&
            i.priceUnits !== '' &&
            (!Number.isInteger(n(i.priceUnits)) || n(i.priceUnits) < 1 || n(i.priceUnits) > 10000),
        )
      )
        return bad('Enter 1 to 10,000 individual units, or leave the count blank.');
      if (
        items.some((i) => i.packMrp != null && i.packMrp !== '' && !(n(i.packMrp) > 0 && n(i.packMrp) <= 1e7))
      )
        return bad('Check the printed MRP per billed unit.');
      const formattedItems = items
        .filter((i) => i && (String(i.itemName || '').trim() || existing.has(String(i._id))))
        .map((i) => {
          const old = existing.get(String(i._id));
          const row = {
            ...(old || {
              extracted: null,
              sourceDocumentId: null,
              sourceText: null,
              pageNumber: 1,
              confidence: 1,
            }),
            auditSessionId: session._id,
            itemName: String(i.itemName || '').trim() || 'Unnamed Item',
            category: categories.includes(i.category) ? i.category : 'other',
            packMrp: i.category === 'consumable' ? n(i.packMrp) : null,
            priceUnits:
              i.category === 'medicine' &&
              Number.isInteger(n(i.priceUnits)) &&
              n(i.priceUnits) > 0 &&
              n(i.priceUnits) <= 10000
                ? n(i.priceUnits)
                : null,
            priceComposition:
              i.category === 'medicine'
                ? String(i.priceComposition || '')
                    .trim()
                    .slice(0, 180)
                : '',
            quantity: n(i.quantity),
            unitPrice: n(i.unitPrice),
            totalPrice: n(i.totalPrice),
            serviceDate: i.serviceDate || null,
          };
          row.normalizedName = normalizeText(row.itemName) || 'unnamed';
          row.reviewReasons = itemReasons(row);
          row.needsReview = row.reviewReasons.length > 0;
          row.confirmed = i.confirmed === true;
          return row;
        });
      const keep = [];
      const ops = formattedItems.map((row) => {
        const id = row._id || new mongoose.Types.ObjectId();
        keep.push(id);
        return {
          replaceOne: {
            filter: { _id: id, auditSessionId: session._id },
            replacement: { ...row, _id: id },
            upsert: true,
          },
        };
      });
      if (ops.length) await BillItem.bulkWrite(ops);
      await BillItem.deleteMany({ auditSessionId: session._id, _id: { $nin: keep } });
    }

    const updatedItems = await BillItem.find({ auditSessionId: session._id });
    const pending = blocking(primaryRows(session, updatedItems), session.medicines);
    session.revision++;
    session.status = pending.length ? 'extracted' : 'reviewed';
    await AuditFinding.deleteMany({ auditSessionId: session._id }); // old results no longer match the data
    await session.save();

    res.json({ success: true, data: { session, items: updatedItems, pending } });
  } catch (err) {
    next(err);
  }
};

exports.analyzeAudit = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;
    const session = await findSessionByParam(req.params.id, req.user._id);
    if (!session) {
      return res.status(404).json({ success: false, error: 'Audit session not found.' });
    }

    const items = primaryRows(session, await BillItem.find({ auditSessionId: session._id }));
    if (items.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No bill items available to analyze. Extract or add items first.',
      });
    }

    const pending = blocking(items, session.medicines);
    if (!['reviewed', 'analyzed'].includes(session.status) || pending.length) {
      return res.status(409).json({
        success: false,
        error: pending.length
          ? `Confirm or correct ${pending.length} flagged ${pending.length === 1 ? 'entry' : 'entries'} before running the audit.`
          : 'Review and save the extracted data before running the audit.',
        pending,
      });
    }

    const confirmedMedicines = session.medicines
      .filter((m) => m.confirmed)
      .map((m) => [m.name, m.strength].filter(Boolean).join(' '));
    const summary = session.dischargeSummary?.toObject?.() || session.dischargeSummary || {};
    const documents = await Document.find({ auditSessionId: session._id }).select('originalName');
    const rawFindings = attachSources(
      runDeterministicAudit(
        {
          ...session.toObject(),
          dischargeSummary: { ...summary, medicines: [...(summary.medicines || []), ...confirmedMedicines] },
        },
        items,
      ),
      items,
      documents,
    );

    await AuditFinding.deleteMany({ auditSessionId: session._id });
    const savedFindings = await AuditFinding.insertMany(
      rawFindings.map((f) => ({ ...f, auditSessionId: session._id })),
    );

    session.status = 'analyzed';
    await session.save();

    res.json({
      success: true,
      data: {
        session,
        findingsCount: savedFindings.filter((f) => f.findingType !== 'no_reference_available').length,
        findings: savedFindings,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getFindings = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;
    const session = await findSessionByParam(req.params.id, req.user._id);
    if (!session) {
      return res.status(404).json({ success: false, error: 'Audit session not found.' });
    }
    if (session.status !== 'analyzed')
      return res
        .status(409)
        .json({ success: false, error: 'Review your latest changes and run the audit first.' });

    const allItems = await BillItem.find({ auditSessionId: session._id }).lean();
    const items = primaryRows(session, allItems);
    const review = await require('../services/reconciliation').buildReview(session, allItems);
    const findings = await AuditFinding.find({ auditSessionId: session._id });

    const categoryTotals = {};
    for (const item of items) {
      const cat = item.category || 'other';
      categoryTotals[cat] = (categoryTotals[cat] || 0) + (item.totalPrice || 0);
    }

    res.json({
      success: true,
      data: {
        session,
        itemsCount: items.length,
        review,
        categoryBreakdown: Object.entries(categoryTotals).map(([category, amount]) => ({
          category,
          amount,
        })),
        findings,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.generateExplanations = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;
    const session = await findSessionByParam(req.params.id, req.user._id);
    if (!session) {
      return res.status(404).json({ success: false, error: 'Audit session not found.' });
    }
    if (session.status !== 'analyzed')
      return res
        .status(409)
        .json({ success: false, error: 'Review your latest changes and run the audit first.' });

    const findings = await AuditFinding.find({ auditSessionId: session._id });
    if (findings.length === 0) {
      return res.json({ success: true, data: [], usedFallback: true });
    }

    if (!textAiAllowed(session)) {
      return res.json({
        success: true,
        usedFallback: true,
        needsConsent: documentAiEnabled(),
        warning: documentAiEnabled()
          ? 'Explanations in other languages use Google Gemini. Turn it on for this audit to continue.'
          : 'AI is switched off on this server. Showing standard explanations.',
        data: findings,
      });
    }

    try {
      const aiResults = await generateFindingsExplanations(
        findings,
        { hi: 'Hindi', mr: 'Marathi' }[req.body?.language] || 'English',
      );
      for (const item of aiResults) {
        if (findings[item.index]) {
          findings[item.index].aiExplanation = item.aiExplanation;
          if (Array.isArray(item.suggestedQuestions)) {
            findings[item.index].suggestedQuestions = item.suggestedQuestions;
          }
          await findings[item.index].save();
        }
      }
      res.json({ success: true, usedFallback: false, data: findings });
    } catch (aiErr) {
      res.json({
        success: true,
        usedFallback: true,
        warning: `Gemini explanation failed. Showing fallback explanations.`,
        data: findings,
      });
    }
  } catch (err) {
    next(err);
  }
};

exports.generateDisputeLetter = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;
    const session = await findSessionByParam(req.params.id, req.user._id);
    if (!session) {
      return res.status(404).json({ success: false, error: 'Audit session not found.' });
    }
    if (session.status !== 'analyzed')
      return res
        .status(409)
        .json({ success: false, error: 'Review your latest changes and run the audit first.' });

    if (req.body && req.body.downloadPdf && req.body.letterText) {
      return streamLetterPDF(res, req.body.letterText, session.sessionId);
    }

    const findings = await AuditFinding.find({
      auditSessionId: session._id,
      findingType: { $ne: 'no_reference_available' },
    });

    const today = new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const fallbackLetter = [
      `Date: ${today}`,
      '',
      'To,',
      'The Billing Department / Medical Superintendent,',
      `${session.hospitalName || '[Hospital Name]'}`,
      '',
      `Subject: Request for Itemized Billing Clarification — Bill No: ${session.billNumber || '[Bill Number]'}`,
      '',
      'Dear Sir/Madam,',
      '',
      `I am writing to respectfully request clarification and supporting documentation regarding the hospital bill issued for ${session.patientName || '[Patient Name]'} (Bill No: ${session.billNumber || '[Bill Number]'}, Date: ${session.billDate || '[Bill Date]'}, Total Amount: INR ${(session.totalAmount || 0).toLocaleString('en-IN')}).`,
      '',
      'While reviewing the itemized statement alongside our discharge records, we noticed a few entries that we would appreciate your help verifying:',
      '',
      ...findings.map(
        (f, i) =>
          `${i + 1}. ${f.itemName} (${f.findingCategoryLabel}): ${f.description}\n   Question: ${
            f.suggestedQuestions?.[0] || f.recommendation
          }`,
      ),
      '',
      'Could you please share the corresponding supporting records (such as dated test reports, pharmacy issue slips, consumable MRP/pack details, or applicable tariff sheets) so we can understand these charges clearly?',
      '',
      'Thank you for your care and assistance. We look forward to your response.',
      '',
      'Sincerely,',
      `${session.patientName || '[Patient / Authorized Family Member Name]'}`,
      'Contact Phone / Email: [Your Contact Details]',
    ].join('\n');

    if (!aiAllowed(session)) {
      return res.json({ success: true, usedFallback: true, data: { letter: fallbackLetter } });
    }

    try {
      const aiLetter = await generateClarificationLetterAI(session, findings);
      res.json({ success: true, usedFallback: false, data: { letter: aiLetter } });
    } catch (aiErr) {
      res.json({
        success: true,
        usedFallback: true,
        warning: `Gemini unavailable. Loaded standard polite template.`,
        data: { letter: fallbackLetter },
      });
    }
  } catch (err) {
    next(err);
  }
};

exports.downloadAuditReport = async (req, res, next) => {
  try {
    if (!ensureDbConnected(res)) return;
    const session = await findSessionByParam(req.params.id, req.user._id);
    if (!session) {
      return res.status(404).json({ success: false, error: 'Audit session not found.' });
    }
    if (session.status !== 'analyzed')
      return res
        .status(409)
        .json({ success: false, error: 'Review your latest changes and run the audit first.' });

    const allItems = await BillItem.find({ auditSessionId: session._id }).lean();
    const items = primaryRows(session, allItems);
    const review = await require('../services/reconciliation').buildReview(session, allItems);
    const findings = await AuditFinding.find({ auditSessionId: session._id });

    const pin = String(req.query.pin || '');
    if (pin && !/^[1-9]\d{5}$/.test(pin)) return res.status(400).json({ error: 'Invalid PIN' });
    streamAuditReportPDF(res, session, items, findings, {
      ...(await billPrices(session, items, pin)),
      review,
    });
  } catch (err) {
    next(err);
  }
};
