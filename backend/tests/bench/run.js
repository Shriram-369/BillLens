const { fallbackParseHospitalBill: parse } = require('../../services/extractionService');
const { runDeterministicAudit } = require('../../services/auditService');
const bills = require('./bills');
let want = 0,
  got = 0,
  extra = 0,
  fields = 0,
  fieldsOk = 0,
  cats = 0,
  totals = 0,
  falseArith = 0;
for (const b of bills) {
  const r = parse(b.text);
  const used = new Set();
  want += b.items.length;
  for (const [name, q, u, t, cat] of b.items) {
    const i = r.items.findIndex((x, k) => !used.has(k) && x.itemName.toLowerCase() === name.toLowerCase());
    fields += 3;
    if (i < 0) {
      if (process.env.V) console.log(b.id, 'missed', name);
      continue;
    }
    used.add(i);
    got += 1;
    const x = r.items[i];
    fieldsOk += [
      [x.quantity, q],
      [x.unitPrice, u],
      [x.totalPrice, t],
    ].filter(([a, e]) => a === e).length;
    if (x.category === cat) cats += 1;
    else if (process.env.V) console.log(b.id, 'category', name, x.category);
  }
  extra += r.items.length - used.size;
  if (process.env.V)
    r.items.forEach((x, k) => used.has(k) || console.log(b.id, 'extra', x.itemName, x.totalPrice));
  if (r.totalAmount === b.total) totals += 1;
  else if (process.env.V) console.log(b.id, 'total', r.totalAmount);
  // Every bill here adds up, so any arithmetic finding is a false alarm.
  falseArith += runDeterministicAudit(
    {
      totalAmount: r.totalAmount || 0,
      adjustments: r.adjustments,
      billDate: r.billDate,
      dischargeSummary: {},
    },
    r.items.map((x) => ({ ...x })),
  ).filter((f) => f.findingType === 'arithmetic_mismatch').length;
}
if (got !== want || extra || fieldsOk !== fields || cats !== want || totals !== bills.length || falseArith)
  process.exitCode = 1;
console.log(
  JSON.stringify({
    items: `${got}/${want}`,
    extraLines: extra,
    numbers: `${fieldsOk}/${fields}`,
    categories: `${cats}/${want}`,
    totals: `${totals}/${bills.length}`,
    falseArithmeticAlarms: falseArith,
  }),
);
