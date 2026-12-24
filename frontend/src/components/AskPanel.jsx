import React, { useState } from 'react';
import { auditApi } from '../services/api';

export default function AskPanel({ auditId }) {
  const [q, setQ] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (e) { setError(e.response?.data?.error || e.response?.data?.warning || 'Request failed.'); }
    setBusy(false);
  };
  const ask = (e) => { e.preventDefault(); run(async () => setAnswer((await auditApi.ask(auditId, q)).data.data.answer)); };
  const explain = (lang) => run(async () => { await auditApi.generateExplanations(auditId, lang); window.location.reload(); });
  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-slate-900">Ask BillLens</h2>
      <p className="text-sm text-slate-600">Answers use only this audit's items and findings.</p>
      <form onSubmit={ask} className="mt-3 flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} required aria-label="Your question" placeholder="Why was the blood test flagged?" className="w-full rounded-lg border border-slate-300 p-2" />
        <button disabled={busy} className="rounded-lg bg-blue-900 px-4 font-semibold text-white disabled:opacity-50">{busy ? '…' : 'Ask'}</button>
      </form>
      {answer && <p className="mt-3 rounded-lg bg-slate-50 p-3">{answer}</p>}
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
      <div className="mt-4 text-sm">Explain findings in: {[['en', 'English'], ['hi', 'हिन्दी'], ['mr', 'मराठी']].map(([c, n]) => <button key={c} disabled={busy} onClick={() => explain(c)} className="ml-2 underline">{n}</button>)}</div>
    </section>
  );
}
