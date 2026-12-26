const { maxGstPct, parseBillDate } = require('./gst');
const { match: cghsMatch } = require('./cghsService');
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

const strengths = (s) =>
  new Set(
    (
      String(s || '')
        .toLowerCase()
        .match(/\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu)/g) || []
    ).map((x) => x.replace(/\s/g, '')),
  );
// Never compare different strengths: if the entry has a strength, the bill item must state the same one.
// requiredAny: the item must state one of these token sets (e.g. a generic 'stent' must not match a specific stent type).
const typeOk = (itemName, entry) =>
  !entry.requiredAny ||
  entry.requiredAny.some((set) => set.every((t) => normalizeText(itemName).split(/\s+/).includes(t)));
const strengthOk = (itemName, entry) =>
  !entry.superseded &&
  typeOk(itemName, entry) &&
  (entry.strengthList || (entry.strength ? [entry.strength] : [])).every((x) =>
    strengths(itemName).has(x.toLowerCase().replace(/\s/g, '')),
  );
// Same ingredients, strengths and form, in any word order. An extra ingredient or another form is a different product.
const FORM = {
  tab: 'tablet',
  tablets: 'tablet',
  cap: 'capsule',
  capsules: 'capsule',
  inj: 'injection',
  syp: 'syrup',
};
const words = (s) =>
  new Set(
    normalizeText(
      String(s)
        .replace(/\([^)]*\)/g, ' ')
        .replace(/(\d)\s+(mg|mcg|g|ml|iu)\b/gi, '$1$2'),
    )
      .split(' ')
      .map((w) => FORM[w] || w)
      .filter((w) => w && !['ip', 'bp', 'usp'].includes(w)),
  );
