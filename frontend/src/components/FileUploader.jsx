import React, { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import DocumentCard from './DocumentCard';

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png', 'text/plain'];
const MAX_BYTES = 10 * 1024 * 1024;

export default function FileUploader({
  label,
  description,
  required = false,
  files = [],
  onChange,
}) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = (incoming) => {
    setError('');
    const valid = [];
    for (const file of Array.from(incoming)) {
      if (!ALLOWED.includes(file.type)) {
        setError(`"${file.name}" is not a supported format (PDF, JPG, PNG).`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        setError(`"${file.name}" exceeds the 10 MB size limit.`);
        continue;
      }
      valid.push(file);
    }
    if (valid.length > 0) {
      onChange([...files, ...valid]);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-navy-900">
            {label}{' '}
            {required ? (
              <span className="text-xs font-medium text-red-600">*Required</span>
            ) : (
              <span className="text-xs font-normal text-slate-400">(Optional)</span>
            )}
          </h3>
          <p className="text-xs text-slate-500">{description}</p>
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-lg border-2 border-dashed p-5 text-center transition ${
          dragOver
            ? 'border-teal-600 bg-teal-50/50'
            : 'border-slate-300 bg-slate-50 hover:border-navy-700'
        }`}
      >
        <UploadCloud className="mx-auto h-7 w-7 text-slate-400" />
        <p className="mt-2 text-xs font-medium text-slate-700">
          Drag & drop files here, or <span className="text-teal-700 underline">browse</span>
        </p>
        <p className="mt-1 text-[11px] text-slate-400">PDF, JPG, PNG up to 10 MB</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.txt"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}

      {files.length > 0 && (
        <div className="mt-3 space-y-2">
          {files.map((file, idx) => (
            <DocumentCard
              key={`${file.name}-${idx}`}
              file={file}
              onRemove={() => onChange(files.filter((_, i) => i !== idx))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
