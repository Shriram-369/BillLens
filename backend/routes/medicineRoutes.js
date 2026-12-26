const express = require('express');
const { search, suggest, sources } = require('../services/medicineService');
const { identify, compare } = require('../services/compareService');
const Quote = require('../models/PriceQuote');
const c = require('../services/composition');
const router = express.Router();
const bad = (res, error) => res.status(400).json({ success: false, error });
const isKey = (k) => /^[a-z0-9 .:+\-/%]+\|(tablet|capsule)\|[a-z]*\|[a-z,\-]*$/.test(k) && k.length < 300;
router.get('/identify', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2 || q.length > 120) return bad(res, 'Enter a medicine name of 2 to 120 characters.');
    res.json({ success: true, data: { candidates: await identify(q) } });
  } catch (e) { next(e); }
});
router.get('/compare', async (req, res, next) => {
  try {
    const key = String(req.query.key || ''), paid = Number(req.query.paid) || null, packQty = Number(req.query.packQty) || null, pin = String(req.query.pin || '') || null;
    if (!isKey(key)) return bad(res, 'Choose a composition first.');
    if (pin && !/^[1-9]\d{5}$/.test(pin)) return bad(res, 'Enter a 6-digit PIN code.');
    if ((paid && (paid < 0 || paid > 1e6)) || (packQty && (packQty < 1 || packQty > 1000))) return bad(res, 'Check the price and pack size.');
    res.json({ success: true, data: await compare({ key, paid, packQty, pin, owner: req.user._id }) });
  } catch (e) { next(e); }
});
router.post('/quotes', async (req, res, next) => {
  try {
    const b = req.body || {}, key = String(b.key || '');
    if (!isKey(key)) return bad(res, 'Choose a composition first.');
    if (b.pin && !/^[1-9]\d{5}$/.test(b.pin)) return bad(res, 'Enter a 6-digit PIN code.');
    const asOf = b.asOf ? new Date(b.asOf) : new Date();
    if (Number.isNaN(asOf.getTime()) || asOf.getTime() > Date.now() + 86400000) return bad(res, 'Enter the date you saw the price. It cannot be in the future.');
    const doc = new Quote({ asOf, owner: req.user._id, cmpKey: key, product: String(b.product || c.describeKey(key)).slice(0, 120), pharmacy: String(b.pharmacy || '').trim().slice(0, 120), channel: b.channel, pin: b.pin || null, packQty: b.packQty, price: b.price, inStock: typeof b.inStock === 'boolean' ? b.inStock : null });
    if (doc.validateSync()) return bad(res, 'Enter the pharmacy, online or local, pack size and price.');
    await doc.save();
    res.status(201).json({ success: true, data: { id: doc._id } });
  } catch (e) { next(e); }
});
router.delete('/quotes/:id', async (req, res, next) => {
  try {
    const ok = require('mongoose').Types.ObjectId.isValid(req.params.id) && (await Quote.deleteOne({ _id: req.params.id, owner: req.user._id })).deletedCount;
    res.status(ok ? 200 : 404).json({ success: Boolean(ok) });
  } catch (e) { next(e); }
});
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
