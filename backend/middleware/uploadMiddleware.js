const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const maxFileSizeMB = Number(process.env.MAX_FILE_SIZE_MB) || 10;

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'text/plain'];

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, require('crypto').randomUUID() + path.extname(safeName).slice(0, 10));
  },
});

const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const err = new Error(`Unsupported file format (${file.mimetype}). Allowed formats: PDF, JPG, PNG.`);
    err.statusCode = 400;
    cb(err, false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    files: Number(process.env.MAX_FILES_PER_AUDIT) || 10,
    fileSize: maxFileSizeMB * 1024 * 1024,
  },
});

module.exports = upload;
