// Smart Medicine Discovery & Unified Profile Service.
// Deterministic catalog search + normalization + fuzzy spelling correction.
// Never calls Gemini for text search (Gemini is reserved for packaging photo scanning).

const mongoose = require('mongoose');
const catalog = require('./catalogRecords');
const Product = require('../models/MedicineProduct');
const RegulatoryRecord = require('../models/RegulatoryRecord');
const MedicineRequest = require('../models/MedicineRequest');
const ds = require('./datasets');
const c = require('./composition');
const fresh = require('./freshness');
const { compare } = require('./compareService');
const { applyAlias, lev } = require('./medicineService');
const { normalizeText } = require('../utils/normalize');
const knowledge = require('./medicineKnowledge');

const dbUp = () => mongoose.connection.readyState === 1;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const titleCase = (s) => String(s || '').replace(/\b\w/g, (ch) => ch.toUpperCase());

// Expand shorthand aliases common in India (supplements medicineService.applyAlias).
const EXTRA_ALIASES = [
  [/\bpan\s*-?\s*d\b/g, 'pantoprazole domperidone'],
  [/\bpan\s*40\b/g, 'pantoprazole 40mg'],
  [/\bamoxy\b/g, 'amoxicillin'],
  [/\bazithro\b/g, 'azithromycin'],
  [/\bcetrizine\b/g, 'cetirizine'],
  [/\blevocet\b/g, 'levocetirizine'],
  [/\bthyroxine\b/g, 'levothyroxine'],
  [/\bfrusemide\b/g, 'furosemide'],
  [/\bacetaminophen\b/g, 'paracetamol'],
];
const expandQuery = (q) => {
  const base = applyAlias(q);
  return EXTRA_ALIASES.reduce((t, [re, to]) => t.replace(re, to), base);
};

// Parse a canonical cmpKey ("clavulanic acid:125mg+amoxicillin:500mg|tablet||") into structured parts.
const parseKey = (key) => {
  if (!key || typeof key !== 'string') return null;
  const [compPart, dosageForm = '', releaseType = '', variant = ''] = key.split('|');
  if (!compPart || !['tablet', 'capsule'].includes(dosageForm)) return null;
  const ingredients = compPart.split('+').map((p) => {
    const [rawName, rawStrength = ''] = p.split(':');
    const sm = rawStrength.match(/^(\d+(?:\.\d+)?)([a-z%\/]+)$/i);
    return {
      name: titleCase(rawName),
      nameLower: rawName.toLowerCase(),
      strength: sm ? sm[1] : rawStrength,
      unit: sm ? sm[2] : '',
      displayStrength: sm ? `${sm[1]} ${sm[2]}` : rawStrength,
    };
  });
  return {
    key,
    ingredients,
    dosageForm,
    releaseType,
    variant,
    saltKey: knowledge.saltKeyOf(key),
    compositionSummary: ingredients.map((i) => `${i.name} ${i.displayStrength}`.trim()).join(' + '),
    description: c.describeKey(key),
  };
};

