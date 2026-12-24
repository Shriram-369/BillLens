const normalizeText = (text = '') => {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

const tokenize = (text = '') => {
  const stopWords = new Set([
    'charges', 'charge', 'fee', 'fees', 'test', 'tab', 'inj', 'cap',
    'per', 'day', 'unit', 'nos', 'qty', 'of', 'for', 'the', 'and',
  ]);
  return normalizeText(text)
    .split(' ')
    .filter((token) => token.length > 1 && !stopWords.has(token));
};

const tokenOverlapScore = (strA, strB) => {
  const tokensA = new Set(tokenize(strA));
  const tokensB = new Set(tokenize(strB));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let overlap = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) overlap++;
  }
  return overlap / Math.min(tokensA.size, tokensB.size);
};

module.exports = { normalizeText, tokenize, tokenOverlapScore };
