import React from 'react';
import { Check } from 'lucide-react';

const STEPS = ['Upload Documents', 'Review Extracted Data', 'Audit Results', 'Clarification Letter'];

export default function ProgressStepper({ currentStep = 0 }) {
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {STEPS.map((label, idx) => {
        const done = idx < currentStep;
        const active = idx === currentStep;
        return (
          <div key={label} className="flex items-center gap-2.5">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                done
                  ? 'bg-teal-600 text-white'
                  : active
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-slate-400'
              }`}
            >
              {done ? <Check className="h-4 w-4" /> : idx + 1}
            </div>
            <span
              className={`text-xs font-semibold sm:text-sm ${
                active ? 'text-navy-900' : done ? 'text-teal-700' : 'text-slate-400'
              }`}
            >
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
