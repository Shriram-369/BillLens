// Two ways of writing the same test or operation, so a note that says one supports a bill that says the other.
const PAIRS = [[/\b(cbc|complete ha?emogram)\b/g, 'complete blood count'], [/\blft\b/g, 'liver function'], [/\b(kft|rft|renal function)\b/g, 'kidney function'],
  [/\becg\b/g, 'electrocardiogram'], [/\b(usg|sonography|ultrasonography)\b/g, 'ultrasound'], [/\bcxr\b/g, 'chest x ray'], [/\bappendicectomy\b/g, 'appendectomy']];
module.exports = (text) => PAIRS.reduce((t, [r, to]) => t.replace(r, to), String(text || '').toLowerCase());
