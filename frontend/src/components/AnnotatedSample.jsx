import React from 'react';

const rows = [['Complete Blood Count', '₹400', true], ['Chest X-Ray', '₹600', false], ['Complete Blood Count', '₹400', true], ['Room charge (2 days)', '₹6,000', false]];
export default function AnnotatedSample() {
  return (
    <figure className="relative mx-auto w-full max-w-md pb-28 pt-6 lg:mr-0" aria-label="Illustration: a bill with a repeated charge outlined">
      <span className="lens-ring -left-6 top-0 h-24 w-24" aria-hidden="true" />
      <div className="relative rotate-1 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="mb-3 border-b border-dashed border-slate-300 pb-2 text-xs font-semibold uppercase tracking-widest text-slate-500">Sample bill (synthetic)</p>
        {rows.map(([n, p, hit], i) => (
          <div key={i} className={`flex justify-between rounded-lg px-3 py-2 ${hit ? 'border-2 border-lens bg-lens/15' : ''}`}><span>{n}</span><span className="font-medium">{p}</span></div>
        ))}
      </div>
      <div className="absolute -bottom-0 right-0 w-72 -rotate-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lift">
        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Medium risk · verify</span>
        <p className="mt-2 font-semibold text-slate-900">Possible repeated charge</p>
        <p className="mt-1 text-sm text-slate-600">Same test, same price, twice. Repeats can be genuine, so ask for dates and both reports.</p>
      </div>
    </figure>
  );
}
