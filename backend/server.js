require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const connectDB = require('./config/db');
const auditRoutes = require('./routes/auditRoutes');
const { router: authRouter, requireAuth } = require('./auth');
const log = require('./utils/logger');
const sweep = require('./utils/retention');
const medicineRoutes = require('./routes/medicineRoutes');
const crypto = require('crypto');
const errorHandler = require('./middleware/errorMiddleware');

const app = express();

if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.use(helmet());
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  }),
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

if ((process.env.JWT_SECRET || '').trim().length < 32 || /^YOUR_/.test(process.env.JWT_SECRET)) {
  console.error('Setup error: set JWT_SECRET (32+ random characters) in backend/.env');
  process.exit(1);
}
app.use((req, res, next) => {
  const start = Date.now(),
    id = crypto.randomUUID();
  res.setHeader('x-request-id', id);
  res.on('finish', () =>
    log.info('request', {
      id,
      method: req.method,
      route: req.route?.path || req.baseUrl,
      status: res.statusCode,
      ms: Date.now() - start,
    }),
  );
  next();
});
app.get('/api/health/ready', (req, res) => {
  const dbUp = require('mongoose').connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({
    ready: dbUp,
    database: dbUp ? 'up' : 'down',
    gemini: require('./services/geminiClient').isGeminiConfigured() ? 'configured' : 'not configured',
  });
});
const upDir = require('path').join(__dirname, 'uploads'),
  keepDays = Number(process.env.DOCUMENT_RETENTION_DAYS) || 30;
sweep(upDir, keepDays);
setInterval(() => sweep(upDir, keepDays), 864e5).unref();
app.use('/api/auth', authRouter);
const limit = require('express-rate-limit')({
  windowMs: 60000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user._id),
  message: { success: false, error: 'Too many processing requests. Please wait a minute.' },
});
app.use('/api/medicines', requireAuth);
app.post('/api/medicines/scan', limit);
app.use('/api/medicines', medicineRoutes);
app.use('/api/audits', requireAuth);
app.post('/api/audits/:id/:action(upload|extract|ask|explanation|dispute-letter)', limit);
app.use('/api', auditRoutes);
app.use((err, req, res, next) => {
  log.error('request_failed', {
    method: req.method,
    route: req.baseUrl,
    status: err.statusCode || 500,
    error: err.name || 'Error',
  });
  next(err);
});
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

connectDB().then((connected) => {
  if (!connected) process.exit(1);
  app.listen(PORT, () => {
    console.log(`[SERVER] BillLens API running on http://localhost:${PORT}`);
  });
});