// Lazy in-memory indexes of bundled datasets keyed by cmpKey and saltKey for fast discovery.
let cachedIndex = null;
const getBundledIndex = () => {
  if (cachedIndex) return cachedIndex;
  const byKey = new Map();
  const bySalt = new Map();
  const ensure = (key) => {
    if (!key) return null;
    if (!byKey.has(key)) {
      const parsed = parseKey(key);
      if (!parsed) return null;
      const entry = {
        key,
        parsed,
        janItems: [],
        ceilings: [],
        retail: [],
        searchNames: new Set(),
      };
      byKey.set(key, entry);
      if (!bySalt.has(parsed.saltKey)) bySalt.set(parsed.saltKey, []);
      bySalt.get(parsed.saltKey).push(key);
    }
    return byKey.get(key);
  };

  for (const j of ds.janAushadhi()) {
    const e = ensure(j.key);
    if (e) {
      e.janItems.push(j);
      e.searchNames.add(j.name);
    }
  }
  for (const r of ds.ceilings()) {
    const e = ensure(r.key);
    if (e) {
      e.ceilings.push(r);
      e.searchNames.add(`${r.drug} ${r.form}`);
    }
  }
  for (const r of ds.retailPrices()) {
    const e = ensure(r.key);
    if (e) {
      e.retail.push(r);
      e.searchNames.add(r.composition);
    }
  }
  // Ensure curated featured examples exist even if not matched verbatim in CSV.
  for (const k of knowledge.FEATURED_EXAMPLES) ensure(k);
  for (const k of Object.values(knowledge.KNOWLEDGE)) {
    if (k.defaultKey) ensure(k.defaultKey);
  }
  // Build fast vocab for offline fuzzy spell correction.
  const vocab = new Set(knowledge.allVocabTerms());
  for (const e of byKey.values()) {
    for (const ing of e.parsed.ingredients) {
      ing.nameLower
        .split(/[^a-z]+/)
        .filter((w) => w.length >= 4)
        .forEach((w) => vocab.add(w));
    }
  }
  cachedIndex = { byKey, bySalt, vocab: [...vocab] };
  return cachedIndex;
};

const buildCard = (key, meta = {}) => {
  const idx = getBundledIndex();
  const entry = idx.byKey.get(key);
  const parsed = entry?.parsed || parseKey(key);
  if (!parsed) return null;
  const info = knowledge.getKnowledge(key);
  const hasJan = Boolean(entry?.janItems?.some((j) => j.perUnit != null));
  const hasCeiling = Boolean(entry?.ceilings?.length);
  const hasRetail = Boolean(entry?.retail?.length);
  const janMrp = entry?.janItems?.find((j) => j.perUnit != null);
  return {
    key,
    title: meta.title || titleCase(parsed.compositionSummary),
    genericName: info?.genericName || titleCase(parsed.ingredients.map((i) => i.name).join(' + ')),
    chemicalName: info?.chemicalName || '',
    compositionSummary: parsed.compositionSummary,
    ingredients: parsed.ingredients.map(({ name, strength, unit }) => ({ name, strength, unit })),
    dosageForm: parsed.dosageForm,
    releaseType: parsed.releaseType || 'standard',
    variant: parsed.variant || '',
    route: info?.route || 'Oral',
    category: info?.category || '',
    primaryUse: info?.uses?.[0] || '',
    hasMedicalInfo: Boolean(info),
    hasJanAushadhi: hasJan,
    hasCeiling,
    hasRetailPrice: hasRetail,
    janAushadhiFromPerUnit: janMrp ? janMrp.perUnit : null,
    narrowTherapeuticIndex: c.isNarrowIndex(key),
    matchedVia: meta.matchedVia || 'catalog',
    matchedValue: meta.matchedValue || parsed.compositionSummary,
    brandExamples: meta.brandExamples || info?.exampleBrands || [],
    manufacturer: meta.manufacturer || null,
    score: meta.score || 50,
  };
};

const correctOffline = (text) => {
  const idx = getBundledIndex();
  const words = normalizeText(text).split(/\s+/).filter(Boolean);
  return words
    .map((t) => {
      if (!/^[a-z]{4,}$/.test(t) || idx.vocab.includes(t)) return t;
      const max = t.length <= 5 ? 1 : 2;
      let best = null,
        bd = 9;
      for (const w of idx.vocab) {
        if (w[0] !== t[0] || Math.abs(w.length - t.length) > max) continue;
        const d = lev(t, w, max);
        if (d < bd) {
          bd = d;
          best = w;
        }
      }
      return best && bd <= max ? best : t;
    })
    .join(' ');
};

