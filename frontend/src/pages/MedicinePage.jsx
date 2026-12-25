import React, { useState } from 'react';
import { auditApi } from '../services/api';
import MedicineSearch from '../components/MedicineSearch';

const VERDICT = {
  at_or_below_ceiling: ['At or below the official ceiling (excluding GST). Confirm the figure is current.', 'bg-slate-100 text-slate-800'],
  cannot_tell_gst: ['Above the ceiling excluding GST. The ceiling excludes GST and this tool does not know the GST rate for the product, so it cannot tell whether the price is within the limit. Check the strip, ask the pharmacist, or look it up on Pharma Sahi Daam.', 'bg-amber-50 text-amber-800'],
  above_with_max_gst: ['Higher than the official ceiling even with GST at 12% added. Worth verifying on Pharma Sahi Daam. The reference figure may be outdated.', 'bg-amber-50 text-amber-800'],
};
const SHORT = { at_or_below_ceiling: 'At or below ceiling', cannot_tell_gst: 'Above ceiling before GST', above_with_max_gst: 'Above ceiling even with 12% GST' };
const unitText = (u) => (/^1\s+/.test(u) ? `per ${u.replace(/^1\s+/, '').toLowerCase()}` : u.replace(/^Each Pack \((.*)\)$/i, 'pack of $1').toLowerCase());
const inr = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function MedicinePage() {
  const [res, setRes] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showOld, setShowOld] = useState(false);
  const [q, setQ] = useState('');
  const [quiet, setQuiet] = useState(0);
  const [extra, setExtra] = useState({ packSize: '', mrp: '' });
  const run = async (text) => {
    setBusy(true); setError('');
    try { setRes((await auditApi.searchMedicines({ q: text, packSize: extra.packSize || undefined, mrp: extra.mrp || undefined })).data.data); }
    catch (err) { setError(err.response?.data?.error || 'Search failed. Is the server running?'); }
    setBusy(false);
  };
  const submit = (e) => { e.preventDefault(); setQuiet((n) => n + 1); run(q); };
  const field = 'mt-1 w-full rounded-lg border border-slate-300 p-2';
  const brands = res ? res.products.filter((p) => showOld || !p.discontinued) : [];
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl text-navy-900">Medicine price check</h1>
      <p className="mt-2 text-slate-600">Search a brand or a salt, for example "Dolo 650" or "paracetamol 650". Only the same composition, strength and form are compared.</p>
      <form onSubmit={submit} className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-4">
        <div className="text-sm font-medium sm:col-span-2">Brand or salt, with strength
          <MedicineSearch value={q} onChange={setQ} onPick={run} quietSignal={quiet} />
        </div>
        <label className="text-sm font-medium">Units in your pack (optional)<input value={extra.packSize} onChange={(e) => setExtra({ ...extra, packSize: e.target.value })} type="number" min="1" max="1000" className={field} /></label>
        <label className="text-sm font-medium">MRP on your strip, ₹ (optional)<input value={extra.mrp} onChange={(e) => setExtra({ ...extra, mrp: e.target.value })} type="number" min="0" step="0.01" className={field} /></label>
        <button disabled={busy} className="rounded-full bg-navy-900 px-6 py-2.5 font-semibold text-white disabled:opacity-50 sm:col-span-4 sm:w-fit">{busy ? 'Searching…' : 'Check price'}</button>
      </form>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      {res && (
        <>
          <h2 className="mt-8 text-xl text-navy-900">Official ceiling price (NPPA 2026)</h2>
          {!res.official.length && <p className="mt-3 rounded-xl border border-slate-200 bg-white p-4">No official ceiling found for that exact composition, strength and form. That does not mean there is no price limit. Check Pharma Sahi Daam below.</p>}
          {res.correctedTo && <p className="mt-3 rounded-lg bg-slate-100 p-3 text-sm text-slate-700">Showing results for <b>{res.correctedTo}</b> (you typed "{res.correctedFrom}").</p>}
          <ul className="mt-3 space-y-4">
            {res.official.map((g) => (
              <li key={`${g.drug}|${g.form}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg text-navy-900">{g.drug}, {g.form}</h3>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Not yet checked against the gazette</span></div>
                <p className="mt-1 text-xs text-slate-500">{g.order}, in force from {g.inForce}. Ceiling prices exclude GST.</p>
                {g.packs.length === 1 ? <p className="mt-2 text-2xl font-semibold text-slate-900">{inr(g.packs[0].ceiling)} <span className="text-base font-normal text-slate-600">{unitText(g.packs[0].unit)}</span></p> : (
                  <table className="mt-3 w-full max-w-md text-left text-sm"><thead><tr className="text-xs uppercase text-slate-500"><th className="py-1 pr-4">Pack</th><th className="py-1">Ceiling</th></tr></thead>
                    <tbody>{g.packs.map((r) => <tr key={r.no} className="border-t border-slate-200"><td className="py-1.5 pr-4">{unitText(r.unit).replace(/^./, (c) => c.toUpperCase())}</td><td className="py-1.5 font-semibold">{inr(r.ceiling)}{r.revised && <span className="ml-2 text-xs font-normal text-slate-500">revised: {r.revisingOrder}</span>}</td></tr>)}</tbody></table>)}
                {g.packs.map((r) => r.packCheck && <div key={r.no} className="mt-3 text-sm text-slate-700"><p>Pack of {r.packCheck.packSize}: ceiling {inr(r.packCheck.ceilingExclGst)} excluding GST. With GST at {r.packCheck.withGstExamples.map((x) => `${x.ratePct}%: ${inr(x.price)}`).join(' or ')} (examples only; the rate depends on the product).</p>
                  {r.packCheck.verdict && <><p className={`mt-2 rounded-lg p-3 font-medium ${VERDICT[r.packCheck.verdict][1]}`}>{VERDICT[r.packCheck.verdict][0]}</p><p className="mt-1 text-xs text-slate-500">Based on a figure not yet checked against the gazette.</p></>}</div>)}
              </li>
            ))}
          </ul>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl text-navy-900">Brands with this composition</h2>
            <label className="text-sm text-slate-600"><input type="checkbox" checked={showOld} onChange={(e) => setShowOld(e.target.checked)} className="mr-2" />Show discontinued</label></div>
          {res.productStatus !== 'ok' && <p className="mt-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">{res.productStatus === 'reimport_needed' ? 'The brand data needs re-importing for suggestions. Run: npm run import:medicines -- <csv>.' : res.productStatus === 'not_imported' ? 'The brand listing dataset has not been imported yet. Run the medicine import script.' : 'The database is unavailable, so brand listings cannot be shown.'}</p>}
          {res.productStatus === 'ok' && !brands.length && <p className="mt-3 text-slate-600">No brand listings matched.</p>}
          {brands.length > 0 && (
            <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><th className="p-3">Brand</th><th className="p-3">Maker</th><th className="p-3">Pack</th><th className="p-3">Listed price</th><th className="p-3">Per unit</th><th className="p-3">Compared with ceiling</th></tr></thead>
                <tbody>{brands.map((p) => (
                  <tr key={p._id} className="border-b border-slate-200 last:border-0"><td className="p-3 font-medium text-slate-900">{p.name}{p.queried && <span className="ml-2 rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800">your search</span>}{p.discontinued && <span className="ml-2 text-xs text-slate-500">(discontinued)</span>}</td><td className="p-3">{p.manufacturer}</td><td className="p-3">{p.packLabel}</td><td className="p-3">{inr(p.price)}</td><td className="p-3">{p.perUnit != null ? inr(p.perUnit) : '—'}</td>
                    <td className="p-3">{p.vsCeiling ? (p.vsCeiling.suspectLow ? 'Unusually low, check the listing' : SHORT[p.vsCeiling.verdict]) : '—'}</td></tr>))}</tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-xs text-slate-500">Listed prices come from a supplied dataset of unknown date and are not official. Same composition does not mean a pharmacist or doctor would treat two brands as interchangeable for you.</p>
          <h2 className="mt-10 text-lg text-navy-900">Data sources</h2>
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
