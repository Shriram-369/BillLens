const { normalizeText } = require('../utils/normalize');

const detectDuplicateCharges = (billItems) => {
  const findings = [];
  const dateKey = (v) => (v ? String(require('./gst').parseBillDate(v) ?? String(v).trim()) : 'unknown');
  const groups = new Map();

  for (const item of billItems) {
    if (!(item.quantity > 0 && item.unitPrice > 0 && item.totalPrice > 0)) continue;
    const label = item.itemName.toLowerCase().replace(/\s+/g, ' ').trim();
    const key = JSON.stringify([
      item.sourceDocumentId,
      item.category,
      label,
      item.unitPrice,
      item.quantity,
      item.totalPrice,
      dateKey(item.serviceDate),
    ]);
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(item);
  }

  for (const [, group] of groups.entries()) {
    // The same charge on different days (room rent, a daily test) is expected, not a duplicate.

    if (group.length > 1) {
      const sample = group[0];
      const sameDate = !!sample.serviceDate;
      findings.push({
        itemName: sample.itemName,
        sourceRows: group,
        category: sample.category || 'other',
        findingType: 'duplicate_charge',
        findingCategoryLabel: 'Potential Duplicate',
        description: `"${sample.itemName}" appears ${group.length} times with identical quantity (${sample.quantity}) and unit price (INR ${sample.unitPrice}). Repeated services can be clinically valid, so verification is recommended.`,
        evidence: [
          `Occurrences found: ${group.length}`,
          `Unit price: INR ${sample.unitPrice}, Quantity: ${sample.quantity}, Line total each: INR ${sample.totalPrice}`,
          sameDate
            ? 'Same service date ' + sample.serviceDate
            : 'Dates missing. Ask whether these were separate administrations.',
        ],
        riskLevel: 'medium', // a repeat is a question, not proof; confidence below reflects missing dates
        confidence: sameDate ? 0.8 : 0.55,
        recommendation:
          'Request date-stamped service logs or individual test/pharmacy reports from the hospital to confirm each occurrence was delivered separately.',
        referenceSource: 'Deterministic Duplicate Detection Engine',
        hospitalPrice: sample.totalPrice * group.length,
        referencePrice: sample.totalPrice,
        priceDifference: sample.totalPrice * (group.length - 1),
        percentageDifference: null,
      });
    }
  }

  return findings;
};

module.exports = { detectDuplicateCharges };
