import React, { useEffect, useState } from 'react';
import { auditApi } from '../services/api';

const TYPES = [['hospital_bill', 'Hospital bill'], ['discharge_summary', 'Discharge summary'], ['pharmacy_bill', 'Pharmacy bill'], ['medical_estimate', 'Estimate'], ['prescription', 'Prescription'], ['diagnostic_report', 'Test report'], ['other', 'Other']];

export default function DocumentTypes({ auditId }) {
  const [docs, setDocs] = useState(null);
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { auditApi.getSession(auditId).then((r) => setDocs(r.data.data.documents)).catch(() => setDocs([])); }, [auditId]);
  if (!docs || !docs.length) return null;
  const change = async (d, type) => {
    setError('');
    try { await auditApi.setDocumentType(auditId, d._id, type); setDocs(docs.map((x) => (x._id === d._id ? { ...x, documentType: type, classification: { source: 'user', confidence: 1 } } : x))); setChanged(true); }
    catch { setError('Could not change the document type.'); }
  };
  const rerun = async () => {
    setBusy(true);
    try { await auditApi.extractData(auditId); window.location.reload(); } catch { setError('Extraction failed. Try again.'); setBusy(false); }
  };
  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="doc-types">
      <h2 id="doc-types" className="text-lg text-navy-900">Your documents</h2>
      <p className="text-sm text-slate-600">BillLens guessed what each file is. If a guess is wrong, change it and re-run the extraction.</p>
      <ul className="mt-3 divide-y divide-slate-200">
        {docs.map((d) => {
          const c = d.classification, low = c && c.source === 'auto' && c.confidence < 0.5;
          return (
            <li key={d._id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <div className="min-w-0"><p className="truncate font-medium text-slate-900">{d.originalName}</p>
                <p className={`text-xs ${low ? 'text-amber-800' : 'text-slate-500'}`}>{c ? (c.source === 'user' ? 'Set by you' : `Auto-detected, ${Math.round(c.confidence * 100)}% sure${low ? '. Please check.' : ''}`) : 'Not classified'} · {d.extractionStatus}</p></div>
              <label className="text-sm"><span className="sr-only">Type of {d.originalName}</span>
                <select value={TYPES.some(([v]) => v === d.documentType) ? d.documentType : 'other'} onChange={(e) => change(d, e.target.value)} className="rounded-lg border border-slate-300 bg-white p-1.5">
                  {TYPES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                </select></label>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {changed && <button onClick={rerun} disabled={busy} className="mt-3 rounded-full bg-navy-900 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Re-running…' : 'Re-run extraction with new types'}</button>}
    </section>
  );
}
