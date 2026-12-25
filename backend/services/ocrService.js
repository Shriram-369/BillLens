// Page-by-page reading, so every value can be traced to a page:
//   digital PDF page  -> pdf-parse (nothing leaves the server)
//   scanned page/image -> Gemini Vision (only with consent), else Tesseract if installed and enabled
const fs = require('fs');
const pdfParse = require('pdf-parse');
const { readPage } = require('./visionService');

const MIN_TEXT = 30;
const maxPages = () => Number(process.env.MAX_OCR_PAGES) || 15;

const tesseract = () => {
  if (process.env.TESSERACT_ENABLED === 'false') return null;
  try { return require('tesseract.js'); } catch { return null; }
};

const ocrImage = async (buffer) => {
  const engine = tesseract();
  if (!engine) return null;
  const { data } = await engine.recognize(buffer, process.env.OCR_LANGS || 'eng', {}, { blocks: true });
  const lines = (data.blocks ? data.blocks.flatMap((b) => b.paragraphs.flatMap((p) => p.lines)) : data.lines || [])
    .filter((l) => l.text && l.text.trim() && l.bbox).map((l) => ({ text: l.text.trim(), bbox: l.bbox }));
  return { text: (data.text || '').trim(), confidence: typeof data.confidence === 'number' ? Number((data.confidence / 100).toFixed(2)) : 0.6, lines };
};

const readImagePage = async (buffer, mimeType, page, allowAI, warnings) => {
  if (allowAI) {
    try {
      const ai = await readPage(buffer, mimeType);
      return { page, method: 'gemini_vision', text: ai.text, confidence: ai.handwritten ? 0.5 : 0.85, lines: [], ai };
    } catch (e) {
      warnings.push(`Page ${page}: Gemini Vision failed (${e.message.slice(0, 120)}). Trying the local OCR fallback.`);
    }
  }
  const local = await ocrImage(buffer);
  if (!local) {
    warnings.push(`Page ${page} could not be read: AI reading is ${allowAI ? 'unavailable' : 'not enabled for this audit'} and Tesseract is not available. Enter its lines by hand.`);
    return { page, method: 'unread', text: '', confidence: 0, lines: [] };
  }
  warnings.push(`Page ${page} was read with local OCR${local.confidence < 0.65 ? ' at low confidence' : ''}. It cannot read handwriting reliably; check every value.`);
  return { page, method: 'tesseract_ocr', ...local };
};

const pdfPageTexts = async (buffer) => {
  const texts = [];
  const pagerender = async (pageData) => {
    const content = await pageData.getTextContent();
    let last = null, out = '';
    for (const item of content.items) {
      const y = item.transform[5];
      out += last === null ? item.str : last === y ? ` ${item.str}` : `\n${item.str}`;
      last = y;
    }
    texts[pageData.pageIndex] = out.replace(/[ \t]+/g, ' ').trim();
    return out;
  };
  const info = await pdfParse(buffer, { pagerender });
  return Array.from({ length: info.numpages }, (_, i) => texts[i] || '');
};

const extractTextFromFile = async (filePath, mimeType, { allowAI = false } = {}) => {
  if (!fs.existsSync(filePath)) throw new Error('Uploaded file could not be found on disk for processing.');
  const warnings = [];
  let pages = [];
  if (mimeType === 'text/plain') {
    pages = [{ page: 1, method: 'plain_text', text: fs.readFileSync(filePath, 'utf-8').trim(), confidence: 1, lines: [] }];
  } else if (mimeType === 'application/pdf') {
    const buffer = fs.readFileSync(filePath);
    let texts;
    try { texts = await pdfPageTexts(buffer); } catch (e) { throw new Error(`PDF text extraction failed: ${e.message}`); }
    const scanned = new Set(texts.map((t, i) => (t.length < MIN_TEXT ? i + 1 : null)).filter(Boolean));
    pages = texts.map((text, i) => ({ page: i + 1, method: 'pdf_parse', text, confidence: 0.95, lines: [] }));
    if (scanned.size) {
      const { pdf } = await import('pdf-to-img');
      let page = 0, done = 0;
      for await (const image of await pdf(buffer, { scale: 2 })) {
        page += 1;
        if (!scanned.has(page)) continue;
        if (done >= maxPages()) { warnings.push(`Only ${maxPages()} scanned pages are read; later ones were skipped.`); break; }
        done += 1;
        pages[page - 1] = await readImagePage(image, 'image/png', page, allowAI, warnings);
      }
    }
  } else if (mimeType === 'image/jpeg' || mimeType === 'image/png') {
    pages = [await readImagePage(fs.readFileSync(filePath), mimeType, 1, allowAI, warnings)];
  } else {
    throw new Error(`Unsupported MIME type for text extraction: ${mimeType}`);
  }
  const methods = [...new Set(pages.map((p) => p.method))];
  return {
    pages,
    text: pages.map((p) => p.text).join('\n\n').trim(),
    confidence: pages.length ? pages.reduce((s, p) => s + p.confidence, 0) / pages.length : 0,
    method: methods.join('+'),
    lines: pages.length === 1 ? pages[0].lines : [],
    warnings,
  };
};

module.exports = { extractTextFromFile };