const sameMedicine = (itemName, entry) => {
  const a = words(itemName),
    b = words(entry.productName);
  return a.size === b.size && [...a].every((w) => b.has(w));
};
const findReferenceMatch = (billItem, entries) => {
  const normItem = normalizeText(billItem.itemName);
  const official = entries.find(
    (e) =>
      e.sourceType === 'NPPA_REPORTED' && e.category === 'medicine' && sameMedicine(billItem.itemName, e),
  );
  if (official) return { entry: official, matchConfidence: 0.95 };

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
    // Official ceilings are matched by exact name above, never by word overlap.
    if (entry.sourceType === 'NPPA_REPORTED' && entry.category === 'medicine') continue;
    if (!strengthOk(billItem.itemName, entry)) continue;
    if (entry.category === 'implant') {
      if (
        !/^(?:(?:bare metal|drug eluting)(?: coronary)? stents?|coronary (?:drug eluting|bare metal) stents?|des(?: coronary)? stents?)$/.test(
          normItem,
        )
      )
        continue;
      return { entry, matchConfidence: 0.85 };
    }
    if (
      billItem.category &&
      entry.category &&
      billItem.category !== entry.category &&
      entry.category !== 'implant'
    ) {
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

const { keyFor, applicableCeiling } = require('./billPrices');
const ds = require('./datasets');
const analyzeReferencePrices = (billItems, billDate, demo = false, comparisons = []) => {
  const gstPct = maxGstPct(billDate);
  const gstBasis =
    parseBillDate(billDate) == null ? 'bill date not read, current rate assumed' : 'by bill date';
  const refData = loadReferenceData();
  const entries = [...(demo ? refData.entries || [] : []), ...require('./nppaData').asReferenceEntries()];
  const thresholds = (demo && refData.metadata?.demoThresholds) || {
    consumableMarkupMediumPct: 40,
    consumableMarkupHighPct: 100,
    referenceDeviationMediumPct: 35,
  };

  const when = billDate ? parseBillDate(billDate) : null;
  const pool = entries.filter((e) =>
    e.category === 'implant'
      ? when != null &&
        when >= parseBillDate(e.applicableDate) &&
        when <= Date.now() &&
        require('./freshness').ofCeiling(e.applicableDate, when).status === 'current'
      : e.sourceType.endsWith('_DEMO'),
  );
  const findings = [];

  for (const item of billItems) {
    let hospitalUnitPrice = Number(item.unitPrice) || 0;
    let match = null;
    const compare = (source, limit, unit, detail, link) =>
      comparisons.push({
        item: item.itemName,
        source,
        limit,
        unit,
        detail,
        link,
        paid: hospitalUnitPrice,
        delta: +(hospitalUnitPrice - limit).toFixed(2),
        page: item.sourceDocumentId ? item.pageNumber || 1 : null,
      });
    if (item.category === 'consumable' && item.packMrp > 0 && hospitalUnitPrice > 0)
      compare('Entered MRP', item.packMrp, 'billed pack', 'Check the pack size against the label.');

    if (item.category === 'medicine') {
      const key = keyFor(item);
      const r =
        key &&
        when != null &&
        applicableCeiling(
          ds.ceilings().filter((x) => x.key === key && !x.revised),
          billDate,
        );
      if (r && Number.isInteger(item.priceUnits) && item.priceUnits > 0 && item.totalPrice > 0) {
        hospitalUnitPrice = +(item.totalPrice / item.priceUnits).toFixed(4);
        const entry = entries.find((e) => e.id === 'NPPA-2026-' + r.no);
        if (entry) match = { entry, matchConfidence: 0.85 };
      }
    } else if (item.category === 'consumable' && item.packMrp > 0 && hospitalUnitPrice > item.packMrp) {
      const difference = +(hospitalUnitPrice - item.packMrp).toFixed(2);
      findings.push({
        itemName: item.itemName,
        sourceRows: [item],
        category: item.category,
        findingType: 'consumable_markup',
        findingCategoryLabel: 'Above entered pack MRP',
        riskLevel: 'medium',
        confidence: 0.85,
        description:
          'Billed unit price exceeds the MRP entered for the same pack by INR ' +
          difference +
          '. Check the billed unit and any separate service fees.',
        evidence: ['Entered MRP per billed pack INR ' + item.packMrp, 'Unit charge INR ' + hospitalUnitPrice],
        recommendation: 'Ask for the original label and a breakdown of pack size and service fees.',
        referenceSource: 'User-entered pack label',
        hospitalPrice: hospitalUnitPrice,
        referencePrice: item.packMrp,
        priceDifference: difference,
        percentageDifference: +((100 * difference) / item.packMrp).toFixed(1),
      });
      continue;
    } else if (item.category === 'consumable' && item.packMrp > 0 && hospitalUnitPrice > 0) {
      continue;
    } else if (!item.packMrp) {
      match = findReferenceMatch(item, pool);
    }
    const cghs =
      !match &&
      ['diagnostic', 'procedure', 'consultation', 'other'].includes(item.category) &&
      hospitalUnitPrice > 0 &&
      when >= Date.UTC(2025, 9, 13) &&
      when <= Date.now() &&
      cghsMatch(item.itemName);
    if (cghs) {
      compare(
        'CGHS ' + cghs.code,
        cghs.high,
        'service',
        'Highest semi-private benchmark. Range INR ' +
          cghs.low +
          ' to ' +
          cghs.high +
          '. PDF pages ' +
          cghs.pages.join(', ') +
          '.',
        'https://esic.gov.in/attachments/circularfile/CGHS_rates_applicable_for_treatment_at_healthcare_organisation_English_1767682307.pdf#page=' +
          cghs.pages[0],
      );
      // Benchmark only, compared with the highest CGHS rate of any city and hospital class.
      const paid = hospitalUnitPrice || Number(item.totalPrice) || 0;
      const above = Number((((paid - cghs.high) / cghs.high) * 100).toFixed(1));
      if (above > (thresholds.referenceDeviationMediumPct ?? 35)) {
        findings.push({
          itemName: item.itemName,
          sourceRows: [item],
          category: item.category,
          findingType: 'reference_price_deviation',
          findingCategoryLabel: 'Above CGHS benchmark (not a limit)',
          description: `Billed charge (INR ${paid}) is ${above}% above the highest CGHS rate (INR ${cghs.high}) for this item. CGHS rates do not limit what a private hospital may charge.`,
          evidence: [
            `Billed unit charge: INR ${paid}`,
            `CGHS ${cghs.code}: ${cghs.description}`,
            `CGHS semi-private ward benchmark (PDF pages ${cghs.pages.join(', ')}): INR ${cghs.low} to ${cghs.high}`,
            'Source: CGHS OM F.No. 5-16/CGHS(HQ)/HEC/2024 dated 03.10.2025 (copy of the rate list)',
          ],
          riskLevel: 'low',
          confidence: 0.8,
          recommendation:
            'Ask for the hospital tariff sheet and what the charge includes. If you are a CGHS or insurance member, ask which rate applies.',
          referenceSource: 'CGHS package rates, effective 13.10.2025',
          hospitalPrice: paid,
          referencePrice: cghs.high,
          priceDifference: Number((paid - cghs.high).toFixed(2)),
          percentageDifference: above,
        });
      }
      continue;
    }

    if (!match) {
      if (['procedure', 'diagnostic', 'consumable', 'medicine'].includes(item.category)) {
        findings.push({
          itemName: item.itemName,
          sourceRows: [item],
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

    if (entry.sourceType === 'NPPA_REPORTED')
      compare(
        'NPPA',
        refPrice,
        entry.unit,
        entry.sourceLabel + ' from ' + entry.applicableDate + ' excluding GST.',
        'https://nppaipdms.gov.in/NPPA/PharmaSahiDaam/searchMedicine',
      );
    const difference = Number((hospitalUnitPrice - refPrice).toFixed(2));
    const percentageDifference = Number((((hospitalUnitPrice - refPrice) / refPrice) * 100).toFixed(1));

    if (entry.category === 'consumable' && percentageDifference > thresholds.consumableMarkupMediumPct) {
      const isHigh = percentageDifference >= thresholds.consumableMarkupHighPct;
      findings.push({
        itemName: item.itemName,
        sourceRows: [item],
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
        sourceRows: [item],
        category: item.category,
        findingType: 'reference_price_deviation',
        findingCategoryLabel: 'Above reported NPPA ceiling (verify)',
        description: `Billed unit charge (INR ${hospitalUnitPrice}) is ${percentageDifference}% above a reported NPPA ceiling of INR ${refPrice} per ${entry.unit}. The reference excludes GST. Confirm the applicable notification and pack size.`,
        evidence: [
          `Hospital unit price: INR ${hospitalUnitPrice}${item.unit || item.priceUnits ? '' : ' (billing unit not stated; assumed per ${entry.unit})'}`,
          `Reported ceiling: INR ${refPrice} per ${entry.unit}, excluding GST`,
          `Source: ${entry.sourceLabel} (${entry.applicableDate})`,
          `Allowance for GST: up to ${gstPct}% (${gstBasis}); some medicines carry none`,
        ],
        riskLevel: 'medium',
        confidence: item.unit || item.priceUnits ? matchConfidence : Math.min(matchConfidence, 0.5),
        recommendation:
          'Ask for the brand, MRP printed on the strip, and the units billed. Check the current ceiling for this formulation on nppa.gov.in.',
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
        sourceRows: [item],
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
