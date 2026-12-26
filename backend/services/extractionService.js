const { structureHospitalBill, structureDischargeSummary } = require('./geminiService');
const { parseLine, totalOf, adjustmentsOf } = require('./billParser');

const fallbackParseHospitalBill = (rawText) => {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const extractField = (regex) => {
    for (const line of lines) {
      const m = line.match(regex);
      if (m && m[1]) return m[1].trim();
    }
    return null;
  };

  const hospitalName =
    lines.find((l) => /hospital|clinic|medical|healthcare/i.test(l) && !/^[*=\-]/.test(l)) || null;
  const patientName = extractField(/patient\s*name\s*[:\-]\s*(.+)/i);
  const billNumber = extractField(/bill\s*(?:no|number|id)\s*[:\-]\s*([^\s|]+)/i);
  const billDate = extractField(/bill\s*date\s*[:\-]\s*([^\s|]+)/i);
  const totalAmount = totalOf(lines);
  const adjustments = adjustmentsOf(lines);

  const items = [];
  for (const line of lines) {
    const pipeMatch = line.match(
      /^(?:\d+\.\s*)?([^|]+)\|\s*Category:\s*([^|]+)\|\s*Qty:\s*(\d+)\s*\|\s*Unit Price:\s*([\d.]+)\s*\|\s*Total:\s*([\d.]+)/i,
    );
    if (pipeMatch) {
      items.push({
        itemName: pipeMatch[1].trim(),
        category: pipeMatch[2].trim().toLowerCase(),
        quantity: Number(pipeMatch[3]),
        unitPrice: Number(pipeMatch[4]),
        totalPrice: Number(pipeMatch[5]),
        sourceText: line,
        confidence: 0.75,
      });
      continue;
    }
    const item = parseLine(line);
    if (item) items.push(item);
  }

  return { hospitalName, patientName, billNumber, billDate, totalAmount, adjustments, items };
};

const fallbackParseDischargeSummary = (rawText) => {
  const sections = {
    procedures: [],
    diagnoses: [],
    medicines: [],
    tests: [],
    otherRelevantInformation: [],
  };

  const headers = [
    ['diagnoses', /^(?:diagnosis|diagnoses|final diagnosis|provisional diagnosis)\b/i],
    ['procedures', /^(?:procedures?(?: performed)?|operations?|surgery)\b/i],
    ['tests', /^(?:diagnostic(?: tests?| reports?)?(?: performed)?|tests?|investigations?)\b/i],
    [
      'medicines',
      /^(?:medicines?(?: administered\s*\/\s*prescribed| prescribed| administered)?|medications?|drugs?|rx|discharge medications?)\b/i,
    ],
    ['otherRelevantInformation', /^(?:other|course|notes?)\b/i],
  ];
  let current = null;
  for (const line of rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)) {
    if (
      /^---|^(?:advice|follow.up|patient|name|phone|address|date|doctor|signature|uhid|age|sex)\b/i.test(line)
    ) {
      current = null;
      continue;
    }
    const heading = headers.find(([, re]) => re.test(line));
    if (heading) {
      current = heading[0];
      const rest = line.replace(heading[1], '').replace(/^[\s:\-]+/, '');
      if (rest) sections[current].push(rest);
      continue;
    }
    if (!current || /^[a-z ]{1,25}:$/i.test(line)) {
      current = null;
      continue;
    }
    const entry = line.replace(/^(?:[-•*]|\d+[.)])\s*/, '').trim();
    if (entry) sections[current].push(entry);
  }

  return sections;
};

// One page at a time, so the page number is set by code and not guessed by a model.
// Names and bill numbers are read locally; only redacted text goes to Gemini, and only when allowed.
const extractStructuredBill = async (pageText, { allowAI = false } = {}) => {
  const warnings = [];
  const local = fallbackParseHospitalBill(pageText);
  if (allowAI) {
    try {
      const ai = await structureHospitalBill(pageText);
      if (ai.items.length || !local.items.length)
        return {
          data: { ...local, totalAmount: ai.totalAmount ?? local.totalAmount, items: ai.items },
          usedFallback: false,
          warnings,
        };
      warnings.push(
        'Gemini found no items on a page where the local parser did. Used the local parser; please review all items carefully.',
      );
    } catch (err) {
      warnings.push(
        `Gemini structured extraction unavailable. Used the local parser; please review all items carefully.`,
      );
    }
  }
  return { data: local, usedFallback: true, warnings };
};

const extractStructuredDischargeSummary = async (rawText, { allowAI = false } = {}) => {
  const warnings = [];
  if (allowAI) {
    try {
      return { data: await structureDischargeSummary(rawText), usedFallback: false, warnings };
    } catch (err) {
      warnings.push(`Gemini discharge summary extraction unavailable. Used the local parser.`);
    }
  }
  return { data: fallbackParseDischargeSummary(rawText), usedFallback: true, warnings };
};

module.exports = { extractStructuredBill, extractStructuredDischargeSummary, fallbackParseHospitalBill };
