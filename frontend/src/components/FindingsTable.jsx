import React from 'react';
import RiskBadge from './RiskBadge';
import { formatINR, formatCategory } from '../utils/formatters';

export default function FindingsTable({ findings, onSelect }) {
  if (findings.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        No audit findings match the selected filter.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">Item & Classification</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Hospital Charge</th>
            <th className="px-4 py-3">Reference Price</th>
            <th className="px-4 py-3">Difference</th>
            <th className="px-4 py-3">Risk</th>
            <th className="px-4 py-3">Confidence</th>
            <th className="px-4 py-3">Summary</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {findings.map((f) => (
            <tr
              key={f._id || `${f.itemName}-${f.findingType}`}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(f);
                }
              }}
              onClick={() => onSelect(f)}
              className="cursor-pointer transition hover:bg-slate-50"
            >
              <td className="px-4 py-3">
                <p className="font-semibold text-navy-900">{f.itemName}</p>
                <span className="mt-0.5 inline-block rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  {f.findingCategoryLabel || f.findingType}
                </span>
              </td>
              <td className="px-4 py-3 text-slate-600">{formatCategory(f.category)}</td>
              <td className="px-4 py-3 font-medium text-slate-800">{formatINR(f.hospitalPrice)}</td>
              <td className="px-4 py-3 text-slate-600">{formatINR(f.referencePrice)}</td>
              <td className="px-4 py-3 text-slate-700">
                {f.priceDifference !== null ? (
                  <span>
                    {formatINR(f.priceDifference)}
                    {f.percentageDifference !== null && (
                      <span className="ml-1 text-xs text-amber-700">
                        ({f.percentageDifference > 0 ? '+' : ''}
                        {f.percentageDifference}%)
                      </span>
                    )}
                  </span>
                ) : (
                  '—'
                )}
              </td>
              <td className="px-4 py-3">
                {f.findingType === 'no_reference_available' ? 'Unchecked' : <RiskBadge level={f.riskLevel} />}
              </td>
              <td className="px-4 py-3 text-slate-600">{Math.round((f.confidence || 0) * 100)}%</td>
              <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-600">
                {f.aiExplanation || f.description}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
