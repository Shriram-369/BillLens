// Audit cases with known right answers: what must be flagged and what must not.
const { runDeterministicAudit } = require('../../services/auditService');
const item = (itemName, category, unitPrice, quantity = 1, extra = {}) => ({
  itemName,
  category,
  unitPrice,
  quantity,
  totalPrice: unitPrice * quantity,
  priceUnits: category === 'medicine' ? quantity : null,
  ...extra,
});
const run = (items, dischargeSummary = {}, more = {}) =>
  runDeterministicAudit({ totalAmount: 0, billDate: '2026-05-14', dischargeSummary, ...more }, items);
const has = (f, type) => f.some((x) => x.findingType === type);
const cases = [
  [
    'ceiling: tablet far above',
    () => has(run([item('Paracetamol 650mg Tablet', 'medicine', 15, 10)]), 'reference_price_deviation'),
    true,
  ],
  [
    'ceiling: words in another order',
    () => has(run([item('Tab Paracetamol Tablet 650 mg', 'medicine', 15)]), 'reference_price_deviation'),
    true,
  ],
  [
    'ceiling: syrup is not a tablet',
    () => has(run([item('Paracetamol 650mg Syrup', 'medicine', 40)]), 'reference_price_deviation'),
    false,
  ],
  [
    'ceiling: combination is not one drug',
    () =>
      has(
        run([item('Amoxicillin 500mg Clavulanic Acid 125mg Capsule', 'medicine', 30)]),
        'reference_price_deviation',
      ),
    false,
  ],
  [
    'cghs: MRI brain far above',
    () => has(run([item('MRI Brain Plain', 'diagnostic', 7500)]), 'reference_price_deviation'),
    true,
  ],
  [
    'cghs: CBC within range',
    () => has(run([item('CBC', 'diagnostic', 320)]), 'reference_price_deviation'),
    false,
  ],
  [
    'cghs: MRI of spine is another test',
    () => has(run([item('MRI Lumbar Spine', 'diagnostic', 9000)]), 'reference_price_deviation'),
    false,
  ],
  [
    'note says CBC, bill says Complete Blood Count',
    () =>
      has(
        run([item('Complete Blood Count', 'diagnostic', 300)], { tests: ['CBC'] }),
        'missing_documentation',
      ),
    false,
  ],
  [
    'test absent from notes',
    () => has(run([item('Lipid Profile', 'diagnostic', 500)], { tests: ['CBC'] }), 'missing_documentation'),
    true,
  ],
  [
    'same charge on two days',
    () =>
      has(
        run([
          item('Room Rent', 'room_charge', 3000, 1, { serviceDate: '01/03/2026' }),
          item('Room Rent', 'room_charge', 3000, 1, { serviceDate: '02/03/2026' }),
        ]),
        'duplicate_charge',
      ),
    false,
  ],
  [
    'same charge twice on one day',
    () =>
      has(
        run([
          item('CBC', 'diagnostic', 300, 1, { serviceDate: '01/03/2026' }),
          item('CBC', 'diagnostic', 300, 1, { serviceDate: '01/03/2026' }),
        ]),
        'duplicate_charge',
      ),
    true,
  ],
  [
    'total explained by discount and tax',
    () =>
      has(
        run(
          [item('Dressing', 'procedure', 1000)],
          {},
          { totalAmount: 950, adjustments: { discount: 100, tax: 50 } },
        ),
        'arithmetic_mismatch',
      ),
    false,
  ],
  [
    'total really wrong',
    () =>
      has(
        run(
          [item('Dressing', 'procedure', 1000)],
          {},
          { totalAmount: 1500, adjustments: { discount: 0, tax: 0 } },
        ),
        'arithmetic_mismatch',
      ),
    true,
  ],
];
const failed = cases.filter(([, f, want]) => f() !== want).map(([name]) => name);
if (failed.length) process.exitCode = 1;
console.log(`audit cases: ${cases.length - failed.length}/${cases.length}`, failed);
