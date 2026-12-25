const express = require('express');
const { search, sources } = require('../services/medicineService');
const router = express.Router();
router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  const packSize = Number(req.query.packSize) || null, mrp = Number(req.query.mrp) || null;
  if (q.length < 2 || q.length > 80) return res.status(400).json({ success: false, error: 'Enter a medicine name of 2 to 80 characters.' });
  if ((packSize && (packSize < 1 || packSize > 1000)) || (mrp && mrp > 1e6)) return res.status(400).json({ success: false, error: 'Check the pack size and MRP values.' });
  res.json({ success: true, data: { results: search(q, { packSize, mrp }), sources: sources(),
    disclaimer: 'Information only, not medical advice. Do not switch or stop a medicine without asking your doctor or pharmacist. Prices exclude GST unless stated and may have changed.' } });
});
module.exports = router;
