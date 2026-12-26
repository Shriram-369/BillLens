// Local OCR only proposes text to review. It cannot identify the contents of a pack.
const c = require('./composition');
function packageText({ text, confidence }) {
  const lines = text
    .split(/\r?\n/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(
      (s) =>
        /[a-z]{3}/i.test(s) &&
        !/(?:\b(?:m\.?r\.?p|mfg|address|licence|batch|expiry|exp|store|warning|dosage|storage|keep|email|phone|patient|name)\b|@|\d{9})/i.test(
          s,
        ),
    );
  const score = (line) =>
    Number(/\d\s*(?:mg|mcg|iu|gm|g)\b/i.test(line)) * 4 +
    Number(!!c.formOf(line)) * 2 +
    Number(/\d/.test(line));
  const searchQuery = (lines.sort((a, b) => score(b) - score(a))[0] || '').slice(0, 160);
  if (!searchQuery) return null;
  const parsed = c.parseGeneric(searchQuery);
  return {
    searchQuery,
    method: 'local_ocr',
    confidence,
    uncertain: true,
    ingredients: [],
    dosageForm: c.formOf(searchQuery),
    releaseType: c.releaseOf(searchQuery),
    composition: parsed ? c.describeKey(parsed.key) : null,
    notes:
      'Local text reading. Verify every ingredient, strength, dosage form and release type on the package before searching.',
  };
}
module.exports = { packageText };
