const fs = require('fs');
const pdfParse = require('pdf-parse');
const Tesseract = require('tesseract.js');

// Scanned PDF: render each page to an image (pdf-to-img, no system binaries) and OCR it page by page.
const ocrScannedPdf = async (buffer, fallbackText) => {
  const { pdf } = await import('pdf-to-img');
  const maxPages = Number(process.env.MAX_OCR_PAGES) || 15, lang = process.env.OCR_LANGS || 'eng';
  const parts = [], confs = [];
  let page = 0, truncated = false;
  for await (const image of await pdf(buffer, { scale: 2 })) {
    if (page >= maxPages) { truncated = true; break; }
    page += 1;
    const { data } = await Tesseract.recognize(image, lang);
    parts.push(`--- page ${page} ---\n${data.text.trim()}`);
    confs.push((data.confidence || 0) / 100);
  }
  const text = parts.join('\n\n').trim() || fallbackText;
  return { text, confidence: confs.length ? confs.reduce((x, y) => x + y, 0) / confs.length : 0.3, method: 'pdf_ocr', pages: page,
    warning: truncated ? `Only the first ${maxPages} pages were read.` : 'Scanned PDF read with OCR; please check the extracted values.' };
};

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

      return await ocrScannedPdf(dataBuffer, cleaned);
      // eslint-disable-next-line no-unreachable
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
