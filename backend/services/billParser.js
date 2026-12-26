// Local reading of bill text. Rules only: a value that is not on the line stays null.
const AMT = String.raw`(?:(?:rs\.?|inr|₹)\s*)?(\d[\d,]*(?:\.\d{1,2})?)(?:\s*\/-)?`;
const NAME = String.raw`([a-z][a-z0-9 ().,+&%'\/-]{1,90}?)`;
const re = (s) => new RegExp(s, 'i');
const TIMES = re(`^${NAME}\\s+(\\d{1,4})\\s*[x×@]\\s*${AMT}\\s*=?\\s*${AMT}$`);
const ROW = re(`^${NAME}\\s+(\\d{1,4})\\s+${AMT}\\s+${AMT}$`);
const SINGLE = re(`^${NAME}\\s+${AMT}$`);
const num = (s) => Number(String(s).replace(/,/g, ''));

// Lines that carry a number but are not a charge. Anchored to the start, so "Total Knee Replacement" survives.
const NOT_A_CHARGE =
  /^(sub\s*-?\s*total|grand\s*total|total(\s+(bill|amount|charges|payable))*\s*[:-]?\s*(rs\.?|inr|₹)?\s*(\d[\d,.]*)?\s*(\/-)?\s*$|net\b|discount|concession|[cs]?gst\b|igst\b|tax\b|vat\b|round|advance|balance|paid\b|amount\b|received|deposit|refund|phone|ph\b|mobile|tel\b|fax|email|uhid|i\.?p\.?\s*(no|number)|o\.?p\.?\s*(no|number)|mrn\b|reg\b|age\b|sex\b|address|bill\b|invoice|receipt|gstin|pin\b|ward no|bed no|room no)/i;
const LEADING_DATE = /^(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}-\d{2}-\d{2})\s+/;
// Pharmacy columns between the name and the numbers: batch number, then expiry.
const BATCH_EXPIRY = /\s+(?=[a-z-]*\d)[a-z0-9-]{2,14}\s+(0?[1-9]|1[0-2])[\/-](\d{2}|\d{4})$/i;

const CATEGORY_RULES = [
  [
    'consumable',
    /\b(stents?|cannula|venflon|gloves?|syringes?|needle|catheter|gauze|bandage|mask|cotton|iv set|infusion set|drip set|suture|stapler|diaper|urobag|ryles)\b/i,
  ],
  ['room_charge', /\b(room|bed|icu|iccu|nicu|ward|nursing)\b/i],
  ['consultation', /\b(consultation|consultant|doctor('s)? visit|visit charges?|physician)\b/i],
  [
    'diagnostic',
    /\b(cbc|blood count|ha?emogram|lft|kft|rft|function test|lipid|tsh|hba1c|sugar|glucose test|urine|culture|serology|dengue|widal|malaria|crp|creatinine|electrolytes?|x-?ray|usg|ultrasound|sonography|ct|mri|scan|ecg|echo(cardiograph\w*)?|profile|biopsy)\b/i,
  ],
  [
    'medicine',
    /\b(tablets?|tabs?|capsules?|cap|injection|inj|syrup|syp|ointment|vial|ampoule|suspension|drops|infusion|saline)\b|\d\s*(mg|mcg)\b/i,
  ],
  [
    'procedure',
    /(ectomy|otomy|ostomy|plasty|scopy)\b|\b(surgery|operation|procedure|dialysis|dressing|delivery|replacement|angiograph\w*|ot charges?)\b/i,
  ],
];
const categoryOf = (name) => CATEGORY_RULES.find(([, r]) => r.test(name))?.[0] || 'other';

const parseLine = (line) => {
  let text = line.replace(/^\d{1,3}[.)]?\s+(?=[a-z\d])/i, (m) => (/^\d{1,2}[\/.-]/.test(line) ? m : ''));
  const date = text.match(LEADING_DATE);
  if (date) text = text.slice(date[0].length);
  if (NOT_A_CHARGE.test(text)) return null;
  const item = (name, quantity, unitPrice, totalPrice, confidence) => {
    const itemName = name.replace(BATCH_EXPIRY, '').trim();
    return {
      itemName,
      category: categoryOf(itemName),
      quantity,
      unitPrice,
      totalPrice,
      serviceDate: date ? date[1] : null,
      sourceText: line,
      confidence,
    };
  };
  let m = text.match(TIMES) || text.match(ROW);
  if (m) return item(m[1], num(m[2]), num(m[3]), num(m[4]), 0.75);
  m = text.match(SINGLE);
  return m && num(m[2]) > 0 ? item(m[1], null, null, num(m[2]), 0.5) : null;
};

// The figure the patient owes, most specific label first.
const TOTAL_LABELS = [
  /^net\s*(payable|amount|bill(\s*amount)?)/i,
  /^grand\s*total/i,
  /^total\s*(bill\s*)?(amount|payable)/i,
  /^(total(\s+charges)?|bill\s*amount)\b/i,
];
const trailing = re(`${AMT}\\s*$`);
const totalOf = (lines) => {
  for (const label of TOTAL_LABELS) {
    const hit = lines
      .filter((l) => label.test(l))
      .map((l) => l.match(trailing))
      .filter(Boolean)
      .pop();
    if (hit) return num(hit[1]);
  }
  return null;
};
const sumOf = (lines, label) =>
  +lines
    .filter((l) => label.test(l))
    .reduce((s, l) => s + num(l.match(trailing)?.[1] || 0), 0)
    .toFixed(2);
const adjustmentsOf = (lines) => ({
  discount: sumOf(lines, /^(discount|concession)/i),
  tax: sumOf(lines, /^([cs]?gst|igst|tax|vat)\b(?!\s*(no|in))/i),
});

module.exports = { parseLine, categoryOf, totalOf, adjustmentsOf };
