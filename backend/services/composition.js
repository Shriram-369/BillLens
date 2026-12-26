// Deterministic rules for "are these two products comparable?". No AI is involved in this file.
// A key exists only when every ingredient, every strength, the dosage form and the release type are
// understood. No key means no comparison: a missed match is acceptable, a wrong match is not.

// Spellings and names that mean the same ingredient. Only explicit entries: salts that differ in
// practice (metoprolol succinate / tartrate, diclofenac sodium / potassium) are never merged.
const SYNONYMS = {
  amoxycillin: 'amoxicillin', acetaminophen: 'paracetamol', frusemide: 'furosemide', sulphamethoxazole: 'sulfamethoxazole', cetrizine: 'cetirizine', levocetrizine: 'levocetirizine',
  'metformin hydrochloride': 'metformin', 'metformin hcl': 'metformin', 'amlodipine besylate': 'amlodipine', 'amlodipine besilate': 'amlodipine',
  'potassium clavulanate': 'clavulanic acid', 'clavulanate potassium': 'clavulanic acid', 'atorvastatin calcium': 'atorvastatin', 'rosuvastatin calcium': 'rosuvastatin',
  'sitagliptin phosphate': 'sitagliptin', 'montelukast sodium': 'montelukast', 'pantoprazole sodium': 'pantoprazole', 'rabeprazole sodium': 'rabeprazole',
  'ondansetron hydrochloride': 'ondansetron', 'cetirizine hydrochloride': 'cetirizine', 'levocetirizine hydrochloride': 'levocetirizine', 'levocetirizine dihydrochloride': 'levocetirizine',
  'fexofenadine hydrochloride': 'fexofenadine', 'ciprofloxacin hydrochloride': 'ciprofloxacin', 'clopidogrel bisulphate': 'clopidogrel',
  'pioglitazone hydrochloride': 'pioglitazone', 'drotaverine hydrochloride': 'drotaverine', 'sertraline hydrochloride': 'sertraline',
  'escitalopram oxalate': 'escitalopram', 'domperidone maleate': 'domperidone', 'vitamin d3': 'cholecalciferol', 'vitamin c': 'ascorbic acid',
  thyroxine: 'levothyroxine', 'levo-thyroxine': 'levothyroxine', 'thyroxine sodium': 'levothyroxine', 'levothyroxine sodium': 'levothyroxine',
  aspirin: 'aspirin', 'acetylsalicylic acid': 'aspirin', nicoumalone: 'acenocoumarol',
};
// Medicines where small differences between products matter: show an extra caution.
const NARROW_INDEX = ['levothyroxine', 'warfarin', 'acenocoumarol', 'phenytoin', 'carbamazepine', 'lithium', 'digoxin', 'cyclosporine', 'ciclosporin', 'tacrolimus', 'sirolimus', 'theophylline', 'valproate', 'sodium valproate', 'phenobarbitone', 'clozapine', 'amiodarone', 'methotrexate', 'mycophenolate'];
const GASTRO_INHERENT = /prazole$/; // proton pump inhibitors are gastro-resistant as standard, so the word is optional

