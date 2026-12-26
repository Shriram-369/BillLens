const { detectDuplicateCharges } = require('./duplicateService');
const { analyzeReferencePrices } = require('./referenceService');
const { tokenOverlapScore } = require('../utils/normalize');

const checkArithmeticMismatches = (billItems, declaredTotal) => {
  const findings = [];
  let sumOfItems = 0;
  const primary = billItems.find((i) => i.sourceDocumentId)?.sourceDocumentId;

  for (const item of billItems) {
    const qty = Number(item.quantity) || 1;
    const unit = Number(item.unitPrice) || 0;
    const total = Number(item.totalPrice) || 0;
    // Items are stored primary document first; other documents have their own totals.
    if (!item.sourceDocumentId || String(item.sourceDocumentId) === String(primary)) sumOfItems += total;

    const expected = Number((qty * unit).toFixed(2));
    if (unit > 0 && Math.abs(expected - total) > 1) {
      findings.push({
        itemName: item.itemName,
        category: item.category || 'other',
        findingType: 'arithmetic_mismatch',
        findingCategoryLabel: 'Confirmed Arithmetic Mismatch',
        description: `Line item calculation mismatch: ${qty} × INR ${unit} equals INR ${expected}, but the billed line total is INR ${total}.`,
        evidence: [
          `Quantity: ${qty}`,
          `Unit Price: INR ${unit}`,
          `Expected Total: INR ${expected}`,
          `Billed Total: INR ${total}`,
        ],
        riskLevel: 'high',
        confidence: 0.98,
        recommendation:
          'Ask the billing department to verify the arithmetic or clarify if taxes, discounts, or surcharges were included in this line total.',
        referenceSource: 'Deterministic Arithmetic Verification',
        hospitalPrice: total,
        referencePrice: expected,
        priceDifference: Number((total - expected).toFixed(2)),
        percentageDifference: null,
      });
    }
  }

  if (declaredTotal > 0 && Math.abs(sumOfItems - declaredTotal) > 5) {
    findings.push({
      itemName: 'Overall Bill Grand Total',
      category: 'other',
      findingType: 'arithmetic_mismatch',
      findingCategoryLabel: 'Confirmed Arithmetic Mismatch',
      description: `Sum of extracted line items (INR ${sumOfItems.toFixed(2)}) differs from the declared bill total (INR ${declaredTotal.toFixed(2)}).`,
      evidence: [
        `Sum of extracted items: INR ${sumOfItems.toFixed(2)}`,
        `Declared bill total: INR ${declaredTotal.toFixed(2)}`,
        `Difference: INR ${(declaredTotal - sumOfItems).toFixed(2)}`,
      ],
      riskLevel: 'medium',
      confidence: 0.9,
      recommendation:
        'Check whether any bill pages, taxes, discounts, or subtotals were missed during extraction, or ask the hospital for a complete itemized summary.',
      referenceSource: 'Deterministic Arithmetic Verification',
      hospitalPrice: declaredTotal,
      referencePrice: sumOfItems,
      priceDifference: Number((declaredTotal - sumOfItems).toFixed(2)),
      percentageDifference: null,
    });
  }

  return findings;
};