const matchesFilters = (card, { form, strength }) => {
  if (form && form !== 'all' && card.dosageForm !== form) return false;
  if (strength) {
    const sNorm = String(strength).toLowerCase().replace(/\s+/g, '');
    const sNum = sNorm.replace(/[^0-9.]/g, '');
    const hit = card.ingredients.some((i) => {
      const combined = `${i.strength}${i.unit}`.toLowerCase();
      return /^[0-9.]+$/.test(sNorm)
        ? i.strength === sNum
        : Boolean(c.canonicalStrength(sNorm)) && c.canonicalStrength(combined) === c.canonicalStrength(sNorm);
    });
    if (!hit) return false;
  }
  return true;
};

const getCoverage = async () => {
  let brandCount = 0;
  let regulatoryCount = 0;
  let requestCount = 0;
  let databaseStatus = 'unavailable';
  if (dbUp()) {
    databaseStatus = 'connected';
    [brandCount, regulatoryCount, requestCount] = await Promise.all([
      Product.estimatedDocumentCount(),
      RegulatoryRecord.estimatedDocumentCount(),
      MedicineRequest.estimatedDocumentCount(),
    ]);
  }
  return {
    databaseStatus,
    janAushadhiCount: ds.janAushadhi().length,
    janAushadhiDate: ds.JA_DATE,
    nppaCeilingsCount: ds.ceilings().length,
    nppaRetailCount: ds.retailPrices().length,
    curatedProfilesCount: knowledge.allKnowledgeCount(),
    brandListingsCount: brandCount,
    regulatoryRecordsCount: regulatoryCount,
    pendingRequestsCount: requestCount,
  };
};

const featuredExamples = () =>
  knowledge.FEATURED_EXAMPLES.map((key) => buildCard(key, { matchedVia: 'example', score: 100 })).filter(
    Boolean,
  );

