import React, { useState } from 'react';
import { PlusCircle, CheckCircle2 } from 'lucide-react';
import { auditApi } from '../services/api';

const field = 'mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900';

export default function MissingMedicineForm({ initialQuery = '' }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    query: initialQuery,
    brandName: '',
    genericName: '',
    composition: '',
    manufacturer: '',
    barcode: '',
    notes: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await auditApi.requestMedicine({
        ...form,
        query: form.query || form.brandName || form.genericName || initialQuery,
      });
      setDone(true);
      setForm({ query: '', brandName: '', genericName: '', composition: '', manufacturer: '', barcode: '', notes: '' });
    } catch (err) {
      setError(err.response?.data?.error || 'Could not submit request.');
    }
    setBusy(false);
  };

  if (done) {
    return (
      <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
        <div className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="h-4 w-4 text-teal-700" />
          Medicine request submitted
        </div>
        <p className="mt-1 text-xs text-teal-800">Thank you — we have recorded this missing medicine to help expand the BillLens catalog.</p>
        <button type="button" onClick={() => { setDone(false); setOpen(false); }} className="mt-2 text-xs font-semibold underline">
          Close
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-navy-900">Missing a medicine?</h3>
          <p className="text-xs text-slate-600">Our catalog grows continuously. Request a medicine and we&apos;ll track it for future additions.</p>
        </div>
        <button
          type="button"
          onClick={() => { setForm((f) => ({ ...f, query: f.query || initialQuery })); setOpen((o) => !o); }}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-4 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-50"
        >
          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {open ? 'Hide form' : 'Request missing medicine'}
        </button>
      </div>

      {open && (
        <form onSubmit={submit} className="mt-4 grid gap-3 border-t border-slate-200 pt-4 text-xs sm:grid-cols-2">
          <label className="font-medium sm:col-span-2">
            Medicine name / search term *
            <input required minLength="2" className={field} value={form.query} onChange={(e) => setForm({ ...form, query: e.target.value })} placeholder="e.g. Brand or salt name you searched" />
          </label>
          <label className="font-medium">Brand name<input className={field} value={form.brandName} onChange={(e) => setForm({ ...form, brandName: e.target.value })} /></label>
          <label className="font-medium">Generic / salt name<input className={field} value={form.genericName} onChange={(e) => setForm({ ...form, genericName: e.target.value })} /></label>
          <label className="font-medium">Composition & strength<input className={field} value={form.composition} onChange={(e) => setForm({ ...form, composition: e.target.value })} placeholder="e.g. Paracetamol 650 mg tablet" /></label>
          <label className="font-medium">Manufacturer<input className={field} value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} /></label>
          <label className="font-medium">Barcode (optional)<input className={field} value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} /></label>
          <label className="font-medium sm:col-span-2">Notes (optional)<textarea rows="2" className={field} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Pack size, dosage form, or why you need it" /></label>
          {error && <p role="alert" className="text-red-700 sm:col-span-2">{error}</p>}
          <div className="sm:col-span-2">
            <button disabled={busy} className="rounded-full bg-navy-900 px-5 py-2 text-xs font-semibold text-white disabled:opacity-50">
              {busy ? 'Submitting…' : 'Submit request'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
