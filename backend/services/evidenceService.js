const { tokenOverlapScore } = require('../utils/normalize');
// Finds the OCR lines (with pixel boxes) that best match each finding's item name.
const locate = (findings, docs, threshold = 0.5) =>
  findings.map((f) => {
    const hits = docs.flatMap((d) => (d.ocrLines || []).map((l) => ({ documentId: String(d._id), text: l.text, bbox: l.bbox, score: tokenOverlapScore(f.itemName, l.text) })))
      .filter((h) => h.score >= threshold).sort((a, b) => b.score - a.score).slice(0, 2);
    return { findingId: String(f._id), matches: hits.map(({ score, ...h }) => h) };
  });
module.exports = { locate };
