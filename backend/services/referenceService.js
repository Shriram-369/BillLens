const { maxGstPct, parseBillDate } = require('./gst');
const fs = require('fs');
const path = require('path');
const { normalizeText, tokenOverlapScore } = require('../utils/normalize');

const refPath = path.join(__dirname, '..', 'data', 'referencePrices.json');

const loadReferenceData = () => {
  try {
    const raw = fs.readFileSync(refPath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    return { metadata: { demoThresholds: {} }, entries: [] };
  }
};

const strengths = (s) => new Set((String(s || '').toLowerCase().match(/\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu)/g) || []).map((x) => x.replace(/\s/g, '')));
// Never compare different strengths: if the entry has a strength, the bill item must state the same one.
// requiredAny: the item must state one of these token sets (e.g. a generic 'stent' must not match a specific stent type).
const typeOk = (itemName, entry) => !entry.requiredAny || entry.requiredAny.some((set) => set.every((t) => normalizeText(itemName).split(/\s+/).includes(t)));
const strengthOk = (itemName, entry) => !entry.superseded && typeOk(itemName, entry) && (entry.strengthList || (entry.strength ? [entry.strength] : [])).every((x) => strengths(itemName).has(x.toLowerCase().replace(/\s/g, '')));
const findReferenceMatch = (billItem, entries) => {
  const normItem = normalizeText(billItem.itemName);

  for (const entry of entries) {
    if (!strengthOk(billItem.itemName, entry)) continue;
    const candidates = [entry.productName, ...(entry.aliases || [])].map(normalizeText);
    if (candidates.includes(normItem)) {
      return { entry, matchConfidence: 0.95 };
    }
  }

  let best = null;
  let bestScore = 0;

  for (const entry of entries) {
    if (!strengthOk(billItem.itemName, entry)) continue;
    if (billItem.category && entry.category && billItem.category !== entry.category && entry.category !== 'implant') {
      continue;
    }
    const candidates = [entry.productName, ...(entry.aliases || [])];
    for (const candidate of candidates) {
      const score = tokenOverlapScore(billItem.itemName, candidate);
      if (score > bestScore) {
        bestScore = score;
        best = entry;
      }
    }
  }

  if (best && bestScore >= 0.75) {
    return { entry: best, matchConfidence: Number((bestScore * 0.9).toFixed(2)) };
  }

  return null;
};