const verifyAgainstDischargeSummary = (billItems, dischargeSummary) => {
  const findings = [];
  if (!dischargeSummary) return findings;

  const allDocsText = [
    ...(dischargeSummary.procedures || []),
    ...(dischargeSummary.diagnoses || []),
    ...(dischargeSummary.medicines || []),
    ...(dischargeSummary.tests || []),
    ...(dischargeSummary.otherRelevantInformation || []),
  ];

  if (allDocsText.length === 0) return findings;

  const categoryMap = {
    procedure: dischargeSummary.procedures || [],
    medicine: dischargeSummary.medicines || [],
    diagnostic: dischargeSummary.tests || [],
  };

  for (const item of billItems) {
    if (!['procedure', 'medicine', 'diagnostic'].includes(item.category)) {
      continue;
    }

    const pool = [...(categoryMap[item.category] || []), ...allDocsText];
    const matched = pool.some((entry) => tokenOverlapScore(item.itemName, entry) >= 0.5);

    if (!matched) {
      findings.push({
        itemName: item.itemName,
        category: item.category,
        findingType: 'missing_documentation',
        findingCategoryLabel: 'Missing Supporting Documentation',
        description: `Not found in available supporting documents — verification required.`,
        evidence: [
          `Billed item: ${item.itemName} (Category: ${item.category}, Amount: INR ${item.totalPrice})`,
          'Checked against extracted discharge summary procedures, tests, medicines, and notes.',
          'Absence from a discharge summary does not prove the service was not provided.',
        ],
        riskLevel: item.totalPrice >= 2000 ? 'high' : 'medium',
        confidence: 0.78,
        recommendation:
          'Ask the hospital for the corresponding doctor order, diagnostic report, or clinical note confirming this service was performed.',
        referenceSource: 'Discharge Summary Cross-Verification Engine',
        hospitalPrice: item.totalPrice,
        referencePrice: null,
        priceDifference: null,
        percentageDifference: null,
      });
    }
  }

  return findings;
};

const buildFallbackExplanation = (finding) => {
  switch (finding.findingType) {
    case 'duplicate_charge':
      return {
        aiExplanation:
          'This item appears more than once in the extracted bill entries. Multiple legitimate occurrences can happen during treatment, so please ask the hospital for dates and supporting records for each entry.',
        suggestedQuestions: [
          `Could you share the dates and supporting reports for each billed entry of "${finding.itemName}"?`,
          'Were these separate administrations/tests, or was one entry recorded twice?',
        ],
      };
    case 'missing_documentation':
      return {
        aiExplanation:
          'This billed service was not mentioned in the uploaded discharge summary. Discharge summaries do not always list every test or medicine, so requesting the underlying clinical record helps confirm the charge.',
        suggestedQuestions: [
          `Could you provide the test report, prescription, or clinical note corresponding to "${finding.itemName}"?`,
          'On which date was this service ordered and performed?',
        ],
      };
    case 'consumable_markup':
    case 'reference_price_deviation':
      return {
        aiExplanation:
          'The billed rate is higher than an illustrative reference benchmark. Hospital pricing varies by brand, pack size, and scheme eligibility, so requesting the MRP or tariff sheet will clarify the charge.',
        suggestedQuestions: [
          `Could you share the brand, pack size, and printed MRP for "${finding.itemName}"?`,
          'Which hospital tariff category or scheme rate was applied to this item?',
        ],
      };
    case 'arithmetic_mismatch':
      return {
        aiExplanation:
          'The calculated quantity multiplied by unit price does not match the line total shown on the bill. This may be due to a tax, discount, OCR typo, or billing calculation error.',
        suggestedQuestions: [
          `Could you confirm the quantity, unit rate, and final total for "${finding.itemName}"?`,
        ],
      };
    default:
      return {
        aiExplanation:
          'No verified reference price was available for automatic comparison. You can request the hospital tariff sheet if you want to review this charge further.',
        suggestedQuestions: [
          `Could you share the itemized breakdown for "${finding.itemName}"?`,
        ],
      };
  }
};

const runDeterministicAudit = (session, billItems) => {
  const arithmeticFindings = checkArithmeticMismatches(billItems, session.totalAmount);
  const duplicateFindings = detectDuplicateCharges(billItems);
  const docFindings = verifyAgainstDischargeSummary(billItems, session.dischargeSummary);
  const referenceFindings = analyzeReferencePrices(billItems, session.billDate);

  return [
    ...arithmeticFindings,
    ...duplicateFindings,
    ...docFindings,
    ...referenceFindings,
  ].map((f) => {
    const fallback = buildFallbackExplanation(f);
    return {
      ...f,
      aiExplanation: fallback.aiExplanation,
      suggestedQuestions: fallback.suggestedQuestions,
    };
  });
};

module.exports = { runDeterministicAudit, buildFallbackExplanation };
