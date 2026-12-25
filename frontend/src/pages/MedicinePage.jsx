import React, { useState } from 'react';
import { auditApi } from '../services/api';

const VERDICT = {
  at_or_below_ceiling: ['At or below the reported ceiling (excluding GST). Confirm that the reference figure is current.', 'bg-slate-100 text-slate-800'],
  cannot_tell_gst: ['Above the ceiling excluding GST. The ceiling excludes GST and this tool does not know the GST rate for your product, so it cannot tell whether the price is within the limit. Check the strip, ask the pharmacist, or look it up on Pharma Sahi Daam.', 'bg-amber-50 text-amber-800'],
  above_with_max_gst: ['Higher than the reported ceiling even with GST at 12% added. This is worth verifying on Pharma Sahi Daam. The reference figure may be outdated.', 'bg-amber-50 text-amber-800'],
};
const inr = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function MedicinePage() {
  const [res, setRes] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    setBusy(true); setError('');
    try { setRes((await auditApi.searchMedicines({ q: f.q, packSize: f.packSize || undefined, mrp: f.mrp || undefined })).data.data); }
    catch (err) { setError(err.response?.data?.error || 'Search failed. Is the server running?'); }
    setBusy(false);
  };
  const field = 'mt-1 w-full rounded-lg border border-slate-300 p-2';
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl text-navy-900">Medicine price check</h1>
      <p className="mt-2 text-slate-600">Compare a medicine with its reported government ceiling price. Only the same composition, strength and form are compared.</p>
      <form onSubmit={submit} className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-4">
        <label className="text-sm font-medium sm:col-span-2">Medicine and strength
          <input name="q" required minLength="2" maxLength="80" placeholder="Paracetamol 650 mg tablet" className={field} />
        </label>
        <label className="text-sm font-medium">Units in the pack<input name="packSize" type="number" min="1" max="1000" className={field} /></label>
        <label className="text-sm font-medium">MRP on the strip (₹)<input name="mrp" type="number" min="0" step="0.01" className={field} /></label>
        <button disabled={busy} className="rounded-full bg-navy-900 px-6 py-2.5 font-semibold text-white disabled:opacity-50 sm:col-span-4 sm:w-fit">{busy ? 'Searching…' : 'Check price'}</button>
      </form>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      {res && (
        <>
          {!res.results.length && <p className="mt-6 rounded-xl border border-slate-200 bg-white p-4">No reported ceiling for that exact name, strength and form. That does not mean there is no price limit. Check Pharma Sahi Daam below.</p>}
          <ul className="mt-6 space-y-4">
            {res.results.map((r) => (
              <li key={r.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-2"><h2 className="text-xl text-navy-900">{r.name}</h2><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">Same composition only</span><span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Unverified</span></div>
                <p className="mt-2 text-2xl font-semibold text-slate-900">{inr(r.ceilingPerUnit)} <span className="text-base font-normal text-slate-600">per {r.unit}, excluding GST</span></p>
                {r.superseded && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Historical figure only. {r.supersededNote} No price verdict is given. Use Pharma Sahi Daam for today's price.</p>}
                {r.packCheck && <div className="mt-3 text-sm text-slate-700"><p>Pack of {r.packCheck.packSize}: ceiling {inr(r.packCheck.ceilingExclGst)} excluding GST. For reference, with GST at {r.packCheck.withGstExamples.map((g) => `${g.ratePct}%: ${inr(g.price)}`).join(' or ')} (examples only; the rate depends on the product).</p>
                  {r.packCheck.verdict && <><p className={`mt-2 rounded-lg p-3 font-medium ${VERDICT[r.packCheck.verdict][1]}`}>{VERDICT[r.packCheck.verdict][0]}</p><p className="mt-1 text-xs text-slate-500">This comparison uses an unverified reference figure.</p></>}</div>}
                <p className="mt-3 text-xs text-slate-500">{r.source}. Effective {r.effectiveDate}. <a className="underline" href={r.sourceUrl} target="_blank" rel="noreferrer">Source</a></p>
              </li>
            ))}
          </ul>
          <h2 className="mt-10 text-lg text-navy-900">Where else to compare</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {res.sources.map((s) => (
              <li key={s.name} className="rounded-xl border border-slate-200 bg-white p-4 text-sm"><p className="font-semibold text-slate-900">{s.name}{s.status === 'not_loaded' && <span className="ml-2 text-xs font-normal text-slate-500">(not available yet)</span>}</p><p className="mt-1 text-slate-600">{s.note}</p>{s.url && <a className="mt-1 inline-block font-semibold text-teal-700 underline" href={s.url} target="_blank" rel="noreferrer">Open official lookup</a>}</li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-slate-600">{res.disclaimer}</p>
        </>
      )}
    </div>
  );
}
