// What may leave this server, and in what shape.
// Gemini's terms: do not send sensitive or personal information to unpaid services. Document
// processing is therefore off unless the operator turns it on AND the person consents per audit.
const { isGeminiConfigured } = require('./geminiClient');

const documentAiEnabled = () => isGeminiConfigured() && process.env.GEMINI_DOCUMENT_PROCESSING === 'true';
const aiAllowed = (session) => Boolean(session?.aiConsent) && documentAiEnabled();

// Ask and explanations send extracted lines and findings, never the documents.
const textAiAllowed = (session) => Boolean(session?.askConsent || session?.aiConsent) && documentAiEnabled();

// Lines that carry identity, not billing or medicine data.
const ID_LINE = /^\W*(patient(?:'s)?\s*(name|id|no|[:\-])|name\s*[:\-]|mr\.?\s|mrs\.?\s|ms\.?\s|address|phone|mobile|contact|e-?mail|uhid|mrn|ip\s*no|op\s*no|reg(istration)?\s*no|aadhaar|aadhar|abha|pan\s*[:\-]|dob|date of birth|age\s*[:\/\-]|sex\s*[:\-]|gender|guardian|s\/o|d\/o|w\/o|insurance|policy\s*no|tpa)/i;
const INLINE = [
  [/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]'],
  [/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[id]'],
  [/\b\d{2}-\d{4}-\d{4}-\d{4}\b/g, '[id]'],
  [/(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, '[phone]'],
  [/(patient\s*name|uhid|mrn)\s*[:\-]\s*[^|\n]+/gi, '$1: [removed]'],
];
// Text only: images and scans cannot be redacted this way and are sent whole, with consent.
const redact = (text, knownNames = []) => {
  let out = String(text || '').split(/\r?\n/).filter((l) => !ID_LINE.test(l.trim())).join('\n');
  for (const [re, to] of INLINE) out = out.replace(re, to);
  for (const n of knownNames.filter((x) => x && x.trim().length > 2)) out = out.split(n.trim()).join('[name]');
  return out;
};

module.exports = { documentAiEnabled, aiAllowed, textAiAllowed, redact };
