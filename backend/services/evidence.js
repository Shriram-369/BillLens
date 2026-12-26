// Attach the source document, page and printed line to every finding.
const { normalizeText } = require('../utils/normalize');

const attachSources = (findings, items, documents) => {
  const names = new Map(documents.map((d) => [String(d._id), d.originalName]));
  const source = (i) => ({
    documentId: i.sourceDocumentId || null,
    documentName: i.sourceDocumentId
      ? names.get(String(i.sourceDocumentId)) || 'Uploaded document'
      : 'Entered by you',
    page: i.sourceDocumentId ? i.pageNumber || 1 : null,
    text: i.sourceText || null,
  });
  return findings.map((f) => {
    let matched =
      f.sourceRows || items.filter((i) => normalizeText(i.itemName) === normalizeText(f.itemName));
    if (!matched.length) matched = items; // bill-level findings rest on every line
    const seen = new Map();
    matched.map(source).forEach((s) => {
      const k = `${s.documentId}|${s.page}|${matched === items ? '' : s.text}`;
      if (!seen.has(k)) seen.set(k, matched === items ? { ...s, text: null } : s);
    });
    const { sourceRows, ...finding } = f;
    return { ...finding, sources: [...seen.values()] };
  });
};
module.exports = { attachSources };
