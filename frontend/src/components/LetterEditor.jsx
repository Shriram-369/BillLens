import React from 'react';
import { Download, Copy, Check } from 'lucide-react';

export default function LetterEditor({
  value,
  onChange,
  onDownloadPdf,
  downloading,
}) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-navy-900">
            Editable Hospital Billing Clarification Letter
          </h2>
          <p className="text-xs text-slate-500">
            Review and personalize your details before downloading or sending.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {copied ? <Check className="h-4 w-4 text-teal-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy Text'}
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={onDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {downloading ? 'Generating PDF...' : 'Download PDF'}
          </button>
        </div>
      </div>

      <textarea
        rows={20}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-slate-50 p-4 font-mono text-sm leading-relaxed text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
      />
    </div>
  );
}
