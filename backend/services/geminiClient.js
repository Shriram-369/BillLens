// Single place that talks to Google. Tests replace it with setTransport().
const isGeminiConfigured = () => {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(transport || (key && !key.includes('YOUR_GEMINI_API_KEY')));
};
let transport = null,
  client = null;
const setTransport = (fn) => {
  transport = fn;
};

const textModel = () => process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const visionModel = () => process.env.GEMINI_VISION_MODEL || textModel();

const generate = async ({ prompt, image, json = false, model }) => {
  if (!isGeminiConfigured()) throw new Error('GEMINI_API_KEY is not configured.');
  const request = {
    model: model || (image ? visionModel() : textModel()),
    contents: [
      {
        role: 'user',
        parts: [
          ...(image
            ? [{ inlineData: { mimeType: image.mimeType, data: image.buffer.toString('base64') } }]
            : []),
          { text: prompt },
        ],
      },
    ],
    config: {
      temperature: 0,
      ...(json ? { responseMimeType: 'application/json' } : {}),
      abortSignal: AbortSignal.timeout(Number(process.env.GEMINI_TIMEOUT_MS) || 60000),
    },
  };
  let text;
  if (transport) text = await transport(request);
  else {
    const { GoogleGenAI } = require('@google/genai');
    client = client || new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    text = (await client.models.generateContent(request)).text;
  }
  if (!text) throw new Error('Gemini returned an empty response.');
  return json
    ? JSON.parse(
        String(text)
          .replace(/^\s*```(?:json)?\s*/i, '')
          .replace(/```\s*$/, ''),
      )
    : String(text).trim();
};

module.exports = { isGeminiConfigured, setTransport, generate, textModel, visionModel };
