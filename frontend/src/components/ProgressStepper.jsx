import React from 'react';
import { Check } from 'lucide-react';

const STEPS = ['Upload', 'Review', 'Results', 'Letter'];

export default function ProgressStepper({ currentStep = 0 }) {
  return (
    <div className="steps mb-8 flex items-center justify-between">
      {STEPS.map((label, idx) => {
        const done = idx < currentStep;
        const active = idx === currentStep;
        return (
          <div
            key={label}
            aria-current={active ? 'step' : undefined}
            className="flex flex-col items-center gap-2 sm:flex-row"
          >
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
