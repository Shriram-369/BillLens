// One JSON line per event. Callers pass only ids, counts and codes, never bill text or personal data.
const write = (level, msg, extra = {}) => process.stdout.write(`${JSON.stringify({ level, time: new Date().toISOString(), msg, ...extra })}\n`);
module.exports = { info: (m, e) => write('info', m, e), warn: (m, e) => write('warn', m, e), error: (m, e) => write('error', m, e) };
