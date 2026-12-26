import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';

export default function PriceComparison({ findings = [] }) {
  const comparable = findings
    .filter(
      (f) =>
        ['consumable_markup', 'reference_price_deviation'].includes(f.findingType) &&
        f.hospitalPrice !== null &&
        f.referencePrice !== null,
    )
    .map((f) => ({
      name: f.itemName.length > 20 ? `${f.itemName.slice(0, 20)}...` : f.itemName,
      Hospital: f.hospitalPrice,
      Reference: f.referencePrice,
    }));

  if (comparable.length === 0) return null;

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-navy-900">
          Hospital Charge vs. Indicative Reference Benchmark (INR)
        </h3>
        <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
          Indicative comparison only — not confirmed financial loss
        </span>
      </div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={comparable}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="Hospital" fill="#0F172A" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Reference" fill="#0D9488" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