const analyzeReferencePrices = (billItems, billDate) => {
  const gstPct = maxGstPct(billDate);
  const gstBasis = parseBillDate(billDate) == null ? 'bill date not read, current rate assumed' : 'by bill date';
  const refData = loadReferenceData();
  const entries = [...(refData.entries || []), ...require('./nppaData').asReferenceEntries()];
  const thresholds = refData.metadata?.demoThresholds || {
    consumableMarkupMediumPct: 40,
    consumableMarkupHighPct: 100,
    referenceDeviationMediumPct: 35,
  };

  const findings = [];

  for (const item of billItems) {
    const hospitalUnitPrice = Number(item.unitPrice) || 0;
    const match = findReferenceMatch(item, entries);

    if (!match) {
      if (['procedure', 'diagnostic', 'consumable', 'medicine'].includes(item.category)) {
        findings.push({
          itemName: item.itemName,
          category: item.category,
          findingType: 'no_reference_available',
          findingCategoryLabel: 'Unavailable Reference Data',
          description: 'No verified reference available.',
          evidence: [
            `Hospital unit charge: INR ${hospitalUnitPrice}`,
            'No exact product/formulation/pack match found in loaded reference datasets.',
          ],
          riskLevel: 'low',
          confidence: 0.9,
          recommendation:
            'Ask the hospital for the brand name, pack size, or standard hospital tariff sheet if you wish to compare this charge.',
          referenceSource: 'Reference Price Engine (No Match)',
          hospitalPrice: hospitalUnitPrice,
          referencePrice: null,
          priceDifference: null,
          percentageDifference: null,
        });
      }
      continue;
    }

    const { entry, matchConfidence } = match;
    const refPrice = Number(entry.referencePrice);

    if (hospitalUnitPrice <= 0 || refPrice <= 0) continue;

    const difference = Number((hospitalUnitPrice - refPrice).toFixed(2));
    const percentageDifference = Number(
      (((hospitalUnitPrice - refPrice) / refPrice) * 100).toFixed(1)
    );

    if (entry.category === 'consumable' && percentageDifference > thresholds.consumableMarkupMediumPct) {
      const isHigh = percentageDifference >= thresholds.consumableMarkupHighPct;
      findings.push({
        itemName: item.itemName,
        category: item.category,
        findingType: 'consumable_markup',
        findingCategoryLabel: 'Indicative Price Deviation',
        description: `Unit charge (INR ${hospitalUnitPrice}) is ${percentageDifference}% higher than the indicative benchmark (INR ${refPrice}). This is an indicative benchmark comparison (using demo-only thresholds), not a legal determination of overcharging.`,
        evidence: [
          `Hospital unit price: INR ${hospitalUnitPrice}`,
          `Benchmark price: INR ${refPrice} (${entry.packSize || entry.unit})`,
          `Difference: +INR ${difference} (+${percentageDifference}%)`,
          `Benchmark source: ${entry.sourceLabel} (Date: ${entry.applicableDate})`,
          `Applicability note: ${entry.applicabilityConditions}`,
          `Threshold notice: Demo-only threshold (${thresholds.consumableMarkupMediumPct}% medium / ${thresholds.consumableMarkupHighPct}% high).`,
        ],
        riskLevel: isHigh ? 'high' : 'medium',
        confidence: matchConfidence,
        recommendation:
          'Request the MRP sticker, brand specification, and pack size for this consumable to verify why the billed rate differs from typical survey benchmarks.',
        referenceSource: `${entry.sourceLabel} (${entry.applicableDate})`,
        hospitalPrice: hospitalUnitPrice,
        referencePrice: refPrice,
        priceDifference: difference,
        percentageDifference,
        benchmarkDate: entry.applicableDate,
      });
    } else if (entry.sourceType === 'NPPA_REPORTED' && percentageDifference > gstPct) {
      findings.push({
        itemName: item.itemName,
        category: item.category,
        findingType: 'reference_price_deviation',
        findingCategoryLabel: 'Above reported NPPA ceiling (verify)',
        description: `Billed unit charge (INR ${hospitalUnitPrice}) is ${percentageDifference}% above a reported NPPA ceiling of INR ${refPrice} per ${entry.unit}. The figure is unverified, may have been revised, and excludes GST.`,
        evidence: [
          `Hospital unit price: INR ${hospitalUnitPrice}${item.unit ? '' : ' (billing unit not stated; assumed per ${entry.unit})'}`,
          `Reported ceiling: INR ${refPrice} per ${entry.unit}, excluding GST`,
          `Source: ${entry.sourceUrl} (${entry.applicableDate})`,
          `Allowance for GST: up to ${gstPct}% (${gstBasis}); some medicines carry none`,
        ],
        riskLevel: 'medium',
        confidence: item.unit ? matchConfidence : Math.min(matchConfidence, 0.5),
        recommendation: 'Ask for the brand, MRP printed on the strip, and the units billed. Check the current ceiling for this formulation on nppa.gov.in.',
        referenceSource: `${entry.sourceLabel} (${entry.applicableDate})`,
        hospitalPrice: hospitalUnitPrice,
        referencePrice: refPrice,
        priceDifference: difference,
        percentageDifference,
        benchmarkDate: entry.applicableDate,
      });
    } else if (
      entry.category !== 'consumable' &&
      entry.sourceType !== 'NPPA_REPORTED' &&
      percentageDifference > thresholds.referenceDeviationMediumPct
    ) {
      findings.push({
        itemName: item.itemName,
        category: item.category,
        findingType: 'reference_price_deviation',
        findingCategoryLabel: 'Indicative Price Deviation',
        description: `Billed unit charge (INR ${hospitalUnitPrice}) exceeds the illustrative reference figure (INR ${refPrice}) by ${percentageDifference}%. Applicability depends on scheme eligibility and hospital category.`,
        evidence: [
          `Hospital unit price: INR ${hospitalUnitPrice}`,
          `Reference price: INR ${refPrice}`,
          `Difference: +INR ${difference} (+${percentageDifference}%)`,
          `Source: ${entry.sourceLabel} (Date: ${entry.applicableDate})`,
          `Applicability: ${entry.applicabilityConditions}`,
        ],
        riskLevel: 'medium',
        confidence: matchConfidence,
        recommendation:
          'Verify whether your insurance, CGHS, PM-JAY, or hospital standard rate card applies to this item and request a tariff breakdown.',
        referenceSource: `${entry.sourceLabel} (${entry.applicableDate})`,
        hospitalPrice: hospitalUnitPrice,
        referencePrice: refPrice,
        priceDifference: difference,
        percentageDifference,
        benchmarkDate: entry.applicableDate,
      });
    }
  }

  return findings;
};

module.exports = { analyzeReferencePrices };
