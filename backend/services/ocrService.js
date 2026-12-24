const fs = require('fs');
const pdfParse = require('pdf-parse');
const Tesseract = require('tesseract.js');

const extractTextFromFile = async (filePath, mimeType) => {
  if (!fs.existsSync(filePath)) {
    throw new Error('Uploaded file could not be found on disk for processing.');
  }

  if (mimeType === 'text/plain') {
    const text = fs.readFileSync(filePath, 'utf-8');
    return { text: text.trim(), confidence: 1.0, method: 'plain_text' };
  }

  if (mimeType === 'application/pdf') {
    try {
      const dataBuffer = fs.readFileSync(filePath);
      const parsed = await pdfParse(dataBuffer);
      const cleaned = (parsed.text || '').trim();

      if (cleaned.length >= 30) {
        return { text: cleaned, confidence: 0.95, method: 'pdf_parse' };
      }

      return {
        text: cleaned,
        confidence: 0.35,
        method: 'pdf_parse_low_text',
        warning:
          'PDF appears to be scanned or image-based with limited selectable text. For best OCR results, upload page images (JPG/PNG) or verify extracted fields manually.',
      };
    } catch (err) {
      throw new Error(`PDF text extraction failed: ${err.message}`);
    }
  }

  if (mimeType === 'image/jpeg' || mimeType === 'image/png') {
    try {
      const { data } = await Tesseract.recognize(filePath, process.env.OCR_LANGS || 'eng', {}, { blocks: true });
      const lines = (data.blocks ? data.blocks.flatMap((b) => b.paragraphs.flatMap((p) => p.lines)) : data.lines || [])
        .filter((l) => l.text && l.text.trim() && l.bbox)
        .map((l) => ({ text: l.text.trim(), bbox: l.bbox }));
      const confidence =
        typeof data.confidence === 'number'
          ? Number((data.confidence / 100).toFixed(2))
          : 0.6;
      return {
        text: (data.text || '').trim(),
        confidence,
        method: 'tesseract_ocr',
        lines,
        warning:
          confidence < 0.65
            ? 'Low OCR confidence detected. Please review all extracted numbers carefully.'
            : null,
      };
    } catch (err) {
      throw new Error(`OCR processing failed: ${err.message}`);
    }
  }

  throw new Error(`Unsupported MIME type for text extraction: ${mimeType}`);
};

module.exports = { extractTextFromFile };
