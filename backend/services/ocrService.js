// Page-by-page reading, so every value can be traced to a page:
//   digital PDF page  -> PDF.js (nothing leaves the server)
//   scanned page/image -> Gemini Vision (only with consent), else Tesseract if installed and enabled
const fs = require('fs');

const { readPage } = require('./visionService');

const MIN_TEXT = 30;
const maxPages = () => Number(process.env.MAX_OCR_PAGES) || 15;

const tesseract = () => {
  if (process.env.TESSERACT_ENABLED === 'false') return null;
  try {
    return require('tesseract.js');
  } catch {
    return null;
  }
};

const ocrImage = async (buffer) => {
  const engine = tesseract();
  if (!engine) return null;
  const worker = await engine.createWorker(process.env.OCR_LANGS || 'eng', 1, {
    cachePath: require('node:path').join(__dirname, '..'),
    errorHandler: () => {},
  });
  let timeout, data;
  try {
    const limit = new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error('Local OCR timed out.')), 45000);
    });
    ({ data } = await Promise.race([worker.recognize(buffer, {}, { blocks: true, text: true }), limit]));
  } finally {
    clearTimeout(timeout);
    await worker.terminate();
  }
  const lines = (
    data.blocks ? data.blocks.flatMap((b) => b.paragraphs.flatMap((p) => p.lines)) : data.lines || []
  )
    .filter((l) => l.text && l.text.trim() && l.bbox)
    .map((l) => ({ text: l.text.trim(), bbox: l.bbox }));
  return {
    text: (data.text || '').trim(),
    confidence: typeof data.confidence === 'number' ? Number((data.confidence / 100).toFixed(2)) : 0.6,
    lines,
  };
};

const readImagePage = async (buffer, mimeType, page, allowAI, warnings) => {
  if (allowAI) {
    try {
      const ai = await readPage(buffer, mimeType);
      return {
        page,
        method: 'gemini_vision',
        text: ai.text,
        confidence: ai.handwritten ? 0.5 : 0.85,
        lines: [],
        ai,
      };
    } catch (e) {
      warnings.push(`Page ${page}: Gemini Vision failed. Trying the local OCR fallback.`);
    }
  }
  const local = await ocrImage(buffer);
  if (!local) {
    warnings.push(
      `Page ${page} could not be read: AI reading is ${allowAI ? 'unavailable' : 'not enabled for this audit'} and Tesseract is not available. Enter its lines by hand.`,
    );
    return { page, method: 'unread', text: '', confidence: 0, lines: [] };
  }
  warnings.push(
    `Page ${page} was read with local OCR${local.confidence < 0.65 ? ' at low confidence' : ''}. It cannot read handwriting reliably; check every value.`,
  );
  return { page, method: 'tesseract_ocr', ...local };
};

const pdfPageTexts = async (buffer) => {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, verbosity: 0 });
  const texts = [];
  const pagerender = async (pageData) => {
    const content = await pageData.getTextContent();
    let last = null,
      end = 0,
      out = '';
    for (const item of content.items) {
      if (typeof item.str !== 'string' || !item.str) continue;
      const x = item.transform[4],
        y = item.transform[5];
      // One word can arrive in several pieces (kerning), so add a space only where there is a visible gap.
      const gap = x - end > Math.abs(item.transform[0] || item.height || 10) * 0.15 || x < end - 1;
      out += last === null ? item.str : last === y ? `${gap ? ' ' : ''}${item.str}` : `\n${item.str}`;
      last = y;
      end = x + item.width;
    }
    texts[pageData.pageNumber - 1] = out.replace(/[ \t]+/g, ' ').trim();
    return out;
  };
  try {
    const info = await task.promise;
    if (info.numPages > 150) throw new RangeError('Split this PDF into files of up to 150 pages.');
    for (let i = 1; i <= info.numPages; i++) {
      const page = await info.getPage(i);
      try {
        await pagerender(page);
      } catch {
        texts[i - 1] = '';
      } finally {
        page.cleanup();
      }
    }
    return texts;
  } finally {
    await task.destroy();
  }
};

const extractTextFromFile = async (filePath, mimeType, { allowAI = false } = {}) => {
  if (!fs.existsSync(filePath)) throw new Error('Uploaded file could not be found on disk for processing.');
  const warnings = [];
  let pages = [];
  if (mimeType === 'text/plain') {
    pages = [
      {
        page: 1,
        method: 'plain_text',
        text: fs.readFileSync(filePath, 'utf-8').trim(),
        confidence: 1,
        lines: [],
      },
    ];
  } else if (mimeType === 'application/pdf') {
    const buffer = fs.readFileSync(filePath);
    let texts, rendered;
    try {
      const render = async () => {
        if (!rendered) {
          const { pdf } = await import('pdf-to-img');
          rendered = await pdf(buffer, { scale: 2 });
        }
        return rendered;
      };
      try {
        texts = await pdfPageTexts(buffer);
      } catch (e) {
        if (e instanceof RangeError || e.name === 'PasswordException') throw e;
        const count = (await render()).length;
        if (count > 150) throw new Error('Split the PDF into smaller files.');
        texts = Array(count).fill('');
        warnings.push('PDF text could not be decoded. Reading rendered pages instead.');
      }
      let done = 0;
      for (const [i, text] of texts.entries()) {
        const page = i + 1;
        if (text.length >= MIN_TEXT) {
          pages.push({ page, method: 'pdf_parse', text, confidence: 0.95, lines: [] });
          continue;
        }
        let result;
        if (done++ < maxPages()) {
          try {
            result = await readImagePage(
              await (await render()).getPage(page),
              'image/png',
              page,
              allowAI,
              warnings,
            );
          } catch {
            warnings.push('Page ' + page + ' could not be rendered or read. Check the original.');
          }
        } else if (done === maxPages() + 1)
          warnings.push('Scanned page limit reached. Check later pages manually.');
        pages.push(
          result?.text || result?.ai
            ? result
            : { page, method: text ? 'pdf_parse' : 'unread', text, confidence: 0, lines: [] },
        );
      }
    } finally {
      if (rendered) await rendered.destroy();
    }
  } else if (mimeType === 'image/jpeg' || mimeType === 'image/png') {
    pages = [await readImagePage(fs.readFileSync(filePath), mimeType, 1, allowAI, warnings)];
  } else {
    throw new Error(`Unsupported MIME type for text extraction: ${mimeType}`);
  }
  const methods = [...new Set(pages.map((p) => p.method))];
  return {
    pages,
    text: pages
      .map((p) => p.text)
      .join('\n\n')
      .trim(),
    confidence: pages.length ? pages.reduce((s, p) => s + p.confidence, 0) / pages.length : 0,
    method: methods.join('+'),
    lines: pages.length === 1 ? pages[0].lines : [],
    warnings,
  };
};

module.exports = { extractTextFromFile, ocrImage };
