const multer = require('multer');

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const limit = process.env.MAX_FILE_SIZE_MB || 10;
      return res.status(400).json({
        success: false,
        error: `File too large. Maximum allowed size is ${limit} MB per file.`,
      });
    }
    return res.status(400).json({
      success: false,
      error: `File upload error: ${err.message}`,
    });
  }

  const statusCode =
    err.statusCode || (err.name === 'ValidationError' || err.name === 'CastError' ? 400 : 500);
  res.status(statusCode).json({
    success: false,
    error:
      statusCode >= 500
        ? 'Request failed. Please try again.'
        : err.type === 'entity.parse.failed'
          ? 'Invalid request body.'
          : err.name === 'ValidationError' || err.name === 'CastError'
            ? 'Check the submitted values.'
            : err.message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

module.exports = errorHandler;
