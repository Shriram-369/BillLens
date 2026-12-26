const expand = require('./synonyms');
const { tokenize } = require('../utils/normalize');
const c = require('./composition');
const numbers = (s) =>
  [...String(s).matchAll(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|iu)\b/gi)]
    .map((m) => c.canonicalStrength(m[0]))
    .sort()
    .join('+');
const tokens = (s) =>
  new Set(
    tokenize(
      expand(s)
        .replace(/\b(without contrast|non[- ]contrast)\b/g, 'plain')
        .replace(/\bhead\b/g, 'brain')
        .replace(/\d+(?:\.\d+)?\s*(mg|mcg|g|iu)\b/gi, ' '),
    ).filter(
      (t) =>
        ![
          'tablet',
          'capsule',
          'injection',
          'tablets',
          'capsules',
          'scan',
          'with',
          'plain',
          'contrast',
          'ip',
          'oral',
          'procedure',
          'study',
        ].includes(t),
    ),
  );
function supports(item, text) {
  if (
    !text ||
    /\b(cancelled|canceled|declined|not done|not performed|not given|not administered|not advised|planned only)\b/i.test(
      text,
    )
  )
    return false;
  const name = item.priceComposition || item.itemName;
  const a = tokens(name),
    b = tokens(text);
  if (!a.size || ![...a].every((w) => b.has(w))) return false;
  if (item.category === 'medicine') {
    if (numbers(name) && numbers(text) && numbers(name) !== numbers(text)) return false;
    if (c.formOf(name) && c.formOf(text) && c.formOf(name) !== c.formOf(text)) return false;
    if (c.releaseOf(name) !== c.releaseOf(text) || c.variantOf(name) !== c.variantOf(text)) return false;
    if (c.formOf(name) && /\b(injection|inj|syrup|suspension)\b/i.test(text)) return false;
  }
  const contrast = (s) =>
    /\b(plain|without contrast|non[- ]contrast)\b/i.test(s)
      ? 'plain'
      : /\bcontrast\b/i.test(s)
        ? 'contrast'
        : null;
  return !(contrast(name) && contrast(text) && contrast(name) !== contrast(text));
}
module.exports = { supports };
