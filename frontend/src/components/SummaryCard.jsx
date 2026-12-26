import React from 'react';

export default function SummaryCard({ title, value, subtitle, accent = 'navy' }) {
  const accents = {
    navy: 'border-l-navy-900',
    teal: 'border-l-teal-600',
    red: 'border-l-red-600',
    amber: 'border-l-amber-500',
  };

  return (
    <div
      className={`rounded-xl border border-slate-200 border-l-4 bg-white p-4 shadow-sm ${
        accents[accent] || accents.navy
      }`}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{title}</p>
      <p className="mt-1.5 break-words text-lg sm:text-2xl font-bold text-navy-900">{value}</p>
      {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
}