const canonicalSalt = (name) => {
  const n = String(name || '').toLowerCase().replace(/\b(ip|bp|usp)\b/g, ' ').replace(/[^a-z0-9\- ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const s = n.replace(/^s ?- ?/, 's-'); // an S-isomer stays a different ingredient from the mixture
  return SYNONYMS[s] || s;
};

// "1g" -> "1000mg", "250mcg" -> "0.25mg", "30mg/5ml" -> "6mg/ml". Returns null if not understood.
const canonicalStrength = (value) => {
  const m = String(value || '').toLowerCase().replace(/\s+/g, '').match(/^(\d+(?:\.\d+)?)(mg|mcg|µg|gm|g|iu|%)(?:w\/w|w\/v|v\/v)?(?:\/(\d+(?:\.\d+)?)?(ml))?$/);
  if (!m) return null;
  let n = Number(m[1]), unit = m[2];
  if (unit === 'g' || unit === 'gm') { n *= 1000; unit = 'mg'; }
  if (unit === 'mcg' || unit === 'µg') { n /= 1000; unit = 'mg'; }
  if (m[4]) n /= Number(m[3] || 1);
  return n > 0 ? `${+n.toFixed(6)}${unit}${m[4] ? '/ml' : ''}` : null;
};

const EXTENDED = /\b(sr|er|xr|xl|cr|pr|la|mr|cd|tr|retard|depot|od|[a-z]{1,3}sr)\b|\d(sr|er|xr|xl|cr)\b|contin\b|sustained|extended|prolonged|controlled|modified/i;
const DELAYED = /gastro[\s-]?resistant|enteric|delay(ed)?[\s-]release|\b(dr|ec)\b/i;
const releaseOf = (text) => (EXTENDED.test(text) ? 'extended' : DELAYED.test(text) ? 'delayed' : '');
const VARIANTS = [['dispersible', /dispersible|\bdt\b/i], ['mouth-dissolving', /mouth[\s-]dissolving|orally[\s-]disintegrating|\bmd\b|\bodt\b/i], ['chewable', /chewable/i], ['effervescent', /effervescent/i], ['sublingual', /sublingual/i], ['vaginal', /vaginal|pessar/i]];
const variantOf = (text) => VARIANTS.filter(([, re]) => re.test(text)).map(([v]) => v).join(',');
const formOf = (text) => (/\btab(let)?s?\b/i.test(text) ? 'tablet' : /\bcap(sule)?s?\b/i.test(text) ? 'capsule' : null);

const makeKey = ({ components, form, release = '', variant = '' }) => {
  if (!['tablet', 'capsule'].includes(form) || !components?.length) return null;
  const parts = components.map((c) => [canonicalSalt(c.name), canonicalStrength(c.strength)]);
  if (parts.some(([n, s]) => !n || !s)) return null;
  const rel = release === 'delayed' && parts.every(([n]) => GASTRO_INHERENT.test(n) || n === 'domperidone') ? '' : release;
  return `${parts.map((p) => p.join(':')).sort().join('+')}|${form}|${rel}|${variant}`;
};

// Parse a generic description such as "Aceclofenac 100mg and Paracetamol 325mg Tablets" or
// "Paracetamol 650 mg tablet". Every ingredient must be "name strength"; otherwise returns null.
// Rewrites known naming styles into "name strength" lists. It only rearranges what is written.
const tidy = (text) => {
  let t = String(text || '').replace(/\bI\.P\.?/gi, 'IP').replace(/\bS\s*\(\s*-\s*\)\s*-?\s*/g, 'S-').replace(/\bS\s*-\s*(?=[A-Z])/g, 'S-');
  t = t.replace(/^Co-trimoxazole\s*\(([^)]*)\)/i, '$1');
  t = t.replace(/Acetylsalicylic Acid\s*\(Aspirin\)/i, 'Aspirin').replace(/Nicoumalone\s*\/\s*Acenocoumarol|Nicoumalone\s*\(Acenocoumarol\)/i, 'Acenocoumarol');
  // "A + B Tablet (50/12.5 Mg)": pair names with strengths only when the counts agree
  const m = t.match(/^([^()]+?)\s+(Tablets?|Capsules?)\s*\(([^()]*\/[^()]*)\)\s*$/i);
  if (m) {
    const names = m[1].split('+').map((x) => x.trim()), parts = m[3].split('/').map((x) => x.trim());
    const tail = parts[parts.length - 1].match(/(mg|mcg|g|iu)$/i)?.[1];
    // The short style leaves out the release type, so skip medicines commonly sold in a slow-release form too.
    if (names.length === parts.length && tail && !names.some((n) => /metformin|metoprolol|gliclazide|nifedipine|zolpidem/i.test(n))) {
      const strengths = parts.map((p) => (/(mg|mcg|g|iu)$/i.test(p) ? p : tail.toLowerCase() === 'mg' ? `${p} mg` : null));
      if (strengths.every(Boolean)) t = `${names.map((n, i) => `${n} ${strengths[i]}`).join(' + ')} ${m[2]}`;
    }
  }
  return t;
};

const parseGeneric = (text) => {
  const raw = tidy(text);
  const form = formOf(raw), release = releaseOf(raw), variant = variantOf(raw);
  if (!form) return null;
  const body = raw
    .replace(/\((?:[^()]*(?:resistant|release|coated|enteric|SR|ER)[^()]*)\)/gi, ' ')
    .replace(/\b(tablets?|capsules?|tab|cap|ip|bp|usp|film[\s-]coated|uncoated|soft gelatin|hard gelatin|gastro[\s-]?resistant|enteric[\s-]coated|delayed[\s-]release|(sustained|extended|prolonged|controlled|modified)[\s-]release|sr|er|xr|xl|cr|pr|la|mr|od|dispersible|mouth[\s-]dissolving|orally[\s-]disintegrating|chewable|effervescent|sublingual)\b/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  const parts = body.split(/\s*(?:,|\+|&|\band\b)\s*/i).map((p) => p.trim()).filter(Boolean);
  const components = [];
  for (const p of parts) {
    const m = p.match(/^([a-z][a-z\- ]*?(?:\b(?:d[23]|b\d{1,2}|k2))?)\s*\(?\s*(\d+(?:\.\d+)?\s*(?:mg|mcg|gm|g|iu))\s*\)?$/i);
    if (!m) return null;
    components.push({ name: canonicalSalt(m[1]), strength: canonicalStrength(m[2]) });
  }
  return components.length ? { components, form, release, variant, key: makeKey({ components, form, release, variant }) } : null;
};

const describeKey = (key) => {
  if (!key) return '';
  const [parts, form, release, variant] = key.split('|');
  return `${parts.split('+').map((p) => p.replace(':', ' ')).join(' + ')} ${[variant, release && `${release}-release`, form].filter(Boolean).join(' ')}`;
};
const isNarrowIndex = (key) => Boolean(key) && key.split('|')[0].split('+').some((p) => NARROW_INDEX.includes(p.split(':')[0]));

module.exports = { canonicalSalt, canonicalStrength, releaseOf, variantOf, formOf, makeKey, parseGeneric, describeKey, isNarrowIndex };
