const {
  structureHospitalBill,
  structureDischargeSummary,
} = require('./geminiService');

const fallbackParseHospitalBill = (rawText) => {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  const extractField = (regex) => {
    for (const line of lines) {
      const m = line.match(regex);
      if (m && m[1]) return m[1].trim();
    }
    return null;
  };

  const hospitalName =
    lines.find((l) => /hospital|clinic|medical|healthcare/i.test(l) && !/^[*=\-]/.test(l)) ||
    null;
  const patientName = extractField(/patient\s*name\s*[:\-]\s*(.+)/i);
  const billNumber = extractField(/bill\s*(?:no|number|id)\s*[:\-]\s*([^\s|]+)/i);
  const billDate = extractField(/bill\s*date\s*[:\-]\s*([^\s|]+)/i);
  const totalMatch = extractField(/(?:grand\s*total|total\s*(?:bill\s*)?amount)\s*[:\-]?\s*(?:rs\.?|inr|₹)?\s*(\d[\d,]*(?:\.\d{1,2})?)/i);
  const totalAmount = totalMatch ? Number(totalMatch.replace(/,/g, '')) : null;

  const items = [];
  for (const line of lines) {
    const pipeMatch = line.match(
      /^(?:\d+\.\s*)?([^|]+)\|\s*Category:\s*([^|]+)\|\s*Qty:\s*(\d+)\s*\|\s*Unit Price:\s*([\d.]+)\s*\|\s*Total:\s*([\d.]+)/i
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

    const rowMatch = line.match(/^(?:\d+[.)]?\s+)?([a-zA-Z][a-zA-Z0-9 ().,+%\/-]{2,80}?)\s+(\d{1,4})\s+(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)\s+(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)$/i);
    if (rowMatch && !/total|subtotal|tax|discount|amount/i.test(rowMatch[1])) {
      items.push({ itemName: rowMatch[1].trim(), category: 'other', quantity: Number(rowMatch[2]), unitPrice: Number(rowMatch[3].replace(/,/g, '')), totalPrice: Number(rowMatch[4].replace(/,/g, '')), sourceText: line, confidence: 0.6 });
      continue;
    }

    const genericMatch = line.match(/^(?:\d+\.\s*)?([a-zA-Z][a-zA-Z0-9\s()\/-]{2,50})\s+(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)$/i);
    if (genericMatch && !/total|subtotal|tax|discount|amount/i.test(genericMatch[1])) {
      const price = Number(genericMatch[2].replace(/,/g, ''));
      if (price > 0) {
        items.push({
          itemName: genericMatch[1].trim(),
          category: 'other',
          quantity: null,
          unitPrice: null,
          totalPrice: price,
          sourceText: line,
          confidence: 0.5,
        });
      }
    }
  }

  return { hospitalName, patientName, billNumber, billDate, totalAmount, items };
};

const fallbackParseDischargeSummary = (rawText) => {
  const sections = {
    procedures: [],
    diagnoses: [],
    medicines: [],
    tests: [],
    otherRelevantInformation: [],
  };

  let current = 'otherRelevantInformation';
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  for (const line of lines) {
    if (/^diagnos/i.test(line)) { current = 'diagnoses'; continue; }
    if (/^procedure/i.test(line)) { current = 'procedures'; continue; }
    if (/^(diagnostic|test|investigation)/i.test(line)) { current = 'tests'; continue; }
    if (/^(medicine|medication|drug|rx)/i.test(line)) { current = 'medicines'; continue; }
    if (/^(other|course|note)/i.test(line)) { current = 'otherRelevantInformation'; continue; }

    if (line.startsWith('-') || line.startsWith('•')) {
      sections[current].push(line.replace(/^[-•]\s*/, '').trim());
    }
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
      if (ai.items.length || !local.items.length) return { data: { ...local, totalAmount: ai.totalAmount ?? local.totalAmount, items: ai.items }, usedFallback: false, warnings };
      warnings.push('Gemini found no items on a page where the local parser did. Used the local parser; please review all items carefully.');
    } catch (err) {
      warnings.push(`Gemini structured extraction unavailable (${err.message.slice(0, 120)}). Used the local parser; please review all items carefully.`);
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
      warnings.push(`Gemini discharge summary extraction unavailable (${err.message.slice(0, 120)}). Used the local parser.`);
    }
  }
  return { data: fallbackParseDischargeSummary(rawText), usedFallback: true, warnings };
};

module.exports = { extractStructuredBill, extractStructuredDischargeSummary, fallbackParseHospitalBill };
