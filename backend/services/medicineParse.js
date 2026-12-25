const { makeKey, releaseOf, variantOf } = require('./composition');
const ALIAS = { amoxycillin: 'amoxicillin', acetaminophen: 'paracetamol' };
const clean = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();
// "Amoxycillin  (500mg) " -> { name: 'amoxicillin', strength: '500mg' }
const parseComposition = (s) => {
  if (!s || !s.trim()) return null;
  const m = s.trim().match(/^(.*?)\s*\(([^)]*)\)\s*$/), name = clean(m ? m[1] : s);
  return { name: ALIAS[name] || name, strength: m ? m[2].toLowerCase().replace(/\s+/g, '').replace(/gm\b/g, 'g') : null };
};
// "strip of 10 tablets" -> { qty: 10, kind: 'tablet' }
const parsePack = (label) => {
  const m = String(label || '').toLowerCase().match(/(\d+(?:\.\d+)?)\s*(tablets?|capsules?|ml|gm|g|mg|iu|doses?|vials?|ampoules?)/);
  if (!m) return { qty: null, kind: null };
  const k = m[2].replace(/s$/, '');
  return { qty: Number(m[1]), kind: k === 'gm' ? 'g' : k };
};
const words = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9.]+/g, ' ').split(/\s+/).filter(Boolean);
const PER_UNIT = ['tablet', 'capsule', 'ml', 'g'];
const parseProduct = (r) => {
  // short_composition1/2 hold at most two ingredients; salt_composition, where filled, holds all of them.
  const full = String(r.salts || '').split('+').map(parseComposition).filter(Boolean);
  const comps = full.length ? full : [r.c1, r.c2].map(parseComposition).filter(Boolean), pack = parsePack(r.pack), price = Number(r.price);
  const form = ['tablet', 'capsule'].includes(pack.kind) ? pack.kind : null;
  const tokens = [...new Set([...words(r.name), ...comps.flatMap((c) => words(c.name)), ...comps.flatMap((c) => (c.strength ? [c.strength.replace(/[^a-z0-9.]/g, ''), ...(c.strength.match(/\d+(?:\.\d+)?/g) || [])] : []))])];
  return { tokens, name: r.name.trim(), nameLower: clean(r.name), price, discontinued: /^true$/i.test(r.disc), manufacturer: r.mfr.trim(), packLabel: r.pack.trim(),
    packQty: pack.qty, packKind: pack.kind, perUnit: pack.qty > 0 && PER_UNIT.includes(pack.kind) ? +(price / pack.qty).toFixed(4) : null,
    comps, fullComposition: full.length > 0, cmpKey: /\blb\b/i.test(r.name) ? null : makeKey({ components: comps, form, release: releaseOf(`${r.name} ${r.pack}`), variant: variantOf(`${r.name} ${r.pack}`) }), compKey: comps.map((c) => `${c.name}:${c.strength || ''}`).sort().join('+'), compText: comps.map((c) => `${c.name} ${c.strength || ''}`).join(' ') };
};
module.exports = { words, parseComposition, parsePack, parseProduct };
