const { normalizeText } = require('../utils/normalize');

const detectDuplicateCharges = (billItems) => {
  const findings = [];
  const groups = new Map();

  for (const item of billItems) {
    const key = `${normalizeText(item.itemName)}|${item.unitPrice}|${item.quantity}`;
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(item);
  }

  for (const [, group] of groups.entries()) {
    if (group.length > 1) {
      const sample = group[0];
      const sameDate =
        group.every((g) => g.serviceDate && g.serviceDate === sample.serviceDate) ||
        group.every((g) => !g.serviceDate);

      findings.push({
        itemName: sample.itemName,
        category: sample.category || 'other',
        findingType: 'duplicate_charge',
        findingCategoryLabel: 'Potential Duplicate',
        description: `"${sample.itemName}" appears ${group.length} times with identical quantity (${sample.quantity}) and unit price (INR ${sample.unitPrice}). Repeated services can be clinically valid, so verification is recommended.`,
        evidence: [
          `Occurrences found: ${group.length}`,
          `Unit price: INR ${sample.unitPrice}, Quantity: ${sample.quantity}, Line total each: INR ${sample.totalPrice}`,
          sameDate
            ? 'No distinct service dates were extracted to differentiate the entries.'
            : 'Entries appear on different or partially specified dates.',
        ],
        riskLevel: 'medium', // a repeat is a question, not proof; confidence below reflects missing dates
        confidence: sameDate ? 0.6 : 0.75,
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
