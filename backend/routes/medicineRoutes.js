const express = require('express');
const { search, suggest, sources } = require('../services/medicineService');
const router = express.Router();
router.get('/suggest', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 60);
    res.json({ success: true, data: { suggestions: q.length < 2 ? [] : await suggest(q) } });
  } catch (e) { next(e); }
});
router.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const packSize = Number(req.query.packSize) || null, mrp = Number(req.query.mrp) || null;
    if (q.length < 2 || q.length > 80) return res.status(400).json({ success: false, error: 'Enter a medicine name of 2 to 80 characters.' });
    if ((packSize && (packSize < 1 || packSize > 1000)) || (mrp && mrp > 1e6)) return res.status(400).json({ success: false, error: 'Check the pack size and MRP values.' });
    res.json({ success: true, data: { ...(await search(q, { packSize, mrp })), sources: await sources(),
      disclaimer: 'Information only, not medical advice. Do not switch or stop a medicine without asking your doctor or pharmacist. Official ceilings exclude GST. Listing prices are unverified and may be out of date.' } });
  } catch (e) { next(e); }
});
module.exports = router;
