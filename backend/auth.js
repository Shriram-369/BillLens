const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');

const User = mongoose.model('User', new mongoose.Schema({ email: { type: String, unique: true, required: true }, passwordHash: String, tokenVersion: { type: Number, default: 0 } }, { timestamps: true }));
const opts = () => ({ httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' });
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const fail = (status, error) => Object.assign(new Error(error), { statusCode: status });
const signIn = (res, u, status = 200) =>
  res.cookie('session', jwt.sign({ id: u.id, v: u.tokenVersion }, process.env.JWT_SECRET, { expiresIn: '8h' }), { ...opts(), maxAge: 28800000 }).status(status).json({ success: true, data: { email: u.email } });

const requireAuth = [cookieParser(), wrap(async (req, res, next) => {
  let t;
  try { t = jwt.verify(req.cookies.session, process.env.JWT_SECRET); } catch { throw fail(401, 'Please sign in.'); }
  const u = await User.findById(t.id);
  if (!u || u.tokenVersion !== t.v) throw fail(401, 'Please sign in.');
  req.user = u;
  next();
})];

const router = express.Router();
router.use(express.json({ limit: '10kb' }), cookieParser(), rateLimit({ windowMs: 900000, limit: 30 }));
const read = (b) => {
  const email = String(b?.email || '').trim().toLowerCase(), password = String(b?.password || '');
  if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 10 || Buffer.byteLength(password) > 72) throw fail(400, 'Enter a valid email and a password of 10 to 72 characters.');
  return { email, password };
};
router.post('/register', wrap(async (req, res) => {
  const { email, password } = read(req.body);
  try { signIn(res, await User.create({ email, passwordHash: await bcrypt.hash(password, 12) }), 201); }
  catch (e) { throw e.code === 11000 ? fail(409, 'That email is already registered.') : e; }
}));
router.post('/login', wrap(async (req, res) => {
  const { email, password } = read(req.body), u = await User.findOne({ email });
  if (!u || !(await bcrypt.compare(password, u.passwordHash))) throw fail(401, 'Wrong email or password.');
  signIn(res, u);
}));
router.get('/me', requireAuth, (req, res) => res.json({ success: true, data: { email: req.user.email } }));
router.post('/logout', requireAuth, wrap(async (req, res) => {
  req.user.tokenVersion++;
  await req.user.save();
  res.clearCookie('session', opts()).json({ success: true });
}));
module.exports = { router, requireAuth };
