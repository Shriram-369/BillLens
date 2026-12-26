const fs = require('fs');
const path = require('path');
const { normalizeText } = require('../utils/normalize');

const FILE = path.join(__dirname, '..', 'data', 'nppaCeiling2026.json');
const strengthRe = /(\d+(?:\.\d+)?)\s*(mg|mcg|gm|g|ml|iu|%)/gi;
const strengthsOf = (s) =>
  [
    ...String(s)
      .replace(/\([^)]*\)/g, ' ')
      .matchAll(strengthRe),
  ].map((m) => `${m[1]}${m[2].toLowerCase().replace('gm', 'g')}`);
const unitKind = (u) => {
  const t = String(u).toLowerCase();
  return /stent/.test(t)
    ? 'stent'
    : /tablet/.test(t)
      ? 'tablet'
      : /capsule/.test(t)
        ? 'capsule'
        : /^1\s*ml$/.test(t)
          ? 'ml'
          : /^1\s*gm$/.test(t)
            ? 'g'
            : /vial/.test(t)
              ? 'vial'
              : /each pack/.test(t)
                ? 'pack'
                : /dose/.test(t)
                  ? 'dose'
                  : 'other';
};

// One CSV row -> normalised record. Columns: #, Drug, Dosage form and strength, Unit, Ceiling (ex-GST), Gazette order, In force from, Revised?, Revising order.
const parseRow = (r) => ({
  no: Number(r[0]),
  drug: r[1].trim(),
  form: r[2].trim(),
  unit: r[3].trim(),
  unitKind: unitKind(r[3]),
  formKind: (r[2].trim().split(/\s+/)[0] || '').toLowerCase(),
  strengths: strengthsOf(r[2]),
  ceiling: Number(r[4]),
  order: r[5].trim(),
  inForce: r[6].trim(),
  revised: /^yes/i.test(r[7]),
  revisingOrder: (r[8] || '').trim() || null,
});

let cache = null;
const load = () => {
  if (cache) return cache;
  cache = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { meta: { count: 0 }, rows: [] };
  return cache;
};
const tokens = (s) => normalizeText(s).split(/\s+/).filter(Boolean);

// Same composition only: every query word must start a word of drug+form, every stated strength must be present.
const officialMatches = (words, strengths = [], nums = [], form = null) =>
  load().rows.filter((r) => {
    const t = tokens(`${r.drug} ${r.form}`);
    return (
      words.length &&
      words.every((w) => t.some((x) => x.startsWith(w))) &&
      strengths.every((s) => r.strengths.includes(s)) &&
      nums.every((n) => r.strengths.some((s) => parseFloat(s) === n)) &&
      (!form || r.formKind === form)
    );
  });

// Entries in the shape the bill audit's reference service expects (tablets, capsules and stents only).
const asReferenceEntries = () =>
  load()
    .rows.filter((r) => ['tablet', 'capsule', 'stent'].includes(r.unitKind))
    .map((r) => {
      const stent = r.unitKind === 'stent',
        des = /drug eluting/i.test(r.drug);
      return {
        id: `NPPA-2026-${r.no}`,
        productName: `${r.drug} ${r.form}`.replace(/\s+/g, ' '),
        aliases: [],
        category: stent ? 'implant' : 'medicine',
        strength: r.strengths[0] || null,
        strengthList: r.strengths,
        formulation: r.form,
        packSize: null,
        unit: r.unitKind,
        referencePrice: r.ceiling,
        sourceType: 'NPPA_REPORTED',
        sourceLabel: `NPPA ceiling price list 2026 (${r.order}), ${r.verified ? 'checked against order copies in supplied data' : 'unverified list'}`,
        sourceUrl: null,
        applicableDate: r.inForce,
        applicabilityConditions:
          'Ceiling per unit excluding GST. Confirm on Pharma Sahi Daam before relying on it.',
        isLegallyBindingCeiling: true,
        verified: Boolean(r.verified),
        lastVerifiedAt: r.verifiedOn || null,
        ...(stent ? { requiredAny: des ? [['drug', 'eluting'], ['des']] : [['bare', 'metal']] } : {}),
      };
    });
module.exports = { parseRow, load, officialMatches, asReferenceEntries, strengthsOf };
