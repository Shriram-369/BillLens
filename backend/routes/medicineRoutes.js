const express = require('express');
const fs = require('fs');
const mongoose = require('mongoose');
const { search, suggest, sources } = require('../services/medicineService');
const { identify, compare } = require('../services/compareService');
const { discover, suggestSmart, getProfile, getCoverage } = require('../services/discoveryService');
const { identifyMedicinePackage } = require('../services/visionService');
const { isGeminiConfigured } = require('../services/geminiClient');
const upload = require('../middleware/uploadMiddleware');
const Quote = require('../models/PriceQuote');
const MedicineRequest = require('../models/MedicineRequest');
const c = require('../services/composition');
const router = express.Router();
const bad = (res, error) => res.status(400).json({ success: false, error });
const isKey = (k) => /^[a-z0-9 .:+\-/%]+\|(tablet|capsule)\|[a-z]*\|[a-z,\-]*$/.test(k) && k.length < 300;
router.get('/discover', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const form = String(req.query.form || '')
      .trim()
      .toLowerCase();
    const strength = String(req.query.strength || '').trim();
    const manufacturer = String(req.query.manufacturer || '').trim();
    const barcode = String(req.query.barcode || '').trim();
    const limit = Number(req.query.limit) || 24;
    if (q.length > 160 || manufacturer.length > 100 || barcode.length > 40) {
      return bad(res, 'Search query is too long.');
    }
    if (form && !['all', ...require('../services/catalogRecords').forms].includes(form)) {
      return bad(res, 'Invalid dosage form filter.');
    }
    const data = await discover({ q, form, strength, manufacturer, barcode, limit });
    res.json({
      success: true,
      data: {
        ...data,
        disclaimer:
          'Information only, not medical advice. Always verify medicine details, dosage, and substitution with a doctor or pharmacist.',
      },
    });
  } catch (e) {
    next(e);
  }
});
router.get('/coverage', async (req, res, next) => {
  try {
    res.json({ success: true, data: await getCoverage() });
  } catch (e) {
    next(e);
  }
});
router.get('/profile', async (req, res, next) => {
  try {
    const key = String(req.query.key || '');
    const paid = Number(req.query.paid) || null;
    const packQty = Number(req.query.packQty) || null;
    const pin = String(req.query.pin || '') || null;
    if (!isKey(key) && !/^(?:brand:[a-f0-9]{24}|(?:jan|nppa):[a-z0-9-]{1,40})$/i.test(key))
      return bad(res, 'Select a valid medicine composition.');
    if (pin && !/^[1-9]\d{5}$/.test(pin)) return bad(res, 'Enter a 6-digit PIN code.');
    if (
      (req.query.paid && !(paid > 0 && paid <= 1e6)) ||
      (req.query.packQty && (!Number.isInteger(packQty) || packQty < 1 || packQty > 1000))
    )
      return bad(res, 'Check the price and pack size.');
    const profile = await getProfile({
      key,
      paid,
      packQty,
      pin,
      billDate: req.query.billDate,
      owner: req.user._id,
    });
    if (!profile) return res.status(404).json({ success: false, error: 'Medicine profile not found.' });
    res.json({ success: true, data: profile });
  } catch (e) {
    next(e);
  }
});
router.post(
  '/scan',
  upload.single('image'),
  require('../middleware/signatureMiddleware'),
  async (req, res, next) => {
    const file = req.file;
    try {
      if (!file) return bad(res, 'Upload a JPG or PNG photo of the medicine strip, box, or bottle.');
      if (!['image/jpeg', 'image/png'].includes(file.mimetype)) {
        return bad(res, 'Only JPG and PNG images are supported for medicine scanning.');
      }
      const consent = String(req.body?.aiConsent || '') === 'true';
      const buffer = await fs.promises.readFile(file.path);
      let extracted;
      if (consent && process.env.GEMINI_DOCUMENT_PROCESSING === 'true' && isGeminiConfigured()) {
        try {
          extracted = await identifyMedicinePackage(buffer, file.mimetype);
        } catch {
          /* continue with local OCR */
        }
      }
      if (!extracted?.searchQuery && !extracted?.barcode) {
        const local = await require('../services/ocrService').ocrImage(buffer);
        if (!local)
          return res
            .status(503)
            .json({
              success: false,
              error: 'Image reading is unavailable. Enter the printed name to search.',
            });
        extracted = require('../services/packageText').packageText(local);
        if (!extracted)
          return res
            .status(422)
            .json({
              success: false,
              error: 'Could not read the medicine name. Try a closer, sharper photo or enter it manually.',
            });
      }
      let matches = [];
      if (extracted.barcode) {
        const byBarcode = await discover({ barcode: extracted.barcode, limit: 8 });
        matches = byBarcode.results;
      }
      if (!matches.length && extracted.searchQuery) {
        const byComp = await discover({ q: extracted.searchQuery, limit: 8 });
        matches = byComp.results;
      }
      if (!matches.length && !extracted.composition && !extracted.ingredients.length && extracted.brandName) {
        const byBrand = await discover({ q: extracted.brandName, limit: 8 });
        matches = byBrand.results;
      }
      const exact = extracted.composition && c.parseGeneric(extracted.searchQuery)?.key;
      if (exact) matches = matches.filter((m) => m.key === exact || m.comparisonKey === exact);
      res.json({
        success: true,
        data: {
          extracted,
          matches: matches.filter(
            (m) =>
              (!extracted.dosageForm ||
                extracted.dosageForm === 'other' ||
                m.dosageForm === extracted.dosageForm) &&
              (!extracted.releaseType ||
                (m.releaseType || m.comparisonKey?.split('|')[2] || 'standard') === extracted.releaseType),
          ),
          disclaimer:
            'Automated reading can make mistakes. Always confirm the exact medicine name, strength, and dosage form on your physical pack.',
        },
      });
    } catch (e) {
      next(e);
    } finally {
      if (file?.path) {
        try {
          fs.unlinkSync(file.path);
        } catch {
          /* ignore cleanup error */
        }
      }
    }
  },
);
router.post('/requests', async (req, res, next) => {
  try {
    const b = req.body || {};
    const query = String(b.query || b.brandName || b.genericName || '')
      .trim()
      .slice(0, 160);
    if (query.length < 2) return bad(res, 'Enter the missing medicine name (at least 2 characters).');
    if (mongoose.connection.readyState !== 1) {
      return res
        .status(503)
        .json({ success: false, error: 'Database is currently unavailable. Please try again later.' });
    }
    const doc = await MedicineRequest.create({
      owner: req.user._id,
      query,
      brandName: String(b.brandName || '')
        .trim()
        .slice(0, 120),
      genericName: String(b.genericName || '')
        .trim()
        .slice(0, 160),
      composition: String(b.composition || '')
        .trim()
        .slice(0, 240),
      manufacturer: String(b.manufacturer || '')
        .trim()
        .slice(0, 120),
      barcode: String(b.barcode || '')
        .trim()
        .slice(0, 40),
      notes: String(b.notes || '')
        .trim()
        .slice(0, 500),
    });
    res.status(201).json({ success: true, data: { id: doc._id, status: doc.status, query: doc.query } });
  } catch (e) {
    next(e);
  }
});
router.get('/requests', async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.json({ success: true, data: { requests: [] } });
    const requests = await MedicineRequest.find({ owner: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    res.json({ success: true, data: { requests } });
  } catch (e) {
    next(e);
  }
});
router.get('/identify', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2 || q.length > 120) return bad(res, 'Enter a medicine name of 2 to 120 characters.');
    res.json({ success: true, data: { candidates: await identify(q) } });
  } catch (e) {
    next(e);
  }
});
router.get('/compare', async (req, res, next) => {
  try {
    const key = String(req.query.key || ''),
      paid = Number(req.query.paid) || null,
      packQty = Number(req.query.packQty) || null,
      pin = String(req.query.pin || '') || null;
    if (!isKey(key)) return bad(res, 'Choose a composition first.');
    if (pin && !/^[1-9]\d{5}$/.test(pin)) return bad(res, 'Enter a 6-digit PIN code.');
    if (
      (req.query.paid && !(paid > 0 && paid <= 1e6)) ||
      (req.query.packQty && (!Number.isInteger(packQty) || packQty < 1 || packQty > 1000))
    )
      return bad(res, 'Check the price and pack size.');
    res.json({
      success: true,
      data: await compare({ key, paid, packQty, pin, billDate: req.query.billDate, owner: req.user._id }),
    });
  } catch (e) {
    next(e);
  }
});
router.post('/quotes', async (req, res, next) => {
  try {
    const b = req.body || {},
      key = String(b.key || '');
    if (!isKey(key)) return bad(res, 'Choose a composition first.');
    if (b.pin && !/^[1-9]\d{5}$/.test(b.pin)) return bad(res, 'Enter a 6-digit PIN code.');
    const asOf = b.asOf ? new Date(b.asOf) : new Date();
    if (Number.isNaN(asOf.getTime()) || asOf.getTime() > Date.now())
      return bad(res, 'Enter the date you saw the price. It cannot be in the future.');
    if (
      !Number.isInteger(+b.packQty) ||
      +b.packQty < 1 ||
      +b.packQty > 1000 ||
      !(+b.price > 0 && +b.price <= 1000000)
    )
      return bad(res, 'Check the pack size and price.');
    const doc = new Quote({
      asOf,
      owner: req.user._id,
      cmpKey: key,
      product: String(b.product || c.describeKey(key)).slice(0, 120),
      pharmacy: String(b.pharmacy || '')
        .trim()
        .slice(0, 120),
      channel: b.channel,
      pin: b.pin || null,
      packQty: b.packQty,
      price: b.price,
      inStock: typeof b.inStock === 'boolean' ? b.inStock : null,
    });
    if (doc.validateSync()) return bad(res, 'Enter the pharmacy, online or local, pack size and price.');
    await doc.save();
    res.status(201).json({ success: true, data: { id: doc._id } });
  } catch (e) {
    next(e);
  }
});
router.delete('/quotes/:id', async (req, res, next) => {
  try {
    const ok =
      require('mongoose').Types.ObjectId.isValid(req.params.id) &&
      (await Quote.deleteOne({ _id: req.params.id, owner: req.user._id })).deletedCount;
    res.status(ok ? 200 : 404).json({ success: Boolean(ok) });
  } catch (e) {
    next(e);
  }
});
router.get('/suggest', async (req, res, next) => {
  try {
    const q = String(req.query.q || '')
      .trim()
      .slice(0, 60);
    const fn = req.query.mode === 'smart' ? suggestSmart : suggest;
    res.json({ success: true, data: { suggestions: q.length < 2 ? [] : await fn(q) } });
  } catch (e) {
    next(e);
  }
});
router.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const packSize = Number(req.query.packSize) || null,
      mrp = Number(req.query.mrp) || null;
    if (q.length < 2 || q.length > 80)
      return res.status(400).json({ success: false, error: 'Enter a medicine name of 2 to 80 characters.' });
    if ((packSize && (packSize < 1 || packSize > 1000)) || (mrp && mrp > 1e6))
      return res.status(400).json({ success: false, error: 'Check the pack size and MRP values.' });
    res.json({
      success: true,
      data: {
        ...(await search(q, { packSize, mrp })),
        sources: await sources(),
        disclaimer:
          'Information only, not medical advice. Do not switch or stop a medicine without asking your doctor or pharmacist. Official ceilings exclude GST. Listing prices are unverified and may be out of date.',
      },
    });
  } catch (e) {
    next(e);
  }
});
module.exports = router;
