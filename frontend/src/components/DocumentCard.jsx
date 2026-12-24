import React from 'react';
import { FileText, X } from 'lucide-react';

export default function DocumentCard({ file, onRemove }) {
  const sizeKB = (file.size / 1024).toFixed(1);
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
      <div className="flex items-center gap-2.5 overflow-hidden">
        <FileText className="h-4 w-4 shrink-0 text-navy-700" />
        <div className="truncate">
          <p className="truncate text-sm font-medium text-slate-800">{file.name}</p>
          <p className="text-xs text-slate-500">{sizeKB} KB</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
        title="Remove file"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
