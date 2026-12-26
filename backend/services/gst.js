// NPPA prices exclude GST. From 22 Sept 2025 medicines carry at most 5% (some are nil-rated); 12% applied to most before that.
const CHANGE = Date.UTC(2025, 8, 22);
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// Bill dates are free text, day first as printed in India. Returns null when it cannot be read.
const parseBillDate = (s) => {
  const t = String(s || '')
    .trim()
    .toLowerCase();
  let d, m, y, x;
  if ((x = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:T\d{2}:\d{2}.*)?$/i))) [, y, m, d] = x.map(Number);
  else if ((x = t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})$/))) [, d, m, y] = x.map(Number);
  else if ((x = t.match(/^(\d{1,2})[\s\-\/]*([a-z]{3})[a-z]*[\s\-\/,]*(\d{2}|\d{4})$/))) {
    d = +x[1];
    m = MONTHS.indexOf(x[2]) + 1;
    y = +x[3];
  } else return null;
  if (y < 100) y += 2000;
  const date = new Date(Date.UTC(y, m - 1, d));
  return m >= 1 && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.getTime() : null;
};
const CURRENT_MAX_PCT = 5;
const maxGstPct = (billDate) => {
  const t = parseBillDate(billDate);
  return t != null && t < CHANGE ? 12 : CURRENT_MAX_PCT;
};

module.exports = { maxGstPct, parseBillDate, CURRENT_MAX_PCT };
