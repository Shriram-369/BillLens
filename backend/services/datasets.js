// Bundled reference datasets: Jan Aushadhi prices, NPPA ceiling and notified retail prices, Kendras.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { parseCsv } = require('../scripts/csv');
const nppa = require('./nppaData');
const c = require('./composition');

const data = (...p) => path.join(__dirname, '..', 'data', ...p);
const once = (fn) => { let v; return () => (v === undefined ? (v = fn()) : v); };
const csvObjects = (file) => { const [h, ...rows] = parseCsv(fs.readFileSync(file, 'utf8')); return rows.map((r) => Object.fromEntries(h.map((k, i) => [k.trim(), (r[i] || '').trim()]))); };
const gz = (file) => JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString());

// Every dated PMBI list in data/source is kept: the newest answers today's question, the older ones give history.
const JA_FILE = /^janaushadhi_product_mrp_list_(\d{4}-\d{2}-\d{2})\.csv$/;
const JA_DATES = fs.readdirSync(data('source')).map((f) => f.match(JA_FILE)?.[1]).filter(Boolean).sort();
const JA_DATE = JA_DATES[JA_DATES.length - 1];
const janList = (date) => csvObjects(data('source', `janaushadhi_product_mrp_list_${date}.csv`)).map((r) => {
  const parsed = c.parseGeneric(r['Generic Name']);
  const pack = r['Unit Size'].match(/^(\d+)'s\b/);
  const mrp = Number(r.MRP) > 0 ? Number(r.MRP) : null; // 0 means "MRP under process"
  const qty = pack ? Number(pack[1]) : null;
  return { code: r['Drug Code'], name: r['Generic Name'], packLabel: r['Unit Size'], packQty: qty, mrp, perUnit: mrp && qty ? +(mrp / qty).toFixed(4) : null, key: parsed?.key || null };
});
const janAushadhi = once(() => janList(JA_DATE));
const janHistory = once(() => JA_DATES.map((date) => ({ date, items: date === JA_DATE ? janAushadhi() : janList(date) })));

const retailPrices = once(() => csvObjects(data('source', 'nppa_retail_prices_2026.csv')).map((r) => {
  const parts = r.composition.split('+').map((p) => p.trim().match(/^([a-z][a-z\- ]*?)\s+(\d+(?:\.\d+)?(?:mg|mcg|g|iu))$/i));
  const key = parts.every(Boolean) ? c.makeKey({ components: parts.map((m) => ({ name: m[1], strength: m[2] })), form: r.form, release: r.release }) : null;
  return { composition: r.composition, form: r.form, unit: r.unit, manufacturer: r.manufacturer, price: Number(r.retail_price), order: `S.O. ${r.so_number}`, date: r.so_date, url: r.source_url, key };
}));

// Ceiling rows: drug "A (A) + B (B)", form "Tablet 60 mg (A) + 30 mg (B)".
const ceilingKey = (r) => {
  const names = r.drug.split('+').map((s) => s.replace(/\(\s*[A-Z]\s*\)/g, '').trim());
  const strengths = r.form.replace(/\([^)]*\)/g, ' ').match(/\d+(?:\.\d+)?\s*(?:mg|mcg|gm|g|iu)\b/gi) || [];
  if (names.length !== strengths.length || !['tablet', 'capsule'].includes(r.unitKind) || names.some((n) => /[()]/.test(n))) return null;
  return c.makeKey({ components: names.map((name, i) => ({ name, strength: strengths[i] })), form: r.unitKind, release: c.releaseOf(r.form), variant: c.variantOf(r.form) });
};
const ceilings = once(() => nppa.load().rows.map((r) => ({ ...r, key: ceilingKey(r) })));

// Earlier ceilings, for history only. The date is inferred from the yearly revision percentages (see data/source/HISTORY_SOURCES.md).
const OLD_CEILING_DATE = '2024-04-01';
const olderCeilings = once(() => csvObjects(data('source', `nppa_ceiling_${OLD_CEILING_DATE}.csv`)).map((r) => {
  const row = { drug: r.drug, form: r.form, unitKind: r.unit.replace(/^1\s*/, '').toLowerCase(), ceiling: Number(r.ceiling) };
  return { ...row, key: ceilingKey(row) };
}));
const BRAND_PRICES_AS_OF = '2022-11';

const kendraData = once(() => gz(data('kendras.json.gz')));
const pinPoints = once(() => gz(data('pinPoints.json.gz')));
const km = (a, b) => { const r = (d) => (d * Math.PI) / 180; const h = Math.sin(r(b[0] - a[0]) / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(r(b[1] - a[1]) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const distanceKm = (pinA, pinB) => { const p = pinPoints(); return p[pinA] && p[pinB] ? +km(p[pinA], p[pinB]).toFixed(1) : null; };
// Distances are between PIN code centres, so they are approximate.
const nearbyKendras = (pin, limit = 8, radius = 50) => {
  const { rows, asOf, source } = kendraData();
  const known = Boolean(pinPoints()[pin]);
  const list = rows.map(([code, state, district, p, address]) => ({ code, state, district, pin: p, address, distanceKm: p === pin ? 0 : distanceKm(pin, p) }));
  const near = known ? list.filter((k) => k.distanceKm !== null && k.distanceKm <= radius).sort((a, b) => a.distanceKm - b.distanceKm)
    : list.filter((k) => k.pin === pin);
  return { kendras: near.slice(0, limit), pinKnown: known, radiusKm: radius, asOf, source };
};

module.exports = { BRAND_PRICES_AS_OF, OLD_CEILING_DATE, olderCeilings, JA_DATE, janAushadhi, janHistory, retailPrices, ceilings, nearbyKendras, distanceKm };
