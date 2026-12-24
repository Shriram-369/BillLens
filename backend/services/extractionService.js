const {
  structureHospitalBill,
  structureDischargeSummary,
  isGeminiConfigured,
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
  const totalMatch = extractField(/total\s*(?:bill\s*)?amount\s*[:\-]\s*(?:rs\.?|inr|₹)?\s*([\d,.]+)/i);
  const totalAmount = totalMatch ? Number(totalMatch.replace(/,/g, '')) : 0;

  const items = [];
  for (const line of lines) {
    const pipeMatch = line.match(
      /^(?:\d+\.\s*)?([^|]+)\|\s*Category:\s*([^|]+)\|\s*Qty:\s*(\d+)\s*\|\s*Unit Price:\s*([\d.]+)\s*\|\s*Total:\s*([\d.]+)/i
    );
    if (pipeMatch) {
      items.push({
        itemName: pipeMatch[1].trim(),
        category: pipeMatch[2].trim().toLowerCase(),
        quantity: Number(pipeMatch[3]) || 1,
        unitPrice: Number(pipeMatch[4]) || 0,
        totalPrice: Number(pipeMatch[5]) || 0,
        pageNumber: 1,
        confidence: 0.75,
      });
      continue;
    }

    const genericMatch = line.match(/^(?:\d+\.\s*)?([a-zA-Z][a-zA-Z0-9\s()\/-]{2,50})\s+(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)$/i);
    if (genericMatch && !/total|subtotal|tax|discount|amount/i.test(genericMatch[1])) {
      const price = Number(genericMatch[2].replace(/,/g, ''));
      if (price > 0) {
        items.push({
          itemName: genericMatch[1].trim(),
          category: 'other',
          quantity: 1,
          unitPrice: price,
          totalPrice: price,
          pageNumber: 1,
          confidence: 0.5,
        });
      }
    }
  }

  const computedTotal = items.reduce((sum, item) => sum + (item.totalPrice || 0), 0);

  return {
    hospitalName,
    patientName,
    billNumber,
    billDate,
    totalAmount: totalAmount || computedTotal,
    items,
  };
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

const extractStructuredBill = async (rawText) => {
  const warnings = [];
  if (isGeminiConfigured()) {
    try {
      const structured = await structureHospitalBill(rawText);
      return { data: structured, usedFallback: false, warnings };
    } catch (err) {
      warnings.push(
        `Gemini structured extraction unavailable (${err.message}). Used deterministic fallback parser — please review all items carefully.`
      );
    }
  } else {
    warnings.push(
      'GEMINI_API_KEY not configured. Used deterministic fallback parser — please review all extracted fields.'
    );
  }

  return {
    data: fallbackParseHospitalBill(rawText),
    usedFallback: true,
    warnings,
  };
};

const extractStructuredDischargeSummary = async (rawText) => {
  const warnings = [];
  if (isGeminiConfigured()) {
    try {
      const structured = await structureDischargeSummary(rawText);
      return { data: structured, usedFallback: false, warnings };
    } catch (err) {
      warnings.push(
        `Gemini discharge summary extraction unavailable (${err.message}). Used fallback parser.`
      );
    }
  } else {
    warnings.push('GEMINI_API_KEY not configured. Used fallback discharge summary parser.');
  }

  return {
    data: fallbackParseDischargeSummary(rawText),
    usedFallback: true,
    warnings,
  };
};

module.exports = {
  extractStructuredBill,
  extractStructuredDischargeSummary,
};
