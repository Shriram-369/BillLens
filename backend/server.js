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

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

if (!(process.env.JWT_SECRET || '').length >= 32 && (process.env.JWT_SECRET || '').length < 32) { console.error('Setup error: set JWT_SECRET (32+ random characters) in backend/.env'); process.exit(1); }
app.use((req, res, next) => {
  const start = Date.now(), id = crypto.randomUUID();
  res.setHeader('x-request-id', id);
  res.on('finish', () => log.info('request', { id, method: req.method, route: req.route?.path || req.baseUrl, status: res.statusCode, ms: Date.now() - start }));
  next();
});
app.get('/api/health/ready', (req, res) => {
  const dbUp = require('mongoose').connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ ready: dbUp, database: dbUp ? 'up' : 'down', gemini: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL) ? 'configured' : 'not configured' });
});
const upDir = require('path').join(__dirname, 'uploads'), keepDays = Number(process.env.DOCUMENT_RETENTION_DAYS) || 30;
sweep(upDir, keepDays);
setInterval(() => sweep(upDir, keepDays), 864e5).unref();
app.use('/api/auth', authRouter);
app.use('/api/medicines', requireAuth, medicineRoutes);
app.use('/api/audits', requireAuth);
app.use('/api', auditRoutes);
app.use((err, req, res, next) => { log.error('request_failed', { method: req.method, route: req.baseUrl, status: err.statusCode || 500, error: err.message }); next(err); });
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`[SERVER] BillLens API running on http://localhost:${PORT}`);
  });
});