const discover = async ({
  q = '',
  form = '',
  strength = '',
  manufacturer = '',
  barcode = '',
  limit = 24,
} = {}) => {
  const rawQ = String(q || '').trim();
  const rawMfr = String(manufacturer || '').trim();
  const rawBarcode = String(barcode || '').trim();
  const cap = Math.min(Math.max(Number(limit) || 24, 1), 60);

  if (!rawQ && !rawMfr && !rawBarcode) {
    return {
      results: [],
      total: 0,
      examples: featuredExamples(),
      correctedFrom: null,
      correctedTo: null,
      coverage: await getCoverage(),
    };
  }

  const runSearch = async (queryText) => {
    const idx = getBundledIndex();
    const candidates = new Map();
    const records = new Map();
    const requested = catalog.strengths(queryText);
    if (strength && c.canonicalStrength(strength)) requested.push(c.canonicalStrength(strength));
    const queryForm = c.formOf(queryText);
    const queryRelease = c.releaseOf(queryText);
    const otherForm = catalog.forms
      .slice(2)
      .find((f) => new RegExp('\\b' + f + 's?\\b', 'i').test(queryText));
    const upsert = (key, meta) => {
      if (!key) return;
      const existing = candidates.get(key);
      if (!existing || meta.score > existing.score) candidates.set(key, meta);
      else if (meta.brandExamples?.length) {
        existing.brandExamples = [
          ...new Set([...(existing.brandExamples || []), ...meta.brandExamples]),
        ].slice(0, 6);
      }
    };

    const qNorm = normalizeText(queryText);
    const expanded = expandQuery(queryText);
    const eNorm = normalizeText(expanded);
    const qTokens = eNorm
      .split(/\s+/)
      .filter((t) => t && !/^(tab|tablets?|cap|capsules?|mg|mcg|g|iu)$/.test(t));
    const qStrengths = [
      ...String(queryText)
        .toLowerCase()
        .matchAll(/(\d+(?:\.\d+)?)\s*(mg|mcg|gm|g|iu)/g),
    ].map((m) => `${m[1]}${m[2].replace('gm', 'g')}`);
    const qNums =
      qStrengths.length || /[a-z]-?\(\d+-/i.test(queryText)
        ? []
        : eNorm.split(/\s+/).filter((w) => /^\d+(\.\d+)?$/.test(w));

    // 1. Exact barcode match in DB (if provided or query looks like an EAN/GTIN barcode).
    const code = rawBarcode || (/^\d{8,14}$/.test(rawQ) ? rawQ : '');
    if (code && dbUp()) {
      const barcodeHits = await Product.find({ barcode: code }).limit(20).lean();
      for (const p of barcodeHits) {
        records.set(String(p._id), { ...catalog.product(p), matchedVia: 'barcode', score: 125 });
        upsert(catalog.product(p).comparisonKey, {
          title: p.name,
          matchedVia: 'barcode',
          matchedValue: code,
          brandExamples: [p.name],
          manufacturer: p.manufacturer,
          score: 120,
        });
      }
    }

    // 2. Direct composition parsing (e.g., "paracetamol 650mg tablet").
    const typed = c.parseGeneric(queryText) || c.parseGeneric(expanded);
    if (typed?.key && !code && idx.byKey.has(typed.key)) {
      upsert(typed.key, { matchedVia: 'composition', matchedValue: queryText, score: 110 });
    }

    // 3. Curated knowledge search (chemical name, aliases, example brands, generic, category).
    if (queryText.length >= 2) {
      const kHits = [
        ...knowledge.searchKnowledge(queryText),
        ...(expanded !== qNorm ? knowledge.searchKnowledge(expanded) : []),
      ];
      for (const hit of kHits) {
        const saltKeys = idx.bySalt.get(hit.saltKey) || [];
        const preferred = hit.entry.defaultKey;
        if (preferred) {
          upsert(preferred, {
            matchedVia: hit.matchedVia,
            matchedValue: hit.matchedValue,
            score: hit.score + 5,
          });
        }
        // Include matching strengths/forms from bundled Jan Aushadhi & NPPA for that salt.
        for (const k of saltKeys) {
          const parsed = idx.byKey.get(k)?.parsed;
          const strengthOk =
            qStrengths.every((s) => k.includes(`:${s}`)) &&
            qNums.every((n) => parsed?.ingredients.some((i) => i.strength === n));
          if (strengthOk) {
            upsert(k, {
              matchedVia: hit.matchedVia,
              matchedValue: hit.matchedValue,
              score: hit.score + (qStrengths.length || qNums.length ? 8 : 0),
            });
          }
        }
      }
    }

    // 4. Bundled Jan Aushadhi / NPPA catalog search by composition & name tokens.
    if (qTokens.length || qNums.length || qStrengths.length) {
      for (const [key, entry] of idx.byKey.entries()) {
        const hay = `${entry.parsed.compositionSummary} ${[...entry.searchNames].join(' ')}`.toLowerCase();
        const tokOk = qTokens.every((t) => hay.includes(t));
        const strOk = qStrengths.every((s) => hay.replace(/\s+/g, '').includes(s));
        const numOk = qNums.every((n) => entry.parsed.ingredients.some((i) => i.strength === n));
        if (tokOk && strOk && numOk) {
          const exactStart = entry.parsed.compositionSummary.toLowerCase().startsWith(qTokens[0] || '');
          upsert(key, {
            matchedVia: entry.janItems.length ? 'Jan Aushadhi catalog' : 'NPPA catalog',
            matchedValue: entry.parsed.compositionSummary,
            score: exactStart ? 75 : 62,
          });
        }
      }
    }

    const words = normalizeText(expanded).split(' ').filter(Boolean);
    const terms = words.filter((t) => !/^\d/.test(t) && !['mg', 'mcg', 'g', 'iu'].includes(t));
    if (!rawMfr && !code && terms.length && !queryRelease && !typed?.key) {
      for (const r of catalog.entries().values()) {
        if (
          catalog.matches(r, terms, form, requested) &&
          qNums.every((n) => new RegExp('\\b' + n + '(?![0-9])').test(r.title))
        )
          records.set(r.key, r);
      }
    }
    if (dbUp() && !code && (queryText.length >= 2 || rawMfr.length >= 2)) {
      const where = { discontinued: { $ne: true } };
      if (rawMfr) where.manufacturer = new RegExp(esc(rawMfr), 'i');
      if (form && form !== 'all') where.dosageForm = form;
      const prefix = rawQ
        .toLowerCase()
        .replace(/[^a-z0-9.]+/g, ' ')
        .trim()
        .split(' ')
        .filter(Boolean);
      if (prefix.length) {
        const re = new RegExp('^' + prefix.map(esc).join('[^a-z0-9]*'));
        where.$or = [
          { nameLower: re },
          { aliases: qNorm },
          { genericName: eNorm },
          { chemicalName: queryText },
          {
            $and: prefix
              .filter((t) => !['mg', 'g', 'mcg', 'iu'].includes(t))
              .map((t) => ({ tokens: new RegExp('^' + esc(t)) })),
          },
        ].filter((x) => !x.$and || x.$and.length);
      }
      const rows = await Product.find(where).limit(100).lean();
      for (const p of rows) {
        const r = catalog.product(p);
        if (typed?.key && idx.byKey.has(typed.key) && p.cmpKey !== typed.key) continue;
        if (requested.length && !requested.every((x) => catalog.strengths(p.compText || '').includes(x)))
          continue;
        if (queryRelease && (!p.cmpKey || p.cmpKey.split('|')[2] !== queryRelease)) continue;
        if (queryForm && queryForm !== r.dosageForm) continue;
        if (otherForm && otherForm !== 'insulin' && otherForm !== r.dosageForm) continue;
        if (qNums.some((n) => !new RegExp('\\b' + n + '(?![0-9])').test(p.name + ' ' + p.compText))) continue;
        r.score = p.nameLower.startsWith(queryText.toLowerCase()) ? 114 : 58;
        records.set(r.key, r);
      }
    }
    const cards = [...records.values()].filter(
      (x) =>
        !strength ||
        catalog
          .strengths(x.title + ' ' + (x.composition || ''))
          .some((v) => v === c.canonicalStrength(strength) || String(parseFloat(v)) === strength),
    );
    for (const [key, meta] of candidates.entries()) {
      const card = buildCard(key, meta);
      if (
        (code && meta.matchedVia !== 'barcode') ||
        !card ||
        otherForm ||
        (queryForm && card.dosageForm !== queryForm) ||
        (queryRelease && card.releaseType !== queryRelease)
      )
        continue;
      if (
        requested.some((x) => !card.ingredients.some((i) => c.canonicalStrength(i.strength + i.unit) === x))
      )
        continue;
      if (
        qNums.some((n) => !card.ingredients.some((i) => i.strength === n)) &&
        !['brand', 'chemical name'].includes(meta.matchedVia)
      )
        continue;
      if (typed?.key && idx.byKey.has(typed.key) && key !== typed.key) continue;
      if (!matchesFilters(card, { form, strength })) continue;
      if (rawMfr && !card.manufacturer?.toLowerCase().includes(rawMfr.toLowerCase())) {
        // When DB isn't available, don't falsely claim manufacturer match on unrelated entries.
        continue;
      }
      cards.push(card);
    }

    cards.sort(
      (a, b) =>
        b.score - a.score ||
        b.hasMedicalInfo - a.hasMedicalInfo ||
        b.hasJanAushadhi - a.hasJanAushadhi ||
        a.title.localeCompare(b.title),
    );
    return cards;
  };

  let results = await runSearch(rawQ);
  let correctedFrom = null;
  let correctedTo = null;

  // Fuzzy spelling correction fallback when initial query returned nothing.
  if (!results.length && rawQ.length >= 4 && !/^\d+$/.test(rawQ)) {
    const fixed = correctOffline(expandQuery(rawQ));
    if (fixed && fixed !== normalizeText(rawQ)) {
      const retry = await runSearch(fixed);
      if (retry.length) {
        results = retry;
        correctedFrom = rawQ;
        correctedTo = fixed;
      }
    }
  }

  return {
    results: results.slice(0, cap),
    total: results.length,
    correctedFrom,
    correctedTo,
    examples: [],
    coverage: await getCoverage(),
  };
};

// Smart autocomplete suggestions covering Generic, Brand, Alias, Chemical name & Manufacturer.
const suggestSmart = async (rawQ) => {
  const q = String(rawQ || '')
    .trim()
    .slice(0, 60);
  if (q.length < 2) return [];
  const ql = normalizeText(q);
  const out = [];
  const seen = new Set();
  const push = (item) => {
    const k = `${item.type}|${item.value.toLowerCase()}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push(item);
  };

  // Curated knowledge matches (generics, chemical names, aliases, example brands).
  for (const hit of knowledge.searchKnowledge(q).slice(0, 6)) {
    const type =
      hit.matchedVia === 'brand'
        ? 'brand'
        : hit.matchedVia === 'alias'
          ? 'alias'
          : hit.matchedVia === 'chemical name'
            ? 'chemical'
            : 'salt';
    push({
      type,
      label: hit.matchedVia === 'generic name' ? hit.entry.displayName : `${hit.matchedValue}`,
      sub:
        hit.matchedVia === 'generic name'
          ? hit.entry.category
          : `${hit.entry.displayName} · matched ${hit.matchedVia}`,
      value: hit.entry.defaultKey ? hit.matchedValue : hit.entry.genericName,
      key: null,
    });
  }

  // Bundled Jan Aushadhi / NPPA salts.
  const idx = getBundledIndex();
  for (const [key, entry] of idx.byKey.entries()) {
    if (out.length >= 10) break;
    if (entry.parsed.compositionSummary.toLowerCase().includes(ql)) {
      push({
        type: 'salt',
        label: titleCase(entry.parsed.compositionSummary),
        sub: `${titleCase(entry.parsed.dosageForm)}${entry.janItems.length ? ' · Jan Aushadhi' : ''}${entry.ceilings.length ? ' · NPPA ceiling' : ''}`,
        value: entry.parsed.compositionSummary,
        key,
      });
    }
  }

  // DB brands & manufacturers (if imported).
  if (dbUp() && (await Product.exists({ tokens: { $exists: true } }))) {
    const flex = new RegExp(`^${ql.split(/\s+/).filter(Boolean).map(esc).join('[^a-z0-9]*')}`, 'i');
    const rows = await Product.find({
      nameLower: new RegExp(flex.source),
      discontinued: { $ne: true },
    })
      .select('name manufacturer packLabel cmpKey discontinued')
      .limit(25)
      .lean();
    for (const r of rows) {
      if (out.length >= 12) break;
      push({
        type: 'brand',
        label: r.name,
        sub: `${r.manufacturer} · ${r.packLabel}${r.discontinued ? ' · discontinued' : ''}`,
        value: r.name,
        key: 'brand:' + r._id,
      });
    }
  }

  return out.slice(0, 10);
};

// Build a clean, honest separated price summary — NEVER mixes MRP, listing price, and quotes.
const buildPriceSummary = (priceData) => {
  const janUnits = (priceData.janAushadhi?.items || [])
    .filter((j) => j.perUnit != null)
    .map((j) => j.perUnit);
  const ceilingUnits = (priceData.government?.ceilings || [])
    .filter((x) => !x.revised && x.freshness?.status === 'current')
    .map((r) => r.price);
  const quotes = [...(priceData.online?.quotes || []), ...(priceData.nearby?.quotes || [])].filter(
    (q) => q.inStock === true && q.freshness?.usableForSavings,
  );
  const quoteUnits = quotes.map((q) => q.perUnit);
  const range = (arr) =>
    arr.length
      ? { min: +Math.min(...arr).toFixed(2), max: +Math.max(...arr).toFixed(2), count: arr.length }
      : null;

  return {
    note: 'Each price type is shown separately. MRP, government ceilings (excl. GST), undated listings, and submitted pharmacy quotes are never blended into one range.',
    janAushadhi: range(janUnits)
      ? {
          ...range(janUnits),
          unit: 'per unit',
          asOf: priceData.janAushadhi.asOf,
          freshness: priceData.janAushadhi.freshness,
          label: 'PMBI Jan Aushadhi MRP',
        }
      : null,
    governmentCeiling: range(ceilingUnits)
      ? { ...range(ceilingUnits), unit: 'per unit (excl. GST)', label: 'NPPA ceiling reference' }
      : null,
    observedQuotes: range(quoteUnits)
      ? { ...range(quoteUnits), unit: 'per unit', label: 'Current submitted/feed quotes' }
      : null,
    undatedBrandMedian:
      priceData.payingMore?.typicalOldListingPerUnit != null
        ? {
            median: priceData.payingMore.typicalOldListingPerUnit,
            total: priceData.brands?.total || 0,
            label: 'Undated old listing median (not current price)',
          }
        : null,
  };
};

// Unified Medicine Profile combining identity, composition, medical info, regulatory records, and pricing.
const getProfile = async ({
  key,
  paid = null,
  packQty = null,
  pin = null,
  owner = null,
  billDate = null,
}) => {
  if (/^(jan|brand|nppa):/.test(key)) {
    const record = await catalog.lookup(key);
    if (!record) return null;
    if (!record.comparisonKey) return { record, key };
    const profile = await getProfile({ key: record.comparisonKey, paid, packQty, pin, owner, billDate });
    return profile ? { ...profile, product: record } : { record, key };
  }
  if (key === 'levothyroxine:50mcg|tablet||') key = 'levothyroxine:0.05mg|tablet||';
  if (!getBundledIndex().byKey.has(key) && !(dbUp() && (await Product.exists({ cmpKey: key })))) return null;
  const parsed = parseKey(key);
  if (!parsed) return null;

  const info = knowledge.getKnowledge(key);
  const priceData = await compare({ key, paid, packQty, pin, owner, billDate });
  const idx = getBundledIndex();

  // Available strengths & formulations sharing the same primary salt(s).
  const variantKeys = idx.bySalt.get(parsed.saltKey) || [key];
  const formulations = variantKeys
    .map((k) => {
      const p = parseKey(k);
      return p
        ? {
            key: k,
            label: `${p.ingredients.map((i) => i.displayStrength).join(' + ')} ${titleCase(p.dosageForm)}${p.releaseType ? ` (${p.releaseType}-release)` : ''}${p.variant ? ` · ${p.variant}` : ''}`,
            dosageForm: p.dosageForm,
            releaseType: p.releaseType || 'standard',
            isCurrent: k === key,
          }
        : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.label.localeCompare(b.label));

  // Manufacturers & brand names from loaded brands (or curated examples as fallback).
  const brandNames = priceData.brands?.items?.length
    ? [...new Set(priceData.brands.items.map((b) => b.name))].slice(0, 15)
    : info?.exampleBrands || [];
  const manufacturers = priceData.brands?.items?.length
    ? [...new Set(priceData.brands.items.map((b) => b.manufacturer).filter(Boolean))].slice(0, 10)
    : [];

  // Separate RegulatoryRecord collection (if MongoDB is connected).
  let dbRegRecords = [];
  if (dbUp()) {
    dbRegRecords = await RegulatoryRecord.find({
      cmpKey: key,
    })
      .sort({ regulator: 1 })
      .lean();
  }
  const regulatoryRecords = dbRegRecords.length
    ? dbRegRecords.map((r) => ({
        id: r._id,
        regulator: r.regulator,
        jurisdiction: r.jurisdiction,
        status: r.status,
        approvalDate: r.approvalDate,
        approvalReference: r.approvalReference,
        manufacturer: r.manufacturer,
        marketer: r.marketer,
        sourceName: r.sourceName,
        sourceUrl: r.sourceUrl,
        verificationStatus: r.verificationStatus,
        notes: r.notes,
        verifiedAt: r.verifiedAt,
      }))
    : knowledge.baselineRegulatoryRecords({
        genericName: info?.genericName || titleCase(parsed.ingredients.map((i) => i.name).join(' + ')),
        manufacturer: manufacturers[0] || null,
      });

  const dataSources = [
    ...(info
      ? [
          {
            name: 'BillLens curated educational summary',
            type: 'medical_info',
            status: 'loaded',
            note: info.sourceNote,
          },
        ]
      : []),
    {
      name: `PMBI Jan Aushadhi MRP list (${ds.JA_DATE})`,
      type: 'price',
      status: priceData.janAushadhi.items.length ? 'matched' : 'not_matched',
      url: knowledge.OFFICIAL_PORTALS.janAushadhi.url,
      freshness: priceData.janAushadhi.freshness,
    },
    {
      name: 'NPPA ceiling prices 2026',
      type: 'regulatory_price',
      status: priceData.government.ceilings.length ? 'matched' : 'not_matched',
      url: knowledge.OFFICIAL_PORTALS.pharmaSahiDaam.url,
      note: 'Unverified against gazette unless marked.',
    },
    {
      name: 'NPPA notified retail prices 2026',
      type: 'regulatory_price',
      status: priceData.government.retailPrices.length ? 'matched' : 'not_matched',
      url: knowledge.OFFICIAL_PORTALS.pharmaSahiDaam.url,
    },
    {
      name: 'Brand listings dataset',
      type: 'catalog',
      status: priceData.brands.status,
      note: priceData.brands.total
        ? `${priceData.brands.total} matching brand listings (historical or undated prices).`
        : 'No matching brand listings loaded.',
    },
    {
      name: 'CDSCO & US FDA regulatory portals',
      type: 'regulatory',
      status: dbRegRecords.length ? 'matched' : 'link_only',
      url: knowledge.OFFICIAL_PORTALS.cdscoDrugs.url,
    },
  ];

  return {
    key,
    identity: {
      title: titleCase(parsed.compositionSummary),
      genericName: info?.genericName || titleCase(parsed.ingredients.map((i) => i.name).join(' + ')),
      chemicalName: info?.chemicalName || null,
      aliases: info?.aliases || [],
      brandNames,
      brandsAreExamples: !priceData.brands?.items?.length && Boolean(info?.exampleBrands?.length),
      dosageForm: parsed.dosageForm,
      releaseType: parsed.releaseType || 'standard',
      variant: parsed.variant || '',
      route: info?.route || 'Oral',
      category: info?.category || '',
      manufacturers,
    },
    composition: {
      ingredients: parsed.ingredients.map(({ name, strength, unit, displayStrength }) => ({
        name,
        strength,
        unit,
        displayStrength,
      })),
      description: parsed.description,
      availableFormulations: formulations,
    },
    medicalInfo: {
      hasMedicalInfo: Boolean(info),
      uses: info?.uses || [],
      sideEffects: info?.sideEffects || [],
      warnings: info?.warnings || [],
      interactions: info?.interactions || [],
      storage: info?.storage || null,
      prescriptionRequired:
        info?.prescriptionRequired || 'Verify prescription requirement on the printed pack label.',
      sourceNote:
        info?.sourceNote ||
        'Detailed educational information is not yet recorded for this medicine in the local catalog. Consult your doctor or pharmacist.',
    },
    usProducts: require('./usProducts').records(key),
    regulatory: {
      records: regulatoryRecords,
      portals: Object.values(knowledge.OFFICIAL_PORTALS),
      disclaimer:
        'Do not rely on a simple approved/unapproved badge. In India, check CDSCO and state licensing records; absence from a published central new-drug list does not prove a medicine is unapproved.',
    },
    priceSummary: buildPriceSummary(priceData),
    priceIntelligence: priceData,
    substitution: priceData.substitution,
    dataSources,
    lastVerifiedAt: dbRegRecords.find((r) => r.verifiedAt)?.verifiedAt || null,
  };
};

module.exports = {
  parseKey,
  expandQuery,
  discover,
  suggestSmart,
  getProfile,
  getCoverage,
  buildPriceSummary,
  featuredExamples,
};
