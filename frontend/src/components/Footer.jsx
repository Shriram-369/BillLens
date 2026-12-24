import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white py-10 text-sm text-slate-500">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-2 font-semibold text-navy-900">
          <ShieldCheck className="h-5 w-5 text-teal-600" />
          <span>BillLens</span>
          <span className="font-normal text-slate-400">
            — Don&apos;t Just Pay Your Medical Bill. Understand It.
          </span>
        </div>
        <p className="max-w-xl text-xs text-slate-500">
          Automated preliminary billing review tool (Hackathon Demo). Not a legal
          determination of fraud, overcharging, or medical necessity. Always verify
          findings directly with the hospital.
        </p>
      </div>
    </footer>
  );
}
