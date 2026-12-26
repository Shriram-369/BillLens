// How old a price is, and whether it may still be used to calculate a saving. The limits are choices, not law.
const DAY = 86400000;
const LIMITS = { quote: [30, 90], janaushadhi: [90, 180] }; // [current up to, expired after] in days
const ageDays = (asOf, now = Date.now()) => {
  const t = new Date(asOf).getTime();
  return Number.isFinite(t) ? Math.floor((now - t) / DAY) : null;
};
const of = (kind, asOf, now = Date.now()) => {
  const age = asOf ? ageDays(asOf, now) : null;
  if (age === null || !LIMITS[kind])
    return { status: 'undated', ageDays: null, asOf: null, usableForSavings: false };
  const [current, expired] = LIMITS[kind];
  const status = age < 0 ? 'undated' : age <= current ? 'current' : age <= expired ? 'ageing' : 'expired';
  return {
    status,
    ageDays: Math.max(age, 0),
    asOf: new Date(asOf).toISOString().slice(0, 10),
    usableForSavings: status === 'current' || status === 'ageing',
  };
};
// NPPA revises ceiling prices every 1 April, so a list is out of date after the 1 April that follows it.
const ofCeiling = (inForce, now = Date.now()) => {
  const m = String(inForce || '').match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!m) return { status: 'undated', asOf: null };
  const [, d, mo, y] = m.map(Number),
    next = Date.UTC(mo >= 4 ? y + 1 : y, 3, 1);
  return {
    status: now < Date.UTC(y, mo - 1, d) ? 'future' : now < next ? 'current' : 'expired',
    asOf: new Date(Date.UTC(y, mo - 1, d)).toISOString().slice(0, 10),
  };
};
module.exports = { of, ofCeiling, ageDays, LIMITS };
